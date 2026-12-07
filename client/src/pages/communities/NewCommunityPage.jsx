import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { AnimatePresence, motion } from 'framer-motion';
import { toast } from 'sonner';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Clock,
  Compass,
  Crown,
  Eye,
  Globe,
  Hash,
  ImagePlus,
  Lock,
  MapPin,
  PartyPopper,
  Rocket,
  ScrollText,
  Send,
  Sparkles,
  Users,
} from 'lucide-react';
import { communitiesApi, qk } from '@/api';
import { useAuth } from '@/context/AuthContext';
import { useDocumentTitle, useObjectUrls } from '@/hooks';
import { Button, Input, Textarea } from '@/components/ui';
import { CoverPicker } from '@/components/community/ImagePickers';
import { CommunityCard } from '@/components/community/CommunityCard';
import { CategoryPicker, LocationFields, PrivacyPicker, RulesEditor, TagsInput, cleanLocation, validateLocation } from '@/components/community/CommunityFields';
import { ConfettiBurst } from '@/components/community/CommunityBits';
import { LIMITS, categoryMeta, fieldErrorsFrom } from '@/components/community/meta';
import { cn, copyToClipboard, placeLabel } from '@/lib/utils';

const STEPS = [
  { key: 'basics', label: 'Basics', icon: Sparkles, title: "Let's start with the basics", subtitle: 'Give your community a name people from home will recognise instantly.' },
  { key: 'location', label: 'Location', icon: MapPin, title: 'Where is home?', subtitle: 'This helps neighbours, classmates and the diaspora find you in search.' },
  { key: 'rules', label: 'Rules', icon: ScrollText, title: 'Set the tone', subtitle: 'A few friendly rules and the right privacy keep conversations warm.' },
  { key: 'review', label: 'Review', icon: Eye, title: 'Add a cover and review', subtitle: 'One last look before you send it to the platform team.' },
];

const STEP_VARIANTS = {
  enter: (d) => ({ opacity: 0, x: d * 28 }),
  center: { opacity: 1, x: 0 },
  exit: (d) => ({ opacity: 0, x: d * -28 }),
};

const FIELD_STEP = { name: 0, category: 0, description: 0, village: 1, city: 1, district: 1, state: 1, country: 1, location: 1, rules: 2, tags: 2, privacy: 2 };

function validateStep(step, form) {
  const errors = {};
  if (step === 0) {
    const name = form.name.trim();
    const description = form.description.trim();
    if (!name) errors.name = 'Community name is required';
    else if (name.length < LIMITS.name[0]) errors.name = `Name must be at least ${LIMITS.name[0]} characters`;
    else if (name.length > LIMITS.name[1]) errors.name = `Name must be at most ${LIMITS.name[1]} characters`;
    if (!form.category) errors.category = 'Please choose a category';
    if (!description) errors.description = 'Tell people what this community is about';
    else if (description.length < LIMITS.description[0]) errors.description = `Description must be at least ${LIMITS.description[0]} characters`;
    else if (description.length > LIMITS.description[1]) errors.description = `Description must be at most ${LIMITS.description[1]} characters`;
  }
  if (step === 1) Object.assign(errors, validateLocation(form.location));
  if (step === 2 && form.rules.some((r) => r.trim().length > LIMITS.rule)) errors.rules = `Each rule can be at most ${LIMITS.rule} characters`;
  return errors;
}

/* ------------------------------------------------------------------ */
/* Step indicator                                                      */
/* ------------------------------------------------------------------ */

