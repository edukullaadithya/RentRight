import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, List, MapPin, Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { useToast } from '../../context/ToastContext';
import type { ListingStatus, Property } from '../../types';
import { PROPERTY_TYPES } from '../../types';
import { Button, ButtonLink } from '../../components/ui/Button';
import { Input, Select } from '../../components/ui/Field';
import { EmptyState, PageTitle, Photo } from '../../components/ui/Misc';
import { ConfirmDialog } from '../../components/ui/Modal';
import { PropertyMap } from '../../components/PropertyMap';
import { cn, formatDate, rupees, typeLabel } from '../../lib/format';

const STATUS_OPTIONS: [ListingStatus, string][] = [['available', 'Available'], ['occupied', 'Let out'], ['hidden', 'Hidden']];
const statusTone: Record<ListingStatus, string> = { available: 'text-leaf!', occupied: 'text-amber!', hidden: 'text-stone!' };

function RentEditor({ p }: { p: Property }) {
  const { updateProperty } = useStore();
  const { notify } = useToast();
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(String(p.rent));
  const save = () => {
    const n = Number(value);
    if (!n || n < 1000) { notify('Rent must be at least ₹1,000', 'error'); return; }
    if (n !== p.rent) { updateProperty(p.id, { rent: n }); notify(`Rent for ${p.title} updated to ${rupees(n)}`); }
    setEditing(false);
  };
  if (!editing)
    return (
      <button onClick={() => { setValue(String(p.rent)); setEditing(true); }} className="group inline-flex items-center gap-1.5 rounded-md px-1.5 py-1 font-medium tabular hover:bg-paper-2" aria-label={`Edit rent, currently ${rupees(p.rent)}`}>
        {rupees(p.rent)}<Pencil className="size-3 text-stone opacity-0 group-hover:opacity-100" />
      </button>
    );
  return (
    <form onSubmit={(e) => { e.preventDefault(); save(); }} className="flex items-center gap-1">
      <Input autoFocus type="number" step={500} value={value} onChange={(e) => setValue(e.target.value)} className="h-8! w-28 px-2 text-sm" aria-label="Monthly rent"
        onKeyDown={(e) => e.key === 'Escape' && setEditing(false)} />
      <button type="submit" className="rounded-md p-1.5 text-leaf hover:bg-forest-soft" aria-label="Save rent"><Check className="size-4" /></button>
      <button type="button" onClick={() => setEditing(false)} className="rounded-md p-1.5 text-stone hover:bg-paper-2" aria-label="Cancel"><X className="size-4" /></button>
    </form>
  );
}

