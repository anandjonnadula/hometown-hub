import { useEffect, useRef } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { toast } from 'sonner';
import { SUSPENDED_PATH, postAuthPath, useAuth } from '@/context/AuthContext';
import { safeNext } from '@/components/auth/validation';
import { PageLoader } from '@/components/ui';

/**
 * Where a visitor without a session goes: home after logging out, the login
 * page with an explanation after a suspension, otherwise login (and back).
 */
function signedOutTarget({ signedOut, suspended }, location) {
  if (suspended) return SUSPENDED_PATH;
  if (signedOut) return '/';
  return `/login?next=${encodeURIComponent(location.pathname + location.search)}`;
}

/** Logged-in users only. Sends new users to onboarding first (and back here afterwards). */
export function ProtectedRoute({ allowUnonboarded = false }) {
  const auth = useAuth();
  const { user, isLoading } = auth;
  const location = useLocation();
  if (isLoading) return <PageLoader label="Getting things ready" />;
  if (!user) return <Navigate to={signedOutTarget(auth, location)} replace />;
  if (!allowUnonboarded && !user.onboarded && user.role !== 'platform_admin') {
    const next = location.pathname === '/home' ? null : safeNext(location.pathname + location.search);
    return <Navigate to={postAuthPath(user, next)} replace />;
  }
  return <Outlet />;
}

/** Guests only (login/register). Logged-in users go to their feed, onboarding or ?next. */
export function GuestRoute() {
  const { user, isLoading } = useAuth();
  const location = useLocation();
  if (isLoading) return <PageLoader />;
  if (user) {
    const next = safeNext(new URLSearchParams(location.search).get('next'));
    return <Navigate to={postAuthPath(user, next)} replace />;
  }
  return <Outlet />;
}

/**
 * Redirects a signed-in non-admin away from the admin console and says why.
 * The toast fires from an effect (once per visit, StrictMode-safe), never during render.
 */
function AdminDenied() {
  const shown = useRef(false);
  useEffect(() => {
    if (shown.current) return;
    shown.current = true;
    toast.error('That area is for platform admins only', { id: 'admin-denied' });
  }, []);
  return <Navigate to="/home" replace />;
}

/** Platform admins only. */
export function AdminRoute() {
  const auth = useAuth();
  const { user, isLoading } = auth;
  const location = useLocation();
  if (isLoading) return <PageLoader />;
  if (!user) return <Navigate to={signedOutTarget(auth, location)} replace />;
  if (user.role !== 'platform_admin') return <AdminDenied />;
  return <Outlet />;
}
