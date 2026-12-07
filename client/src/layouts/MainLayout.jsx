import { lazy, Suspense, useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { toast } from 'sonner';
import {
  CalendarDays,
  Compass,
  Home,
  LayoutDashboard,
  LogOut,
  Moon,
  Plus,
  Search,
  Settings,
  Sun,
  User,
  UserPen,
  Users,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/context/ThemeContext';
import { Avatar, Button, Dropdown, DropdownItem, DropdownLabel, DropdownSeparator, Logo, PageLoader, Skeleton } from '@/components/ui';
import { NotificationBell } from '@/components/layout/NotificationBell';
import { cn } from '@/lib/utils';

// Loaded on first use so the composer stays out of the entry chunk and its preload list.
const loadQuickPost = () => import('@/components/posts/QuickPostModal');
const QuickPostModal = lazy(loadQuickPost);

const NAV = [
  { to: '/home', label: 'Home', icon: Home },
  { to: '/explore', label: 'Explore', icon: Compass },
  { to: '/events', label: 'Events', icon: CalendarDays },
];

export function ThemeToggle({ className }) {
  const { resolved, toggle } = useTheme();
  return (
    <button
      type="button"
      onClick={toggle}
      className={cn('relative flex h-10 w-10 items-center justify-center overflow-hidden rounded-xl text-muted transition hover:bg-surface-2 hover:text-ink', className)}
      aria-label={resolved === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
    >
      <motion.span key={resolved} initial={{ y: 18, rotate: -90, opacity: 0 }} animate={{ y: 0, rotate: 0, opacity: 1 }} transition={{ type: 'spring', stiffness: 300, damping: 20 }}>
        {resolved === 'dark' ? <Moon size={19} /> : <Sun size={19} />}
      </motion.span>
    </button>
  );
}

function SearchBox() {
  const navigate = useNavigate();
  const location = useLocation();
  // Mirror Explore's search term; clear the box once the visitor leaves Explore.
  const urlTerm = location.pathname === '/explore' ? new URLSearchParams(location.search).get('search') || '' : '';
  const [q, setQ] = useState(urlTerm);
  const [syncedTerm, setSyncedTerm] = useState(urlTerm);
  if (urlTerm !== syncedTerm) {
    setSyncedTerm(urlTerm);
    setQ(urlTerm);
  }
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        // The API caps `search` at 100 characters; cap here too so Explore never gets a 400.
        const term = q.trim().slice(0, 100).trim();
        navigate(term ? `/explore?search=${encodeURIComponent(term)}` : '/explore');
      }}
      className="relative hidden w-full max-w-xs md:block"
      role="search"
    >
      <Search size={17} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-subtle" />
      <input
        value={q}
        onChange={(e) => setQ(e.target.value)}
        maxLength={100}
        placeholder="Search towns, villages, cities..."
        aria-label="Search communities"
        className="h-10 w-full rounded-xl border border-transparent bg-surface-2 pl-10 pr-3 text-sm text-ink outline-none transition placeholder:text-subtle focus:border-brand-300 focus:bg-surface focus:ring-4 focus:ring-brand-500/10"
      />
    </form>
  );
}

function UserMenu() {
  const { user, logout, isPlatformAdmin } = useAuth();
  const navigate = useNavigate();
  return (
    <Dropdown
      trigger={(open) => (
        <button
          type="button"
          className={cn('flex items-center gap-2 rounded-full p-0.5 transition hover:ring-4 hover:ring-brand-500/15', open && 'ring-4 ring-brand-500/20')}
          aria-label="Account menu"
          aria-haspopup="menu"
          aria-expanded={open}
        >
          <Avatar user={user} size="md" />
        </button>
      )}
      width="w-64"
    >
      <div className="flex items-center gap-3 px-3 py-2.5">
        <Avatar user={user} size="md" />
        <div className="min-w-0">
          <p className="truncate text-sm font-bold text-ink">{user.name}</p>
          <p className="truncate text-xs text-muted">{user.email}</p>
        </div>
      </div>
      <DropdownSeparator />
      <DropdownItem icon={User} to={`/u/${user._id}`}>Your profile</DropdownItem>
      <DropdownItem icon={UserPen} to="/profile/edit">Edit profile</DropdownItem>
      <DropdownItem icon={Users} to="/home?tab=communities">Your communities</DropdownItem>
      <DropdownItem icon={Plus} to="/communities/new">Request a community</DropdownItem>
      <DropdownItem icon={Settings} to="/settings">Settings</DropdownItem>
      {isPlatformAdmin && (
        <>
          <DropdownSeparator />
          <DropdownLabel>Platform</DropdownLabel>
          <DropdownItem icon={LayoutDashboard} to="/admin">Admin dashboard</DropdownItem>
        </>
      )}
      <DropdownSeparator />
      <DropdownItem
        icon={LogOut}
        danger
        onClick={async () => {
          await logout();
          toast.success('You have been logged out. See you soon!');
          navigate('/');
        }}
      >
        Log out
      </DropdownItem>
    </Dropdown>
  );
}

