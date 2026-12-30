import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { Building2, ChevronDown, Heart, Home, LayoutDashboard, LogOut, Menu, UserRound, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { Logo } from '../components/ui/Misc';
import { ButtonLink } from '../components/ui/Button';
import { cn } from '../lib/format';

const navClass = ({ isActive }: { isActive: boolean }) =>
  cn('rounded-full px-3.5 py-2 text-[14px] font-medium transition-colors', isActive ? 'bg-forest-soft text-forest' : 'text-ink hover:bg-paper-2');

function AccountMenu() {
  const { user, isAdmin, logout } = useAuth();
  const { notify } = useToast();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const close = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && setOpen(false);
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);
  if (!user) return null;
  const initials = user.name.split(' ').map((s) => s[0]).slice(0, 2).join('');

  return (
    <div ref={ref} className="relative">
      <button onClick={() => setOpen((o) => !o)} aria-expanded={open} className="flex items-center gap-2 rounded-full border border-mist bg-white py-1 pr-3 pl-1 hover:border-forest/40">
        <span className="flex size-8 items-center justify-center rounded-full bg-forest text-[12px] font-semibold text-paper">{initials}</span>
        <span className="hidden text-sm font-medium lg:inline">{user.name.split(' ')[0]}</span>
        <ChevronDown className="size-4 text-stone" />
      </button>
      {open && (
        <div className="anim-sheet absolute right-0 z-40 mt-2 w-60 overflow-hidden rounded-xl border border-mist bg-white py-1.5 shadow-[0_18px_40px_-18px_rgba(23,32,28,0.35)]">
          <div className="border-b border-mist px-4 pt-2 pb-3">
            <div className="flex items-center justify-between gap-2">
              <p className="truncate text-sm font-medium">{user.name}</p>
              <span className={cn('rounded-full px-2 py-0.5 text-[11px] font-medium capitalize', isAdmin ? 'bg-brass/15 text-brass' : 'bg-forest-soft text-forest')}>
                {isAdmin ? 'Admin' : 'Renter'}
              </span>
            </div>
            <p className="truncate text-[13px] text-stone">{user.email}</p>
          </div>
          {isAdmin ? (
            <>
              <MenuLink to="/admin" icon={<LayoutDashboard className="size-4" />} onClick={() => setOpen(false)}>Admin dashboard</MenuLink>
              <MenuLink to="/admin/listings/new" icon={<Building2 className="size-4" />} onClick={() => setOpen(false)}>Add a property</MenuLink>
            </>
          ) : (
            <>
              <MenuLink to="/account?tab=saved" icon={<Heart className="size-4" />} onClick={() => setOpen(false)}>Shortlist</MenuLink>
              <MenuLink to="/account?tab=visits" icon={<UserRound className="size-4" />} onClick={() => setOpen(false)}>Profile and visits</MenuLink>
            </>
          )}
          <button
            onClick={async () => {
              const result = await logout();
              if (!result.ok) { notify(result.error, 'error'); return; }
              setOpen(false); notify('Logged out'); navigate('/');
            }}
            className="flex w-full items-center gap-3 px-4 py-2.5 text-left text-sm text-rust hover:bg-paper"
          >
            <LogOut className="size-4" />Log out
          </button>
        </div>
      )}
    </div>
  );
}

function MenuLink({ to, icon, children, onClick }: { to: string; icon: React.ReactNode; children: React.ReactNode; onClick: () => void }) {
  return <Link to={to} onClick={onClick} className="flex items-center gap-3 px-4 py-2.5 text-sm hover:bg-paper">{icon}{children}</Link>;
}