function StepIndicator({ step, maxReached, onJump }) {
  return (
    <nav aria-label="Progress" className="mb-8">
      <ol className="relative flex items-start justify-between">
        <div className="absolute left-5 right-5 top-5 h-1 -translate-y-1/2 rounded-full bg-surface-3" aria-hidden="true">
          <motion.div
            className="bg-brand-gradient h-full rounded-full"
            initial={false}
            animate={{ width: `${(step / (STEPS.length - 1)) * 100}%` }}
            transition={{ type: 'spring', stiffness: 160, damping: 24 }}
          />
        </div>
        {STEPS.map((s, i) => {
          const done = i < step;
          const active = i === step;
          const reachable = i <= maxReached && i !== step;
          const Icon = s.icon;
          return (
            <li key={s.key} className="relative z-10 flex flex-col items-center gap-2">
              <button
                type="button"
                onClick={() => reachable && onJump(i)}
                disabled={!reachable}
                aria-current={active ? 'step' : undefined}
                aria-label={`Step ${i + 1}: ${s.label}${done ? ' (done)' : ''}`}
                className={cn(
                  'relative flex h-10 w-10 items-center justify-center rounded-full border-2 transition-colors duration-300 disabled:cursor-default',
                  active && 'border-transparent bg-brand-gradient text-white shadow-(--shadow-glow)',
                  done && 'border-brand-500 bg-surface text-brand-600 hover:bg-brand-50 dark:text-brand-400 dark:hover:bg-brand-500/10',
                  !active && !done && 'border-line-strong bg-surface text-subtle'
                )}
              >
                {active && <motion.span layoutId="wizard-active-ring" className="absolute -inset-1.5 rounded-full border-2 border-brand-400/40" transition={{ type: 'spring', stiffness: 300, damping: 28 }} />}
                <AnimatePresence mode="wait" initial={false}>
                  <motion.span key={done ? 'done' : 'icon'} initial={{ scale: 0.4, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.4, opacity: 0 }} transition={{ duration: 0.18 }}>
                    {done ? <Check size={18} strokeWidth={3} /> : <Icon size={17} />}
                  </motion.span>
                </AnimatePresence>
              </button>
              <span className={cn('hidden text-xs font-bold sm:block', active ? 'text-ink' : done ? 'text-muted' : 'text-subtle')}>{s.label}</span>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

/* ------------------------------------------------------------------ */
/* Success                                                             */
/* ------------------------------------------------------------------ */

function SuccessScreen({ community }) {
  const live = community?.status === 'approved';
  const timeline = [
    { label: 'Request submitted', detail: 'We have everything we need.', icon: Send, state: 'done' },
    { label: 'Admin review', detail: live ? 'Approved instantly as a platform admin.' : 'Usually within 24 hours.', icon: Clock, state: live ? 'done' : 'current' },
    { label: 'You become the admin', detail: 'Manage members, rules and reports.', icon: Crown, state: live ? 'done' : 'next' },
    { label: 'Members join', detail: 'Share the link with friends from home.', icon: Users, state: live ? 'current' : 'next' },
  ];

  const shareLink = async () => {
    const okCopy = await copyToClipboard(`${window.location.origin}/c/${community.slug}`);
    if (okCopy) toast.success('Invite link copied');
    else toast.error("Couldn't copy the link");
  };

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.97 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
      className="relative mx-auto max-w-2xl overflow-hidden rounded-3xl border border-line bg-surface px-5 py-12 text-center shadow-(--shadow-lift) sm:px-10"
    >
      <div className="bg-mesh pointer-events-none absolute inset-0" aria-hidden="true" />
      <ConfettiBurst />
      <div className="relative">
        <motion.div
          initial={{ scale: 0, rotate: -30 }}
          animate={{ scale: 1, rotate: 0 }}
          transition={{ type: 'spring', stiffness: 260, damping: 16, delay: 0.1 }}
          className="bg-brand-gradient mx-auto flex h-20 w-20 items-center justify-center rounded-[28px] text-white shadow-(--shadow-glow)"
        >
          {live ? <Rocket size={36} /> : <PartyPopper size={36} />}
        </motion.div>
        <motion.h1 initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.25 }} className="mt-6 text-3xl font-semibold text-ink sm:text-4xl">
          {live ? 'Your community is live!' : 'Request submitted!'}
        </motion.h1>
        <motion.p initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.32 }} className="mx-auto mt-3 max-w-md text-[15px] leading-relaxed text-muted">
          {live ? (
            <>
              <span className="font-semibold text-ink">{community.name}</span> is open for members. You're its first admin.
            </>
          ) : (
            <>
              Thank you for bringing <span className="font-semibold text-ink">{community?.name}</span> to Hometown Hub. A platform admin will review it soon and we'll notify you.
            </>
          )}
        </motion.p>

        <ol className="mx-auto mt-10 max-w-sm space-y-0 text-left">
          {timeline.map((t, i) => (
            <motion.li key={t.label} initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.4 + i * 0.1 }} className="relative flex gap-4 pb-6 last:pb-0">
              {i < timeline.length - 1 && (
                <span className={cn('absolute left-[19px] top-10 h-[calc(100%-2.5rem)] w-0.5', t.state === 'done' ? 'bg-brand-400' : 'bg-line-strong')} aria-hidden="true" />
              )}
              <span
                className={cn(
                  'relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-2',
                  t.state === 'done' && 'border-transparent bg-brand-gradient text-white',
                  t.state === 'current' && 'border-brand-400 bg-surface text-brand-600 dark:text-brand-400',
                  t.state === 'next' && 'border-line-strong bg-surface text-subtle'
                )}
              >
                {t.state === 'current' && <span className="absolute inset-0 animate-ping rounded-full bg-brand-400/25" />}
                {t.state === 'done' ? <Check size={17} strokeWidth={3} /> : <t.icon size={17} />}
              </span>
              <div className="pt-1.5">
                <p className={cn('text-sm font-bold', t.state === 'next' ? 'text-muted' : 'text-ink')}>{t.label}</p>
                <p className="text-[13px] text-muted">{t.detail}</p>
              </div>
            </motion.li>
          ))}
        </ol>

        <div className="mt-10 flex flex-col justify-center gap-2.5 sm:flex-row">
          {live ? (
            <>
              <Button to={`/c/${community.slug}`} rightIcon={ArrowRight}>
                Open your community
              </Button>
              <Button variant="outline" onClick={shareLink}>
                Copy invite link
              </Button>
            </>
          ) : (
            <>
              <Button to="/home?tab=communities" rightIcon={ArrowRight}>
                View my requests
              </Button>
              <Button to="/explore" variant="outline" leftIcon={Compass}>
                Explore communities
              </Button>
            </>
          )}
        </div>
      </div>
    </motion.div>
  );
}

