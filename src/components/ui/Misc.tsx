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
    <span className={cn('inline-flex items-center gap-2.5', className)}>
      <svg viewBox="0 0 36 36" className="size-9 shrink-0 rounded-xl shadow-sm" aria-hidden>
        <defs>
          <radialGradient id="rr-bg-glow" cx="58%" cy="76%" r="55%">
            <stop offset="0%" stopColor="#008cff" stopOpacity="0.45" />
            <stop offset="55%" stopColor="#06143a" stopOpacity="0.95" />
            <stop offset="100%" stopColor="#030718" />
          </radialGradient>
          <linearGradient id="rr-comet-grad" x1="20%" y1="15%" x2="80%" y2="75%">
            <stop offset="0%" stopColor="#0066ff" stopOpacity="0" />
            <stop offset="35%" stopColor="#00c8ff" stopOpacity="0.85" />
            <stop offset="80%" stopColor="#66ffff" />
            <stop offset="100%" stopColor="#ffffff" />
          </linearGradient>
          <filter id="rr-neon" x="-30%" y="-30%" width="160%" height="160%">
            <feGaussianBlur stdDeviation="1.4" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>
        <rect width="36" height="36" rx="9" fill="url(#rr-bg-glow)" />
        <ellipse cx="22" cy="29" rx="7" ry="1.8" fill="#0099ff" opacity="0.35" />
        {/* Base trail */}
        <path
          d="M 18 7 C 7 11, 7 22, 24 23"
          fill="none"
          stroke="#0099ff"
          strokeWidth="2.4"
          strokeLinecap="round"
          opacity="0.35"
        />
        {/* Animated glowing comet sweep */}
        <path
          d="M 18 7 C 7 11, 7 22, 24 23"
          fill="none"
          stroke="url(#rr-comet-grad)"
          strokeWidth="2.2"
          strokeLinecap="round"
          filter="url(#rr-neon)"
          className="logo-comet-arc"
        />
        {/* Glowing comet head */}
        <g className="logo-comet-head" filter="url(#rr-neon)">
          <circle cx="24" cy="23" r="3.4" fill="#00d9ff" opacity="0.45" />
          <circle cx="24" cy="23" r="1.8" fill="#ffffff" />
        </g>
        {/* Twinkling particles */}
        <circle cx="10" cy="14" r="0.8" fill="#7df9ff" className="logo-sparkle-1" />
        <circle cx="14" cy="22" r="0.9" fill="#38bdf8" className="logo-sparkle-2" />
        <circle cx="19" cy="25" r="0.7" fill="#a5f3fc" className="logo-sparkle-3" />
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
