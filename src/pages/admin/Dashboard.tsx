import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useStore } from '../../context/StoreContext';
import { useToast } from '../../context/ToastContext';
import { BarList, ColumnChart } from '../../components/Charts';
import { Button, ButtonLink } from '../../components/ui/Button';
import { PageTitle, Photo } from '../../components/ui/Misc';
import { compactRupees, formatDate, relativeTime, rupees } from '../../lib/format';
import { Plus } from 'lucide-react';

export default function Dashboard() {
  const { properties, visits, users, inquiries, getProperty, setVisitStatus } = useStore();
  const { notify } = useToast();

  const stats = useMemo(() => {
    const listed = properties.filter((p) => p.status !== 'hidden');
    const occupied = listed.filter((p) => p.status === 'occupied').length;
    return {
      live: listed.length,
      available: listed.length - occupied,
      occupancy: listed.length ? Math.round((occupied / listed.length) * 100) : 0,
      pending: visits.filter((v) => v.status === 'pending').length,
      openInquiries: inquiries.filter((q) => q.status === 'open').length,
      avgRent: listed.length ? Math.round(listed.reduce((s, p) => s + p.rent, 0) / listed.length) : 0,
      renters: users.filter((u) => u.role === 'user').length,
      hidden: properties.length - listed.length,
    };
  }, [properties, visits, users, inquiries]);

  const weekly = useMemo(() => {
    const now = new Date();
    const start = new Date(now); start.setHours(0, 0, 0, 0); start.setDate(start.getDate() - start.getDay() - 7 * 7);
    return Array.from({ length: 8 }, (_, i) => {
      const from = new Date(start); from.setDate(from.getDate() + i * 7);
      const to = new Date(from); to.setDate(to.getDate() + 7);
      const n = visits.filter((v) => { const c = new Date(v.createdAt); return c >= from && c < to; }).length;
      return { label: i === 7 ? 'This wk' : from.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }), value: n, detail: `Week of ${formatDate(from.toISOString(), { day: 'numeric', month: 'short' })}` };
    });
  }, [visits]);

  const byCity = useMemo(() => {
    const m = new Map<string, number[]>();
    properties.filter((p) => p.status !== 'hidden').forEach((p) => m.set(p.city, [...(m.get(p.city) ?? []), p.rent]));
    return [...m.entries()].map(([city, r]) => ({ label: city, value: Math.round(r.reduce((a, b) => a + b, 0) / r.length), detail: `${r.length} listings` })).sort((a, b) => b.value - a.value);
  }, [properties]);

  const pendingList = visits.filter((v) => v.status === 'pending').sort((a, b) => a.date.localeCompare(b.date)).slice(0, 5);

  const summary: [string, string, string][] = [
    ['Live listings', String(stats.live), `${stats.available} available, ${stats.hidden} hidden`],
    ['Occupancy', `${stats.occupancy}%`, 'of live listings are let out'],
    ['Visit requests waiting', String(stats.pending), 'need a reply'],
    ['Open inquiries', String(stats.openInquiries), 'from property pages'],
    ['Average rent', compactRupees(stats.avgRent), 'across live listings'],
    ['Registered renters', String(stats.renters), 'with an account'],
  ];

  return (
    <div className="max-w-6xl">
      <PageTitle title="Overview" sub={`Today is ${formatDate(new Date().toISOString(), { weekday: 'long', day: 'numeric', month: 'long' })}.`}
        actions={<ButtonLink to="/admin/listings/new"><Plus className="size-4" />Add listing</ButtonLink>} />

      <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-mist bg-mist md:grid-cols-3 lg:grid-cols-6">
        {summary.map(([label, value, note]) => (
          <div key={label} className="bg-white p-5 last:col-span-2 md:last:col-span-1">
            <dt className="text-[13px] text-stone">{label}</dt>
            <dd className="mt-2 font-display text-[34px] leading-none tabular">{value}</dd>
            <dd className="mt-1.5 text-[12px] text-stone">{note}</dd>
          </div>
        ))}
      </dl>

      <div className="mt-8 grid gap-6 lg:grid-cols-[1.3fr_1fr]">
        <div className="rounded-2xl border border-mist bg-white p-6"><ColumnChart title="Visit requests per week" data={weekly} valueLabel="Requests" /></div>
        <div className="rounded-2xl border border-mist bg-white p-6"><BarList title="Average rent by city" data={byCity} format={compactRupees} valueLabel="Average rent" /></div>
      </div>

      <section className="mt-8 rounded-2xl border border-mist bg-white p-6">
        <div className="mb-2 flex items-baseline justify-between">
          <h2 className="font-display text-xl">Waiting for a reply</h2>
          <Link to="/admin/visits" className="text-sm font-medium text-forest hover:underline">All visit requests</Link>
        </div>
        {pendingList.length === 0 ? <p className="py-6 text-stone">You’re all caught up. New requests will appear here.</p> : (
          <ul className="divide-y divide-mist">
            {pendingList.map((v) => {
              const p = getProperty(v.propertyId);
              const u = users.find((x) => x.id === v.userId);
              return (
                <li key={v.id} className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center">
                  <Photo src={p?.images[0]} alt="" className="h-14 w-20 shrink-0 rounded-lg" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">{u?.name ?? 'Deleted user'} <span className="font-normal text-stone">wants to see</span> {p?.title ?? 'a removed listing'}</p>
                    <p className="text-sm text-stone">{formatDate(v.date, { weekday: 'short', day: 'numeric', month: 'short' })}, {v.slot}. Requested {relativeTime(v.createdAt)}. {p && rupees(p.rent)}</p>
                  </div>
                  <div className="flex gap-2">
                    <Button size="sm" variant="secondary" onClick={() => { setVisitStatus(v.id, 'declined'); notify('Visit declined'); }}>Decline</Button>
                    <Button size="sm" onClick={() => { setVisitStatus(v.id, 'confirmed'); notify('Visit confirmed'); }}>Confirm</Button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
