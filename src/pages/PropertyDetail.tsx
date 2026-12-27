import { Link, useParams } from 'react-router-dom';
import { Bath, BedDouble, Building2, CalendarDays, Check, ChevronLeft, MapPin, Navigation, Ruler, Share2, Users, Wallet } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { useToast } from '../context/ToastContext';
import { Gallery } from '../components/Gallery';
import { FavouriteButton } from '../components/FavouriteButton';
import { VisitRequestForm } from '../components/VisitRequestForm';
import { InquiryForm } from '../components/InquiryForm';
import { PropertyCard } from '../components/PropertyCard';
import { PropertyMap } from '../components/PropertyMap';
import { EmptyState, ListingBadge } from '../components/ui/Misc';
import { ButtonLink } from '../components/ui/Button';
import { availabilityLabel, formatDate, rupees, typeLabel } from '../lib/format';
import { directionsUrl, haversineKm } from '../lib/geo';
import { useAuth } from '../context/AuthContext';

export default function PropertyDetail() {
  const { id = '' } = useParams();
  const { getProperty, properties } = useStore();
  const { isAdmin } = useAuth();
  const { notify } = useToast();
  const p = getProperty(id);

  if (!p || (p.status === 'hidden' && !isAdmin))
    return (
      <div className="mx-auto max-w-xl px-5 py-24">
        <EmptyState icon={<Building2 className="size-5" />} title="This listing isn’t available" body="It may have been let out or removed by the owner. Similar homes are still on the search page." action={<ButtonLink to="/search">Browse homes</ButtonLink>} />
      </div>
    );

  const hasCoords = typeof p.latitude === 'number' && typeof p.longitude === 'number';
  const nearbyWithCoords = hasCoords
    ? properties
        .filter((x) => x.id !== p.id && x.status === 'available' && typeof x.latitude === 'number' && typeof x.longitude === 'number')
        .map((x) => ({ property: x, km: haversineKm({ lat: p.latitude!, lng: p.longitude! }, { lat: x.latitude!, lng: x.longitude! }) }))
        .filter((x) => x.km <= 15)
        .sort((a, b) => a.km - b.km)
        .slice(0, 3)
    : [];

  const similar = nearbyWithCoords.length
    ? nearbyWithCoords.map((x) => x.property)
    : properties.filter((x) => x.id !== p.id && x.status === 'available' && x.city === p.city && (x.type === p.type || Math.abs(x.rent - p.rent) < 8000)).slice(0, 3);
  const distanceById = new Map(nearbyWithCoords.map((x) => [x.property.id, x.km]));
  const perBed = p.type === 'Hostel';

  const facts = [
    [<Ruler key="r" />, 'Area', `${p.areaSqft.toLocaleString('en-IN')} sq ft`],
    [<BedDouble key="b" />, 'Furnishing', p.furnishing],
    [<Bath key="ba" />, 'Bathrooms', String(p.bathrooms)],
    [<Building2 key="f" />, 'Floor', p.floor],
    [<Users key="u" />, 'Preferred tenants', p.tenantPreference],
    [<CalendarDays key="c" />, 'Available', p.status === 'occupied' ? formatDate(p.availableFrom) : availabilityLabel(p.availableFrom, p.status)],
  ] as const;

  const share = async () => {
    try {
      if (navigator.share) await navigator.share({ title: p.title, url: location.href });
      else { await navigator.clipboard.writeText(location.href); notify('Link copied'); }
    } catch { /* share sheet dismissed */ }
  };

  return (
    <div className="mx-auto max-w-7xl px-5 pt-6 sm:px-8">
      <div className="mb-5 flex items-center justify-between gap-3">
        <Link to="/search" className="inline-flex items-center gap-1 text-sm font-medium text-stone hover:text-ink"><ChevronLeft className="size-4" />All homes</Link>
        <div className="flex gap-2">
          <button onClick={share} className="inline-flex h-10 items-center gap-2 rounded-full border border-mist bg-white px-4 text-sm font-medium hover:border-forest/40"><Share2 className="size-4" />Share</button>
          <FavouriteButton propertyId={p.id} withLabel />
        </div>
      </div>

      <Gallery images={p.images} title={p.title} />

      <div className="mt-10 grid gap-12 lg:grid-cols-[1fr_380px]">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-3 text-[13px] font-medium">
            <span className="text-forest">{typeLabel(p.type)}</span>
            {isAdmin && <ListingBadge status={p.status} />}
          </div>
          <h1 className="mt-2 font-display text-4xl leading-[1.08] sm:text-5xl text-balance">{p.title}</h1>
          <p className="mt-3 flex items-center gap-1.5 text-[15px] text-stone"><MapPin className="size-4" />{p.address}</p>

          <dl className="mt-9 grid grid-cols-2 gap-x-6 gap-y-6 border-y border-mist py-7 sm:grid-cols-3">
            {facts.map(([icon, label, value]) => (
              <div key={label} className="flex gap-3">
                <span className="mt-0.5 text-forest [&>svg]:size-[18px]">{icon}</span>
                <div><dt className="text-[13px] text-stone">{label}</dt><dd className="mt-0.5 text-[15px] font-medium">{value}</dd></div>
              </div>
            ))}
          </dl>

          <section className="mt-9">
            <h2 className="font-display text-2xl">About this home</h2>
            <p className="mt-3 max-w-[68ch] text-[16px] leading-[1.7] text-ink/85">{p.description}</p>
            <p className="mt-4 text-sm text-stone">Listed by {p.ownerName}. Updated {formatDate(p.updatedAt)}.</p>
          </section>

          <section className="mt-10">
            <h2 className="font-display text-2xl">What’s included</h2>
            <ul className="mt-4 grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-3">
              {p.amenities.map((a) => <li key={a} className="flex items-center gap-2.5 text-[15px]"><Check className="size-4 text-leaf" />{a}</li>)}
            </ul>
          </section>

          <section className="mt-12">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-2xl">Location & neighbourhood</h2>
                <p className="mt-1 text-sm text-stone">{p.address}</p>
              </div>
              <a
                href={directionsUrl(p.latitude, p.longitude, p.address)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-10 items-center gap-2 rounded-full border border-mist bg-white px-4 text-sm font-medium text-forest transition-colors hover:border-forest hover:bg-forest-soft"
              >
                <Navigation className="size-4" />Get Directions
              </a>
            </div>
            {hasCoords ? (
              <PropertyMap properties={[p, ...similar]} activeId={p.id} focusCity={p.city} heightClass="h-[340px]" />
            ) : (
              <div className="rounded-2xl border border-dashed border-mist bg-white/70 p-6 text-sm text-stone">
                Exact map coordinates have not been pinned for this listing yet. Use <strong>Get Directions</strong> above to view {p.address} on the map.
              </div>
            )}
          </section>

          {!isAdmin && (
            <section className="mt-12 rounded-2xl border border-mist bg-white p-6">
              <h2 className="font-display text-2xl">Ask a question</h2>
              <p className="mt-1 text-sm text-stone">Send a message directly to {p.ownerName} or the RentRight admin team.</p>
              <div className="mt-5">
                <InquiryForm property={p} />
              </div>
            </section>
          )}
        </div>

        <aside className="min-w-0">
          <div className="sticky top-24 rounded-2xl border border-mist bg-white p-6 shadow-[0_24px_60px_-40px_rgba(23,32,28,0.45)]">
            <p className="font-display text-[40px] leading-none tabular">{rupees(p.rent)}</p>
            <p className="mt-1.5 text-sm text-stone">per month{perBed ? ', per bed' : ''}, maintenance included</p>
            <div className="mt-5 flex items-center justify-between border-t border-mist pt-4 text-sm">
              <span className="inline-flex items-center gap-2 text-stone"><Wallet className="size-4" />Security deposit</span>
              <span className="font-medium tabular">{rupees(p.deposit)}</span>
            </div>
            <div className="mt-6 border-t border-mist pt-5">
              <h2 className="mb-4 font-display text-xl">Book a visit</h2>
              <VisitRequestForm property={p} />
            </div>
          </div>
        </aside>
      </div>

      {similar.length > 0 && (
        <section className="mt-20">
          <h2 className="font-display text-3xl">
            {nearbyWithCoords.length ? 'Nearby homes' : `Similar homes in ${p.city}`}
          </h2>
          <div className="mt-7 grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
            {similar.map((s) => {
              const km = distanceById.get(s.id);
              return (
                <div key={s.id} className="flex flex-col gap-1.5">
                  <PropertyCard property={s} />
                  {km !== undefined && (
                    <p className="text-[13px] font-medium text-forest">{km.toFixed(1)} km away</p>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