export function PublicLayout() {
  const { user, isAdmin } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();
  useEffect(() => { setMobileOpen(false); window.scrollTo({ top: 0 }); }, [location.pathname]);

  const links = (
    <>
      <NavLink to="/search" end className={navClass}>Find a home</NavLink>
      <NavLink to="/search?type=Room,Hostel" className={() => navClass({ isActive: location.search.includes('type=Room,Hostel') })}>Rooms and hostels</NavLink>
      {user && !isAdmin && <NavLink to="/account" className={navClass}>My shortlist</NavLink>}
      {isAdmin && <NavLink to="/admin" className={navClass}>Admin</NavLink>}
    </>
  );

  return (
    <div className="flex min-h-dvh flex-col">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded focus:bg-white focus:px-3 focus:py-2">Skip to content</a>
      <header className="sticky top-0 z-30 border-b border-mist/80 bg-paper/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-2 px-4 sm:gap-4 sm:px-8">
          <Link to="/" aria-label="RentRight home"><Logo /></Link>
          <nav className="hidden items-center gap-1 md:flex" aria-label="Main">{links}</nav>
          <div className="flex items-center gap-2">
            {location.pathname === '/login' && (
              <ButtonLink to="/" variant="secondary" size="sm">
                <Home className="size-4" />Home
              </ButtonLink>
            )}
            {user ? <AccountMenu /> : (
              <>
                {location.pathname !== '/login' && (
                  <span className="hidden sm:block"><ButtonLink to="/login" variant="ghost" size="sm">Log in</ButtonLink></span>
                )}
                <ButtonLink to="/signup" size="sm"><span className="min-[380px]:hidden">Sign up</span><span className="hidden min-[380px]:inline">Create account</span></ButtonLink>
              </>
            )}
            <button className="-mr-1 shrink-0 rounded-full p-2 md:hidden" onClick={() => setMobileOpen((o) => !o)} aria-label="Menu" aria-expanded={mobileOpen}>
              {mobileOpen ? <X className="size-5" /> : <Menu className="size-5" />}
            </button>
          </div>
        </div>
        {mobileOpen && (
          <nav className="anim-fade flex flex-col gap-1 border-t border-mist px-5 py-3 md:hidden" aria-label="Mobile">
            {links}
            {!user && <NavLink to="/login" className={navClass}>Log in</NavLink>}
          </nav>
        )}
      </header>

      <main id="main" className="flex-1"><Outlet /></main>

      <footer className="mt-24 bg-forest-deep text-paper/75">
        <div className="mx-auto grid max-w-7xl gap-10 px-5 py-14 sm:px-8 md:grid-cols-[1.4fr_1fr_1fr_1fr]">
          <div>
            <Logo light />
            <p className="mt-4 max-w-xs text-sm leading-relaxed">Verified flats, rooms and hostels across six Indian cities. Every listing is checked in person before it goes live.</p>
          </div>
          <FooterCol title="Cities" items={['Bengaluru', 'Pune', 'Hyderabad', 'Mumbai', 'Chennai', 'Gurugram'].map((c) => [c, `/search?city=${c}`])} />
          <FooterCol title="Homes" items={[['1BHK flats', '/search?type=1BHK'], ['2BHK flats', '/search?type=2BHK'], ['3BHK flats', '/search?type=3BHK'], ['Rooms', '/search?type=Room'], ['Hostels and PGs', '/search?type=Hostel']]} />
          <FooterCol title="Accounts" items={[['Log in', '/login'], ['Create renter account', '/signup?role=user'], ['Create admin account', '/signup?role=admin']]} />
        </div>
        <div className="border-t border-white/10">
          <p className="mx-auto max-w-7xl px-5 py-5 text-[13px] text-paper/50 sm:px-8">© {new Date().getFullYear()} RentRight Homes Pvt. Ltd. Demo application with sample data.
            <span className="mx-2">·</span><Link to="/privacy" className="hover:text-paper">Privacy policy</Link>
            <span className="mx-2">·</span><Link to="/terms" className="hover:text-paper">Terms of service</Link>
          </p>
        </div>
      </footer>
    </div>
  );
}

function FooterCol({ title, items }: { title: string; items: string[][] }) {
  return (
    <div>
      <h3 className="font-display text-lg text-paper">{title}</h3>
      <ul className="mt-3 flex flex-col gap-2 text-sm">
        {items.map(([label, to]) => <li key={label}><Link to={to} className="hover:text-paper">{label}</Link></li>)}
      </ul>
    </div>
  );
}
