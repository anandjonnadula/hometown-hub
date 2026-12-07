import { useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useMutation } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { toast } from 'sonner';
import { Bell, Check, ChevronRight, KeyRound, LogOut, Mail, Monitor, Moon, Palette, Settings, ShieldCheck, Sun, UserPen, UserRound } from 'lucide-react';
import { authApi } from '@/api';
import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/context/ThemeContext';
import { useDocumentTitle } from '@/hooks';
import { Avatar, Badge, Button, ConfirmDialog, Input, PageHeader } from '@/components/ui';
import { NOTIFICATION_META, NotificationIcon } from '@/components/layout/NotificationIcon';
import { FormBanner } from '@/components/auth/FormBanner';
import { PasswordStrength } from '@/components/auth/PasswordStrength';
import { fieldErrorsFrom, validatePassword } from '@/components/auth/validation';
import { cn } from '@/lib/utils';

const SECTIONS = [
  { id: 'appearance', label: 'Appearance', icon: Palette },
  { id: 'account', label: 'Account', icon: UserRound },
  { id: 'security', label: 'Password', icon: KeyRound },
  { id: 'notifications', label: 'Notifications', icon: Bell },
  { id: 'session', label: 'Session', icon: LogOut },
];

function Card({ id, title, description, icon: Icon, children, tone }) {
  return (
    <motion.section
      id={id}
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4 }}
      className={cn('card scroll-mt-24 p-5 sm:p-6', tone === 'danger' && 'border-rose-200 dark:border-rose-500/30')}
    >
      <div className="flex items-start gap-3">
        <span
          className={cn(
            'flex h-10 w-10 shrink-0 items-center justify-center rounded-xl',
            tone === 'danger' ? 'bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-300' : 'bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-300'
          )}
        >
          <Icon size={19} />
        </span>
        <div className="min-w-0">
          <h2 className="font-sans text-[17px] font-bold tracking-normal text-ink">{title}</h2>
          {description && <p className="mt-0.5 text-sm text-muted">{description}</p>}
        </div>
      </div>
      <div className="mt-5">{children}</div>
    </motion.section>
  );
}

/* -------------------------------- Appearance ------------------------------- */

function MiniWindow({ dark }) {
  const c = dark
    ? { bg: '#0e0c0b', surface: '#171412', line: '#2c2723', text: '#f6efe8' }
    : { bg: '#fbf8f4', surface: '#ffffff', line: '#ece5dc', text: '#1f1712' };
  return (
    <div className="h-full w-full p-2" style={{ background: c.bg }}>
      <div className="mb-1.5 flex items-center gap-1">
        <span className="h-1.5 w-1.5 rounded-full bg-rose-400" />
        <span className="h-1.5 w-1.5 rounded-full bg-amber-400" />
        <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
      </div>
      <div className="rounded-md p-1.5" style={{ background: c.surface, border: `1px solid ${c.line}` }}>
        <div className="flex items-center gap-1">
          <span className="h-3 w-3 rounded-full bg-linear-to-br from-brand-400 to-brand-600" />
          <span className="h-1.5 w-8 rounded" style={{ background: c.text, opacity: 0.7 }} />
        </div>
        <span className="mt-1.5 block h-1.5 w-full rounded" style={{ background: c.line }} />
        <span className="mt-1 block h-1.5 w-2/3 rounded" style={{ background: c.line }} />
        <span className="mt-1.5 block h-2.5 w-10 rounded bg-brand-500" />
      </div>
    </div>
  );
}

const THEMES = [
  { value: 'light', label: 'Light', icon: Sun, hint: 'Warm paper tones' },
  { value: 'dark', label: 'Dark', icon: Moon, hint: 'Easy on the eyes' },
  { value: 'system', label: 'System', icon: Monitor, hint: 'Match your device' },
];

function AppearanceSection() {
  const { theme, resolved, setTheme } = useTheme();
  return (
    <Card id="appearance" icon={Palette} title="Appearance" description="Choose how Hometown Hub looks on this device.">
      <div role="radiogroup" aria-label="Theme" className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-3">
        {THEMES.map((t) => {
          const active = theme === t.value;
          return (
            <label
              key={t.value}
              className={cn(
                'group relative cursor-pointer rounded-2xl border-2 p-2 transition-all focus-within:ring-4 focus-within:ring-brand-500/20',
                active ? 'border-brand-500 bg-brand-50/50 dark:bg-brand-500/10' : 'border-line hover:border-line-strong hover:bg-surface-2/60'
              )}
            >
              <input type="radio" name="theme" value={t.value} checked={active} onChange={() => setTheme(t.value)} className="sr-only" />
              <div className="relative aspect-[16/10] overflow-hidden rounded-xl border border-line">
                {t.value === 'system' ? (
                  <div className="absolute inset-0 grid grid-cols-2">
                    <MiniWindow />
                    <MiniWindow dark />
                  </div>
                ) : (
                  <MiniWindow dark={t.value === 'dark'} />
                )}
              </div>
              <div className="flex items-center gap-2 px-1.5 pb-1 pt-2.5">
                <t.icon size={16} className={active ? 'text-brand-600 dark:text-brand-400' : 'text-muted'} />
                <span className="flex-1">
                  <span className="block text-sm font-bold text-ink">{t.label}</span>
                  <span className="block text-[11.5px] text-muted">{t.value === 'system' && active ? `Currently ${resolved}` : t.hint}</span>
                </span>
                <span
                  className={cn(
                    'flex h-5 w-5 items-center justify-center rounded-full border-2 transition',
                    active ? 'border-brand-500 bg-brand-500 text-white' : 'border-line-strong'
                  )}
                >
                  {active && (
                    <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 500, damping: 20 }} className="flex">
                      <Check size={12} strokeWidth={3.5} />
                    </motion.span>
                  )}
                </span>
              </div>
            </label>
          );
        })}
      </div>
    </Card>
  );
}

