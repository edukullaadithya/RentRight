import { useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { Building2, Home, UserRound } from 'lucide-react';
import { useAuth, type LoginErrorCode } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import type { Role } from '../types';
import { Button, ButtonLink } from '../components/ui/Button';
import { Field, Input } from '../components/ui/Field';
import { Photo } from '../components/ui/Misc';
import { cn } from '../lib/format';

function Shell({ title, sub, children }: { title: string; sub: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="mx-auto grid max-w-6xl gap-12 px-5 pt-12 sm:px-8 md:grid-cols-[1fr_1fr] md:pt-20">
      <div className="max-w-md">
        <Link to="/" aria-label="RentRight home" className="auth-emblem mb-6 inline-flex">
          <span className="auth-emblem-halo" aria-hidden />
          <span className="auth-emblem-disc">
            <img src="/logo.png?v=3" alt="RentRight" className="h-[64px] w-auto object-contain sm:h-[76px]" />
          </span>
        </Link>
        <h1 className="font-display text-4xl leading-tight sm:text-5xl">{title}</h1>
        <p className="mt-3 text-[15px] text-stone">{sub}</p>
        <div className="mt-8">{children}</div>
      </div>
      <Photo src="https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?auto=format&fit=crop&w=1100&q=70" alt="" className="hidden h-[560px] w-full rounded-3xl md:block" />
    </div>
  );
}

function AccountTypePicker({
  value,
  onChange,
  mode,
}: {
  value: Role;
  onChange: (role: Role) => void;
  mode: 'login' | 'signup';
}) {
  const options: { role: Role; label: string; desc: string; icon: React.ReactNode }[] = [
    {
      role: 'user',
      label: 'Renter',
      desc: mode === 'signup' ? 'Browse homes & book visits' : 'Access shortlist & visits',
      icon: <UserRound className="size-4" />,
    },
    {
      role: 'admin',
      label: 'Admin',
      desc: mode === 'signup' ? 'Add & manage properties' : 'Open admin dashboard',
      icon: <Building2 className="size-4" />,
    },
  ];

  return (
    <fieldset>
      <legend className="mb-2 text-[13px] font-medium text-ink">
        {mode === 'signup' ? 'Account type' : 'Log in as'}
      </legend>
      <div className="grid grid-cols-2 gap-2.5">
        {options.map((opt) => {
          const active = value === opt.role;
          return (
            <button
              key={opt.role}
              type="button"
              onClick={() => onChange(opt.role)}
              aria-pressed={active}
              className={cn(
                'flex flex-col items-start rounded-xl border p-3.5 text-left transition-colors',
                active
                  ? 'border-forest bg-forest-soft text-forest'
                  : 'border-mist bg-white text-ink hover:border-forest/40',
              )}
            >
              <span className="flex items-center gap-2 text-sm font-semibold">
                {opt.icon}
                {opt.label}
              </span>
              <span className={cn('mt-1 text-xs', active ? 'text-forest/80' : 'text-stone')}>
                {opt.desc}
              </span>
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}

export function Login() {
  const { login, resendConfirmation } = useAuth();
  const { notify } = useToast();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const from = (useLocation().state as { from?: string } | null)?.from;
  const initialRole: Role = searchParams.get('role') === 'admin' || from?.startsWith('/admin') ? 'admin' : 'user';

  const [role, setRole] = useState<Role>(initialRole);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [code, setCode] = useState<LoginErrorCode | undefined>();
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password) { setCode(undefined); return setError('Enter your email and password.'); }
    setBusy(true);
    const res = await login(email, password, role);
    setBusy(false);
    if (!res.ok) { setCode(res.code); return setError(res.error); }
    notify(`Welcome back, ${res.user.name.split(' ')[0]}`);
    navigate(res.user.role === 'admin' ? (from?.startsWith('/admin') ? from : '/admin') : from && !from.startsWith('/admin') ? from : '/', { replace: true });
  };

  const resend = async () => {
    const r = await resendConfirmation(email);
    notify(r.ok ? `Confirmation email sent to ${email.trim()}. Check spam too.` : r.error, r.ok ? undefined : 'error');
  };

  const clear = () => { setError(''); setCode(undefined); };

  return (
    <Shell
      title={role === 'admin' ? 'Admin log in' : 'Log in'}
      sub={
        <>
          New to RentRight?{' '}
          <Link to={`/signup?role=${role}`} state={{ from }} className="font-medium text-forest underline underline-offset-4">
            Create {role === 'admin' ? 'an admin account' : 'an account'}
          </Link>
        </>
      }
    >
      <form onSubmit={submit} className="flex flex-col gap-5" noValidate>
        <AccountTypePicker value={role} onChange={(r) => { setRole(r); clear(); }} mode="login" />
        <Field label="Email">{(id) => <Input id={id} type="email" autoComplete="email" required value={email} onChange={(e) => { setEmail(e.target.value); clear(); }} />}</Field>
        <Field label="Password" error={error}>{(id) => <Input id={id} type="password" autoComplete="current-password" required aria-invalid={!!error} value={password} onChange={(e) => { setPassword(e.target.value); clear(); }} />}</Field>
        {code === 'unconfirmed' && (
          <Button variant="secondary" onClick={resend} className="self-start">Resend confirmation email</Button>
        )}
        <Button type="submit" size="lg" disabled={busy}>
          {busy ? 'Logging in…' : role === 'admin' ? 'Log in as Admin' : 'Log in as Renter'}
        </Button>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link to="/forgot-password" state={{ email }} className={code === 'invalid' ? 'text-sm font-medium text-forest underline underline-offset-4' : 'text-sm text-stone underline underline-offset-4 hover:text-ink'}>Forgot your password?</Link>
          <ButtonLink to="/" variant="secondary" size="sm">
            <Home className="size-4" />Home
          </ButtonLink>
        </div>
      </form>
    </Shell>
  );
}

export function ForgotPassword() {
  const { sendPasswordReset } = useAuth();
  const initial = (useLocation().state as { email?: string } | null)?.email ?? '';
  const [email, setEmail] = useState(initial);
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) return setError('Enter an email like name@example.com.');
    setBusy(true);
    const r = await sendPasswordReset(email);
    setBusy(false);
    if (!r.ok) return setError(r.error);
    setSent(true);
  };

  return (
    <Shell title="Reset your password" sub={<>Remembered it? <Link to="/login" className="font-medium text-forest underline underline-offset-4">Log in</Link></>}>
      {sent ? (
        <p className="text-[15px]">If an account exists for <strong>{email.trim()}</strong>, we’ve emailed a link to set a new password. Check your spam folder if it doesn’t arrive in a few minutes.</p>
      ) : (
        <form onSubmit={submit} className="flex flex-col gap-5" noValidate>
          <Field label="Email" error={error}>{(id) => <Input id={id} type="email" autoComplete="email" aria-invalid={!!error} value={email} onChange={(e) => { setEmail(e.target.value); setError(''); }} />}</Field>
          <Button type="submit" size="lg" disabled={busy}>{busy ? 'Sending…' : 'Email me a reset link'}</Button>
        </form>
      )}
    </Shell>
  );
}

export function ResetPassword() {
  const { user, loading, setNewPassword } = useAuth();
  const { notify } = useToast();
  const navigate = useNavigate();
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password.length < 6) return setError('Use at least 6 characters.');
    setBusy(true);
    const r = await setNewPassword(password);
    setBusy(false);
    if (!r.ok) return setError(r.error);
    notify('Password updated. You’re logged in.');
    navigate(user?.role === 'admin' ? '/admin' : '/', { replace: true });
  };

  if (loading) return null;
  if (!user)
    return (
      <Shell title="Link expired" sub="This reset link is invalid or has already been used.">
        <Link to="/forgot-password" className="font-medium text-forest underline underline-offset-4">Send a new reset link</Link>
      </Shell>
    );

  return (
    <Shell title="Set a new password" sub={<>For {user.email}</>}>
      <form onSubmit={submit} className="flex flex-col gap-5" noValidate>
        <Field label="New password" error={error}>{(id) => <Input id={id} type="password" autoComplete="new-password" aria-invalid={!!error} value={password} onChange={(e) => { setPassword(e.target.value); setError(''); }} />}</Field>
        <Button type="submit" size="lg" disabled={busy}>{busy ? 'Saving…' : 'Save password'}</Button>
      </form>
    </Shell>
  );
}

