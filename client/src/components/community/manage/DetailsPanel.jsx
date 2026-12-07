import { useMemo, useRef, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { AnimatePresence, motion } from 'framer-motion';
import { toast } from 'sonner';
import { ImagePlus, MapPin, RotateCcw, Save, ScrollText, Settings2, Tag } from 'lucide-react';
import { communitiesApi, qk } from '@/api';
import { Button, Input, Textarea } from '@/components/ui';
import { useUnsavedChanges } from '@/hooks/useUnsavedChanges';
import { CoverPicker } from '../ImagePickers';
import { assetUrl } from '@/lib/utils';
import { CategoryPicker, LocationFields, PrivacyPicker, RulesEditor, TagsInput, cleanLocation, validateLocation } from '../CommunityFields';
import { LIMITS, fieldErrorsFrom } from '../meta';

function formFrom(c) {
  return {
    name: c.name || '',
    description: c.description || '',
    category: c.category || '',
    location: cleanLocation(c.location || {}),
    rules: [...(c.rules || [])],
    tags: [...(c.tags || [])],
    privacy: c.privacy || 'public',
  };
}

function normalize(form) {
  return {
    name: form.name.trim(),
    description: form.description.trim(),
    category: form.category,
    location: cleanLocation(form.location),
    rules: form.rules.map((r) => r.trim()).filter(Boolean),
    tags: form.tags,
    privacy: form.privacy,
  };
}

function validate(form) {
  const errors = {};
  const name = form.name.trim();
  const description = form.description.trim();
  if (name.length < LIMITS.name[0]) errors.name = `Name must be at least ${LIMITS.name[0]} characters`;
  else if (name.length > LIMITS.name[1]) errors.name = `Name must be at most ${LIMITS.name[1]} characters`;
  if (description.length < LIMITS.description[0]) errors.description = `Description must be at least ${LIMITS.description[0]} characters`;
  else if (description.length > LIMITS.description[1]) errors.description = `Description must be at most ${LIMITS.description[1]} characters`;
  if (!form.category) errors.category = 'Please choose a category';
  if (form.rules.some((r) => r.trim().length > LIMITS.rule)) errors.rules = `Each rule can be at most ${LIMITS.rule} characters`;
  return { ...errors, ...validateLocation(form.location) };
}

function Block({ icon: Icon, title, description, children }) {
  return (
    <section className="card p-5 sm:p-6">
      <div className="mb-5 flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-surface-2 text-brand-600 dark:text-brand-400">
          <Icon size={19} />
        </span>
        <div>
          <h2 className="font-sans text-base font-bold tracking-normal text-ink">{title}</h2>
          {description && <p className="mt-0.5 text-sm text-muted">{description}</p>}
        </div>
      </div>
      {children}
    </section>
  );
}

export function DetailsPanel({ community }) {
  const queryClient = useQueryClient();
  const [initial, setInitial] = useState(() => formFrom(community));
  const [form, setForm] = useState(initial);
  const [cover, setCover] = useState(null);
  const [removeCover, setRemoveCover] = useState(false);
  const [errors, setErrors] = useState({});
  // Lets Save keep a rule that was typed but not "Added" yet.
  const rulesRef = useRef(null);

  const dirty = useMemo(
    () => Boolean(cover) || removeCover || JSON.stringify(normalize(form)) !== JSON.stringify(normalize(initial)),
    [form, initial, cover, removeCover]
  );

  const set = (key) => (value) => {
    setForm((f) => ({ ...f, [key]: value }));
    if (errors[key]) setErrors((e) => ({ ...e, [key]: undefined }));
  };

  const mutation = useMutation({
    mutationFn: ({ fields, file }) => communitiesApi.update(community._id, fields, file ? { cover: file } : undefined),
    onSuccess: (updated) => {
      queryClient.setQueryData(qk.community(community.slug), (d) =>
        d?.community ? { ...d, community: { ...d.community, ...updated, createdBy: d.community.createdBy } } : d
      );
      const next = formFrom({ ...community, ...updated });
      setInitial(next);
      setForm(next);
      setCover(null);
      setRemoveCover(false);
      setErrors({});
      toast.success('Community updated', { description: 'Members will see the changes right away.' });
      queryClient.invalidateQueries({ queryKey: qk.community(community.slug) });
      queryClient.invalidateQueries({ queryKey: ['communities'] });
      queryClient.invalidateQueries({ queryKey: ['me'] });
      queryClient.invalidateQueries({ queryKey: ['feed'] });
      queryClient.invalidateQueries({ queryKey: ['community', community._id] });
    },
    onError: (err) => {
      const fieldErrors = fieldErrorsFrom(err);
      if (Object.keys(fieldErrors).length) setErrors(fieldErrors);
      toast.error(err?.message || "Couldn't save your changes. Please try again.");
    },
  });

  // Switching tabs (?tab=) or leaving the page with unsaved edits asks "Discard changes?" first.
  const { prompt: leavePrompt } = useUnsavedChanges(dirty && !mutation.isPending);

  const submit = (e) => {
    e.preventDefault();
    if (mutation.isPending) return;
    let current = form;
    const rules = rulesRef.current ? rulesRef.current.commit() : form.rules;
    if (!rules) return; // The draft rule is invalid; RulesEditor shows why.
    if (rules !== form.rules) current = { ...form, rules };
    const stillDirty = Boolean(cover) || removeCover || JSON.stringify(normalize(current)) !== JSON.stringify(normalize(initial));
    if (!stillDirty) return;
    const nextErrors = validate(current);
    const clean = Object.fromEntries(Object.entries(nextErrors).filter(([, v]) => v));
    setErrors(clean);
    if (Object.keys(clean).length) {
      toast.error('Please fix the highlighted fields');
      return;
    }
    const fields = normalize(current);
    if (removeCover && !cover) fields.removeCover = true;
    mutation.mutate({ fields, file: cover });
  };

  const reset = () => {
    setForm(initial);
    setCover(null);
    setRemoveCover(false);
    setErrors({});
  };

  const currentCover = removeCover ? '' : assetUrl(community.coverImageUrl);

  return (
    <form onSubmit={submit} noValidate className="space-y-5">
      <Block icon={ImagePlus} title="Cover photo" description="A wide photo of your town, temple, river or a festival works best. JPG, PNG or WEBP up to 5 MB.">
        <CoverPicker
          value={cover}
          currentUrl={currentCover}
          onChange={(file) => {
            setCover(file);
            if (file) setRemoveCover(false);
          }}
          onRemove={community.coverImageUrl ? () => setRemoveCover(true) : undefined}
        />
        {removeCover && !cover && (
          <p className="mt-2 text-[13px] text-muted">
            The cover will be removed when you save.{' '}
            <button type="button" className="link" onClick={() => setRemoveCover(false)}>
              Undo
            </button>
          </p>
        )}
      </Block>

      <Block icon={Settings2} title="Basics" description="How your community appears across Hometown Hub.">
        <div className="space-y-5">
          <Input
            label="Community name"
            required
            value={form.name}
            onChange={(e) => set('name')(e.target.value)}
            maxLength={LIMITS.name[1]}
            error={errors.name}
            autoComplete="off"
            hint="Changing the name keeps the same link."
          />
          <Textarea
            label="Description"
            required
            value={form.description}
            onChange={(e) => set('description')(e.target.value)}
            maxLength={LIMITS.description[1]}
            rows={5}
            error={errors.description}
          />
          <CategoryPicker value={form.category} onChange={set('category')} error={errors.category} />
        </div>
      </Block>

      <Block icon={MapPin} title="Location" description="Helps people from the same place find you.">
        <LocationFields
          value={form.location}
          onChange={(loc) => {
            setForm((f) => ({ ...f, location: loc }));
            setErrors((e) => ({ ...e, city: undefined, state: undefined, village: undefined, district: undefined, country: undefined }));
          }}
          errors={errors}
        />
      </Block>

      <Block icon={ScrollText} title="Rules and privacy" description="Clear rules make moderation easier and newcomers feel welcome.">
        <div className="space-y-6">
          <RulesEditor ref={rulesRef} value={form.rules} onChange={set('rules')} error={errors.rules} />
          <PrivacyPicker value={form.privacy} onChange={set('privacy')} />
        </div>
      </Block>

      <Block icon={Tag} title="Tags" description="Up to 10 keywords people might search for.">
        <TagsInput value={form.tags} onChange={set('tags')} error={errors.tags} />
      </Block>

      <AnimatePresence>
        {dirty && (
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 24 }}
            transition={{ type: 'spring', stiffness: 380, damping: 30 }}
            className="sticky bottom-[calc(5rem+env(safe-area-inset-bottom))] z-20 lg:bottom-5"
          >
            <div className="glass flex flex-col gap-3 rounded-2xl border border-line-strong p-3 shadow-(--shadow-lift) sm:flex-row sm:items-center sm:justify-between sm:pl-5">
              <p className="text-sm font-semibold text-ink">You have unsaved changes</p>
              <div className="flex gap-2">
                <Button type="button" variant="ghost" leftIcon={RotateCcw} onClick={reset} disabled={mutation.isPending} className="flex-1 sm:flex-none">
                  Discard
                </Button>
                <Button type="submit" leftIcon={Save} loading={mutation.isPending} className="flex-1 sm:flex-none">
                  Save changes
                </Button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      {leavePrompt}
    </form>
  );
}
