// Shared by the browser and the email backend. Edit and redeploy both.
export const MAX_NAME_LENGTH = 15;
// Exact words: normal names containing a short sequence are not automatically blocked.
export const blockedWords = [
  'fuck','fucking','fucker','motherfucker','shit','shitty','bullshit',
  'bitch','bitches','asshole','cunt','bastard','dickhead','whore','slut',
  'porn','fuckyou','nigger','nigga','faggot','retard','rape','rapist'
];
// Strong terms only: also detect them inside longer text or separated by punctuation.
export const blockedSubstrings = [
  'fuck','bullshit','asshole','dickhead','nigger','faggot','motherfucker'
];
// Exact full-name exceptions for substring rules only; never override exact blocked words.
export const allowedNames = ['scunthorpe','dick','dickson'];
const compact = value => value.replace(/[ .]/g, '');
export function validateName(value) {
  const invalid = message => ({ valid: false, message });
  if (typeof value !== 'string' || value.length > 100) return invalid('Enter a valid name.');
  const name = value.normalize('NFKC').trim();
  if (!name) return invalid('Enter a name to continue.');
  if (name.length > MAX_NAME_LENGTH) return invalid('Use a maximum of 15 characters.');
  if (!/^[A-Za-z. ]+$/.test(name) || !/[A-Za-z]/.test(name)) {
    return invalid('Use English letters, spaces and periods only.');
  }
  const lower = name.toLowerCase();
  const words = lower.split(/[ .]+/).filter(Boolean);
  // Check contiguous runs of tokens as well as individual words, e.g. spaced letters.
  const candidates = new Set([lower, compact(lower)]);
  for (let i=0;i<words.length;i++) {
    let run='';
    for (let j=i;j<words.length;j++) { run += words[j]; candidates.add(run); }
  }
  const blocked = [...candidates].some(word => blockedWords.includes(word)) ||
    (!allowedNames.includes(lower) && blockedSubstrings.some(word => compact(lower).includes(word)));
  if (blocked) return invalid('This name contains restricted content. Please enter another name.');
  return { valid: true, name, message: '' };
}
