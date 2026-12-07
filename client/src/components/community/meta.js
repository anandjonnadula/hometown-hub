import { Building2, GraduationCap, House, MapPin, Plane, Sparkles, Trees } from 'lucide-react';
import { timeAgo } from '@/lib/utils';

/** Fallback categories when the categories endpoint is unavailable. */
export const FALLBACK_CATEGORIES = ['Village', 'Town', 'City', 'Diaspora', 'Alumni', 'Culture'];

const CATEGORY_META = {
  village: {
    icon: Trees,
    description: 'Villages and gram panchayats',
    chip: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30',
    dot: 'bg-emerald-500',
  },
  town: {
    icon: House,
    description: 'Towns and mandals',
    chip: 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30',
    dot: 'bg-amber-500',
  },
  city: {
    icon: Building2,
    description: 'Cities and their neighbourhoods',
    chip: 'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-500/15 dark:text-sky-300 dark:border-sky-500/30',
    dot: 'bg-sky-500',
  },
  diaspora: {
    icon: Plane,
    description: 'Natives living away from home',
    chip: 'bg-violet-50 text-violet-700 border-violet-200 dark:bg-violet-500/15 dark:text-violet-300 dark:border-violet-500/30',
    dot: 'bg-violet-500',
  },
  alumni: {
    icon: GraduationCap,
    description: 'School and college alumni groups',
    chip: 'bg-teal-50 text-teal-700 border-teal-200 dark:bg-teal-500/15 dark:text-teal-300 dark:border-teal-500/30',
    dot: 'bg-teal-500',
  },
  culture: {
    icon: Sparkles,
    description: 'Heritage, arts and traditions',
    chip: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/30',
    dot: 'bg-rose-500',
  },
};

const DEFAULT_META = {
  icon: MapPin,
  description: '',
  chip: 'bg-brand-50 text-brand-700 border-brand-200 dark:bg-brand-500/15 dark:text-brand-300 dark:border-brand-500/30',
  dot: 'bg-brand-500',
};

/** Icon, color and blurb for a community category name (case-insensitive). */
export function categoryMeta(name) {
  return CATEGORY_META[String(name || '').trim().toLowerCase()] || DEFAULT_META;
}

/** Turns an API error into { field: message }. "location.city" becomes "city". */
export function fieldErrorsFrom(err) {
  const out = {};
  (err?.errors || []).forEach((e) => {
    if (!e?.field || !e?.message) return;
    const key = String(e.field).replace(/^location\./, '').replace(/\.\d+$/, '');
    if (!out[key]) out[key] = e.message;
  });
  return out;
}

/** timeAgo with a natural suffix: "5m ago", "just now", "Nov 12". */
export function agoLabel(date) {
  const t = timeAgo(date);
  return /^\d+[smhd]$/.test(t) ? `${t} ago` : t;
}

export const RULE_SUGGESTIONS = [
  'Be respectful and kind to everyone',
  'No spam or self promotion',
  'Verify news before sharing',
  'Keep posts relevant to our hometown',
  'No hate speech or personal attacks',
  "Respect everyone's privacy",
];

export const LIMITS = {
  name: [3, 80],
  description: [10, 1000],
  rule: 300,
  rules: 20,
  tag: 30,
  tags: 10,
  location: 80,
  bio: 300,
};
