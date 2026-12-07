import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { format, formatDistanceToNowStrict, isSameDay, isThisYear, isToday, isTomorrow } from 'date-fns';
import { ASSET_ORIGIN } from './api';

export function cn(...inputs) {
  return twMerge(clsx(inputs));
}

/** Resolves image URLs: absolute URLs pass through; "/uploads/..." gets the API origin when needed. */
export function assetUrl(url) {
  if (!url) return '';
  if (/^(https?:|data:|blob:)/i.test(url)) return url;
  return `${ASSET_ORIGIN}${url.startsWith('/') ? '' : '/'}${url}`;
}

export function initials(name = '') {
  const parts = String(name).trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return '?';
  return (parts[0][0] + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase();
}

/** Stable hash -> integer, for picking gradients/colors from ids or names. */
export function hashString(value = '') {
  let h = 0;
  const s = String(value);
  for (let i = 0; i < s.length; i += 1) h = (h * 31 + s.charCodeAt(i)) | 0;
  return Math.abs(h);
}

const GRADIENTS = [
  ['#fb7f4d', '#dc4716'],
  ['#06c4af', '#077e74'],
  ['#f59e0b', '#ea580c'],
  ['#8b5cf6', '#db2777'],
  ['#0ea5e9', '#2563eb'],
  ['#10b981', '#0d9488'],
  ['#f43f5e', '#be123c'],
  ['#eab308', '#65a30d'],
];

export function gradientFor(seed) {
  const [a, b] = GRADIENTS[hashString(seed) % GRADIENTS.length];
  return `linear-gradient(135deg, ${a} 0%, ${b} 100%)`;
}

/** 1234 -> "1.2k" */
export function formatCount(n = 0) {
  const num = Number(n) || 0;
  if (num < 1000) return String(num);
  if (num < 1_000_000) return `${(num / 1000).toFixed(num < 10_000 ? 1 : 0).replace(/\.0$/, '')}k`;
  return `${(num / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
}

export function pluralize(n, singular, plural = `${singular}s`) {
  return `${formatCount(n)} ${Number(n) === 1 ? singular : plural}`;
}

/** "5m", "3h", "2d", then "Nov 12" / "Nov 12, 2025" */
export function timeAgo(date) {
  if (!date) return '';
  const d = new Date(date);
  const diff = Date.now() - d.getTime();
  if (diff < 45_000) return 'just now';
  if (diff < 7 * 86_400_000) {
    // floor, so 59.6s reads "59s" (not "60s") and 23.7h reads "23h" (not "24h")
    return formatDistanceToNowStrict(d, { addSuffix: false, roundingMethod: 'floor' })
      .replace(/ seconds?/, 's')
      .replace(/ minutes?/, 'm')
      .replace(/ hours?/, 'h')
      .replace(/ days?/, 'd');
  }
  return format(d, isThisYear(d) ? 'MMM d' : 'MMM d, yyyy');
}

export function fullDate(date) {
  if (!date) return '';
  return format(new Date(date), "EEEE, MMMM d, yyyy 'at' h:mm a");
}

/** "Today, 6:30 PM" / "Tomorrow, 9:00 AM" / "Sat, Dec 14, 6:30 PM" */
export function eventWhen(start, end) {
  if (!start) return '';
  const s = new Date(start);
  const dayLabel = isToday(s) ? 'Today' : isTomorrow(s) ? 'Tomorrow' : format(s, isThisYear(s) ? 'EEE, MMM d' : 'EEE, MMM d, yyyy');
  let label = `${dayLabel}, ${format(s, 'h:mm a')}`;
  if (end) {
    const e = new Date(end);
    label += isSameDay(s, e) ? ` - ${format(e, 'h:mm a')}` : ` - ${format(e, 'MMM d, h:mm a')}`;
  }
  return label;
}

export function dateParts(date) {
  const d = new Date(date);
  return { month: format(d, 'MMM'), day: format(d, 'd'), weekday: format(d, 'EEE') };
}

/** "Nunna, Krishna, Andhra Pradesh" from a location/hometown object */
export function placeLabel(loc, { short = false } = {}) {
  if (!loc) return '';
  const parts = short
    ? [loc.village || loc.city, loc.state]
    : [loc.village, loc.city !== loc.village ? loc.city : '', loc.district, loc.state];
  return parts.filter(Boolean).filter((v, i, a) => a.indexOf(v) === i).join(', ');
}

/** For <input type="datetime-local"> */
export function toLocalInputValue(date) {
  if (!date) return '';
  const d = new Date(date);
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export async function copyToClipboard(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    const okCopy = document.execCommand('copy');
    ta.remove();
    return okCopy;
  }
}

export const ROLE_LABELS = { admin: 'Admin', moderator: 'Moderator', member: 'Member' };

export const REPORT_REASONS = [
  { value: 'spam', label: 'Spam or misleading' },
  { value: 'harassment', label: 'Harassment or bullying' },
  { value: 'hate_speech', label: 'Hate speech' },
  { value: 'misinformation', label: 'False information' },
  { value: 'inappropriate', label: 'Inappropriate content' },
  { value: 'impersonation', label: 'Impersonation' },
  { value: 'other', label: 'Something else' },
];

export const INDIAN_STATES = [
  'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chhattisgarh', 'Goa', 'Gujarat', 'Haryana',
  'Himachal Pradesh', 'Jharkhand', 'Karnataka', 'Kerala', 'Madhya Pradesh', 'Maharashtra', 'Manipur',
  'Meghalaya', 'Mizoram', 'Nagaland', 'Odisha', 'Punjab', 'Rajasthan', 'Sikkim', 'Tamil Nadu', 'Telangana',
  'Tripura', 'Uttar Pradesh', 'Uttarakhand', 'West Bengal', 'Andaman and Nicobar Islands', 'Chandigarh',
  'Dadra and Nagar Haveli and Daman and Diu', 'Delhi', 'Jammu and Kashmir', 'Ladakh', 'Lakshadweep', 'Puducherry',
];