function Navbar({ onCreate }) {
  const { user, isLoading, isPlatformAdmin } = useAuth();
  const location = useLocation();
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);
  return (
    <header className={cn('glass sticky top-0 z-40 border-b transition-all duration-300', scrolled ? 'border-line shadow-(--shadow-soft)' : 'border-transparent')}>
      <div className="mx-auto flex h-16 max-w-7xl items-center gap-3 px-4 sm:gap-4 sm:px-6 lg:px-8">
        {/* Wordmark hidden on phones so the row fits 360px screens; the mark keeps its aria-label. */}
        <Logo to={user ? '/home' : '/'} className="shrink-0" textClassName="hidden sm:inline" size={34} />
        <nav className="ml-4 hidden items-center gap-1 lg:flex" aria-label="Main">
          {NAV.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                cn('relative flex h-10 items-center gap-2 rounded-xl px-3.5 text-sm font-semibold transition-colors', isActive ? 'text-ink' : 'text-muted hover:bg-surface-2 hover:text-ink')
              }
            >
              {({ isActive }) => (
                <>
                  {isActive && <motion.span layoutId="nav-pill" className="absolute inset-0 rounded-xl bg-surface-2" transition={{ type: 'spring', stiffness: 500, damping: 38 }} />}
                  <item.icon size={18} className="relative" />
                  <span className="relative">{item.label}</span>
                </>
              )}
            </NavLink>
          ))}
          {isPlatformAdmin && (
            <NavLink to="/admin" className="flex h-10 items-center gap-2 rounded-xl px-3.5 text-sm font-semibold text-muted transition hover:bg-surface-2 hover:text-ink">
              <LayoutDashboard size={18} /> Admin
            </NavLink>
          )}
        </nav>
        <div className="ml-auto flex min-w-0 flex-1 items-center justify-end gap-1.5 sm:gap-2">
          {/* Explore has its own big search box; a second one here would duplicate it (and its label). */}
          {location.pathname !== '/explore' && <SearchBox />}
          {isLoading ? (
            // Session check still running: a neutral placeholder instead of flashing the guest buttons.
            <div className="flex items-center gap-2" aria-hidden="true">
              <Skeleton className="h-10 w-10 rounded-xl" />
              <Skeleton className="h-10 w-10 rounded-full" />
            </div>
          ) : user ? (
            <>
              <Button size="sm" leftIcon={Plus} onClick={onCreate} className="hidden sm:inline-flex">
                Post
              </Button>
              <ThemeToggle />
              <NotificationBell />
              <UserMenu />
            </>
          ) : (
            <>
              <ThemeToggle />
              <Button variant="ghost" size="sm" to="/login">
                Log in
              </Button>
              <Button size="sm" to="/register">
                Join free
              </Button>
            </>
          )}
        </div>
      </div>
    </header>
  );
}

function MobileNav({ onCreate }) {
  const { user } = useAuth();
  if (!user) return null;
  const items = [
    { to: '/home', label: 'Home', icon: Home },
    { to: '/explore', label: 'Explore', icon: Compass },
    null,
    { to: '/events', label: 'Events', icon: CalendarDays },
    { to: `/u/${user._id}`, label: 'Profile', icon: User },
  ];
  return (
    <nav className="glass fixed inset-x-0 bottom-0 z-40 border-t border-line pb-[env(safe-area-inset-bottom)] lg:hidden" aria-label="Mobile">
      <div className="mx-auto grid h-16 max-w-md grid-cols-5 items-center px-2">
        {items.map((item) =>
          item ? (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) => cn('flex flex-col items-center gap-0.5 text-[11px] font-semibold transition-colors', isActive ? 'text-brand-600 dark:text-brand-400' : 'text-subtle')}
            >
              {({ isActive }) => (
                <>
                  <item.icon size={22} strokeWidth={isActive ? 2.4 : 2} />
                  {item.label}
                </>
              )}
            </NavLink>
          ) : (
            <div key="create" className="flex justify-center">
              <button
                type="button"
                onClick={onCreate}
                className="bg-brand-gradient -mt-7 flex h-14 w-14 items-center justify-center rounded-2xl text-white shadow-(--shadow-glow) ring-4 ring-bg transition active:scale-95"
                aria-label="Create a post"
              >
                <Plus size={26} strokeWidth={2.6} />
              </button>
            </div>
          )
        )}
      </div>
    </nav>
  );
}

/** App shell for signed-in areas (and public explore). */
export default function MainLayout() {
  const [composerOpen, setComposerOpen] = useState(false);
  // Mount the lazy composer on first open, then keep it so its close animation still plays.
  const [composerLoaded, setComposerLoaded] = useState(false);
  const signedIn = Boolean(useAuth().user);
  // Warm the composer chunk once the page has settled, so the first "+" tap opens instantly.
  useEffect(() => {
    if (!signedIn) return undefined;
    const t = setTimeout(() => loadQuickPost().catch(() => {}), 3000);
    return () => clearTimeout(t);
  }, [signedIn]);
  const openComposer = () => {
    setComposerLoaded(true);
    setComposerOpen(true);
  };
  const location = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [location.pathname]);
  return (
    <div className="min-h-dvh">
      <Navbar onCreate={openComposer} />
      <main className="mx-auto w-full max-w-7xl px-4 pb-28 pt-6 sm:px-6 lg:px-8 lg:pb-14">
        <Suspense fallback={<PageLoader />}>
          <Outlet />
        </Suspense>
      </main>
      <MobileNav onCreate={openComposer} />
      {composerLoaded && (
        <Suspense fallback={null}>
          <QuickPostModal open={composerOpen} onClose={() => setComposerOpen(false)} />
        </Suspense>
      )}
    </div>
  );
}