/* ---------------------------------- Account -------------------------------- */

function AccountSection({ user }) {
  return (
    <Card id="account" icon={UserRound} title="Account" description="Your sign-in details and public profile.">
      <div className="flex flex-col gap-4 rounded-2xl border border-line bg-surface-2/50 p-4 sm:flex-row sm:items-center">
        <Avatar user={user} size="lg" />
        <div className="min-w-0 flex-1">
          <p className="flex flex-wrap items-center gap-2 truncate text-[15px] font-bold text-ink">
            {user.name}
            {user.role === 'platform_admin' && (
              <Badge tone="violet" icon={ShieldCheck} size="xs">
                Platform admin
              </Badge>
            )}
          </p>
          <p className="truncate text-sm text-muted">{user.email}</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" to={`/u/${user._id}`}>
            View profile
          </Button>
          <Button variant="soft" size="sm" to="/profile/edit" leftIcon={UserPen}>
            Edit
          </Button>
        </div>
      </div>
      <Input
        className="mt-5"
        label="Email address"
        leftIcon={Mail}
        value={user.email || ''}
        readOnly
        aria-readonly="true"
        inputClassName="bg-surface-2 text-muted"
        hint="Your email is used to sign in and is never shown to other members."
      />
    </Card>
  );
}

/* --------------------------------- Password -------------------------------- */

const EMPTY_PW = { currentPassword: '', newPassword: '', confirm: '' };

function PasswordSection() {
  const { user } = useAuth();
  const [form, setForm] = useState(EMPTY_PW);
  const [errors, setErrors] = useState({});
  const [banner, setBanner] = useState('');
  const currentRef = useRef(null);

  const mutation = useMutation({
    mutationFn: authApi.changePassword,
    onSuccess: () => {
      setForm(EMPTY_PW);
      setErrors({});
      setBanner('');
      toast.success('Password updated', { description: 'Use your new password next time you log in.' });
    },
    onError: (err) => {
      const fields = fieldErrorsFrom(err);
      if (Object.keys(fields).length) {
        setErrors(fields);
        if (fields.currentPassword) currentRef.current?.focus();
      } else {
        setBanner(err.status === 429 ? 'Too many attempts. Please wait a few minutes and try again.' : err.message);
      }
      toast.error(err.message || "Couldn't update your password");
    },
  });

  const set = (key) => (e) => {
    const value = e.target.value;
    setForm((f) => ({ ...f, [key]: value }));
    if (errors[key]) setErrors((x) => ({ ...x, [key]: '' }));
  };

  const onSubmit = (e) => {
    e.preventDefault();
    if (mutation.isPending) return;
    const v = {};
    if (!form.currentPassword) v.currentPassword = 'Please enter your current password';
    const pw = validatePassword(form.newPassword);
    if (pw) v.newPassword = pw;
    else if (form.newPassword === form.currentPassword) v.newPassword = 'Choose a password different from your current one';
    if (!form.confirm) v.confirm = 'Please confirm your new password';
    else if (form.confirm !== form.newPassword) v.confirm = "Passwords don't match";
    setErrors(v);
    setBanner('');
    if (Object.keys(v).length) return;
    mutation.mutate({ currentPassword: form.currentPassword, newPassword: form.newPassword });
  };

  return (
    <Card id="security" icon={KeyRound} title="Change password" description="Use at least 8 characters with a mix of letters and numbers.">
      <form onSubmit={onSubmit} noValidate className="space-y-4">
        <FormBanner message={banner} />
        {/* Lets password managers associate the new password with this account. */}
        <input type="email" name="username" autoComplete="username" value={user?.email || ''} readOnly hidden />
        <Input
          ref={currentRef}
          label="Current password"
          type="password"
          name="current-password"
          autoComplete="current-password"
          value={form.currentPassword}
          onChange={set('currentPassword')}
          error={errors.currentPassword}
          maxLength={200}
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            label="New password"
            type="password"
            name="new-password"
            autoComplete="new-password"
            value={form.newPassword}
            onChange={set('newPassword')}
            error={errors.newPassword}
            maxLength={72}
          />
          <Input
            label="Confirm new password"
            type="password"
            name="confirm-password"
            autoComplete="new-password"
            value={form.confirm}
            onChange={set('confirm')}
            error={errors.confirm}
            maxLength={72}
          />
        </div>
        <PasswordStrength value={form.newPassword} />
        <div className="flex justify-end pt-1">
          <Button type="submit" loading={mutation.isPending} leftIcon={KeyRound}>
            {mutation.isPending ? 'Updating' : 'Update password'}
          </Button>
        </div>
      </form>
    </Card>
  );
}

