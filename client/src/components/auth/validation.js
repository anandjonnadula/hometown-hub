/** Client-side mirrors of the server's validation rules (server/src/validators). */

export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function validateEmail(value) {
  const v = String(value || '').trim();
  if (!v) return 'Please enter your email address';
  if (v.length > 120) return 'That email address is too long';
  if (!EMAIL_RE.test(v)) return 'Please enter a valid email address';
  return '';
}

export function validateName(value) {
  const v = String(value || '').trim();
  if (!v) return 'Please enter your name';
  if (v.length < 2) return 'Name must be at least 2 characters';
  if (v.length > 60) return 'Name must be at most 60 characters';
  return '';
}

export const PASSWORD_RULES = [
  { key: 'length', label: 'At least 8 characters', test: (v) => v.length >= 8 },
  { key: 'letter', label: 'Contains a letter', test: (v) => /[A-Za-z]/.test(v) },
  { key: 'number', label: 'Contains a number', test: (v) => /\d/.test(v) },
];

export function validatePassword(value) {
  const v = String(value || '');
  if (!v) return 'Please enter a password';
  if (v.length < 8) return 'Password must be at least 8 characters';
  if (v.length > 72) return 'Password must be at most 72 characters';
  if (!/[A-Za-z]/.test(v) || !/\d/.test(v)) return 'Password must include at least one letter and one number';
  return '';
}

/** 0..4 strength score with a label and color. */
export function passwordStrength(value) {
  const v = String(value || '');
  if (!v) return { score: 0, label: '', tone: '' };
  let score = 0;
  if (v.length >= 8) score += 1;
  if (/[A-Za-z]/.test(v) && /\d/.test(v)) score += 1;
  if (v.length >= 12) score += 1;
  if ((/[a-z]/.test(v) && /[A-Z]/.test(v)) || /[^A-Za-z0-9]/.test(v)) score += 1;
  if (validatePassword(v)) score = Math.min(score, 1);
  const levels = [
    { label: 'Too weak', tone: 'bg-rose-500', text: 'text-rose-600 dark:text-rose-400' },
    { label: 'Weak', tone: 'bg-rose-500', text: 'text-rose-600 dark:text-rose-400' },
    { label: 'Fair', tone: 'bg-amber-500', text: 'text-amber-600 dark:text-amber-400' },
    { label: 'Good', tone: 'bg-teal-500', text: 'text-teal-600 dark:text-teal-400' },
    { label: 'Strong', tone: 'bg-emerald-500', text: 'text-emerald-600 dark:text-emerald-400' },
  ];
  return { score, ...levels[score] };
}

/** Server `errors: [{ field, message }]` -> { field: message } (first message per field wins). */
export function fieldErrorsFrom(err) {
  const out = {};
  (err?.errors || []).forEach((e) => {
    if (e?.field && !out[e.field]) out[e.field] = e.message;
  });
  return out;
}

/** Only allow internal, same-origin redirect targets like "/c/slug". */
export function safeNext(next) {
  if (!next || typeof next !== 'string') return null;
  if (!next.startsWith('/') || next.startsWith('//') || next.startsWith('/\\')) return null;
  if (next.startsWith('/login') || next.startsWith('/register')) return null;
  return next;
}
