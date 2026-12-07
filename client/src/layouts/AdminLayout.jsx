import { Suspense, useEffect, useRef, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { AnimatePresence, motion } from 'framer-motion';
import { toast } from 'sonner';
import { ArrowLeft, Building2, Flag, LayoutDashboard, LogOut, Menu, Tags, Users, X } from 'lucide-react';
import { adminApi, qk } from '@/api';
import { useAuth } from '@/context/AuthContext';
import { Avatar, Logo, PageLoader } from '@/components/ui';
import { ThemeToggle } from '@/layouts/MainLayout';
import { cn } from '@/lib/utils';

function SidebarContent({ onNavigate }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [leaving, setLeaving] = useState(false);
  const signOut = async () => {
    if (leaving) return;
    setLeaving(true);
    await logout();
    toast.success('You have been logged out. See you soon!');
    navigate('/', { replace: true });
  };
  const { data } = useQuery({ queryKey: qk.admin.stats, queryFn: adminApi.stats, staleTime: 30_000 });
  const items = [
    { to: '/admin', label: 'Overview', icon: LayoutDashboard, end: true },
    { to: '/admin/communities', label: 'Communities', icon: Building2, count: data?.totals?.pendingCommunities },
    { to: '/admin/users', label: 'Users', icon: Users },
    { to: '/admin/reports', label: 'Reports', icon: Flag, count: data?.totals?.openReports },
    { to: '/admin/categories', label: 'Categories & tags', icon: Tags },
  ];
  return (
    <div className="flex h-full flex-col">
      <div className="flex h-16 items-center px-5">
        <Logo to="/admin" size={32} />
      </div>
      <p className="px-6 pb-2 pt-4 text-[11px] font-bold uppercase tracking-[0.14em] text-subtle">Platform admin</p>
      <nav className="flex-1 space-y-1 px-3">
        {items.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            onClick={onNavigate}
            className={({ isActive }) =>
              cn(
                'group flex h-11 items-center gap-3 rounded-xl px-3 text-sm font-semibold transition-all',
                isActive ? 'bg-brand-gradient text-white shadow-(--shadow-glow)' : 'text-muted hover:bg-surface-2 hover:text-ink'
              )
            }
          >
            {({ isActive }) => (
              <>
                <item.icon size={19} />
                <span className="flex-1">{item.label}</span>
                {item.count > 0 && (
                  <span className={cn('rounded-full px-2 py-0.5 text-[11px] font-bold tabular-nums', isActive ? 'bg-white/25 text-white' : 'bg-brand-500 text-white')}>{item.count}</span>
                )}
              </>
            )}
          </NavLink>
        ))}
      </nav>
      <div className="m-3 rounded-2xl border border-line bg-surface-2/60 p-3">
        <div className="flex items-center gap-3">
          <Avatar user={user} size="md" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-bold">{user?.name}</p>
            <p className="truncate text-xs text-muted">Platform admin</p>
          </div>
        </div>
        <div className="mt-3 grid grid-cols-[1fr_auto] gap-2">
          <NavLink to="/home" onClick={onNavigate} className="flex h-9 items-center justify-center gap-2 rounded-xl border border-line bg-surface text-sm font-semibold text-ink transition hover:bg-surface-2">
            <ArrowLeft size={16} /> Back to app
          </NavLink>
          <button
            type="button"
            onClick={signOut}
            disabled={leaving}
            aria-label="Log out"
            title="Log out"
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-line bg-surface text-muted transition hover:border-rose-300 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-60 dark:hover:border-rose-500/40 dark:hover:bg-rose-500/10 dark:hover:text-rose-300"
          >
            <LogOut size={16} />
          </button>
        </div>
      </div>
    </div>
  );
}

export default function AdminLayout() {
  const [open, setOpen] = useState(false);
  const location = useLocation();
  const openButtonRef = useRef(null);
  const closeButtonRef = useRef(null);
  const wasOpen = useRef(false);
  // Move focus into the drawer when it opens and back to the menu button when it closes.
  useEffect(() => {
    if (open) closeButtonRef.current?.focus();
    else if (wasOpen.current) openButtonRef.current?.focus();
    wasOpen.current = open;
  }, [open]);
  useEffect(() => {
    setOpen(false);
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [location.pathname]);
  // Escape closes the mobile drawer, like other dialogs in the app.
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);
  return (
    <div className="min-h-dvh bg-bg">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-68 border-r border-line bg-elevated lg:block" style={{ width: 272 }}>
        <SidebarContent />
      </aside>
      <AnimatePresence>
        {open && (
          <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Admin menu">
            <motion.div className="absolute inset-0 bg-black/40" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setOpen(false)} />
            <motion.aside
              initial={{ x: -300 }}
              animate={{ x: 0 }}
              exit={{ x: -300 }}
              transition={{ type: 'spring', damping: 30, stiffness: 300 }}
              className="absolute inset-y-0 left-0 w-72 border-r border-line bg-elevated"
            >
              <button ref={closeButtonRef} type="button" onClick={() => setOpen(false)} className="absolute right-3 top-3 flex h-10 w-10 items-center justify-center rounded-lg text-muted hover:bg-surface-2" aria-label="Close menu">
                <X size={18} />
              </button>
              <SidebarContent onNavigate={() => setOpen(false)} />
            </motion.aside>
          </div>
        )}
      </AnimatePresence>
      <div className="lg:pl-[272px]">
        <header className="glass sticky top-0 z-20 flex h-16 items-center gap-3 border-b border-line px-4 sm:px-6 lg:px-8">
          <button ref={openButtonRef} type="button" onClick={() => setOpen(true)} className="flex h-10 w-10 items-center justify-center rounded-xl text-muted hover:bg-surface-2 lg:hidden" aria-label="Open menu" aria-expanded={open}>
            <Menu size={20} />
          </button>
          <span className="text-sm font-semibold text-muted">Hometown Hub Console</span>
          <div className="ml-auto">
            <ThemeToggle />
          </div>
        </header>
        <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
          <Suspense fallback={<PageLoader />}>
            <Outlet />
          </Suspense>
        </main>
      </div>
    </div>
  );
}
