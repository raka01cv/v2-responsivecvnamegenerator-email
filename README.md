# CellaVision Name Generator — V2

Create a name using WBC cell images collected and shared by CellaVision analyzer users with CellaVision.

## 1. Upload the update to GitHub

Extract the ZIP. Copy **its contents** into the root of `v2-responsivecvnamegenerator-email` (not into a nested directory). Replace the existing HTML, JS, CSS and README. Keep your existing `images/` folder unchanged; it is not included in this update ZIP. Keep the filenames exactly as they are: `A.png` through `Z.png`, `Space.png`, `period.png`, `display_field.jpg`.

Using GitHub's Upload files interface, check that the new `worker/` and `tests/` directories are retained. GitHub may omit hidden files in browser uploads; add `.gitignore` and `.gitattributes` separately if needed. Commit only to the new repository.

In Settings → Pages, select Deploy from a branch, `main`, `/ (root)`, and Save. Expected site after deployment: https://raka01cv.github.io/v2-responsivecvnamegenerator-email/ (not verified live). Local preview: run `python -m http.server 8000` from the repository root and visit http://localhost:8000. Opening index.html directly via file:// may fail because ES modules need HTTP.

## 2. Use the app

Enter a name of at most 15 characters, using English A–Z, spaces or periods. Generate the preview and download a 1200 × 240 PNG. The preview scales to the display; export resolution is constant. Changing input clears the old preview. No external JavaScript CDN is needed for generation or download.

## 3. Manage restricted words

Edit `wordFilter.js`: `blockedWords` checks complete words and joined adjacent tokens; `blockedSubstrings` checks selected strong terms inside longer names, including when spaces or periods are inserted; `allowedNames` provides exact full-name exceptions to substring rules only. The initial list is English-focused and contains explicit terms by design. It is not complete and does not guarantee all offensive content is caught. Legitimate names may be rejected. Review word lists with your organization, test multilingual cases, and redeploy the Worker after changing rules. Users can inspect or bypass frontend JavaScript and publicly accessible assets, but the email endpoint independently validates input.

## 4. Enable email (optional; disabled by default)

The default workflow sends only to **one predefined inbox**. No visitor-entered recipient, no automatic sending, and no client image upload. The Worker recreates the PNG using trusted letter images and shared layout, then attaches it via Resend. The preview and attachment use the same composition; browser and server image decoders can produce slight pixel differences.

### Prerequisites

- Organizational approval for sending names and images via third-party providers; review data processing, retention, privacy notice and applicable contracts.
- Cloudflare account with Workers, Turnstile and rate limiting; Resend account with a verified sending domain and an API key restricted to sending if available. Provider charges/limits may apply. The image renderer may exceed free-tier CPU limits; test and select a suitable Worker plan before launch.
- Node.js 22+ and npm on your computer. Clone/download the updated repository, keeping its folder structure.
- Publish the GitHub Pages site and verify that the `images/` URLs load.

### Configure and deploy the Worker

From the repository root in VS Code Terminal or PowerShell:

```sh
npm install
npm test
npx wrangler login
```

In Cloudflare Turnstile, create a managed widget allowing hostname `raka01cv.github.io`. Keep the site key (public) and secret key (private). Set unique rate-limit namespace IDs in `worker/wrangler.toml` if these are already used by your account. Set `ALLOWED_ORIGIN` to your exact site origin and `ASSET_BASE_URL` to your trusted image directory URL ending in `/`. For a custom domain update both and the Turnstile hostname. The GitHub Pages origin is shared by all projects under this account; origin checking is not authentication.

```sh
npx wrangler deploy --config worker/wrangler.toml
npx wrangler secret put RESEND_API_KEY --config worker/wrangler.toml
npx wrangler secret put TURNSTILE_SECRET_KEY --config worker/wrangler.toml
npx wrangler secret put SENDER_EMAIL --config worker/wrangler.toml
npx wrangler secret put RECIPIENT_EMAIL --config worker/wrangler.toml
```

Enter each secret only when prompted. For SENDER_EMAIL use a sender on your verified domain; RECIPIENT_EMAIL is the designated approved mailbox. Do not commit any of these values. The Worker fails closed until configured. Copy its deployed HTTPS URL from the terminal.

Edit root `config.js` and set `EMAIL_ENDPOINT` to the Worker URL **including `/send`**, and `TURNSTILE_SITE_KEY` to the public site key. Commit those public settings to the V2 repository. Refresh the Pages site. Generate an image, complete verification and click Send via email. Confirm delivery in the recipient inbox; the app reports provider acceptance, not guaranteed final delivery. Configure provider quotas/alerts and monitor usage. Worker limits (3 requests/min per IP; 15 sends/min per location) are approximate, not global hard caps. For strict budgets use a Durable Object or provider-side quota. Do not enable public email sending without reviewing these limits and the privacy notice.

Official documentation:
- https://developers.cloudflare.com/workers/runtime-apis/bindings/rate-limit/
- https://developers.cloudflare.com/turnstile/get-started/server-side-validation/
- https://resend.com/docs/api-reference/emails/send-email

## 5. Tests

`npm test` (or `node --test tests/*.test.js`) exercises validation, layout, RGBA composition and the email request handler using simulated services. Test the actual letter images on desktop and mobile, preview/download, name changes, blocked words, verification, rate limiting, provider errors and live delivery after deployment. Real Cloudflare/Resend integration and original image decoding were not tested in the supplied environment. Do not treat this as a production-certified release.

## Author and ownership

Rahul Kanjilimadom — [@RKanjilimadom](https://x.com/RKanjilimadom)

The project and alphabet cell images are the property of [CellaVision AB](https://www.cellavision.com/).

Acknowledgements: [Mats Erikson](https://www.linkedin.com/in/mats-erikson-4816418b/) and [Appu George](https://www.linkedin.com/in/appu-george-4386529/).

Browser smoke test: Chromium could not open the local preview because the execution environment blocked localhost navigation. Desktop/mobile browser checks remain to be done on your computer.
