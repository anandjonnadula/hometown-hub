import { useId, useImperativeHandle, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useQuery } from '@tanstack/react-query';
import { Check, Globe, Hash, Lock, Plus, X } from 'lucide-react';
import { publicApi, qk } from '@/api';
import { Input, Select } from '@/components/ui';
import { cn, INDIAN_STATES } from '@/lib/utils';
import { categoryMeta, FALLBACK_CATEGORIES, LIMITS, RULE_SUGGESTIONS } from './meta';

/* ------------------------------------------------------------------ */
/* Location                                                            */
/* ------------------------------------------------------------------ */

/**
 * Village / city / district / state (+ optional country) inputs.
 * value: { village, city, district, state, country }, onChange(nextValue), errors: { city, state, ... }
 */
export function LocationFields({ value = {}, onChange, errors = {}, showCountry = true, labels = {}, autoFocus = false }) {
  const set = (key) => (e) => onChange({ ...value, [key]: e.target.value });
  const stateOptions = value.state && !INDIAN_STATES.includes(value.state) ? [value.state, ...INDIAN_STATES] : INDIAN_STATES;
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Input
        label={labels.village || 'Village or town'}
        placeholder="e.g. Nunna"
        value={value.village || ''}
        onChange={set('village')}
        maxLength={LIMITS.location}
        error={errors.village}
        autoComplete="off"
        hint="Optional"
        autoFocus={autoFocus}
      />
      <Input
        label={labels.city || 'City'}
        required
        placeholder="e.g. Vijayawada"
        value={value.city || ''}
        onChange={set('city')}
        maxLength={LIMITS.location}
        error={errors.city}
        autoComplete="address-level2"
      />
      <Input
        label={labels.district || 'District'}
        placeholder="e.g. Krishna"
        value={value.district || ''}
        onChange={set('district')}
        maxLength={LIMITS.location}
        error={errors.district}
        autoComplete="off"
        hint="Optional"
      />
      <Select
        label={labels.state || 'State'}
        required
        value={value.state || ''}
        onChange={set('state')}
        error={errors.state}
        placeholder="Choose a state"
        options={stateOptions}
        autoComplete="address-level1"
      />
      {showCountry && (
        <Input
          label="Country"
          value={value.country ?? 'India'}
          onChange={set('country')}
          maxLength={LIMITS.location}
          error={errors.country}
          autoComplete="country-name"
          className="sm:col-span-2"
        />
      )}
    </div>
  );
}

/** Client-side mirror of the server's location rules. */
export function validateLocation(loc = {}) {
  const errors = {};
  if (!String(loc.city || '').trim()) errors.city = 'City is required';
  if (!String(loc.state || '').trim()) errors.state = 'Please choose a state';
  ['village', 'city', 'district', 'state', 'country'].forEach((k) => {
    if (String(loc[k] || '').trim().length > LIMITS.location) errors[k] = `Must be at most ${LIMITS.location} characters`;
  });
  return errors;
}

export const cleanLocation = (loc = {}) => ({
  village: String(loc.village || '').trim(),
  city: String(loc.city || '').trim(),
  district: String(loc.district || '').trim(),
  state: String(loc.state || '').trim(),
  country: String(loc.country ?? 'India').trim() || 'India',
});

/* ------------------------------------------------------------------ */
/* Tags                                                                */
/* ------------------------------------------------------------------ */

