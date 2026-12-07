import { useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import { ArrowRight, Lock, Mail } from 'lucide-react';
import { postAuthPath, useAuth } from '@/context/AuthContext';
import { useDocumentTitle } from '@/hooks';
import { Button, Input } from '@/components/ui';
import { AuthShell } from '@/components/auth/AuthShell';
import { DemoAccounts } from '@/components/auth/DemoAccounts';
import { FormBanner } from '@/components/auth/FormBanner';
import { fieldErrorsFrom, safeNext, validateEmail } from '@/components/auth/validation';

const SUSPENDED_BANNER = {
  kind: 'blocked',
  title: 'Account unavailable',
  message: 'Your account has been suspended. Contact the platform admin.',
};

function bannerFor(err) {
  if (err?.status === 401) return { title: "That didn't work", message: 'The email or password is incorrect. Please check and try again.' };
  if (err?.status === 403) return { kind: 'blocked', title: 'Account unavailable', message: err.message };
  if (err?.status === 429) return { kind: 'slow', title: 'Too many attempts', message: 'For your security, please wait a few minutes before trying again.' };
  return { message: err?.message || 'Something went wrong. Please try again.' };
}

export default function LoginPage() {
  useDocumentTitle('Log in');
  const { login } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const next = safeNext(params.get('next'));
  const nextQuery = next ? `?next=${encodeURIComponent(next)}` : '';

  const [form, setForm] = useState({ email: '', password: '' });
  const [errors, setErrors] = useState({});
  // Arriving from a session that was ended by a suspension: say so up front.
  const [banner, setBanner] = useState(() => (params.get('reason') === 'suspended' ? SUSPENDED_BANNER : null));
  const [pending, setPending] = useState(null);
  const busy = useRef(false);
  const passwordRef = useRef(null);

  const set = (key) => (e) => {
    const value = e.target.value;
    setForm((f) => ({ ...f, [key]: value }));
    if (errors[key]) setErrors((x) => ({ ...x, [key]: '' }));
  };

  const doLogin = async (creds, key) => {
    if (busy.current) return;
    busy.current = true;
    setPending(key);
    setBanner(null);
    setErrors({});
    try {
      const user = await login({ email: creds.email.trim(), password: creds.password });
      const first = String(user?.name || '').split(' ')[0];
      toast.success(first ? `Welcome back, ${first}!` : 'Welcome back!');
      navigate(postAuthPath(user, next), { replace: true });
    } catch (err) {
      const fields = fieldErrorsFrom(err);
      if (Object.keys(fields).length && err.status === 400) setErrors(fields);
      else setBanner(bannerFor(err));
    } finally {
      busy.current = false;
      setPending(null);
    }
  };

  const onSubmit = (e) => {
    e.preventDefault();
    // A banner from an earlier attempt no longer applies, even if this one fails validation.
    setBanner(null);
    const nextErrors = {
      email: validateEmail(form.email),
      password: form.password ? '' : 'Please enter your password',
    };
    if (nextErrors.email || nextErrors.password) {
      setErrors(nextErrors);
      return;
    }
    doLogin(form, 'form');
  };

  const onDemo = (acc) => {
    setForm({ email: acc.email, password: acc.password });
    doLogin(acc, acc.key);
  };

  return (
    <AuthShell
      title="Welcome back"
      subtitle={next ? 'Log in to continue where you left off.' : 'Log in to catch up with your hometown.'}
      headline={
        <>
          Your people are <span className="text-amber-300">waiting</span> for you.
        </>
      }
      footer={
        <>
          New to Hometown Hub?{' '}
          <Link to={`/register${nextQuery}`} className="link">
            Create a free account
          </Link>
        </>
      }
    >
      <form onSubmit={onSubmit} noValidate className="space-y-5">
        <FormBanner {...(banner || {})} message={banner?.message} />
        <Input
          label="Email"
          type="email"
          name="email"
          inputMode="email"
          autoComplete="email"
          autoCapitalize="none"
          spellCheck={false}
          autoFocus
          leftIcon={Mail}
          placeholder="you@example.com"
          value={form.email}
          onChange={set('email')}
          error={errors.email}
          maxLength={120}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && form.email && !form.password) {
              e.preventDefault();
              passwordRef.current?.focus();
            }
          }}
        />
        <Input
          ref={passwordRef}
          label="Password"
          type="password"
          name="password"
          autoComplete="current-password"
          leftIcon={Lock}
          placeholder="Your password"
          value={form.password}
          onChange={set('password')}
          error={errors.password}
          maxLength={200}
        />
        <Button type="submit" size="lg" className="w-full" loading={pending === 'form'} disabled={Boolean(pending)} rightIcon={ArrowRight}>
          {pending === 'form' ? 'Logging in' : 'Log in'}
        </Button>
      </form>

      <div className="my-7 flex items-center gap-3 text-xs font-semibold uppercase tracking-wider text-subtle">
        <span className="h-px flex-1 bg-line" /> or explore instantly <span className="h-px flex-1 bg-line" />
      </div>
      <DemoAccounts onPick={onDemo} loadingKey={pending} disabled={Boolean(pending)} />
    </AuthShell>
  );
}
