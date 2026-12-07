import {
  BookOpen,
  Briefcase,
  Building2,
  Bus,
  Calendar,
  Camera,
  GraduationCap,
  Globe,
  HandHeart,
  Heart,
  House,
  Landmark,
  LifeBuoy,
  MapPin,
  Megaphone,
  Newspaper,
  PartyPopper,
  Search,
  ShoppingBag,
  Sparkles,
  Store,
  Tag,
  Trees,
  Trophy,
  Users,
  Utensils,
} from 'lucide-react';
import { cn, hashString } from '@/lib/utils';

/** Icon names stored on categories (kebab-case lucide names) -> components. */
export const CATEGORY_ICONS = {
  home: House,
  'building-2': Building2,
  landmark: Landmark,
  globe: Globe,
  'graduation-cap': GraduationCap,
  sparkles: Sparkles,
  newspaper: Newspaper,
  calendar: Calendar,
  'life-buoy': LifeBuoy,
  'party-popper': PartyPopper,
  briefcase: Briefcase,
  search: Search,
  megaphone: Megaphone,
  'shopping-bag': ShoppingBag,
  users: Users,
  heart: Heart,
  'map-pin': MapPin,
  utensils: Utensils,
  'book-open': BookOpen,
  trees: Trees,
  trophy: Trophy,
  store: Store,
  'hand-heart': HandHeart,
  camera: Camera,
  bus: Bus,
  tag: Tag,
};

export const ICON_NAMES = Object.keys(CATEGORY_ICONS);

const TINTS = [
  'bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-300',
  'bg-teal-50 text-teal-700 dark:bg-teal-500/15 dark:text-teal-300',
  'bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300',
  'bg-violet-50 text-violet-700 dark:bg-violet-500/15 dark:text-violet-300',
  'bg-sky-50 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300',
  'bg-rose-50 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300',
  'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300',
];

/** Renders a category icon by name in a tinted rounded square (fallback: Tag). */
export function CategoryIcon({ name, seed, size = 44, muted = false, className }) {
  const Icon = CATEGORY_ICONS[name] || Tag;
  const tint = muted ? 'bg-surface-2 text-subtle' : TINTS[hashString(seed || name || 'tag') % TINTS.length];
  return (
    <span
      className={cn('inline-flex shrink-0 items-center justify-center rounded-xl transition-colors', tint, className)}
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      <Icon size={Math.round(size * 0.45)} strokeWidth={2} />
    </span>
  );
}

/** Grid of selectable icons. */
export function IconPicker({ value, onChange, label = 'Icon' }) {
  return (
    <fieldset>
      <legend className="mb-1.5 text-sm font-semibold text-ink">{label}</legend>
      <div role="radiogroup" aria-label={label} className="grid grid-cols-6 gap-1.5 sm:grid-cols-9">
        {ICON_NAMES.map((name) => {
          const Icon = CATEGORY_ICONS[name];
          const active = value === name;
          return (
            <button
              key={name}
              type="button"
              role="radio"
              aria-checked={active}
              aria-label={name.replace(/-/g, ' ')}
              title={name.replace(/-/g, ' ')}
              onClick={() => onChange(active ? '' : name)}
              className={cn(
                'flex aspect-square min-h-10 items-center justify-center rounded-xl border transition-all',
                active
                  ? 'border-brand-400 bg-brand-50 text-brand-600 ring-4 ring-brand-500/15 dark:bg-brand-500/15 dark:text-brand-300'
                  : 'border-line bg-surface text-muted hover:border-line-strong hover:bg-surface-2 hover:text-ink'
              )}
            >
              <Icon size={18} />
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}
