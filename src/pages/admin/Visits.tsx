import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarClock } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { useToast } from '../../context/ToastContext';
import type { VisitRequest, VisitStatus } from '../../types';
import { Button } from '../../components/ui/Button';
import { Field, Textarea } from '../../components/ui/Field';
import { EmptyState, PageTitle, Photo, VisitBadge } from '../../components/ui/Misc';
import { Modal } from '../../components/ui/Modal';
import { cn, formatDate, relativeTime, todayISO } from '../../lib/format';

const TABS: [VisitStatus | 'all', string][] = [['pending', 'Awaiting reply'], ['confirmed', 'Confirmed'], ['completed', 'Visited'], ['declined', 'Declined'], ['cancelled', 'Cancelled'], ['all', 'All']];

export default function Visits() {
  const { visits, users, getProperty, setVisitStatus } = useStore();
  const { notify } = useToast();
  const [tab, setTab] = useState<VisitStatus | 'all'>('pending');
  const [replying, setReplying] = useState<{ v: VisitRequest; status: VisitStatus } | null>(null);
  const [note, setNote] = useState('');

  const rows = useMemo(() => visits.filter((v) => tab === 'all' || v.status === tab).sort((a, b) => (tab === 'pending' || tab === 'confirmed' ? a.date.localeCompare(b.date) : b.date.localeCompare(a.date))), [visits, tab]);
  const count = (s: VisitStatus | 'all') => (s === 'all' ? visits.length : visits.filter((v) => v.status === s).length);

  const act = (v: VisitRequest, status: VisitStatus) => { setReplying({ v, status }); setNote(v.adminNote ?? ''); };
  const verb: Record<string, string> = { confirmed: 'Confirm visit', declined: 'Decline visit', completed: 'Mark as visited' };
  const done: Record<string, string> = { confirmed: 'Visit confirmed', declined: 'Visit declined', completed: 'Marked as visited' };

  return (
    <div className="max-w-6xl">
      <PageTitle title="Visit requests" sub="Confirm or decline requests, and mark visits as done once they happen." />
      <div className="no-scrollbar mb-6 flex gap-1 overflow-x-auto border-b border-mist">
        {TABS.map(([k, l]) => (
          <button key={k} onClick={() => setTab(k)} aria-pressed={tab === k}
            className={cn('-mb-px flex shrink-0 items-center gap-2 border-b-2 px-4 py-3 text-sm font-medium', tab === k ? 'border-forest text-ink' : 'border-transparent text-stone hover:text-ink')}>
            {l}<span className="text-xs text-stone tabular">{count(k)}</span>
          </button>
        ))}
      </div>

      {rows.length === 0 ? <EmptyState icon={<CalendarClock className="size-5" />} title="Nothing here" body="Requests with this status will show up here." /> : (
        <ul className="divide-y divide-mist rounded-2xl border border-mist bg-white">
          {rows.map((v) => {
            const p = getProperty(v.propertyId);
            const u = users.find((x) => x.id === v.userId);
            const past = v.date < todayISO();
            return (
              <li key={v.id} className="flex flex-col gap-4 p-5 lg:flex-row lg:items-center">
                <div className="w-28 shrink-0">
                  <p className="font-display text-2xl leading-none tabular">{formatDate(v.date, { day: 'numeric', month: 'short' })}</p>
                  <p className="mt-1 text-[13px] text-stone tabular">{formatDate(v.date, { weekday: 'short' })}, {v.slot}</p>
                </div>
                <div className="flex min-w-0 flex-1 gap-3">
                  <Photo src={p?.images[0]} alt="" className="h-14 w-20 shrink-0 rounded-lg" />
                  <div className="min-w-0">
                    {p ? <Link to={`/property/${p.id}`} className="block truncate font-medium hover:underline">{p.title}</Link> : <p className="text-stone">Removed listing</p>}
                    <p className="text-[13px] text-stone">{u ? `${u.name}, ${u.phone}` : 'Deleted user'}. Requested {relativeTime(v.createdAt)}.</p>
                    {v.note && <p className="mt-1 text-[13px] text-ink/80 italic">“{v.note}”</p>}
                    {v.adminNote && <p className="mt-1 text-[13px] text-forest">Your reply: {v.adminNote}</p>}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2 lg:justify-end">
                  <VisitBadge status={v.status} />
                  {v.status === 'pending' && <>
                    <Button size="sm" variant="secondary" onClick={() => act(v, 'declined')}>Decline</Button>
                    <Button size="sm" onClick={() => act(v, 'confirmed')}>Confirm</Button>
                  </>}
                  {v.status === 'confirmed' && (past
                    ? <Button size="sm" onClick={() => { setVisitStatus(v.id, 'completed'); notify(done.completed); }}>Mark as visited</Button>
                    : <Button size="sm" variant="ghost" onClick={() => act(v, 'declined')}>Cancel slot</Button>)}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <Modal open={!!replying} onClose={() => setReplying(null)} title={replying ? verb[replying.status] : ''} size="sm"
        description={replying ? `${getProperty(replying.v.propertyId)?.title ?? ''}, ${formatDate(replying.v.date, { day: 'numeric', month: 'short' })} at ${replying.v.slot}` : ''}
        footer={<><Button variant="secondary" onClick={() => setReplying(null)}>Back</Button>
          <Button variant={replying?.status === 'declined' ? 'danger' : 'primary'} onClick={() => { if (!replying) return; setVisitStatus(replying.v.id, replying.status, note.trim() || undefined); notify(done[replying.status]); setReplying(null); }}>{replying ? verb[replying.status] : ''}</Button></>}>
        <Field label="Message to the renter" hint="Optional. Shown on their visits page.">
          {(id) => <Textarea id={id} rows={3} value={note} onChange={(e) => setNote(e.target.value)}
            placeholder={replying?.status === 'declined' ? 'The owner has accepted another offer. Here are similar homes…' : 'Our associate Manoj will meet you at the gate.'} />}
        </Field>
      </Modal>
    </div>
  );
}
