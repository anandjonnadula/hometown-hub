import { useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import { ArrowRight, Lock, Mail, MapPin, User } from 'lucide-react';
import { postAuthPath, useAuth } from '@/context/AuthContext';
import { useDocumentTitle } from '@/hooks';
import { Button, Input } from '@/components/ui';
import { AuthShell } from '@/components/auth/AuthShell';
import { FormBanner } from '@/components/auth/FormBanner';
import { PasswordStrength } from '@/components/auth/PasswordStrength';
import { fieldErrorsFrom, safeNext, validateEmail, validateName, validatePassword } from '@/components/auth/validation';

function validate(form) {
  const errors = {
    name: validateName(form.name),
    email: validateEmail(form.email),
    password: validatePassword(form.password),
    city: form.city.trim().length > 80 ? 'City must be at most 80 characters' : '',
  };
  return Object.fromEntries(Object.entries(errors).filter(([, v]) => v));
}

export default function RegisterPage() {
  useDocumentTitle('Create your account');
  const { register } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  // Where the visitor was headed before login sent them here; kept through onboarding.
  const next = safeNext(params.get('next'));
  const loginPath = next ? `/login?next=${encodeURIComponent(next)}` : '/login';
  const [form, setForm] = useState({ name: '', email: '', password: '', city: '' });
  const [errors, setErrors] = useState({});
  const [emailTaken, setEmailTaken] = useState(false);
  const [banner, setBanner] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const busy = useRef(false);

  const set = (key) => (e) => {
    const value = e.target.value;
    setForm((f) => ({ ...f, [key]: value }));
    if (errors[key]) setErrors((x) => ({ ...x, [key]: '' }));
    if (key === 'email') setEmailTaken(false);
  };

  const onSubmit = async (e) => {
    e.preventDefault();
    if (busy.current) return;
    const v = validate(form);
    setErrors(v);
    setEmailTaken(false);
    if (Object.keys(v).length) {
      document.getElementById(`register-${Object.keys(v)[0]}`)?.focus();
      return;
    }
    busy.current = true;
    setSubmitting(true);
    setBanner(null);
    try {
      const city = form.city.trim();
      const user = await register({
        name: form.name.trim(),
        email: form.email.trim(),
        password: form.password,
        ...(city ? { hometown: { city } } : {}),
      });
      const first = String(user?.name || '').split(' ')[0];
      toast.success(first ? `Welcome to Hometown Hub, ${first}!` : 'Welcome to Hometown Hub!', {
        description: "Let's set up your hometown.",
      });
      navigate(postAuthPath(user, next), { replace: true });
    } catch (err) {
      if (err.status === 409) {
        setEmailTaken(true);
        document.getElementById('register-email')?.focus();
      } else {
        const fields = fieldErrorsFrom(err);
        if (fields['hometown.city'] || fields.hometown) fields.city = fields['hometown.city'] || fields.hometown;
        if (Object.keys(fields).length) setErrors(fields);
        else if (err.status === 429) setBanner({ kind: 'slow', title: 'Too many attempts', message: 'Please wait a few minutes before trying again.' });
        else setBanner({ message: err.message || 'Something went wrong. Please try again.' });
      }
    } finally {
      busy.current = false;
      setSubmitting(false);
    }
  };

  const emailError = emailTaken ? (
    <span>
      An account with this email already exists.{' '}
      <Link to={loginPath} className="font-semibold underline underline-offset-2">
        Log in instead
      </Link>
    </span>
  ) : (
    errors.email
  );

  return (
    <AuthShell
      title="Join your hometown"
      subtitle="Create your free account and reconnect with the people and places you grew up with."
      headline={
        <>
          Wherever you go, <span className="text-amber-300">home</span> comes with you.
        </>
      }
      footer={
        <>
          Already a member?{' '}
          <Link to={loginPath} className="link">
            Log in
          </Link>
        </>
      }
    >
      <form onSubmit={onSubmit} noValidate className="space-y-5">
        <FormBanner {...(banner || {})} message={banner?.message} />
        <Input
          id="register-name"
          label="Full name"
          name="name"
          autoComplete="name"
          autoFocus
          leftIcon={User}
          placeholder="e.g. Lakshmi Devi"
          value={form.name}
          onChange={set('name')}
          error={errors.name}
          maxLength={60}
        />
        <Input
          id="register-email"
          label="Email"
          type="email"
          name="email"
          inputMode="email"
          autoComplete="email"
          autoCapitalize="none"
          spellCheck={false}
          leftIcon={Mail}
          placeholder="you@example.com"
          value={form.email}
          onChange={set('email')}
          error={emailError}
          maxLength={120}
        />
        <div className="space-y-2.5">
          <Input
            id="register-password"
            label="Password"
            type="password"
            name="new-password"
            autoComplete="new-password"
            leftIcon={Lock}
            placeholder="Create a password"
            value={form.password}
            onChange={set('password')}
            error={errors.password}
            maxLength={72}
            aria-describedby="register-password-strength"
          />
          <PasswordStrength id="register-password-strength" value={form.password} />
        </div>
        <Input
          id="register-city"
          label="Hometown city"
          aside={<span className="text-xs font-medium text-subtle">Optional</span>}
          name="hometown-city"
          autoComplete="address-level2"
          leftIcon={MapPin}
          placeholder="e.g. Guntur"
          value={form.city}
          onChange={set('city')}
          error={errors.city}
          hint="Helps us suggest communities from home. You can add more details next."
          maxLength={80}
        />
        <Button type="submit" size="lg" className="w-full" loading={submitting} rightIcon={ArrowRight}>
          {submitting ? 'Creating your account' : 'Create account'}
        </Button>
        <p className="text-center text-xs leading-relaxed text-subtle">
          By creating an account you agree to keep conversations respectful and follow each community's rules.
        </p>
      </form>
    </AuthShell>
  );
}