/** Chip input: Enter or comma adds, Backspace on empty removes the last tag. */
export function TagsInput({ value = [], onChange, error, label = 'Tags', hint, max = LIMITS.tags }) {
  const id = useId();
  const [draft, setDraft] = useState('');
  const [localError, setLocalError] = useState('');

  /** Adds one or more raw tags at once; returns false if something was rejected. */
  const addMany = (raws) => {
    const next = [...value];
    let problem = '';
    raws.forEach((raw) => {
      const tag = String(raw || '')
        .trim()
        .replace(/^#+/, '')
        .toLowerCase();
      if (!tag || next.includes(tag)) return;
      if (tag.length > LIMITS.tag) problem = `Each tag can be at most ${LIMITS.tag} characters`;
      else if (next.length >= max) problem = `You can add up to ${max} tags`;
      else next.push(tag);
    });
    if (next.length !== value.length) onChange(next);
    setLocalError(problem);
    return !problem;
  };
  const add = (raw) => {
    if (addMany([raw])) setDraft('');
  };

  const shownError = error || localError;
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between">
        <label htmlFor={id} className="text-sm font-semibold text-ink">
          {label}
        </label>
        <span className="text-xs tabular-nums text-subtle">
          {value.length}/{max}
        </span>
      </div>
      <div
        className={cn(
          'flex min-h-12 flex-wrap items-center gap-1.5 rounded-xl border bg-surface px-2.5 py-2 transition focus-within:border-brand-400 focus-within:ring-4 focus-within:ring-brand-500/15',
          shownError ? 'border-rose-400' : 'border-line-strong hover:border-ink/25'
        )}
      >
        <AnimatePresence initial={false}>
          {value.map((tag) => (
            <motion.span
              key={tag}
              layout
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.8 }}
              className="inline-flex items-center gap-1 rounded-lg bg-brand-50 py-1 pl-2 pr-1 text-[13px] font-semibold text-brand-700 dark:bg-brand-500/15 dark:text-brand-300"
            >
              <Hash size={12} />
              {tag}
              <button
                type="button"
                onClick={() => onChange(value.filter((t) => t !== tag))}
                className="relative ml-0.5 rounded-md p-0.5 transition after:absolute after:-inset-2.5 hover:bg-brand-100 dark:hover:bg-brand-500/25"
                aria-label={`Remove tag ${tag}`}
              >
                <X size={13} />
              </button>
            </motion.span>
          ))}
        </AnimatePresence>
        <input
          id={id}
          value={draft}
          onChange={(e) => {
            const v = e.target.value;
            if (v.includes(',')) {
              const parts = v.split(',');
              const rest = parts.pop();
              addMany(parts);
              setDraft(rest);
            } else {
              setDraft(v);
              if (localError) setLocalError('');
            }
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              add(draft);
            } else if (e.key === 'Backspace' && !draft && value.length) {
              onChange(value.slice(0, -1));
            }
          }}
          onBlur={() => draft.trim() && add(draft)}
          placeholder={value.length ? 'Add another' : 'e.g. temple, cricket, jobs'}
          className="h-8 min-w-[8rem] flex-1 bg-transparent px-1 text-[15px] text-ink outline-none placeholder:text-subtle"
          autoComplete="off"
          enterKeyHint="done"
          disabled={value.length >= max}
        />
      </div>
      {shownError ? (
        <p className="text-[13px] font-medium text-rose-600 dark:text-rose-400" role="alert">
          {shownError}
        </p>
      ) : (
        <p className="text-[13px] text-muted">{hint || 'Press Enter or comma to add. Tags help people find you in search.'}</p>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Rules                                                               */
/* ------------------------------------------------------------------ */

/**
 * Editable numbered list of rules with quick-add suggestions.
 * A rule typed but not "Added" is committed on blur, and parents can commit it
 * before Continue/Save through `ref.current.commit()`, which returns the
 * resulting rules array, or null when the draft is invalid (the error is shown).
 */
export function RulesEditor({ value = [], onChange, error, ref }) {
  const id = useId();
  const [draft, setDraft] = useState('');
  const [localError, setLocalError] = useState('');
  const full = value.length >= LIMITS.rules;

  // Stable keys so editing a rule never remounts its textarea (keeps focus while typing).
  const keysRef = useRef([]);
  const seq = useRef(0);
  if (keysRef.current.length !== value.length) {
    keysRef.current = value.map((_, i) => keysRef.current[i] ?? `rule-${(seq.current += 1)}`);
  }

  /** Adds a rule; returns the new list, or null when it was rejected (and says why). */
  const add = (raw) => {
    const rule = String(raw || '').trim();
    if (!rule) return null;
    const fail = (message) => {
      setLocalError(message);
      return null;
    };
    if (rule.length > LIMITS.rule) return fail(`Each rule can be at most ${LIMITS.rule} characters`);
    if (value.some((r) => r.trim().toLowerCase() === rule.toLowerCase())) return fail('That rule is already on the list');
    if (full) return fail(`You can add up to ${LIMITS.rules} rules`);
    keysRef.current = [...keysRef.current, `rule-${(seq.current += 1)}`];
    const next = [...value, rule];
    onChange(next);
    setDraft('');
    setLocalError('');
    return next;
  };

  useImperativeHandle(ref, () => ({
    commit: () => {
      const rule = draft.trim();
      if (!rule) return value;
      // Already on the list: nothing to lose, so just clear the box.
      if (value.some((r) => r.trim().toLowerCase() === rule.toLowerCase())) {
        setDraft('');
        setLocalError('');
        return value;
      }
      return add(rule);
    },
  }));

  const removeAt = (i) => {
    keysRef.current = keysRef.current.filter((_, j) => j !== i);
    onChange(value.filter((_, j) => j !== i));
  };

  const suggestions = RULE_SUGGESTIONS.filter((s) => !value.some((r) => r.trim().toLowerCase() === s.toLowerCase()));
  const shownError = error || localError;

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <label htmlFor={id} className="text-sm font-semibold text-ink">
          Community rules
        </label>
        <span className="text-xs tabular-nums text-subtle">
          {value.length}/{LIMITS.rules}
        </span>
      </div>

      {value.length > 0 && (
        <ol className="space-y-2">
          <AnimatePresence initial={false}>
            {value.map((rule, i) => (
              <motion.li
                key={keysRef.current[i]}
                layout
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, x: 20 }}
                transition={{ duration: 0.2 }}
                className="group flex items-start gap-3 rounded-xl border border-line bg-surface-2/60 p-2.5 pl-3"
              >
                <span className="mt-1.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-brand-gradient text-xs font-bold text-white">{i + 1}</span>
                <textarea
                  value={rule}
                  rows={1}
                  maxLength={LIMITS.rule}
                  onChange={(e) => onChange(value.map((r, j) => (j === i ? e.target.value : r)))}
                  aria-label={`Rule ${i + 1}`}
                  className="field-sizing-content max-h-40 min-h-9 min-w-0 flex-1 resize-none bg-transparent py-1.5 text-[15px] leading-relaxed text-ink outline-none"
                />
                <button
                  type="button"
                  onClick={() => removeAt(i)}
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-subtle transition hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-500/10 dark:hover:text-rose-400"
                  aria-label={`Remove rule ${i + 1}`}
                >
                  <X size={16} />
                </button>
              </motion.li>
            ))}
          </AnimatePresence>
        </ol>
      )}

      {!full && (
        <div className="flex gap-2">
          <input
            id={id}
            value={draft}
            onChange={(e) => {
              setDraft(e.target.value);
              if (localError) setLocalError('');
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                add(draft);
              }
            }}
            onBlur={() => draft.trim() && add(draft)}
            maxLength={LIMITS.rule}
            placeholder={value.length ? 'Add another rule' : 'Write your first rule'}
            className={cn(
              'h-12 min-w-0 flex-1 rounded-xl border bg-surface px-3.5 text-[15px] text-ink outline-none transition placeholder:text-subtle focus:border-brand-400 focus:ring-4 focus:ring-brand-500/15',
              shownError ? 'border-rose-400' : 'border-line-strong hover:border-ink/25'
            )}
            autoComplete="off"
            enterKeyHint="done"
          />
          <button
            type="button"
            onClick={() => add(draft)}
            disabled={!draft.trim()}
            className="inline-flex h-12 shrink-0 items-center gap-1.5 rounded-xl bg-ink px-4 text-sm font-semibold text-bg transition hover:opacity-90 disabled:opacity-40"
          >
            <Plus size={17} /> Add
          </button>
        </div>
      )}
      {shownError && (
        <p className="text-[13px] font-medium text-rose-600 dark:text-rose-400" role="alert">
          {shownError}
        </p>
      )}

      {suggestions.length > 0 && !full && (
        <div>
          <p className="mb-2 text-xs font-bold uppercase tracking-wider text-subtle">Quick add</p>
          <div className="flex flex-wrap gap-2">
            {suggestions.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => add(s)}
                className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-dashed border-line-strong px-3 py-1.5 text-[13px] font-medium text-muted transition hover:border-brand-300 hover:bg-brand-50 hover:text-brand-700 dark:hover:border-brand-500/40 dark:hover:bg-brand-500/10 dark:hover:text-brand-300"
              >
                <Plus size={13} /> {s}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Privacy                                                             */
/* ------------------------------------------------------------------ */

const PRIVACY_OPTIONS = [
  {
    value: 'public',
    title: 'Public',
    icon: Globe,
    description: 'Anyone can join instantly and read posts. Best for growing fast.',
    tone: 'text-teal-600 bg-teal-50 dark:bg-teal-500/15 dark:text-teal-300',
  },
  {
    value: 'approval_required',
    title: 'Approval required',
    icon: Lock,
    description: 'Moderators approve each request. Only members can see posts.',
    tone: 'text-amber-600 bg-amber-50 dark:bg-amber-500/15 dark:text-amber-300',
  },
];

export function PrivacyPicker({ value, onChange }) {
  const name = useId();
  return (
    <fieldset>
      <legend className="mb-2 text-sm font-semibold text-ink">Who can join?</legend>
      <div className="grid gap-3 sm:grid-cols-2">
        {PRIVACY_OPTIONS.map((opt) => {
          const active = value === opt.value;
          const Icon = opt.icon;
          return (
            <label
              key={opt.value}
              className={cn(
                'relative flex cursor-pointer gap-3 rounded-2xl border-2 p-4 transition',
                'has-[:focus-visible]:ring-4 has-[:focus-visible]:ring-brand-500/20',
                active ? 'border-brand-500 bg-brand-50/60 dark:bg-brand-500/10' : 'border-line hover:border-line-strong hover:bg-surface-2'
              )}
            >
              <input type="radio" name={name} value={opt.value} checked={active} onChange={() => onChange(opt.value)} className="sr-only" />
              <span className={cn('flex h-10 w-10 shrink-0 items-center justify-center rounded-xl', opt.tone)}>
                <Icon size={19} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[15px] font-bold text-ink">{opt.title}</span>
                <span className="mt-0.5 block text-[13px] leading-relaxed text-muted">{opt.description}</span>
              </span>
              <span
                className={cn(
                  'absolute right-3 top-3 flex h-5 w-5 items-center justify-center rounded-full border-2 transition',
                  active ? 'border-brand-500 bg-brand-500 text-white' : 'border-line-strong'
                )}
                aria-hidden="true"
              >
                {active && <Check size={12} strokeWidth={3} />}
              </span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

/* ------------------------------------------------------------------ */
/* Category                                                            */
/* ------------------------------------------------------------------ */

/** Active community categories from the API, with a static fallback. */
export function useCommunityCategories() {
  const query = useQuery({
    queryKey: qk.categories('community'),
    queryFn: () => publicApi.categories('community'),
    staleTime: 10 * 60_000,
  });
  const names = (query.data || []).map((c) => c?.name).filter(Boolean);
  return { ...query, names: names.length ? names : FALLBACK_CATEGORIES, categories: query.data || [] };
}

export function CategoryPicker({ value, onChange, error }) {
  const name = useId();
  const { names, categories } = useCommunityCategories();
  const options = value && !names.includes(value) ? [...names, value] : names;
  return (
    <fieldset>
      <legend className="mb-2 text-sm font-semibold text-ink">
        Category<span className="ml-0.5 text-brand-500">*</span>
      </legend>
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
        {options.map((cat) => {
          const meta = categoryMeta(cat);
          const Icon = meta.icon;
          const active = value === cat;
          const blurb = categories.find((c) => c.name === cat)?.description || meta.description;
          return (
            <label
              key={cat}
              className={cn(
                'relative flex cursor-pointer flex-col gap-2 rounded-2xl border-2 p-3.5 transition has-[:focus-visible]:ring-4 has-[:focus-visible]:ring-brand-500/20',
                active ? 'border-brand-500 bg-brand-50/60 dark:bg-brand-500/10' : 'border-line hover:border-line-strong hover:bg-surface-2'
              )}
            >
              <input type="radio" name={name} value={cat} checked={active} onChange={() => onChange(cat)} className="sr-only" />
              <span className={cn('flex h-9 w-9 items-center justify-center rounded-xl border', meta.chip)}>
                <Icon size={18} />
              </span>
              <span className="text-sm font-bold text-ink">{cat}</span>
              {blurb && <span className="line-clamp-2 text-xs leading-snug text-muted">{blurb}</span>}
              {active && (
                <motion.span
                  layoutId={`cat-check-${name}`}
                  className="absolute right-2.5 top-2.5 flex h-5 w-5 items-center justify-center rounded-full bg-brand-500 text-white"
                >
                  <Check size={12} strokeWidth={3} />
                </motion.span>
              )}
            </label>
          );
        })}
      </div>
      {error && (
        <p className="mt-1.5 text-[13px] font-medium text-rose-600 dark:text-rose-400" role="alert">
          {error}
        </p>
      )}
    </fieldset>
  );
}