function StatusSelect({ p }: { p: Property }) {
  const { updateProperty } = useStore();
  const { notify } = useToast();
  return (
    <Select aria-label="Availability" value={p.status} className={cn('h-8! w-32 rounded-full py-0 pl-3 text-[13px] font-medium', statusTone[p.status])}
      onChange={(e) => { const s = e.target.value as ListingStatus; updateProperty(p.id, { status: s }); notify(`${p.title} marked ${STATUS_OPTIONS.find(([k]) => k === s)![1].toLowerCase()}`); }}>
      {STATUS_OPTIONS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
    </Select>
  );
}

export default function Listings() {
  const { properties, deleteProperty, visits } = useStore();
  const { notify } = useToast();
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('');
  const [type, setType] = useState('');
  const [view, setView] = useState<'list' | 'map'>('list');
  const [deleting, setDeleting] = useState<Property | null>(null);

  const rows = useMemo(() => {
    const s = q.trim().toLowerCase();
    return properties
      .filter((p) => (!status || p.status === status) && (!type || p.type === type) && (!s || `${p.title} ${p.locality} ${p.city} ${p.id}`.toLowerCase().includes(s)))
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }, [properties, q, status, type]);

  const visitCount = (id: string) => visits.filter((v) => v.propertyId === id && ['pending', 'confirmed'].includes(v.status)).length;

  return (
    <div className="max-w-6xl">
      <PageTitle title="Listings" sub={`${properties.length} properties on RentRight. Click a rent to change it.`}
        actions={
          <div className="flex items-center gap-2">
            <div className="inline-flex rounded-full border border-mist bg-white p-1" role="group" aria-label="View mode">
              <button
                type="button"
                onClick={() => setView('list')}
                className={cn('inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition-colors', view === 'list' ? 'bg-forest text-paper' : 'text-stone hover:text-ink')}
              >
                <List className="size-3.5" />List
              </button>
              <button
                type="button"
                onClick={() => setView('map')}
                className={cn('inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition-colors', view === 'map' ? 'bg-forest text-paper' : 'text-stone hover:text-ink')}
              >
                <MapPin className="size-3.5" />Map
              </button>
            </div>
            <ButtonLink to="/admin/listings/new"><Plus className="size-4" />Add listing</ButtonLink>
          </div>
        } />

      <div className="mb-5 flex flex-col gap-2 sm:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-stone" />
          <Input placeholder="Search by title, locality or city" aria-label="Search listings" value={q} onChange={(e) => setQ(e.target.value)} className="pl-10" />
        </div>
        <Select aria-label="Filter by status" value={status} onChange={(e) => setStatus(e.target.value)} className="sm:w-40">
          <option value="">Any status</option>
          {STATUS_OPTIONS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
        </Select>
        <Select aria-label="Filter by type" value={type} onChange={(e) => setType(e.target.value)} className="sm:w-40">
          <option value="">Any type</option>
          {PROPERTY_TYPES.map((t) => <option key={t} value={t}>{typeLabel(t)}</option>)}
        </Select>
      </div>

      {rows.length === 0 ? (
        <EmptyState icon={<Search className="size-5" />} title="No listings found" body="Try a different search, or clear the status and type filters." action={<Button variant="secondary" onClick={() => { setQ(''); setStatus(''); setType(''); }}>Clear filters</Button>} />
      ) : view === 'map' ? (
        <div className="flex flex-col gap-3">
          <PropertyMap properties={rows} adminLinks heightClass="h-[520px]" />
          <p className="text-[13px] text-stone">
            Showing {rows.filter((p) => typeof p.latitude === 'number' && typeof p.longitude === 'number').length} of {rows.length} filtered listings with map pins. Click any price pin to preview or edit.
          </p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-mist bg-white">
          <table className="w-full text-sm">
            <thead className="hidden border-b border-mist bg-paper/60 text-left text-[13px] text-stone md:table-header-group">
              <tr>
                <th className="px-5 py-3 font-medium">Property</th>
                <th className="px-3 py-3 font-medium">Type</th>
                <th className="px-3 py-3 font-medium">Rent</th>
                <th className="px-3 py-3 font-medium">Availability</th>
                <th className="px-3 py-3 font-medium">Updated</th>
                <th className="px-5 py-3"><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-mist">
              {rows.map((p) => (
                <tr key={p.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-4 md:table-row md:p-0">
                  <td className="w-full md:w-auto md:px-5 md:py-3">
                    <div className="flex items-center gap-3">
                      <Photo src={p.images[0]} alt="" className="h-12 w-16 shrink-0 rounded-md" />
                      <div className="min-w-0">
                        <Link to={`/property/${p.id}`} className="block max-w-[28ch] truncate font-medium hover:underline">{p.title}</Link>
                        <p className="text-[13px] text-stone">{p.locality}, {p.city}{visitCount(p.id) > 0 && <span className="text-forest">, {visitCount(p.id)} upcoming {visitCount(p.id) === 1 ? 'visit' : 'visits'}</span>}</p>
                      </div>
                    </div>
                  </td>
                  <td className="text-stone md:px-3 md:py-3">{typeLabel(p.type)}</td>
                  <td className="md:px-3 md:py-3"><RentEditor p={p} /></td>
                  <td className="md:px-3 md:py-3"><StatusSelect p={p} /></td>
                  <td className="hidden text-stone md:table-cell md:px-3 md:py-3">{formatDate(p.updatedAt, { day: 'numeric', month: 'short' })}</td>
                  <td className="ml-auto md:px-5 md:py-3">
                    <div className="flex justify-end gap-1">
                      <Link to={`/admin/listings/${p.id}`} className="rounded-full p-2 text-stone hover:bg-paper-2 hover:text-ink" aria-label={`Edit ${p.title}`}><Pencil className="size-4" /></Link>
                      <button onClick={() => setDeleting(p)} className="rounded-full p-2 text-stone hover:bg-rust-soft hover:text-rust" aria-label={`Delete ${p.title}`}><Trash2 className="size-4" /></button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <ConfirmDialog open={!!deleting} onClose={() => setDeleting(null)} title="Delete this listing?" confirmLabel="Delete listing"
        body={<>“{deleting?.title}” and its visit requests will be removed for good. To take it off the site for now, set it to Hidden instead.</>}
        onConfirm={() => { if (deleting) { deleteProperty(deleting.id); notify('Listing deleted'); } }} />
    </div>
  );
}
