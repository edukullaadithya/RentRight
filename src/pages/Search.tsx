import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { LayoutGrid, MapPin, SearchX, SlidersHorizontal, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { activeFilterCount, applyFilters, EMPTY_FILTERS, parseFilters, toParams, type Filters, type SortKey } from '../lib/filters';
import { FilterPanel } from '../components/FilterPanel';
import { AiSearch } from '../components/AiSearch';
import { PropertyCard } from '../components/PropertyCard';
import { PropertyMap } from '../components/PropertyMap';
import { Button } from '../components/ui/Button';
import { Select } from '../components/ui/Field';
import { EmptyState } from '../components/ui/Misc';
import { Modal } from '../components/ui/Modal';
import { cn, typeLabel } from '../lib/format';
import { DEFAULT_CITIES } from '../types';

const PAGE = 12;

export default function Search() {
  const { properties } = useStore();
  const [sp, setSp] = useSearchParams();
  const filters = parseFilters(sp);
  const [drawer, setDrawer] = useState(false);
  const [shown, setShown] = useState(PAGE);
  const [view, setView] = useState<'grid' | 'map'>('grid');
  const cities = useMemo(() => [...new Set([...DEFAULT_CITIES, ...properties.map((p) => p.city)])].sort(), [properties]);
  const results = useMemo(() => applyFilters(properties, filters), [properties, sp]); // eslint-disable-line react-hooks/exhaustive-deps
  const count = activeFilterCount(filters);

  const update = (f: Filters) => { setSp(toParams(f), { replace: true }); setShown(PAGE); };
  const clear = () => update({ ...EMPTY_FILTERS, sort: filters.sort });

  const heading = [
    filters.types.length === 1 ? `${typeLabel(filters.types[0])}s` : filters.types.length ? 'Homes' : 'Homes for rent',
    filters.city ? `in ${filters.city}` : '',
  ].filter(Boolean).join(' ');

  const pills: [string, () => void][] = [
    ...(filters.city ? [[filters.city, () => update({ ...filters, city: '' })] as [string, () => void]] : []),
    ...(filters.q ? [[`“${filters.q}”`, () => update({ ...filters, q: '' })] as [string, () => void]] : []),
    ...filters.types.map((t) => [typeLabel(t), () => update({ ...filters, types: filters.types.filter((x) => x !== t) })] as [string, () => void]),
    ...(filters.min != null || filters.max != null
      ? [[`${filters.min != null ? `₹${filters.min.toLocaleString('en-IN')}` : '₹0'} – ${filters.max != null ? `₹${filters.max.toLocaleString('en-IN')}` : 'any'}`, () => update({ ...filters, min: null, max: null })] as [string, () => void]]
      : []),
    ...filters.furnishing.map((f) => [f, () => update({ ...filters, furnishing: filters.furnishing.filter((x) => x !== f) })] as [string, () => void]),
    ...(filters.readyNow ? [['Ready to move in', () => update({ ...filters, readyNow: false })] as [string, () => void]] : []),
    ...(filters.nearLat != null && filters.nearLng != null
      ? [[`Within ${filters.radiusKm ?? 10} km`, () => update({ ...filters, nearLat: null, nearLng: null, radiusKm: null, sort: filters.sort === 'nearest' ? 'recommended' : filters.sort })] as [string, () => void]]
      : []),
    ...filters.amenities.map((a) => [a, () => update({ ...filters, amenities: filters.amenities.filter((x) => x !== a) })] as [string, () => void]),
  ];

  return (
    <div className="mx-auto max-w-7xl px-5 pt-10 sm:px-8">
      <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-4xl leading-tight sm:text-5xl">{heading}</h1>
          <p className="mt-2 text-[15px] text-stone tabular" aria-live="polite">{results.length} {results.length === 1 ? 'listing' : 'listings'} match</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-full border border-mist bg-white p-1" role="group" aria-label="Results view">
            <button
              type="button"
              onClick={() => setView('grid')}
              className={cn('inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition-colors', view === 'grid' ? 'bg-forest text-paper' : 'text-stone hover:text-ink')}
            >
              <LayoutGrid className="size-3.5" />List
            </button>
            <button
              type="button"
              onClick={() => setView('map')}
              className={cn('inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition-colors', view === 'map' ? 'bg-forest text-paper' : 'text-stone hover:text-ink')}
            >
              <MapPin className="size-3.5" />Map
            </button>
          </div>
          <Button variant="secondary" className="lg:hidden" onClick={() => setDrawer(true)}>
            <SlidersHorizontal className="size-4" />Filters{count > 0 && <span className="rounded-full bg-forest px-1.5 text-xs text-paper tabular">{count}</span>}
          </Button>
          <Select aria-label="Sort by" className="h-10! w-auto! rounded-full text-sm" value={filters.sort} onChange={(e) => update({ ...filters, sort: e.target.value as SortKey })}>
            <option value="recommended">Available first</option>
            <option value="newest">Newest listings</option>
            <option value="rent-asc">Rent: low to high</option>
            <option value="rent-desc">Rent: high to low</option>
            {filters.nearLat != null && filters.nearLng != null && <option value="nearest">Nearest first</option>}
          </Select>
        </div>
      </div>

      <AiSearch sort={filters.sort} className="mt-6" />

      {pills.length > 0 && (
        <div className="mt-5 flex flex-wrap items-center gap-2">
          {pills.map(([label, remove]) => (
            <button key={label} onClick={remove} className="inline-flex h-8 items-center gap-1.5 rounded-full bg-forest-soft pr-2.5 pl-3 text-[13px] font-medium text-forest hover:bg-[#d4e0d6]" aria-label={`Remove filter ${label}`}>
              {label}<X className="size-3.5" />
            </button>
          ))}
          <button onClick={clear} className="ml-1 text-[13px] font-medium text-stone underline underline-offset-4 hover:text-ink">Clear all</button>
        </div>
      )}

      <div className="mt-8 grid gap-10 lg:grid-cols-[280px_1fr]">
        <aside className="hidden lg:block">
          <div className="sticky top-24 max-h-[calc(100dvh-7rem)] overflow-y-auto pr-2 pb-8">
            <FilterPanel value={filters} onChange={update} cities={cities} />
          </div>
        </aside>

        <div>
          {results.length === 0 ? (
            <EmptyState icon={<SearchX className="size-5" />} title="No homes match these filters" body="Remove a filter or widen the rent range to see more homes." action={<Button onClick={clear}>Clear filters</Button>} />
          ) : view === 'map' ? (
            <div className="flex flex-col gap-3">
              <PropertyMap
                properties={results}
                focusCity={filters.city || undefined}
                userCenter={filters.nearLat != null && filters.nearLng != null ? { lat: filters.nearLat, lng: filters.nearLng } : null}
                radiusKm={filters.radiusKm ?? (filters.nearLat != null ? 10 : null)}
                heightClass="h-[540px]"
              />
              <p className="text-[13px] text-stone">
                Showing {results.filter((p) => typeof p.latitude === 'number' && typeof p.longitude === 'number').length} of {results.length} matching listings with map pins. Click any rental price badge to preview.
              </p>
            </div>
          ) : (
            <>
              <div className="grid gap-x-6 gap-y-10 sm:grid-cols-2 xl:grid-cols-3">
                {results.slice(0, shown).map((p) => <PropertyCard key={p.id} property={p} />)}
              </div>
              {shown < results.length && (
                <div className="mt-12 flex justify-center">
                  <Button variant="secondary" onClick={() => setShown((s) => s + PAGE)}>Show {Math.min(PAGE, results.length - shown)} more</Button>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      <Modal open={drawer} onClose={() => setDrawer(false)} side title="Filters"
        footer={<><Button variant="ghost" onClick={clear}>Clear all</Button><Button onClick={() => setDrawer(false)}>Show {results.length} homes</Button></>}>
        <FilterPanel value={filters} onChange={update} cities={cities} />
      </Modal>
    </div>
  );
}
