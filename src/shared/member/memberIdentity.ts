export type GenderChoice = 'male' | 'female' | 'other';

const aliases = {
  transMan: /^(?:trans ?m(?:an|ale)|transgender (?:man|male)|ftm)$/,
  transWoman: /^(?:trans ?(?:woman|girl|female)|transgender (?:woman|girl|female)|mtf)$/,
  nonBinary: /^(?:non ?binary|enby|nb|genderqueer)$/,
  trans: /^(?:trans|transgender)$/,
};

export function genderSymbol(label: string, choice?: GenderChoice | null) {
  if (choice === 'male') return 'gender-male';
  if (choice === 'female') return 'gender-female';
  const normalized = label.toLowerCase().trim().replace(/[-_‐‑–]+/g, ' ').replace(/\s+/g, ' ');
  if (aliases.transMan.test(normalized)) return 'transMan';
  if (aliases.transWoman.test(normalized)) return 'transWoman';
  if (aliases.nonBinary.test(normalized)) return 'gender-non-binary';
  if (aliases.trans.test(normalized)) return 'gender-transgender';
  if (/^(?:male|man)$/.test(normalized)) return 'gender-male';
  if (/^(?:female|woman)$/.test(normalized)) return 'gender-female';
  return 'account-outline';
}

export function initialGenderChoice(label: string, choice?: GenderChoice | null): GenderChoice | null {
  if (choice) return choice;
  if (!label) return null;
  const legacy = label.trim().toLowerCase();
  if (legacy === 'male') return 'male';
  if (legacy === 'female') return 'female';
  return 'other';
}

export function formatBirthdayInput(value: string, previous: string) {
  const digits = value.replace(/\D/g, '').slice(0, 8);
  const previousDigits = previous.replace(/\D/g, '');
  // Let Backspace remove an automatically inserted separator.
  if (previous.endsWith('-') && value === previous.slice(0, -1)) return value;
  const growing = digits.length > previousDigits.length || value.endsWith('-');
  const year = digits.slice(0, 4);
  const month = digits.slice(4, 6);
  const day = digits.slice(6);
  return year + (month || (growing && year.length === 4) ? '-' + month : '')
    + (day || (growing && month.length === 2) ? '-' + day : '');
}

export function validBirthday(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || value < '0001-01-01') return false;
  const parsed = new Date(value + 'T00:00:00Z');
  return Number.isFinite(parsed.getTime())
    && parsed.toISOString().slice(0, 10) === value
    && value <= new Date().toISOString().slice(0, 10);
}

// Two line breaks leave one blank row between paragraphs.
export function compactBioSpacing(value?: string | null) {
  return (value ?? '').replace(/\r\n?|[\u0085\u2028\u2029]/g, '\n')
    .replace(/\n(?:[^\S\n]*\n)+/g, '\n\n');
}

export const SIGNATURE_LIMIT = 6000;
export function validSignature(value: string) {
  return value.length <= SIGNATURE_LIMIT && /^(?:M\d{1,4} \d{1,3}(?: L\d{1,4} \d{1,3})+)(?: M\d{1,4} \d{1,3}(?: L\d{1,4} \d{1,3})+)*$/.test(value);
}
