import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AnimatePresence, motion } from 'framer-motion';
import { toast } from 'sonner';
import { ArrowLeft, ArrowRight, Check, Heart, Home, MapPin, Plus, Smile, Sparkles, Users } from 'lucide-react';
import { communitiesApi, qk, usersApi } from '@/api';
import { useAuth } from '@/context/AuthContext';
import { useDocumentTitle } from '@/hooks';
import { safeNext } from '@/components/auth/validation';
import { Button, EmptyState, ErrorState, Input, Logo, Textarea } from '@/components/ui';
import { ThemeToggle } from '@/layouts/MainLayout';
import { CommunityCard, CommunityCardSkeleton } from '@/components/community/CommunityCard';
import { LocationFields, cleanLocation, validateLocation } from '@/components/community/CommunityFields';
import { AvatarPicker } from '@/components/community/ImagePickers';
import { LIMITS } from '@/components/community/meta';
import { assetUrl, cn, gradientFor, initials } from '@/lib/utils';

const STEPS = [
  { key: 'home', label: "Where's home?", short: 'Hometown', icon: Home, blurb: 'Your village, town or city' },
  { key: 'about', label: 'A little about you', short: 'Profile', icon: Smile, blurb: 'Photo and a short bio' },
  { key: 'communities', label: 'Find your people', short: 'Communities', icon: Users, blurb: 'Join communities from home' },
];

const VARIANTS = {
  enter: (d) => ({ opacity: 0, x: d * 32 }),
  center: { opacity: 1, x: 0 },
  exit: (d) => ({ opacity: 0, x: d * -32 }),
};

function errorsFromServer(err) {
  const out = {};
  (err?.errors || []).forEach((e) => {
    if (!e?.field) return;
    const key = String(e.field).replace(/^(hometown|location)\./, '');
    if (!out[key]) out[key] = e.message;
  });
  return out;
}

/** Decorative floating shapes for the background. */
function Decor() {
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
      <div className="bg-mesh absolute inset-0" />
      <div className="bg-dots absolute inset-0 opacity-40 [mask-image:radial-gradient(ellipse_at_center,black,transparent_75%)]" />
      <div className="absolute -left-24 -top-24 h-80 w-80 animate-float-slow rounded-full bg-brand-400/25 blur-3xl" />
      <div className="absolute -bottom-32 -right-20 h-96 w-96 animate-float rounded-full bg-teal-400/20 blur-3xl" />
      <div className="absolute right-[12%] top-[14%] hidden h-16 w-16 rotate-12 animate-float rounded-2xl border-2 border-brand-300/50 lg:block" />
      <div className="absolute bottom-[18%] left-[6%] hidden h-10 w-10 -rotate-12 animate-float-slow rounded-xl bg-amber-300/40 lg:block" />
      <div className="absolute left-[44%] top-[8%] hidden h-4 w-4 animate-float rounded-full bg-teal-400/60 lg:block" />
      <div className="absolute bottom-[10%] right-[38%] hidden h-6 w-6 animate-float-slow rounded-full border-2 border-teal-400/50 lg:block" />
    </div>
  );
}

