import { EMAIL_ENDPOINT, TURNSTILE_SITE_KEY } from './config.js';
export const emailConfigured = Boolean(EMAIL_ENDPOINT && TURNSTILE_SITE_KEY);
let widgetId, token = '';
export function initEmailVerification(onChange) {
  if (!emailConfigured) return;
  const script = document.createElement('script');
  script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
  script.async = true;
  script.onload = () => {
    try {
      widgetId = window.turnstile.render('#turnstile', {
        sitekey: TURNSTILE_SITE_KEY, action: 'send_image',
        callback: value => { token=value; onChange(true); },
        'expired-callback': () => { token=''; onChange(false); },
        'error-callback': () => { token=''; onChange(false, 'Verification unavailable. Reload to try again.'); }
      });
    } catch { onChange(false, 'Verification unavailable. Reload to try again.'); }
  };
  script.onerror = () => onChange(false, 'Verification unavailable. Reload to try again.');
  document.head.append(script);
}
export async function sendImageByEmail(name) {
  if (!emailConfigured || !token) throw new Error('Complete the verification before sending.');
  const currentToken=token;
  token='';
  try {
    const response=await fetch(EMAIL_ENDPOINT, {
      method:'POST', headers:{'Content-Type':'application/json'},
      body:JSON.stringify({name,token:currentToken}), signal:AbortSignal.timeout(30000)
    });
    const result=await response.json().catch(()=>({}));
    if (!response.ok || result.sent!==true) throw new Error(result.message || 'Email could not be sent.');
    return result;
  } finally {
    if(widgetId!==undefined) window.turnstile.reset(widgetId);
  }
}
