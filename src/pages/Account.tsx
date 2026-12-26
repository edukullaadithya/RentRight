import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { CalendarX2, HeartOff } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useStore } from '../context/StoreContext';
import { useToast } from '../context/ToastContext';
import { PropertyCard } from '../components/PropertyCard';
import { Button, ButtonLink } from '../components/ui/Button';
import { Field, Input } from '../components/ui/Field';
import { EmptyState, PageTitle, Photo, VisitBadge } from '../components/ui/Misc';
import { ConfirmDialog } from '../components/ui/Modal';
import { cn, formatDate, rupees, todayISO } from '../lib/format';
import type { VisitRequest } from '../types';

const TABS = [['saved', 'Shortlist'], ['visits', 'Visits'], ['profile', 'Profile']] as const;
type Tab = (typeof TABS)[number][0];

export default function Account() {
  const { user } = useAuth();
  const { properties, visits } = useStore();
  const [sp, setSp] = useSearchParams();
  const tab = (TABS.some(([k]) => k === sp.get('tab')) ? sp.get('tab') : 'saved') as Tab;
  if (!user) return null;

  const saved = properties.filter((p) => user.favourites.includes(p.id) && p.status !== 'hidden');
  const mine = visits.filter((v) => v.userId === user.id);
  const counts: Record<Tab, number | null> = { saved: saved.length, visits: mine.filter((v) => ['pending', 'confirmed'].includes(v.status)).length, profile: null };

  return (
    <div className="mx-auto max-w-7xl px-5 pt-10 sm:px-8">
      <PageTitle title={`Hello, ${user.name.split(' ')[0]}`} sub="Your shortlisted homes, upcoming visits and account details." />
      <div role="tablist" className="mb-9 flex gap-1 border-b border-mist">
        {TABS.map(([k, label]) => (
          <button key={k} role="tab" aria-selected={tab === k} onClick={() => setSp({ tab: k }, { replace: true })}
            className={cn('-mb-px flex items-center gap-2 border-b-2 px-4 py-3 text-[15px] font-medium transition-colors', tab === k ? 'border-forest text-ink' : 'border-transparent text-stone hover:text-ink')}>
            {label}
            {counts[k] ? <span className="rounded-full bg-forest-soft px-2 text-xs text-forest tabular">{counts[k]}</span> : null}
          </button>
        ))}
      </div>

      {tab === 'saved' && (saved.length ? (
        <div className="grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">{saved.map((p) => <PropertyCard key={p.id} property={p} />)}</div>
      ) : (
        <EmptyState icon={<HeartOff className="size-5" />} title="Your shortlist is empty" body="Tap the heart on any home to keep it here and compare later." action={<ButtonLink to="/search">Browse homes</ButtonLink>} />
      ))}
      {tab === 'visits' && <Visits visits={mine} />}
      {tab === 'profile' && <Profile />}
    </div>
  );
}