export default function OnboardingPage() {
  useDocumentTitle('Welcome');
  const { user, setUser } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  // The page a guest was trying to open before signing up; finishing goes there instead of /home.
  const nextPath = safeNext(params.get('next'));
  const queryClient = useQueryClient();
  const firstName = (user?.name || '').split(' ')[0] || 'friend';

  const [step, setStep] = useState(0);
  const [direction, setDirection] = useState(1);
  const [hometown, setHometown] = useState(() => ({
    village: user?.hometown?.village || '',
    city: user?.hometown?.city || '',
    district: user?.hometown?.district || '',
    state: user?.hometown?.state || '',
    country: user?.hometown?.country || 'India',
  }));
  const [currentCity, setCurrentCity] = useState(user?.currentCity || '');
  const [bio, setBio] = useState(user?.bio || '');
  const [avatar, setAvatar] = useState(null);
  const [errors, setErrors] = useState({});

  const go = (target) => {
    setDirection(target > step ? 1 : -1);
    setStep(target);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  /* Step 1: hometown */
  const saveHome = useMutation({
    mutationFn: (payload) => usersApi.updateMe(payload),
    onSuccess: (updated) => {
      if (updated) setUser(updated);
      queryClient.removeQueries({ queryKey: qk.suggested });
      go(1);
    },
    onError: (err) => {
      setErrors(errorsFromServer(err));
      toast.error(err?.message || "Couldn't save your hometown. Please try again.");
    },
  });

  const submitHome = () => {
    if (saveHome.isPending) return;
    const next = validateLocation(hometown);
    if (currentCity.trim().length > LIMITS.location) next.currentCity = `Must be at most ${LIMITS.location} characters`;
    const clean = Object.fromEntries(Object.entries(next).filter(([, v]) => v));
    setErrors(clean);
    if (Object.keys(clean).length) return;
    const payload = { hometown: cleanLocation(hometown), currentCity: currentCity.trim() };
    const saved = { hometown: cleanLocation(user?.hometown || {}), currentCity: (user?.currentCity || '').trim() };
    if (JSON.stringify(payload) === JSON.stringify(saved)) {
      go(1);
      return;
    }
    saveHome.mutate(payload);
  };

  /* Step 2: profile */
  const saveProfile = useMutation({
    mutationFn: ({ fields, file }) => usersApi.updateMe(fields, file ? { avatar: file } : undefined),
    onSuccess: (updated) => {
      if (updated) setUser(updated);
      setAvatar(null);
      go(2);
    },
    onError: (err) => {
      setErrors(errorsFromServer(err));
      toast.error(err?.message || "Couldn't save your profile. Please try again.");
    },
  });

  const submitProfile = () => {
    if (saveProfile.isPending) return;
    if (bio.trim().length > LIMITS.bio) {
      setErrors({ bio: `Bio must be at most ${LIMITS.bio} characters` });
      return;
    }
    setErrors({});
    const bioChanged = bio.trim() !== (user?.bio || '').trim();
    if (!bioChanged && !avatar) {
      go(2);
      return;
    }
    saveProfile.mutate({ fields: bioChanged ? { bio: bio.trim() } : {}, file: avatar });
  };

  /* Step 3: communities */
  const suggested = useQuery({
    queryKey: qk.suggested,
    queryFn: communitiesApi.suggested,
    enabled: step === 2,
    staleTime: 60_000,
  });
  const suggestions = suggested.data || [];
  const joinedCount = suggestions.filter((c) => c?.myMembership?.status === 'approved').length;
  const requestedCount = suggestions.filter((c) => c?.myMembership?.status === 'pending').length;
  const finishLabel =
    joinedCount || requestedCount
      ? `${nextPath ? 'Continue' : 'Go to my feed'} (${[joinedCount && `${joinedCount} joined`, requestedCount && `${requestedCount} requested`].filter(Boolean).join(', ')})`
      : 'Finish setup';
  const homeCity = (user?.hometown?.city || hometown.city || '').trim();

  /* Finish */
  const finish = useMutation({
    mutationFn: () => usersApi.updateMe({ onboarded: true }),
    onSuccess: (updated, vars) => {
      setUser(updated || { ...user, onboarded: true });
      queryClient.invalidateQueries({ queryKey: ['feed'] });
      queryClient.invalidateQueries({ queryKey: ['me'] });
      if (vars?.to && vars.to !== '/home') {
        if (vars.to === nextPath) toast.success(`Welcome to Hometown Hub, ${firstName}!`, { description: 'Picking up where you left off.' });
        navigate(vars.to, { replace: true });
      } else {
        toast.success(`Welcome to Hometown Hub, ${firstName}!`, { description: 'Your feed is ready. Go say hello.' });
        navigate('/home', { replace: true });
      }
    },
    onError: (err) => toast.error(err?.message || "Couldn't finish setup. Please try again."),
  });
  const done = (to = nextPath || '/home') => !finish.isPending && finish.mutate({ to });

  const busy = saveHome.isPending || saveProfile.isPending || finish.isPending;

  const onSubmit = (e) => {
    e.preventDefault();
    if (step === 0) submitHome();
    else if (step === 1) submitProfile();
    else done();
  };

  const progress = ((step + 1) / STEPS.length) * 100;

  return (
    <div className="relative min-h-dvh overflow-x-hidden bg-bg">
      <Decor />

      <header className="relative z-10 mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-4 sm:px-8 sm:py-6">
        <Logo to="/onboarding" size={34} />
        <div className="flex items-center gap-1.5">
          <ThemeToggle />
          <Button variant="ghost" size="sm" onClick={() => done()} disabled={busy}>
            Skip for now
          </Button>
        </div>
      </header>

      <main className="relative z-10 mx-auto grid max-w-6xl gap-8 px-4 pb-16 sm:px-8 lg:grid-cols-[minmax(0,360px)_minmax(0,1fr)] lg:gap-14 lg:pt-6">
        {/* Intro + progress */}
        <aside>
          <motion.p initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="inline-flex items-center gap-1.5 text-sm font-bold text-brand-600 dark:text-brand-400">
            <Sparkles size={16} /> Namaste, {firstName}!
          </motion.p>
          <motion.h1
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.05 }}
            className="mt-2 text-4xl font-semibold leading-[1.05] text-ink sm:text-5xl"
          >
            Let's bring you <span className="text-gradient italic">closer to home.</span>
          </motion.h1>
          <motion.p initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} className="mt-3 max-w-sm text-[15px] leading-relaxed text-muted">
            Three quick steps and your feed will be full of familiar faces, local news and festivals from home.
          </motion.p>

          {/* Mobile progress */}
          <div className="mt-6 lg:hidden">
            <div className="mb-2 flex items-center justify-between text-xs font-bold">
              <span className="text-ink">
                Step {step + 1} of {STEPS.length}: {STEPS[step].short}
              </span>
              <span className="tabular-nums text-subtle">{Math.round(progress)}%</span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-surface-3">
              <motion.div className="bg-brand-gradient h-full rounded-full" initial={false} animate={{ width: `${progress}%` }} transition={{ type: 'spring', stiffness: 140, damping: 22 }} />
            </div>
          </div>

          {/* Desktop steps */}
          <ol className="mt-10 hidden space-y-1 lg:block">
            {STEPS.map((s, i) => {
              const active = i === step;
              const complete = i < step;
              return (
                <li key={s.key} className="relative">
                  {i < STEPS.length - 1 && (
                    <span className="absolute left-[23px] top-14 h-[calc(100%-3rem)] w-0.5 overflow-hidden rounded-full bg-line-strong" aria-hidden="true">
                      <motion.span className="bg-brand-gradient block w-full" initial={false} animate={{ height: complete ? '100%' : '0%' }} transition={{ duration: 0.4 }} />
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => i < step && !busy && go(i)}
                    disabled={i >= step || busy}
                    className={cn('flex w-full items-center gap-4 rounded-2xl p-2 pr-4 text-left transition disabled:cursor-default', active && 'bg-surface/70 shadow-(--shadow-soft) backdrop-blur', i < step && 'hover:bg-surface/50')}
                    aria-current={active ? 'step' : undefined}
                  >
                    <span
                      className={cn(
                        'flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border-2 transition-colors duration-300',
                        active && 'border-transparent bg-brand-gradient text-white shadow-(--shadow-glow)',
                        complete && 'border-brand-400 bg-surface text-brand-600 dark:text-brand-400',
                        !active && !complete && 'border-line-strong bg-surface text-subtle'
                      )}
                    >
                      {complete ? <Check size={20} strokeWidth={3} /> : <s.icon size={20} />}
                    </span>
                    <span>
                      <span className={cn('block text-[15px] font-bold', active || complete ? 'text-ink' : 'text-muted')}>{s.label}</span>
                      <span className="block text-[13px] text-muted">{s.blurb}</span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>

          <div className="mt-10 hidden rounded-2xl border border-line bg-surface/70 p-5 backdrop-blur lg:block">
            <Heart size={18} className="text-rose-500" />
            <p className="mt-2 font-display text-lg leading-snug text-ink">"Found my school friends from Tenali after 15 years. This app feels like home."</p>
            <p className="mt-2 text-[13px] text-muted">Lakshmi, now in Pune</p>
          </div>
        </aside>

        {/* Step card */}
        <form onSubmit={onSubmit} noValidate className="card relative overflow-hidden p-5 shadow-(--shadow-lift) sm:p-8">
          <AnimatePresence mode="wait" custom={direction} initial={false}>
            <motion.div key={step} custom={direction} variants={VARIANTS} initial="enter" animate="center" exit="exit" transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}>
              {step === 0 && (
                <div>
                  <StepHeading icon={Home} eyebrow="Step 1" title="Where's home?" subtitle="We'll use this to suggest communities from your village, town and district." />
                  <LocationFields
                    value={hometown}
                    onChange={(loc) => {
                      setHometown(loc);
                      setErrors((e) => ({ ...e, city: undefined, state: undefined, village: undefined, district: undefined }));
                    }}
                    errors={errors}
                    showCountry={false}
                    labels={{ village: 'Village or town', city: 'Home city', district: 'District', state: 'State' }}
                  />
                  <div className="mt-6 rounded-2xl border border-line bg-surface-2/60 p-4">
                    <Input
                      label="Where do you live now?"
                      value={currentCity}
                      onChange={(e) => {
                        setCurrentCity(e.target.value);
                        if (errors.currentCity) setErrors((er) => ({ ...er, currentCity: undefined }));
                      }}
                      placeholder="e.g. Bengaluru, Dubai, London"
                      leftIcon={MapPin}
                      maxLength={LIMITS.location}
                      error={errors.currentCity}
                      autoComplete="address-level2"
                      hint="Optional. Helps people from home who live near you find you."
                    />
                  </div>
                </div>
              )}

              {step === 1 && (
                <div>
                  <StepHeading icon={Smile} eyebrow="Step 2 · Optional" title="A little about you" subtitle="A friendly face and a line or two help old friends recognise you." />
                  <div className="flex flex-col items-center gap-6 sm:flex-row sm:items-start">
                    <AvatarPicker
                      value={avatar}
                      currentUrl={assetUrl(user?.avatarUrl)}
                      onChange={setAvatar}
                      fallback={
                        <span className="flex h-full w-full items-center justify-center font-display text-4xl font-semibold text-white" style={{ backgroundImage: gradientFor(user?._id || user?.name) }}>
                          {initials(user?.name)}
                        </span>
                      }
                    />
                    <Textarea
                      className="w-full flex-1"
                      label="Short bio"
                      value={bio}
                      onChange={(e) => {
                        setBio(e.target.value);
                        if (errors.bio) setErrors((er) => ({ ...er, bio: undefined }));
                      }}
                      maxLength={LIMITS.bio}
                      rows={4}
                      error={errors.bio}
                      placeholder={`e.g. Grew up in ${hometown.city || 'Guntur'}, now a teacher in ${currentCity || 'Hyderabad'}. Always up for a cricket match.`}
                    />
                  </div>
                </div>
              )}

              {step === 2 && (
                <div>
                  <StepHeading
                    icon={Users}
                    eyebrow="Step 3"
                    title="Communities from your hometown"
                    subtitle={homeCity ? `Hand-picked for people from ${homeCity}. Join as many as you like.` : 'Join a few to fill your feed with news from home.'}
                  />
                  {suggested.isLoading ? (
                    <div className="grid gap-4 sm:grid-cols-2">
                      {Array.from({ length: 4 }, (_, i) => (
                        <CommunityCardSkeleton key={i} />
                      ))}
                    </div>
                  ) : suggested.isError ? (
                    <ErrorState error={suggested.error} onRetry={suggested.refetch} title="We couldn't load suggestions" />
                  ) : suggestions.length === 0 ? (
                    <EmptyState
                      icon={Users}
                      compact
                      title="No communities here yet"
                      description="Be the first to start one for your hometown. We'll help you set it up."
                    />
                  ) : (
                    <div className="grid gap-4 sm:grid-cols-2">
                      {suggestions.map((c, i) => (
                        <motion.div key={c._id} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(i, 8) * 0.05 }}>
                          <CommunityCard community={c} disableLink />
                        </motion.div>
                      ))}
                    </div>
                  )}
                  <div className="mt-6 flex flex-col items-start gap-3 rounded-2xl border border-dashed border-line-strong p-4 sm:flex-row sm:items-center sm:justify-between">
                    <p className="text-sm text-muted">Don't see your {homeCity ? <span className="font-semibold text-ink">{homeCity}</span> : 'hometown'} community?</p>
                    <Button
                      type="button"
                      variant="soft"
                      size="sm"
                      leftIcon={Plus}
                      disabled={busy}
                      onClick={() => done(homeCity ? `/communities/new?name=${encodeURIComponent(homeCity)}` : '/communities/new')}
                    >
                      Request a community{homeCity ? ` for ${homeCity}` : ''}
                    </Button>
                  </div>
                </div>
              )}
            </motion.div>
          </AnimatePresence>

          <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-6">
            {step > 0 ? (
              <Button type="button" variant="ghost" leftIcon={ArrowLeft} onClick={() => go(step - 1)} disabled={busy}>
                Back
              </Button>
            ) : (
              <span />
            )}
            <div className="flex items-center gap-2">
              {step === 1 && (
                <Button type="button" variant="ghost" onClick={() => go(2)} disabled={busy}>
                  Skip
                </Button>
              )}
              {step < 2 ? (
                <Button type="submit" rightIcon={ArrowRight} loading={saveHome.isPending || saveProfile.isPending} disabled={finish.isPending}>
                  Continue
                </Button>
              ) : (
                <Button type="submit" rightIcon={ArrowRight} loading={finish.isPending}>
                  {finishLabel}
                </Button>
              )}
            </div>
          </div>
        </form>
      </main>
    </div>
  );
}

function StepHeading({ icon: Icon, eyebrow, title, subtitle }) {
  return (
    <div className="mb-6 flex items-start gap-4">
      <span className="hidden h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-brand-50 text-brand-600 sm:flex dark:bg-brand-500/15 dark:text-brand-300">
        <Icon size={22} />
      </span>
      <div>
        <p className="text-xs font-bold uppercase tracking-[0.14em] text-brand-600 dark:text-brand-400">{eyebrow}</p>
        <h2 className="mt-1 text-2xl font-semibold text-ink sm:text-3xl">{title}</h2>
        <p className="mt-1 text-sm leading-relaxed text-muted">{subtitle}</p>
      </div>
    </div>
  );
}