/* ------------------------------- Notifications ----------------------------- */

const NOTIFY_ROWS = [
  { type: 'like', text: 'Someone likes your post' },
  { type: 'comment', text: 'Someone comments on your post' },
  { type: 'join_approved', text: 'Your join request is approved or declined' },
  { type: 'announcement', text: 'A community you are in posts an announcement' },
  { type: 'new_event', text: 'A new event is scheduled in your communities' },
  { type: 'join_request', text: 'Someone asks to join a community you manage' },
  { type: 'role_changed', text: 'Your role in a community changes' },
  { type: 'report_resolved', text: 'A report you filed is reviewed' },
].filter((r) => NOTIFICATION_META[r.type]);

function NotificationsSection() {
  return (
    <Card id="notifications" icon={Bell} title="Notifications" description="In-app notifications keep you in the loop. Here is what we tell you about.">
      <ul className="grid gap-2 sm:grid-cols-2">
        {NOTIFY_ROWS.map((r) => (
          <li key={r.type} className="flex items-center gap-3 rounded-xl border border-line bg-surface-2/40 px-3 py-2.5">
            <NotificationIcon type={r.type} className="h-8 w-8" />
            <span className="text-sm text-ink">{r.text}</span>
          </li>
        ))}
      </ul>
      <Link to="/notifications" className="mt-4 inline-flex min-h-10 items-center gap-1 text-sm font-semibold text-brand-600 hover:underline dark:text-brand-400">
        Open your notifications <ChevronRight size={16} />
      </Link>
    </Card>
  );
}

/* ---------------------------------- Session -------------------------------- */

function SessionSection() {
  const { logout } = useAuth();
  const navigate = useNavigate();
  const [confirm, setConfirm] = useState(false);
  const [loading, setLoading] = useState(false);

  const doLogout = async () => {
    if (loading) return;
    setLoading(true);
    try {
      await logout();
      toast.success('You have been logged out. See you soon!');
    } catch {
      toast.success('You have been logged out on this device.');
    } finally {
      navigate('/', { replace: true });
    }
  };

  return (
    <Card id="session" icon={LogOut} title="Danger zone" tone="danger" description="Sign out of Hometown Hub on this device.">
      <div className="flex flex-col gap-3 rounded-2xl border border-rose-200 bg-rose-50/60 p-4 sm:flex-row sm:items-center sm:justify-between dark:border-rose-500/25 dark:bg-rose-500/5">
        <div>
          <p className="text-sm font-bold text-ink">Log out</p>
          <p className="text-sm text-muted">You can log back in any time with your email and password.</p>
        </div>
        <Button variant="danger" leftIcon={LogOut} onClick={() => setConfirm(true)} className="shrink-0">
          Log out
        </Button>
      </div>
      <ConfirmDialog
        open={confirm}
        onClose={() => setConfirm(false)}
        onConfirm={doLogout}
        loading={loading}
        title="Log out of Hometown Hub?"
        description="You will need to log in again to see your communities."
        confirmLabel="Log out"
      />
    </Card>
  );
}

export default function SettingsPage() {
  useDocumentTitle('Settings');
  const { user } = useAuth();
  if (!user) return null;

  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader eyebrow="Preferences" icon={Settings} title="Settings" description="Make Hometown Hub feel like yours." />
      <div className="mt-8 grid gap-8 lg:grid-cols-[220px_minmax(0,1fr)]">
        <nav aria-label="Settings sections" className="hidden lg:block">
          <ul className="sticky top-24 space-y-1">
            {SECTIONS.map((s) => (
              <li key={s.id}>
                <a
                  href={`#${s.id}`}
                  onClick={(e) => {
                    e.preventDefault();
                    document.getElementById(s.id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                  }}
                  className="flex h-10 items-center gap-2.5 rounded-xl px-3 text-sm font-semibold text-muted transition hover:bg-surface-2 hover:text-ink"
                >
                  <s.icon size={17} /> {s.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>
        <div className="min-w-0 space-y-6">
          <AppearanceSection />
          <AccountSection user={user} />
          <PasswordSection />
          <NotificationsSection />
          <SessionSection />
        </div>
      </div>
    </div>
  );
}
