import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { MessageSquare, Trash2 } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { useToast } from '../../context/ToastContext';
import type { Inquiry, InquiryStatus } from '../../types';
import { Button } from '../../components/ui/Button';
import { Field, Textarea } from '../../components/ui/Field';
import { EmptyState, PageTitle } from '../../components/ui/Misc';
import { ConfirmDialog, Modal } from '../../components/ui/Modal';
import { cn, relativeTime } from '../../lib/format';

const TABS: [InquiryStatus | 'all', string][] = [
  ['open', 'Open'],
  ['replied', 'Replied'],
  ['closed', 'Closed'],
  ['all', 'All'],
];

const BADGE: Record<InquiryStatus, string> = {
  open: 'bg-amber-soft text-amber',
  replied: 'bg-forest-soft text-forest',
  closed: 'bg-paper-2 text-stone',
};

export default function Inquiries() {
  const { inquiries, getProperty, setInquiryStatus, deleteInquiry } = useStore();
  const { notify } = useToast();
  const [tab, setTab] = useState<InquiryStatus | 'all'>('open');
  const [replying, setReplying] = useState<Inquiry | null>(null);
  const [note, setNote] = useState('');
  const [deleting, setDeleting] = useState<Inquiry | null>(null);

  const rows = useMemo(
    () => inquiries.filter((q) => tab === 'all' || q.status === tab).sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    [inquiries, tab],
  );
  const count = (s: InquiryStatus | 'all') => (s === 'all' ? inquiries.length : inquiries.filter((q) => q.status === s).length);

  return (
    <div className="max-w-6xl">
      <PageTitle title="Inquiries" sub="Messages sent by renters from property pages via POST /api/inquiries." />

      <div className="no-scrollbar mb-6 flex gap-1 overflow-x-auto border-b border-mist">
        {TABS.map(([k, l]) => (
          <button
            key={k}
            onClick={() => setTab(k)}
            aria-pressed={tab === k}
            className={cn(
              '-mb-px flex shrink-0 items-center gap-2 border-b-2 px-4 py-3 text-sm font-medium',
              tab === k ? 'border-forest text-ink' : 'border-transparent text-stone hover:text-ink',
            )}
          >
            {l}<span className="text-xs text-stone tabular">{count(k)}</span>
          </button>
        ))}
      </div>

      {rows.length === 0 ? (
        <EmptyState icon={<MessageSquare className="size-5" />} title="No inquiries here" body="New messages from renters will appear in this list." />
      ) : (
        <ul className="divide-y divide-mist rounded-2xl border border-mist bg-white">
          {rows.map((q) => {
            const p = getProperty(q.propertyId);
            return (
              <li key={q.id} className="flex flex-col gap-4 p-5 lg:flex-row lg:items-start">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={cn('rounded-full px-2.5 py-0.5 text-xs font-medium capitalize', BADGE[q.status])}>
                      {q.status}
                    </span>
                    <span className="text-[13px] text-stone">{relativeTime(q.createdAt)}</span>
                    {p && (
                      <Link to={`/property/${p.id}`} className="text-[13px] font-medium text-forest hover:underline">
                        {p.title}
                      </Link>
                    )}
                  </div>
                  <p className="mt-2 font-medium">
                    {q.name} <span className="font-normal text-stone">({q.email}{q.phone ? `, ${q.phone}` : ''})</span>
                  </p>
                  <p className="mt-1.5 text-[15px] text-ink/85">{q.message}</p>
                  {q.adminNote && (
                    <p className="mt-2 rounded-lg bg-forest-soft px-3 py-2 text-[13px] text-forest">
                      Reply note: {q.adminNote}
                    </p>
                  )}
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  {q.status !== 'replied' && (
                    <Button size="sm" onClick={() => { setReplying(q); setNote(q.adminNote ?? ''); }}>
                      Reply
                    </Button>
                  )}
                  {q.status !== 'closed' && (
                    <Button size="sm" variant="secondary" onClick={() => { setInquiryStatus(q.id, 'closed'); notify('Inquiry closed'); }}>
                      Close
                    </Button>
                  )}
                  <button
                    onClick={() => setDeleting(q)}
                    className="rounded-full p-2 text-stone hover:bg-rust-soft hover:text-rust"
                    aria-label="Delete inquiry"
                  >
                    <Trash2 className="size-4" />
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <Modal
        open={!!replying}
        onClose={() => setReplying(null)}
        title="Mark inquiry as replied"
        size="sm"
        description={replying ? `${replying.name} · ${replying.email}` : ''}
        footer={
          <>
            <Button variant="secondary" onClick={() => setReplying(null)}>Cancel</Button>
            <Button
              onClick={() => {
                if (!replying) return;
                setInquiryStatus(replying.id, 'replied', note.trim() || undefined);
                notify('Inquiry marked as replied');
                setReplying(null);
              }}
            >
              Save reply note
            </Button>
          </>
        }
      >
        <Field label="Reply note" hint="Recorded with this inquiry for your team.">
          {(id) => (
            <Textarea
              id={id}
              rows={3}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Called renter and shared parking & lease details…"
            />
          )}
        </Field>
      </Modal>

      <ConfirmDialog
        open={!!deleting}
        onClose={() => setDeleting(null)}
        title="Delete this inquiry?"
        confirmLabel="Delete"
        body="This message will be permanently removed."
        onConfirm={() => {
          if (deleting) {
            deleteInquiry(deleting.id);
            notify('Inquiry deleted');
          }
        }}
      />
    </div>
  );
}
