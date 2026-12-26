import { Link } from 'react-router-dom';
import { BedDouble, MapPin, Ruler } from 'lucide-react';
import type { Property } from '../types';
import { availabilityLabel, cn, rupees, todayISO, typeLabel } from '../lib/format';
import { Photo } from './ui/Misc';
import { FavouriteButton } from './FavouriteButton';

export function PropertyCard({ property: p, compact }: { property: Property; compact?: boolean }) {
  const ready = p.status === 'available' && p.availableFrom <= todayISO();
  return (
    <article className="group relative">
      <Link to={`/property/${p.id}`} className="block rounded-[14px] focus-visible:outline-offset-4">
        <div className={cn('relative overflow-hidden rounded-[14px] bg-forest-soft', compact ? 'aspect-[5/4]' : 'aspect-[4/3]')}>
          <Photo src={p.images[0]} alt={p.title} className="size-full transition-transform duration-700 ease-out group-hover:scale-[1.03]" />
          <span className={cn(
            'absolute bottom-3 left-3 rounded-full px-2.5 py-1 text-xs font-medium backdrop-blur',
            p.status === 'occupied' ? 'bg-ink/70 text-paper' : ready ? 'bg-paper/90 text-leaf' : 'bg-paper/90 text-ink',
          )}>
            {availabilityLabel(p.availableFrom, p.status)}
          </span>
        </div>
        <div className="mt-3.5 flex items-baseline justify-between gap-3">
          <p className="font-display tabular text-[26px] leading-none">
            {rupees(p.rent)}<span className="ml-1 font-sans text-[13px] text-stone">/month</span>
          </p>
          <p className="shrink-0 text-[13px] font-medium text-forest">{typeLabel(p.type)}</p>
        </div>
        <h3 className="mt-2 line-clamp-1 text-[15px] font-medium text-ink">{p.title}</h3>
        <p className="mt-1 flex items-center gap-1 text-[13px] text-stone">
          <MapPin className="size-3.5" />{p.locality}, {p.city}
        </p>
        {!compact && (
          <p className="mt-2.5 flex gap-4 text-[13px] text-stone">
            <span className="inline-flex items-center gap-1.5"><Ruler className="size-3.5" />{p.areaSqft.toLocaleString('en-IN')} sq ft</span>
            <span className="inline-flex items-center gap-1.5"><BedDouble className="size-3.5" />{p.furnishing}</span>
          </p>
        )}
      </Link>
      <FavouriteButton propertyId={p.id} className="absolute top-3 right-3" />
    </article>
  );
}