/* ------------------------------------------------------------------ */
/* Review                                                              */
/* ------------------------------------------------------------------ */

function ReviewRow({ label, children, onEdit }) {
  return (
    <div className="flex items-start justify-between gap-4 py-3">
      <div className="min-w-0">
        <dt className="text-xs font-bold uppercase tracking-wider text-subtle">{label}</dt>
        <dd className="mt-1 break-words text-sm text-ink">{children}</dd>
      </div>
      <button type="button" onClick={onEdit} className="link shrink-0 text-sm">
        Edit
      </button>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */

export default function NewCommunityPage() {
  useDocumentTitle('Request a community');
  const [params] = useSearchParams();
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const [form, setForm] = useState(() => ({
    name: (params.get('name') || '').trim().slice(0, LIMITS.name[1]),
    category: '',
    description: '',
    location: { village: '', city: '', district: '', state: '', country: 'India' },
    rules: [],
    tags: [],
    privacy: 'public',
  }));
  const [cover, setCover] = useState(null);
  const [step, setStep] = useState(0);
  const [maxReached, setMaxReached] = useState(0);
  const [direction, setDirection] = useState(1);
  const [errors, setErrors] = useState({});
  const [created, setCreated] = useState(null);
  const [coverPreview] = useObjectUrls(cover ? [cover] : []);
  // Lets Continue keep a rule that was typed but not "Added" yet.
  const rulesRef = useRef(null);

  const dirty = Boolean(form.description || form.location.city || form.rules.length || cover);

  useEffect(() => {
    if (!dirty || created) return undefined;
    const onBeforeUnload = (e) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [dirty, created]);

  const set = (key) => (value) => {
    setForm((f) => ({ ...f, [key]: value }));
    if (errors[key]) setErrors((e) => ({ ...e, [key]: undefined }));
  };

  const goTo = (target) => {
    setDirection(target > step ? 1 : -1);
    setStep(target);
    setMaxReached((m) => Math.max(m, target));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const mutation = useMutation({
    mutationFn: () => {
      const fields = {
        name: form.name.trim(),
        description: form.description.trim(),
        category: form.category,
        location: cleanLocation(form.location),
        rules: form.rules.map((r) => r.trim()).filter(Boolean),
        tags: form.tags,
        privacy: form.privacy,
      };
      return communitiesApi.create(fields, cover ? { cover } : undefined);
    },
    onSuccess: (community) => {
      setCreated(community);
      queryClient.invalidateQueries({ queryKey: ['me'] });
      queryClient.invalidateQueries({ queryKey: ['admin'] });
      if (community?.status === 'approved') {
        queryClient.invalidateQueries({ queryKey: ['communities'] });
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    onError: (err) => {
      const fieldErrors = fieldErrorsFrom(err);
      const keys = Object.keys(fieldErrors);
      if (keys.length) {
        setErrors(fieldErrors);
        const firstStep = Math.min(...keys.map((k) => FIELD_STEP[k] ?? 3));
        if (firstStep < step) goTo(firstStep);
      }
      toast.error(err?.message || "Couldn't submit your request. Please try again.");
    },
  });

  const onSubmit = (e) => {
    e.preventDefault();
    if (mutation.isPending) return;
    let checked = form;
    if (step === 2 && rulesRef.current) {
      const rules = rulesRef.current.commit();
      if (!rules) return; // The draft rule is invalid; RulesEditor shows why.
      checked = { ...form, rules };
    }
    const stepErrors = Object.fromEntries(Object.entries(validateStep(step, checked)).filter(([, v]) => v));
    if (Object.keys(stepErrors).length) {
      setErrors((prev) => ({ ...prev, ...stepErrors }));
      return;
    }
    if (step < STEPS.length - 1) {
      goTo(step + 1);
      return;
    }
    // Final step: re-check earlier steps in case something was edited after jumping back.
    for (let i = 0; i < STEPS.length - 1; i += 1) {
      const earlier = Object.fromEntries(Object.entries(validateStep(i, form)).filter(([, v]) => v));
      if (Object.keys(earlier).length) {
        setErrors((prev) => ({ ...prev, ...earlier }));
        toast.error('A few details need your attention');
        goTo(i);
        return;
      }
    }
    mutation.mutate();
  };

  const previewCommunity = useMemo(
    () => ({
      _id: 'preview',
      name: form.name.trim() || 'Your community name',
      slug: `preview-${(form.name.trim() || 'community').toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
      description: form.description.trim() || 'Your description will appear here. Tell people what makes this place special.',
      coverImageUrl: coverPreview || '',
      location: cleanLocation(form.location),
      category: form.category || 'Village',
      privacy: form.privacy,
      memberCount: 1,
      postCount: 0,
      status: 'approved',
      myMembership: { role: 'admin', status: 'approved' },
    }),
    [form, coverPreview]
  );

  if (created) return <SuccessScreen community={created} />;

  const current = STEPS[step];
  const isPlatformAdmin = user?.role === 'platform_admin';

  const stepBody = (() => {
    switch (step) {
      case 0:
        return (
          <div className="space-y-6">
            <Input
              label="Community name"
              required
              value={form.name}
              onChange={(e) => set('name')(e.target.value)}
              maxLength={LIMITS.name[1]}
              error={errors.name}
              placeholder="e.g. Nunna Village Connect"
              autoComplete="off"
              hint="Tip: include the place name so people can find it."
            />
            <CategoryPicker value={form.category} onChange={set('category')} error={errors.category} />
            <Textarea
              label="Description"
              required
              value={form.description}
              onChange={(e) => set('description')(e.target.value)}
              maxLength={LIMITS.description[1]}
              rows={5}
              error={errors.description}
              placeholder="What's this community about? Festivals, local news, jobs, alumni meetups..."
              hint={`At least ${LIMITS.description[0]} characters.`}
            />
          </div>
        );
      case 1:
        return (
          <LocationFields
            value={form.location}
            onChange={(loc) => {
              setForm((f) => ({ ...f, location: loc }));
              setErrors((e) => ({ ...e, city: undefined, state: undefined, village: undefined, district: undefined, country: undefined }));
            }}
            errors={errors}
          />
        );
      case 2:
        return (
          <div className="space-y-8">
            <RulesEditor ref={rulesRef} value={form.rules} onChange={set('rules')} error={errors.rules} />
            <TagsInput value={form.tags} onChange={set('tags')} error={errors.tags} />
            <PrivacyPicker value={form.privacy} onChange={set('privacy')} />
          </div>
        );
      default: {
        const meta = categoryMeta(form.category);
        return (
          <div className="space-y-6">
            <div>
              <p className="mb-2 text-sm font-semibold text-ink">Cover photo</p>
              <CoverPicker value={cover} onChange={setCover} />
              <p className="mt-2 text-[13px] text-muted">Optional, but communities with a cover get noticed more. JPG, PNG or WEBP up to 5 MB.</p>
            </div>
            <div className="lg:hidden">
              <p className="mb-2 text-sm font-semibold text-ink">Live preview</p>
              <CommunityCard community={previewCommunity} disableLink hideAction />
            </div>
            <dl className="divide-y divide-line rounded-2xl border border-line px-4">
              <ReviewRow label="Name" onEdit={() => goTo(0)}>
                <span className="font-semibold">{form.name.trim()}</span>
              </ReviewRow>
              <ReviewRow label="Category" onEdit={() => goTo(0)}>
                <span className="inline-flex items-center gap-1.5">
                  <meta.icon size={15} /> {form.category}
                </span>
              </ReviewRow>
              <ReviewRow label="Description" onEdit={() => goTo(0)}>
                <span className="line-clamp-3 whitespace-pre-line text-muted">{form.description.trim()}</span>
              </ReviewRow>
              <ReviewRow label="Location" onEdit={() => goTo(1)}>
                {placeLabel(cleanLocation(form.location))}
                {form.location.country ? `, ${form.location.country}` : ''}
              </ReviewRow>
              <ReviewRow label="Rules" onEdit={() => goTo(2)}>
                {form.rules.filter((r) => r.trim()).length ? (
                  <ol className="list-decimal space-y-0.5 pl-4 text-muted">
                    {form.rules
                      .filter((r) => r.trim())
                      .map((r, i) => (
                        <li key={`${i}-${r}`}>{r}</li>
                      ))}
                  </ol>
                ) : (
                  <span className="text-muted">No rules yet. You can add them later.</span>
                )}
              </ReviewRow>
              <ReviewRow label="Tags and privacy" onEdit={() => goTo(2)}>
                <span className="flex flex-wrap items-center gap-1.5">
                  <span className="inline-flex items-center gap-1 font-semibold">
                    {form.privacy === 'public' ? <Globe size={14} /> : <Lock size={14} />}
                    {form.privacy === 'public' ? 'Public' : 'Approval required'}
                  </span>
                  {form.tags.map((t) => (
                    <span key={t} className="inline-flex items-center rounded-md bg-surface-2 px-1.5 py-0.5 text-xs font-semibold text-muted">
                      <Hash size={11} />
                      {t}
                    </span>
                  ))}
                </span>
              </ReviewRow>
            </dl>
            <div className="flex gap-3 rounded-2xl border border-teal-200 bg-teal-50 p-4 dark:border-teal-500/30 dark:bg-teal-500/10">
              <Clock size={20} className="mt-0.5 shrink-0 text-teal-700 dark:text-teal-300" />
              <p className="text-sm leading-relaxed text-teal-900 dark:text-teal-100">
                {isPlatformAdmin ? (
                  <>As a platform admin, your community will go live immediately.</>
                ) : (
                  <>
                    <span className="font-bold">What happens next?</span> A platform admin reviews every new community, usually within 24 hours. Once approved you become its admin and can start inviting members.
                  </>
                )}
              </p>
            </div>
          </div>
        );
      }
    }
  })();

  return (
    <div className="mx-auto max-w-6xl">
      <header className="mb-8 text-center sm:mb-10">
        <motion.p
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-3 inline-flex items-center gap-1.5 rounded-full border border-brand-200 bg-brand-50 px-3 py-1 text-xs font-bold uppercase tracking-[0.14em] text-brand-700 dark:border-brand-500/30 dark:bg-brand-500/10 dark:text-brand-300"
        >
          <ImagePlus size={13} /> New community
        </motion.p>
        <motion.h1 initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 }} className="text-3xl font-semibold text-ink sm:text-5xl">
          Bring your <span className="text-gradient italic">hometown</span> online
        </motion.h1>
        <motion.p initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} className="mx-auto mt-3 max-w-xl text-[15px] text-muted">
          Four quick steps. You'll be the admin once it's approved.
        </motion.p>
      </header>

      <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_360px]">
        <form onSubmit={onSubmit} noValidate className="card overflow-hidden p-5 sm:p-8">
          <StepIndicator step={step} maxReached={maxReached} onJump={goTo} />
          <div className="mb-6">
            <p className="text-xs font-bold uppercase tracking-[0.14em] text-brand-600 dark:text-brand-400">
              Step {step + 1} of {STEPS.length}
            </p>
            <h2 className="mt-1 text-2xl font-semibold text-ink">{current.title}</h2>
            <p className="mt-1 text-sm text-muted">{current.subtitle}</p>
          </div>

          <AnimatePresence mode="wait" custom={direction} initial={false}>
            <motion.div
              key={step}
              custom={direction}
              variants={STEP_VARIANTS}
              initial="enter"
              animate="center"
              exit="exit"
              transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            >
              {stepBody}
            </motion.div>
          </AnimatePresence>

          <div className="mt-8 flex items-center justify-between gap-3 border-t border-line pt-6">
            {step > 0 ? (
              <Button type="button" variant="ghost" leftIcon={ArrowLeft} onClick={() => goTo(step - 1)} disabled={mutation.isPending}>
                Back
              </Button>
            ) : (
              <span />
            )}
            {step < STEPS.length - 1 ? (
              <Button type="submit" rightIcon={ArrowRight}>
                Continue
              </Button>
            ) : (
              <Button type="submit" leftIcon={isPlatformAdmin ? Rocket : Send} loading={mutation.isPending}>
                {mutation.isPending ? 'Submitting' : isPlatformAdmin ? 'Create community' : 'Submit request'}
              </Button>
            )}
          </div>
        </form>

        {/* self-stretch: the aside spans the whole row so its sticky child has room to stick */}
        <aside className="hidden self-stretch lg:block" aria-label="Live preview">
          <div className="sticky top-24 space-y-4">
            <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.14em] text-subtle">
              <Eye size={14} /> Live preview
            </p>
            <CommunityCard community={previewCommunity} disableLink hideAction />
            <div className="rounded-2xl border border-dashed border-line-strong p-4 text-[13px] leading-relaxed text-muted">
              <p className="mb-1 font-bold text-ink">Tips for a great community</p>
              <ul className="list-disc space-y-1 pl-4">
                <li>Use the name locals actually use.</li>
                <li>Mention what members can expect: news, events, help.</li>
                <li>Add 3 to 5 clear rules.</li>
              </ul>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
