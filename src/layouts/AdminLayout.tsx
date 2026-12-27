import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  Building2,
  CalendarClock,
  ExternalLink,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  Plus,
  Server,
  UploadCloud,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useStore } from '../context/StoreContext';
import { Logo } from '../components/ui/Misc';
import { cn } from '../lib/format';

export function AdminLayout() {
  const { user, logout } = useAuth();
  const { notify } = useToast();
  const { visits, inquiries, dbBackend, unsyncedProperties, uploadUnsynced, discardUnsynced } = useStore();
  const [uploading, setUploading] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [location.pathname]);
  const pending = visits.filter((v) => v.status === 'pending').length;
  const openInquiries = inquiries.filter((q) => q.status === 'open').length;

  const items = [
    { to: '/admin', label: 'Overview', icon: LayoutDashboard, end: true },
    { to: '/admin/listings', label: 'Listings', icon: Building2 },
    { to: '/admin/visits', label: 'Visit requests', icon: CalendarClock, badge: pending },
    { to: '/admin/inquiries', label: 'Inquiries', icon: MessageSquare, badge: openInquiries },
    { to: '/admin/users', label: 'Users', icon: Users },
    { to: '/admin/apis', label: 'APIs', icon: Server },
  ];

  const sidebar = (
    <div className="flex h-full flex-col bg-forest-deep px-4 py-6 text-paper">
      <Link to="/admin" className="px-2"><Logo light /></Link>
      <div className="mt-2 flex items-center gap-2 px-2">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-2.5 py-0.5 text-[11px] font-medium text-paper/85">
          <span className={cn('size-1.5 rounded-full', dbBackend !== 'local' ? 'bg-emerald-400' : 'bg-amber-300')} />
          {dbBackend === 'supabase' ? 'Supabase DB' : dbBackend === 'api' ? 'Local API' : 'Browser local'}
        </span>
      </div>

      <Link
        to="/admin/listings/new"
        className="mt-6 flex items-center justify-center gap-2 rounded-xl bg-brass px-3 py-2.5 text-[14px] font-medium text-white transition-opacity hover:opacity-90"
      >
        <Plus className="size-4" />Add property
      </Link>

      <nav className="mt-6 flex flex-col gap-1" aria-label="Admin">
        {items.map(({ to, label, icon: Icon, end, badge }) => (
          <NavLink key={to} to={to} end={end}
            className={({ isActive }) => cn('flex items-center gap-3 rounded-lg px-3 py-2.5 text-[14px] font-medium transition-colors', isActive ? 'bg-white/10 text-paper' : 'text-paper/65 hover:bg-white/5 hover:text-paper')}>
            <Icon className="size-[18px]" strokeWidth={1.75} />{label}
            {!!badge && <span className="ml-auto rounded-full bg-brass px-2 text-xs text-white tabular">{badge}</span>}
          </NavLink>
        ))}
      </nav>
      <div className="mt-auto flex flex-col gap-1 border-t border-white/10 pt-4">
        <Link to="/" className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-[14px] text-paper/65 hover:bg-white/5 hover:text-paper">
          <ExternalLink className="size-[18px]" />View public site
        </Link>
        <button onClick={async () => {
          const result = await logout();
          if (!result.ok) { notify(result.error, 'error'); return; }
          navigate('/');
        }} className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-left text-[14px] text-paper/65 hover:bg-white/5 hover:text-paper">
          <LogOut className="size-[18px]" />Log out
        </button>
        <p className="mt-3 truncate px-3 text-[13px] text-paper/45">{user?.name}, {user?.email}</p>
      </div>
    </div>
  );

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[248px_1fr]">
      <aside className="sticky top-0 hidden h-dvh lg:block">{sidebar}</aside>
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-mist bg-paper/90 px-5 backdrop-blur lg:hidden">
        <Logo />
        <button onClick={() => setOpen(true)} className="rounded-full p-2" aria-label="Open admin menu"><Menu className="size-5" /></button>
      </header>
      {open && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="anim-fade absolute inset-0 bg-ink/40" onClick={() => setOpen(false)} />
          <div className="anim-fade absolute inset-y-0 left-0 w-72">{sidebar}</div>
          <button onClick={() => setOpen(false)} className="absolute top-4 left-[300px] rounded-full bg-paper p-2" aria-label="Close menu"><X className="size-5" /></button>
        </div>
      )}
      <main className="min-w-0 px-5 py-8 sm:px-8 lg:px-12 lg:py-12">
        {dbBackend === 'local' && (
          <div role="alert" className="mb-6 flex max-w-6xl items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
            <AlertTriangle className="mt-0.5 size-5 shrink-0" />
            <div>
              <p className="font-medium">The database isn’t connected, so listings are only saved in this browser.</p>
              <p className="mt-1 text-amber-900/80">
                Visitors on other phones or computers won’t see them. Run <code className="rounded bg-white/70 px-1">supabase/schema.sql</code> in
                your Supabase dashboard (SQL Editor), then reload this page.
              </p>
            </div>
          </div>
        )}
        {dbBackend === 'supabase' && unsyncedProperties.length > 0 && (
          <div role="status" className="mb-6 flex max-w-6xl flex-wrap items-center gap-3 rounded-2xl border border-sky-200 bg-sky-50 p-4 text-sm text-sky-900">
            <UploadCloud className="size-5 shrink-0" />
            <p className="min-w-0 flex-1">
              <span className="font-medium">{unsyncedProperties.length} {unsyncedProperties.length === 1 ? 'listing is' : 'listings are'} saved only on this device.</span>{' '}
              Upload them so every device can see them.
            </p>
            <button disabled={uploading} onClick={async () => {
              setUploading(true);
              const r = await uploadUnsynced();
              setUploading(false);
              if (r.failed) notify(`Uploaded ${r.uploaded}, ${r.failed} failed: ${r.error}`, 'error');
              else notify(`Uploaded ${r.uploaded} ${r.uploaded === 1 ? 'listing' : 'listings'} to the database`);
            }} className="rounded-full bg-sky-700 px-4 py-1.5 font-medium text-white hover:opacity-90 disabled:opacity-60">
              {uploading ? 'Uploading…' : 'Upload now'}
            </button>
            <button disabled={uploading} onClick={() => { if (confirm('Discard these device-only listings? This cannot be undone.')) discardUnsynced(); }}
              className="rounded-full px-3 py-1.5 font-medium text-sky-900/70 hover:bg-sky-100">Discard</button>
          </div>
        )}
        <Outlet />
      </main>
    </div>
  );
}
