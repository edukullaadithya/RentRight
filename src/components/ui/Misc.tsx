import { useState, type ImgHTMLAttributes, type ReactNode } from 'react';
import { Home } from 'lucide-react';
import { cn } from '../../lib/format';
import type { ListingStatus, VisitStatus } from '../../types';

/** Image that degrades to a quiet placeholder when the source fails. */
export function Photo({ className, alt, ...rest }: ImgHTMLAttributes<HTMLImageElement>) {
  const [failed, setFailed] = useState(false);
  if (failed || !rest.src)
    return (
      <div className={cn('flex items-center justify-center bg-forest-soft text-forest/40', className)} role="img" aria-label={alt}>
        <Home className="size-8" strokeWidth={1.25} />
      </div>
    );
  return <img loading="lazy" decoding="async" alt={alt} onError={() => setFailed(true)} className={cn('object-cover', className)} {...rest} />;
}

export function Logo({ light, className }: { light?: boolean; className?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-2', className)}>
      <svg viewBox="0 0 32 32" className="size-7" aria-hidden>
        <rect width="32" height="32" rx="8" fill={light ? '#f4f6f1' : '#1d3229'} />
        <path d="M8 24V13l8-6 8 6v11h-6v-6h-4v6z" fill="#a5804a" />
      </svg>
      <span className={cn('font-display text-[22px] font-medium leading-none', light ? 'text-paper' : 'text-ink')}>RentRight</span>
    </span>
  );
}

const visitTone: Record<VisitStatus, string> = {
  pending: 'bg-amber-soft text-amber',
  confirmed: 'bg-forest-soft text-leaf',
  completed: 'bg-paper-2 text-stone',
  declined: 'bg-rust-soft text-rust',
  cancelled: 'bg-paper-2 text-stone line-through decoration-stone/40',
};
const visitText: Record<VisitStatus, string> = { pending: 'Awaiting reply', confirmed: 'Confirmed', completed: 'Visited', declined: 'Declined', cancelled: 'Cancelled' };

export function VisitBadge({ status }: { status: VisitStatus }) {
  return <span className={cn('inline-flex h-6 items-center rounded-full px-2.5 text-xs font-medium', visitTone[status])}>{visitText[status]}</span>;
}

const listingTone: Record<ListingStatus, [string, string]> = {
  available: ['bg-forest-soft text-leaf', 'Available'],
  occupied: ['bg-brass-soft text-amber', 'Let out'],
  hidden: ['bg-paper-2 text-stone', 'Hidden'],
};
export function ListingBadge({ status }: { status: ListingStatus }) {
  const [tone, text] = listingTone[status];
  return (
    <span className={cn('inline-flex h-6 items-center gap-1.5 rounded-full px-2.5 text-xs font-medium', tone)}>
      <span className="size-1.5 rounded-full bg-current" aria-hidden />{text}
    </span>
  );
}

export function EmptyState({ icon, title, body, action }: { icon: ReactNode; title: string; body: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center rounded-2xl border border-dashed border-mist px-6 py-14 text-center">
      <div className="mb-4 flex size-12 items-center justify-center rounded-full bg-forest-soft text-forest">{icon}</div>
      <h3 className="font-display text-2xl">{title}</h3>
      <p className="mt-2 max-w-sm text-[15px] text-stone">{body}</p>
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}

export function PageTitle({ title, sub, actions }: { title: string; sub?: string; actions?: ReactNode }) {
  return (
    <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="font-display text-4xl leading-[1.05] sm:text-[44px]">{title}</h1>
        {sub && <p className="mt-2 max-w-xl text-[15px] text-stone">{sub}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}