function Visits({ visits }: { visits: VisitRequest[] }) {
  const { getProperty, setVisitStatus } = useStore();
  const { notify } = useToast();
  const [cancelling, setCancelling] = useState<VisitRequest | null>(null);
  const today = todayISO();
  const upcoming = visits.filter((v) => v.date >= today && ['pending', 'confirmed'].includes(v.status)).sort((a, b) => a.date.localeCompare(b.date));
  const past = visits.filter((v) => !upcoming.includes(v)).sort((a, b) => b.date.localeCompare(a.date));

  if (!visits.length)
    return <EmptyState icon={<CalendarX2 className="size-5" />} title="No visits booked yet" body="Open any listing and pick a day and time to see it in person." action={<ButtonLink to="/search">Find a home to visit</ButtonLink>} />;

  const Row = ({ v }: { v: VisitRequest }) => {
    const p = getProperty(v.propertyId);
    const active = upcoming.includes(v);
    return (
      <li className="flex flex-col gap-4 py-5 sm:flex-row sm:items-center">
        <Photo src={p?.images[0]} alt="" className="h-20 w-28 shrink-0 rounded-lg" />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2"><VisitBadge status={v.status} /></div>
          {p ? <Link to={`/property/${p.id}`} className="mt-1.5 block truncate font-medium hover:underline">{p.title}</Link> : <p className="mt-1.5 text-stone">Listing removed</p>}
          <p className="text-sm text-stone">{p && `${p.locality}, ${p.city}, ${rupees(p.rent)} a month`}</p>
          {v.adminNote && <p className="mt-1.5 text-sm text-forest">RentRight: {v.adminNote}</p>}
        </div>
        <div className="sm:text-right">
          <p className="font-display text-xl tabular">{formatDate(v.date, { weekday: 'short', day: 'numeric', month: 'short' })}</p>
          <p className="text-sm text-stone tabular">{v.slot}</p>
          {active && <button onClick={() => setCancelling(v)} className="mt-1.5 text-sm font-medium text-rust hover:underline">Cancel visit</button>}
        </div>
      </li>
    );
  };

  return (
    <div className="grid gap-12 lg:grid-cols-2">
      <section>
        <h2 className="font-display text-2xl">Upcoming</h2>
        {upcoming.length ? <ul className="divide-y divide-mist">{upcoming.map((v) => <Row key={v.id} v={v} />)}</ul> : <p className="mt-3 text-stone">Nothing scheduled.</p>}
      </section>
      <section>
        <h2 className="font-display text-2xl">History</h2>
        {past.length ? <ul className="divide-y divide-mist">{past.map((v) => <Row key={v.id} v={v} />)}</ul> : <p className="mt-3 text-stone">No past visits.</p>}
      </section>
      <ConfirmDialog open={!!cancelling} onClose={() => setCancelling(null)} title="Cancel this visit?" confirmLabel="Cancel visit"
        body="The owner will be told the slot is free. You can book a new time whenever you like."
        onConfirm={() => { if (cancelling) { setVisitStatus(cancelling.id, 'cancelled'); notify('Visit cancelled'); } }} />
    </div>
  );
}

function Profile() {
  const { user, updateProfile, changePassword } = useAuth();
  const { notify } = useToast();
  const [form, setForm] = useState({ name: user!.name, email: user!.email, phone: user!.phone });
  const [err, setErr] = useState('');
  const [pw, setPw] = useState({ current: '', next: '' });
  const [pwErr, setPwErr] = useState('');

  return (
    <div className="grid max-w-4xl gap-12 md:grid-cols-2">
      <form className="flex flex-col gap-5" onSubmit={async (e) => {
        e.preventDefault();
        if (form.name.trim().length < 2) return setErr('Enter your full name.');
        const r = await updateProfile({ name: form.name.trim(), email: form.email.trim(), phone: form.phone.trim() });
        if (!r.ok) return setErr(r.error);
        setErr('');
        notify(r.user.email === form.email.trim() ? 'Profile saved' : 'Profile saved. Confirm your new email using the link we sent.');
      }}>
        <h2 className="font-display text-2xl">Your details</h2>
        <Field label="Full name">{(id) => <Input id={id} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />}</Field>
        <Field label="Email" error={err}>{(id) => <Input id={id} type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />}</Field>
        <Field label="Mobile number">{(id) => <Input id={id} type="tel" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />}</Field>
        <Button type="submit" className="self-start">Save profile</Button>
      </form>
      <form className="flex flex-col gap-5" onSubmit={async (e) => {
        e.preventDefault();
        if (pw.next.length < 6) return setPwErr('Use at least 6 characters for the new password.');
        const r = await changePassword(pw.current, pw.next);
        if (!r.ok) return setPwErr(r.error);
        setPw({ current: '', next: '' }); setPwErr(''); notify('Password changed');
      }}>
        <h2 className="font-display text-2xl">Password</h2>
        <Field label="Current password">{(id) => <Input id={id} type="password" autoComplete="current-password" value={pw.current} onChange={(e) => setPw({ ...pw, current: e.target.value })} />}</Field>
        <Field label="New password" error={pwErr}>{(id) => <Input id={id} type="password" autoComplete="new-password" value={pw.next} onChange={(e) => setPw({ ...pw, next: e.target.value })} />}</Field>
        <Button type="submit" variant="secondary" className="self-start">Change password</Button>
        <p className="text-[13px] text-stone">Member since {formatDate(user!.createdAt)}</p>
      </form>
    </div>
  );
}
