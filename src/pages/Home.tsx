import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useStore } from '../context/StoreContext';
import { SentenceSearch } from '../components/SentenceSearch';
import { AiSearch } from '../components/AiSearch';
import { PropertyCard } from '../components/PropertyCard';
import { Photo } from '../components/ui/Misc';
import { compactRupees } from '../lib/format';
import { DEFAULT_CITIES } from '../types';

const CITY_PHOTOS: Record<string, string> = {
  Bengaluru: '1596176530529-78163a4f7af2',
  Mumbai: '1529253355930-ddbe423a2ac7',
  Pune: '1572782252655-9c8771392601',
  Hyderabad: '1551161242-b5af797b7233',
  Chennai: '1582510003544-4d00b7f74220',
  Gurugram: '1545324418-cc1a3fa10c00',
};

const STEPS = [
  ['Pick a slot', 'Choose a day and a one-hour window that suits you. No phone calls needed.'],
  ['We confirm with the owner', 'You hear back within a day, usually much sooner, with the exact address.'],
  ['See it in person', 'Meet our field associate at the door. If you like it, the paperwork is done online.'],
];

export default function Home() {
  const { properties } = useStore();
  const visible = properties.filter((p) => p.status !== 'hidden');
  const latest = useMemo(() => [...visible].filter((p) => p.status === 'available').sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 8), [visible]);

  const cities = useMemo(() => {
    const map = new Map<string, number[]>();
    DEFAULT_CITIES.forEach((city) => map.set(city, []));
    visible.forEach((p) => map.set(p.city, [...(map.get(p.city) ?? []), p.rent]));
    return [...map.entries()].map(([city, rents]) => {
      const sorted = [...rents].sort((a, b) => a - b);
      return { city, count: rents.length, from: sorted[0] ?? null };
    }).sort((a, b) => b.count - a.count);
  }, [visible]);

  return (
    <>
      <section className="mx-auto max-w-7xl px-5 pt-14 pb-16 sm:px-8 sm:pt-24 sm:pb-24">
        <SentenceSearch />
        <AiSearch className="mt-10" />
      </section>

      <section className="border-y border-mist bg-white/60 py-14">
        <div className="mx-auto max-w-7xl px-5 sm:px-8">
          <div className="mb-7 flex items-end justify-between gap-4">
            <h2 className="font-display text-3xl sm:text-4xl">Just listed</h2>
            {latest.length > 0 && (
              <Link to="/search?sort=newest" className="text-sm font-medium text-forest underline-offset-4 hover:underline">See all new homes</Link>
            )}
          </div>
          {latest.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-mist bg-paper/70 px-6 py-12 text-center">
              <p className="font-display text-2xl text-ink">No properties listed yet</p>
              <p className="mt-2 text-sm text-stone">
                Properties added by an admin will appear here automatically.
              </p>
            </div>
          ) : (
            <div className="no-scrollbar -mx-5 flex snap-x snap-mandatory scroll-px-5 sm:scroll-px-8 gap-5 overflow-x-auto px-5 pb-2 sm:-mx-8 sm:px-8">
              {latest.map((p) => (
                <div key={p.id} className="w-[78vw] max-w-[300px] shrink-0 snap-start"><PropertyCard property={p} compact /></div>
              ))}
            </div>
          )}
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-5 pt-20 sm:px-8">
        <h2 className="font-display text-3xl sm:text-4xl">Rent by city</h2>
        <p className="mt-2 max-w-lg text-[15px] text-stone">Starting rents across every home type we list, updated as owners change their prices.</p>
        <ul className="mt-8 grid grid-cols-2 gap-4 md:grid-cols-3">
          {cities.map((c) => (
            <li key={c.city}>
              <Link to={`/search?city=${c.city}`} className="group relative block aspect-[4/3] overflow-hidden rounded-[14px] sm:aspect-[16/10]">
                <Photo src={CITY_PHOTOS[c.city] ? `https://images.unsplash.com/photo-${CITY_PHOTOS[c.city]}?auto=format&fit=crop&w=900&q=60` : undefined} alt="" className="absolute inset-0 size-full transition-transform duration-700 group-hover:scale-[1.04]" />
                <div className="absolute inset-0 bg-gradient-to-t from-forest-deep/85 via-forest-deep/20 to-transparent" />
                <div className="absolute inset-x-4 bottom-4 text-paper">
                  <p className="font-display text-2xl leading-none sm:text-3xl">{c.city}</p>
                  <p className="mt-1.5 text-[13px] text-paper/80">
                    {c.count > 0 && c.from !== null ? `${c.count} ${c.count === 1 ? 'home' : 'homes'}, from ${compactRupees(c.from)}` : 'No homes listed yet'}
                  </p>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section className="mx-auto max-w-7xl px-5 pt-24 sm:px-8">
        <div className="grid gap-10 rounded-3xl bg-forest-deep px-7 py-12 text-paper sm:px-12 md:grid-cols-[1fr_2fr]">
          <h2 className="font-display text-3xl leading-tight sm:text-4xl">How a visit works</h2>
          <ol className="grid gap-8 sm:grid-cols-3">
            {STEPS.map(([t, b], i) => (
              <li key={t}>
                <span className="font-display text-4xl text-brass tabular">{i + 1}</span>
                <h3 className="mt-2 font-medium">{t}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-paper/70">{b}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>
    </>
  );
}
