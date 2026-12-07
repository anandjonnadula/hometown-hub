import { useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { AnimatePresence, motion } from 'framer-motion';
import { toast } from 'sonner';
import { Camera, Eye, House, ImagePlus, MapPin, Save, Trash2, UserPen } from 'lucide-react';
import { qk, usersApi } from '@/api';
import { useAuth } from '@/context/AuthContext';
import { useDocumentTitle, useObjectUrls } from '@/hooks';
import { useUnsavedChanges } from '@/hooks/useUnsavedChanges';
import { Button, Input, PageHeader, Select, Textarea, validateImages } from '@/components/ui';
import { fieldErrorsFrom, validateName } from '@/components/auth/validation';
import { assetUrl, cn, gradientFor, initials, INDIAN_STATES, placeLabel } from '@/lib/utils';

const ACCEPT = 'image/jpeg,image/png,image/webp,image/gif';
const HOMETOWN_KEYS = ['village', 'city', 'district', 'state', 'country'];

function toForm(u) {
  const h = u?.hometown || {};
  return {
    name: u?.name || '',
    bio: u?.bio || '',
    currentCity: u?.currentCity || '',
    village: h.village || '',
    city: h.city || '',
    district: h.district || '',
    state: h.state || '',
    country: h.country || 'India',
  };
}

function validate(form) {
  const e = {};
  const name = validateName(form.name);
  if (name) e.name = name;
  if (form.bio.trim().length > 300) e.bio = 'Bio must be at most 300 characters';
  if (form.currentCity.trim().length > 80) e.currentCity = 'Current city must be at most 80 characters';
  HOMETOWN_KEYS.forEach((k) => {
    if (form[k].trim().length > 80) e[k] = 'Must be at most 80 characters';
  });
  return e;
}

/* ------------------------------ Image pickers ------------------------------ */

function useFilePicker(onPick) {
  const ref = useRef(null);
  const input = (
    <input
      ref={ref}
      type="file"
      accept={ACCEPT}
      hidden
      onChange={(e) => {
        const [file] = validateImages(Array.from(e.target.files || []), { max: 1 });
        if (file) onPick(file);
        e.target.value = '';
      }}
    />
  );
  return [input, () => ref.current?.click()];
}

function CoverPicker({ src, seed, onPick, onRemove, disabled }) {
  const [input, open] = useFilePicker(onPick);
  return (
    <div className="relative aspect-[3/1] overflow-hidden rounded-2xl border border-line bg-surface-2">
      {src ? (
        <img src={src} alt="Cover preview" className="h-full w-full object-cover" />
      ) : (
        <button type="button" onClick={open} disabled={disabled} className="absolute inset-0 flex flex-col items-center justify-center gap-1.5 text-white" style={{ backgroundImage: gradientFor(seed) }} aria-label="Upload a cover photo">
          <ImagePlus size={26} />
          <span className="text-sm font-semibold">Add a cover photo</span>
          <span className="text-xs text-white/80">Wide images work best (3:1)</span>
        </button>
      )}
      <div className="absolute bottom-2.5 right-2.5 flex gap-2">
        <button
          type="button"
          onClick={open}
          disabled={disabled}
          className="inline-flex h-10 items-center gap-1.5 rounded-full bg-black/60 px-3.5 text-sm font-semibold text-white backdrop-blur transition hover:bg-black/75"
        >
          <Camera size={16} /> {src ? 'Change' : 'Upload'}
        </button>
        {src && (
          <button
            type="button"
            onClick={onRemove}
            disabled={disabled}
            className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-black/60 text-white backdrop-blur transition hover:bg-rose-600"
            aria-label="Remove cover photo"
          >
            <Trash2 size={16} />
          </button>
        )}
      </div>
      {input}
    </div>
  );
}

function AvatarPicker({ src, name, seed, onPick, onRemove, disabled }) {
  const [input, open] = useFilePicker(onPick);
  return (
    <div className="flex items-center gap-4">
      <div className="relative shrink-0">
        <button
          type="button"
          onClick={open}
          disabled={disabled}
          className="group relative flex h-24 w-24 items-center justify-center overflow-hidden rounded-full font-display text-3xl font-semibold text-white ring-4 ring-surface shadow-(--shadow-soft)"
          style={src ? undefined : { backgroundImage: gradientFor(seed) }}
          aria-label="Change profile photo"
        >
          {src ? <img src={src} alt="" className="h-full w-full object-cover" /> : <span aria-hidden="true">{initials(name)}</span>}
          <span className="absolute inset-0 flex items-center justify-center bg-black/0 text-white opacity-0 transition group-hover:bg-black/40 group-hover:opacity-100">
            <Camera size={22} />
          </span>
        </button>
        <span className="bg-brand-gradient pointer-events-none absolute -bottom-0.5 -right-0.5 flex h-8 w-8 items-center justify-center rounded-full text-white ring-4 ring-surface" aria-hidden="true">
          <Camera size={14} />
        </span>
      </div>
      <div className="min-w-0">
        <p className="text-sm font-semibold text-ink">Profile photo</p>
        <p className="mt-0.5 text-xs text-muted">JPG, PNG, WEBP or GIF up to 5 MB.</p>
        <div className="mt-2 flex flex-wrap gap-2">
          <Button type="button" size="sm" variant="outline" onClick={open} disabled={disabled} leftIcon={Camera}>
            {src ? 'Change' : 'Upload'}
          </Button>
          {src && (
            <Button type="button" size="sm" variant="ghost" onClick={onRemove} disabled={disabled} leftIcon={Trash2} className="text-rose-600 dark:text-rose-400">
              Remove
            </Button>
          )}
        </div>
      </div>
      {input}
    </div>
  );
}

/* ------------------------------- Live preview ------------------------------ */

function Preview({ form, avatarSrc, coverSrc, seed }) {
  // Same full form as the profile header: village, city, district and state.
  const from = placeLabel({ village: form.village.trim(), city: form.city.trim(), district: form.district.trim(), state: form.state.trim() });
  return (
    <div className="card overflow-hidden">
      <div className="relative h-24 bg-surface-2" style={coverSrc ? undefined : { backgroundImage: gradientFor(seed) }}>
        {coverSrc && <img src={coverSrc} alt="" className="h-full w-full object-cover" />}
      </div>
      <div className="px-5 pb-5">
        <div
          className="-mt-9 flex h-[72px] w-[72px] items-center justify-center overflow-hidden rounded-full font-display text-2xl font-semibold text-white ring-4 ring-surface"
          style={avatarSrc ? undefined : { backgroundImage: gradientFor(seed) }}
        >
          {avatarSrc ? <img src={avatarSrc} alt="" className="h-full w-full object-cover" /> : initials(form.name)}
        </div>
        <p className="mt-3 truncate font-display text-xl font-semibold text-ink">{form.name.trim() || 'Your name'}</p>
        <div className="mt-1.5 space-y-1 text-[13px] text-muted">
          {from && (
            <p className="flex items-start gap-1.5">
              <House size={13} className="mt-[3px] shrink-0 text-brand-500" /> <span className="min-w-0">From {from}</span>
            </p>
          )}
          {form.currentCity.trim() && (
            <p className="flex items-center gap-1.5 truncate">
              <MapPin size={13} className="shrink-0 text-teal-600 dark:text-teal-400" /> Lives in {form.currentCity.trim()}
            </p>
          )}
        </div>
        <p className={cn('mt-3 line-clamp-4 whitespace-pre-line text-[13.5px] leading-relaxed', form.bio.trim() ? 'text-ink/90' : 'italic text-subtle')}>
          {form.bio.trim() || 'Your bio will appear here.'}
        </p>
      </div>
    </div>
  );
}

/* ---------------------------------- Page ----------------------------------- */

function FormSection({ title, description, children }) {
  return (
    <section className="card p-5 sm:p-6">
      <h2 className="font-sans text-base font-bold tracking-normal text-ink">{title}</h2>
      {description && <p className="mt-0.5 text-sm text-muted">{description}</p>}
      <div className="mt-5">{children}</div>
    </section>
  );
}

export default function EditProfilePage() {
  useDocumentTitle('Edit profile');
  const { user, setUser } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const initial = useMemo(() => toForm(user), [user]);
  const [form, setForm] = useState(() => toForm(user));
  const [errors, setErrors] = useState({});
  const [avatarFile, setAvatarFile] = useState(null);
  const [coverFile, setCoverFile] = useState(null);
  const [removeAvatar, setRemoveAvatar] = useState(false);
  const [removeCover, setRemoveCover] = useState(false);
  // Object URLs for the picked files (null entries pass through untouched).
  const [avatarPreview, coverPreview] = useObjectUrls([avatarFile, coverFile]);

  const avatarSrc = avatarFile ? avatarPreview : removeAvatar ? '' : assetUrl(user?.avatarUrl);
  const coverSrc = coverFile ? coverPreview : removeCover ? '' : assetUrl(user?.coverUrl);

  const dirty =
    Boolean(avatarFile || coverFile || removeAvatar || removeCover) ||
    Object.keys(initial).some((k) => String(form[k]).trim() !== String(initial[k]).trim());

  const mutation = useMutation({
    mutationFn: ({ fields, files }) => usersApi.updateMe(fields, files),
    onSuccess: (updated) => {
      setUser(updated);
      queryClient.invalidateQueries({ queryKey: qk.user(updated._id) });
      queryClient.invalidateQueries({ queryKey: ['feed'] });
      queryClient.invalidateQueries({ queryKey: ['community'] });
      toast.success('Profile updated', { description: 'Looking good! Your changes are live.' });
      allowNext();
      navigate(`/u/${updated._id}`);
    },
    onError: (err) => {
      const fields = fieldErrorsFrom(err);
      const mapped = {};
      Object.entries(fields).forEach(([k, v]) => {
        mapped[k.startsWith('hometown.') ? k.slice('hometown.'.length) : k] = v;
      });
      if (Object.keys(mapped).length) setErrors(mapped);
      toast.error(err.message || "Couldn't save your profile");
    },
  });
  const saving = mutation.isPending;

  // Warn before leaving with unsaved edits: in-app links ask in a dialog, closing the tab asks the browser.
  const { prompt: leavePrompt, allowNext } = useUnsavedChanges(dirty && !saving);

  if (!user) return null;

  const set = (key) => (e) => {
    const value = e.target.value;
    setForm((f) => ({ ...f, [key]: value }));
    if (errors[key]) setErrors((x) => ({ ...x, [key]: '' }));
  };

  const onSubmit = (e) => {
    e.preventDefault();
    if (saving) return;
    const v = validate(form);
    setErrors(v);
    if (Object.keys(v).length) {
      toast.error('Please fix the highlighted fields');
      document.getElementById(`profile-${Object.keys(v)[0]}`)?.focus();
      return;
    }
    if (!dirty) {
      navigate(`/u/${user._id}`);
      return;
    }
    const fields = {
      name: form.name.trim(),
      bio: form.bio.trim(),
      currentCity: form.currentCity.trim(),
      hometown: Object.fromEntries(HOMETOWN_KEYS.map((k) => [k, form[k].trim()])),
    };
    if (removeAvatar && !avatarFile) fields.removeAvatar = true;
    if (removeCover && !coverFile) fields.removeCover = true;
    mutation.mutate({ fields, files: { avatar: avatarFile || undefined, cover: coverFile || undefined } });
  };

  // With unsaved edits the leave guard asks "Discard changes?" first.
  const onCancel = () => navigate(`/u/${user._id}`);

  const stateOptions = form.state && !INDIAN_STATES.includes(form.state) ? [form.state, ...INDIAN_STATES] : INDIAN_STATES;

  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader eyebrow="Your profile" icon={UserPen} title="Edit profile" description="Help people from home recognise you. Your hometown details power community suggestions." />

      <form onSubmit={onSubmit} noValidate className="mt-8 grid gap-6 lg:grid-cols-[minmax(0,1fr)_300px] lg:gap-8">
        <div className="min-w-0 space-y-6">
          <FormSection title="Photos" description="A friendly face and a cover photo of home make your profile feel personal.">
            <div className="space-y-5">
              <CoverPicker
                src={coverSrc}
                seed={user._id}
                disabled={saving}
                onPick={(file) => {
                  setCoverFile(file);
                  setRemoveCover(false);
                }}
                onRemove={() => {
                  if (coverFile) setCoverFile(null);
                  else setRemoveCover(true);
                }}
              />
              <AvatarPicker
                src={avatarSrc}
                name={form.name || user.name}
                seed={user._id}
                disabled={saving}
                onPick={(file) => {
                  setAvatarFile(file);
                  setRemoveAvatar(false);
                }}
                onRemove={() => {
                  if (avatarFile) setAvatarFile(null);
                  else setRemoveAvatar(true);
                }}
              />
            </div>
          </FormSection>

          <FormSection title="About you">
            <div className="space-y-5">
              <Input
                id="profile-name"
                label="Full name"
                required
                name="name"
                autoComplete="name"
                value={form.name}
                onChange={set('name')}
                error={errors.name}
                maxLength={60}
              />
              <Textarea
                id="profile-bio"
                label="Bio"
                name="bio"
                rows={4}
                maxLength={300}
                placeholder="What do you do, and what do you miss most about home?"
                value={form.bio}
                onChange={set('bio')}
                error={errors.bio}
              />
              <Input
                id="profile-currentCity"
                label="Current city"
                name="currentCity"
                autoComplete="address-level2"
                leftIcon={MapPin}
                placeholder="e.g. Bengaluru"
                value={form.currentCity}
                onChange={set('currentCity')}
                error={errors.currentCity}
                maxLength={80}
              />
            </div>
          </FormSection>

          <FormSection title="Your hometown" description="Where your roots are. We use this to suggest communities you might love.">
            <div className="grid gap-5 sm:grid-cols-2">
              <Input id="profile-village" label="Village or locality" name="village" placeholder="e.g. Nunna" value={form.village} onChange={set('village')} error={errors.village} maxLength={80} />
              <Input id="profile-city" label="Town or city" name="city" placeholder="e.g. Guntur" value={form.city} onChange={set('city')} error={errors.city} maxLength={80} />
              <Input id="profile-district" label="District" name="district" placeholder="e.g. Krishna" value={form.district} onChange={set('district')} error={errors.district} maxLength={80} />
              <Select id="profile-state" label="State" name="state" placeholder="Select a state" options={stateOptions} value={form.state} onChange={set('state')} error={errors.state} />
              <Input
                id="profile-country"
                label="Country"
                name="country"
                autoComplete="country-name"
                value={form.country}
                onChange={set('country')}
                error={errors.country}
                maxLength={80}
                className="sm:col-span-2"
              />
            </div>
          </FormSection>

          {/* Sticky save bar: sits above the mobile bottom nav, rests in place at the end of the form */}
          <div className="sticky bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-20 lg:bottom-4">
            <div className="glass flex items-center gap-3 rounded-2xl border border-line p-3 shadow-(--shadow-lift)">
              <AnimatePresence initial={false}>
                {dirty && (
                  <motion.span
                    initial={{ opacity: 0, x: -6 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -6 }}
                    className="hidden items-center gap-2 pl-2 text-sm font-semibold text-muted min-[440px]:flex"
                  >
                    <span className="h-2 w-2 rounded-full bg-amber-500" /> Unsaved changes
                  </motion.span>
                )}
              </AnimatePresence>
              <div className="ml-auto flex w-full gap-2 min-[440px]:w-auto">
                <Button type="button" variant="ghost" onClick={onCancel} disabled={saving} className="flex-1 min-[440px]:flex-none">
                  Cancel
                </Button>
                <Button type="submit" loading={saving} leftIcon={Save} className="flex-1 min-[440px]:flex-none">
                  {saving ? 'Saving' : 'Save changes'}
                </Button>
              </div>
            </div>
          </div>
        </div>

        <aside className="hidden lg:block">
          <div className="sticky top-24 space-y-3">
            <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.14em] text-subtle">
              <Eye size={13} /> Live preview
            </p>
            <Preview form={form} avatarSrc={avatarSrc} coverSrc={coverSrc} seed={user._id} />
          </div>
        </aside>
      </form>
      {leavePrompt}
    </div>
  );
}
