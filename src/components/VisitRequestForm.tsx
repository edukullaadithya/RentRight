import { useState } from 'react';
import { CalendarCheck } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import type { Property } from '../types';
import { VISIT_SLOTS } from '../types';
import { useAuth } from '../context/AuthContext';
import { useStore } from '../context/StoreContext';
import { useToast } from '../context/ToastContext';
import { cn, formatDate, todayISO } from '../lib/format';
import { Button, ButtonLink } from './ui/Button';
import { Field, Textarea } from './ui/Field';
import { VisitBadge } from './ui/Misc';

const nextDays = (n: number) =>
  Array.from({ length: n }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() + i + 1);
    d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
    return d.toISOString().slice(0, 10);
  });

export function VisitRequestForm({ property }: { property: Property }) {
  const { user, isAdmin } = useAuth();
  const { visits, requestVisit } = useStore();
  const { notify } = useToast();
  const location = useLocation();
  const days = nextDays(10);
  const [date, setDate] = useState(days[0]);
  const [slot, setSlot] = useState<string>(VISIT_SLOTS[1]);
  const [note, setNote] = useState('');

  if (isAdmin)
    return <ButtonLink to={`/admin/listings/${property.id}`} variant="secondary" className="w-full">Edit this listing</ButtonLink>;

  const existing = user && visits.find((v) => v.propertyId === property.id && v.userId === user.id && ['pending', 'confirmed'].includes(v.status) && v.date >= todayISO());

  if (existing)
    return (
      <div className="rounded-xl bg-forest-soft p-4">
        <div className="flex items-center justify-between gap-3"><p className="text-sm font-medium">Your visit</p><VisitBadge status={existing.status} /></div>
        <p className="mt-2 font-display text-xl">{formatDate(existing.date, { weekday: 'long', day: 'numeric', month: 'long' })}</p>
        <p className="text-sm text-stone">{existing.slot}</p>
        <Link to="/account?tab=visits" className="mt-3 inline-block text-sm font-medium text-forest underline underline-offset-4">Manage visits</Link>
      </div>
    );

  if (property.status === 'occupied')
    return <p className="rounded-xl bg-paper-2 p-4 text-sm text-stone">This home is let out right now. Save it to your shortlist and book a visit once it frees up on {formatDate(property.availableFrom)}.</p>;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    requestVisit({ propertyId: property.id, userId: user.id, date, slot, note: note.trim() });
    notify(`Visit requested for ${formatDate(date, { day: 'numeric', month: 'short' })}, ${slot}`);
    setNote('');
  };

  return (
    <form onSubmit={submit} className="flex flex-col gap-5">
      <fieldset className="min-w-0">
        <legend className="mb-2 text-[13px] font-medium">Day</legend>
        <div className="no-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
          {days.map((d) => {
            const dt = new Date(`${d}T00:00:00`);
            return (
              <button type="button" key={d} onClick={() => setDate(d)} aria-pressed={date === d}
                className={cn('flex w-14 shrink-0 flex-col items-center rounded-xl border py-2 transition-colors', date === d ? 'border-forest bg-forest text-paper' : 'border-mist bg-white hover:border-forest/50')}>
                <span className={cn('text-[11px]', date === d ? 'text-paper/75' : 'text-stone')}>{dt.toLocaleDateString('en-IN', { weekday: 'short' })}</span>
                <span className="font-display text-xl leading-tight tabular">{dt.getDate()}</span>
                <span className={cn('text-[11px]', date === d ? 'text-paper/75' : 'text-stone')}>{dt.toLocaleDateString('en-IN', { month: 'short' })}</span>
              </button>
            );
          })}
        </div>
      </fieldset>
      <fieldset className="min-w-0">
        <legend className="mb-2 text-[13px] font-medium">Time</legend>
        <div className="grid grid-cols-2 gap-2">
          {VISIT_SLOTS.map((s) => (
            <button type="button" key={s} onClick={() => setSlot(s)} aria-pressed={slot === s}
              className={cn('h-10 rounded-lg border text-[13px] tabular transition-colors', slot === s ? 'border-forest bg-forest-soft font-medium text-forest' : 'border-mist bg-white hover:border-forest/50')}>
              {s}
            </button>
          ))}
        </div>
      </fieldset>
      <Field label="Note for the owner" hint="Optional. Who’s coming, move-in date, questions.">
        {(id) => <Textarea id={id} rows={2} maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} placeholder="We’re a couple, hoping to move in early next month." />}
      </Field>
      {user ? (
        <Button type="submit" size="lg" className="w-full"><CalendarCheck className="size-4" />Request visit</Button>
      ) : (
        <ButtonLink to="/login" state={{ from: location.pathname }} size="lg" className="w-full">Log in to request a visit</ButtonLink>
      )}
    </form>
  );
}