export function Signup() {
  const { signup } = useAuth();
  const { notify } = useToast();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const from = (useLocation().state as { from?: string } | null)?.from;
  const initialRole: Role = searchParams.get('role') === 'admin' ? 'admin' : 'user';

  const [role, setRole] = useState<Role>(initialRole);
  const [form, setForm] = useState({ name: '', email: '', phone: '', password: '' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => { setForm({ ...form, [k]: e.target.value }); setErrors({ ...errors, [k]: '' }); };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (form.name.trim().length < 2) errs.name = 'Enter your full name.';
    if (!/^\S+@\S+\.\S+$/.test(form.email)) errs.email = 'Enter an email like name@example.com.';
    if (form.phone.replace(/\D/g, '').length < 10) errs.phone = 'Enter a 10-digit mobile number.';
    if (form.password.length < 6) errs.password = 'Use at least 6 characters.';
    if (Object.keys(errs).length) return setErrors(errs);
    setBusy(true);
    const res = await signup({ ...form, role });
    setBusy(false);
    if (!res.ok) return setErrors({ email: res.error });
    if (res.requiresEmailConfirmation) {
      notify(`${role === 'admin' ? 'Admin' : 'Renter'} account created. Check your email to confirm, then log in.`);
      navigate(`/login?role=${role}`, { replace: true });
      return;
    }
    notify(role === 'admin' ? 'Admin account created. Start adding your properties.' : 'Account created. Start saving homes to your shortlist.');
    navigate(role === 'admin' ? '/admin' : from ?? '/search', { replace: true });
  };

  return (
    <Shell
      title={role === 'admin' ? 'Create admin account' : 'Create your account'}
      sub={
        <>
          Already registered?{' '}
          <Link to={`/login?role=${role}`} state={{ from }} className="font-medium text-forest underline underline-offset-4">
            Log in
          </Link>
        </>
      }
    >
      <form onSubmit={submit} className="flex flex-col gap-5" noValidate>
        <AccountTypePicker value={role} onChange={setRole} mode="signup" />
        <Field label="Full name" error={errors.name}>{(id) => <Input id={id} autoComplete="name" aria-invalid={!!errors.name} value={form.name} onChange={set('name')} />}</Field>
        <Field label="Email" error={errors.email}>{(id) => <Input id={id} type="email" autoComplete="email" aria-invalid={!!errors.email} value={form.email} onChange={set('email')} />}</Field>
        <Field
          label="Mobile number"
          hint={role === 'admin' ? 'Shown to renters only for confirmed visits.' : 'Owners see this only after you confirm a visit.'}
          error={errors.phone}
        >
          {(id) => <Input id={id} type="tel" autoComplete="tel" placeholder="+91" aria-invalid={!!errors.phone} value={form.phone} onChange={set('phone')} />}
        </Field>
        <Field label="Password" error={errors.password}>{(id) => <Input id={id} type="password" autoComplete="new-password" aria-invalid={!!errors.password} value={form.password} onChange={set('password')} />}</Field>
        <Button type="submit" size="lg" disabled={busy}>
          {busy ? 'Creating account…' : role === 'admin' ? 'Create Admin Account' : 'Create Renter Account'}
        </Button>
      </form>
    </Shell>
  );
}
