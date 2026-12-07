import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useInRouterContext, useLocation, useNavigate } from 'react-router-dom';
import { hashKey, useQuery, useQueryClient } from '@tanstack/react-query';
import { authApi, qk } from '@/api';
import { clearAllDrafts } from '@/lib/drafts';

const AuthContext = createContext(null);
const ME_HASH = hashKey(qk.me);

/** Where a session that was ended by a suspension is sent (LoginPage explains why). */
export const SUSPENDED_PATH = '/login?reason=suspended';

/**
 * Where a freshly signed-in user should land.
 * New members finish onboarding first (keeping ?next for afterwards);
 * platform admins open their console.
 */
export function postAuthPath(user, next) {
  if (!user) return '/login';
  if (user.role !== 'platform_admin' && !user.onboarded) {
    return next ? `/onboarding?next=${encodeURIComponent(next)}` : '/onboarding';
  }
  return next || (user.role === 'platform_admin' ? '/admin' : '/home');
}

/**
 * Sends the visitor to the login page once, after a mid-session suspension.
 * Rendered after the routes so it wins over a guard's own "/login?next=" redirect.
 */
function SuspendedRedirect({ onDone }) {
  const navigate = useNavigate();
  const done = useRef(false);
  useEffect(() => {
    if (done.current) return;
    done.current = true;
    navigate(SUSPENDED_PATH, { replace: true });
    onDone();
  }, [navigate, onDone]);
  return null;
}

/**
 * Clears the "suspended" flag once the login page (which explains it) has been reached,
 * so later visits to protected pages go to /login?next=... as usual.
 */
function SuspendedFlagReset({ onReset }) {
  const { pathname } = useLocation();
  useEffect(() => {
    if (pathname === '/login') onReset();
  }, [pathname, onReset]);
  return null;
}

/**
 * Auth state.
 *
 * The signed-in user lives in React state so that login, logout and profile
 * updates are visible to route guards in the same render as the navigation
 * that follows them (no reload needed). The `GET /auth/session` query only
 * feeds that state: the first check on load, `refresh()` and focus refetches.
 *
 * user: User | null, isLoading: initial session check still in progress.
 */
export function AuthProvider({ children }) {
  const queryClient = useQueryClient();
  // undefined until the first session check settles, then User | null.
  const [user, setUserState] = useState(() => queryClient.getQueryData(qk.me));
  // True after an explicit logout, so guards send the visitor home instead of to /login.
  const [signedOut, setSignedOut] = useState(false);
  // True after the server ended the session because the account was suspended.
  const [suspended, setSuspended] = useState(false);
  // A pending "go to /login?reason=suspended" navigation (see SuspendedRedirect).
  const [redirectSuspended, setRedirectSuspended] = useState(false);
  const inRouter = useInRouterContext();

  const session = useQuery({
    queryKey: qk.me,
    queryFn: async () => {
      try {
        return (await authApi.session()) || null;
      } catch (err) {
        if (err.status === 401 || err.status === 403) return null;
        throw err;
      }
    },
    staleTime: 5 * 60 * 1000,
    retry: 1,
  });

  // Mirror what the server says about the session into state.
  useEffect(() => {
    if (session.status === 'success') setUserState(session.data ?? null);
    else if (session.status === 'error') setUserState((u) => (u === undefined ? null : u));
  }, [session.status, session.data]);

  const setUser = useCallback(
    (next) => {
      setUserState(next ?? null);
      queryClient.setQueryData(qk.me, next ?? null);
    },
    [queryClient]
  );

  /**
   * Swap the whole session: stop in-flight requests from the old one, set the
   * new user, then drop every other cached query (it belonged to the old user).
   * The `me` query is kept, so its observer stays attached and keeps working.
   */
  const replaceSession = useCallback(
    async (next) => {
      await queryClient.cancelQueries();
      clearAllDrafts();
      setUser(next);
      queryClient.removeQueries({ predicate: (q) => q.queryHash !== ME_HASH });
    },
    [queryClient, setUser]
  );

  // Several requests can fail with "suspended" at once; end the session only once.
  const ending = useRef(false);

  useEffect(() => {
    const onUnauthorized = (e) => {
      const current = queryClient.getQueryData(qk.me);
      // First session check after a reload said "suspended": guards then explain it on /login.
      if (current === undefined && e?.detail?.reason === 'suspended') {
        setSuspended(true);
        return;
      }
      // Only a live session needs ending: a failed login or a guest request has nothing to clear.
      if (!current) return;
      if (e?.detail?.reason === 'suspended') {
        if (ending.current) return;
        ending.current = true;
        setSignedOut(false);
        setSuspended(true);
        // Navigate only once the user is cleared, or the guest-only login route would bounce back.
        replaceSession(null)
          .then(() => {
            if (inRouter) setRedirectSuspended(true);
            else window.location.assign(SUSPENDED_PATH);
          })
          .finally(() => {
            ending.current = false;
          });
        return;
      }
      clearAllDrafts();
      setUser(null);
    };
    window.addEventListener('hh:unauthorized', onUnauthorized);
    return () => window.removeEventListener('hh:unauthorized', onUnauthorized);
  }, [queryClient, setUser, replaceSession, inRouter]);

  const clearSuspendedRedirect = useCallback(() => setRedirectSuspended(false), []);
  const resetSuspended = useCallback(() => setSuspended(false), []);

  const login = useCallback(
    async (credentials) => {
      const { user: u } = await authApi.login(credentials);
      setSignedOut(false);
      setSuspended(false);
      await replaceSession(u);
      return u;
    },
    [replaceSession]
  );

  const register = useCallback(
    async (payload) => {
      const { user: u } = await authApi.register(payload);
      setSignedOut(false);
      setSuspended(false);
      await replaceSession(u);
      return u;
    },
    [replaceSession]
  );

  /** Never throws: if the network call fails the local session is still cleared. */
  const logout = useCallback(async () => {
    let ok = true;
    try {
      await authApi.logout();
    } catch {
      ok = false;
    }
    setSignedOut(true);
    await replaceSession(null);
    return ok;
  }, [replaceSession]);

  const refresh = useCallback(() => queryClient.invalidateQueries({ queryKey: qk.me, exact: true }), [queryClient]);

  const value = useMemo(
    () => ({
      user: user || null,
      isLoading: user === undefined,
      isAuthenticated: Boolean(user),
      isPlatformAdmin: user?.role === 'platform_admin',
      signedOut,
      suspended,
      login,
      register,
      logout,
      refresh,
      setUser,
    }),
    [user, signedOut, suspended, login, register, logout, refresh, setUser]
  );

  return (
    <AuthContext.Provider value={value}>
      {children}
      {redirectSuspended && inRouter && <SuspendedRedirect onDone={clearSuspendedRedirect} />}
      {suspended && !redirectSuspended && inRouter && <SuspendedFlagReset onReset={resetSuspended} />}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
