import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { createBrowserRouter, RouterProvider, useRouteError } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Toaster } from 'sonner';
import '@fontsource-variable/fraunces';
import '@fontsource-variable/plus-jakarta-sans';
import './index.css';
import App from './App';
import { AuthProvider } from '@/context/AuthContext';
import { ThemeProvider, useTheme } from '@/context/ThemeContext';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { useMediaQuery } from '@/hooks';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 20_000,
      gcTime: 10 * 60_000,
      refetchOnWindowFocus: true,
      retry: (failureCount, error) => {
        if (error?.status && error.status < 500 && error.status !== 429) return false;
        return failureCount < 2;
      },
    },
    mutations: { retry: false },
  },
});

/**
 * Toasts sit at the bottom so they never cover the sticky header or a modal title:
 * bottom-right on desktop, full width at the bottom on phones (sonner's mobile layout).
 * Below lg the offset clears the mobile bottom nav and its raised create button.
 */
function ThemedToaster() {
  const { resolved } = useTheme();
  const desktop = useMediaQuery('(min-width: 1024px)');
  return (
    <Toaster
      theme={resolved}
      position="bottom-right"
      offset={desktop ? { right: 24, bottom: 88 } : { bottom: 'calc(84px + env(safe-area-inset-bottom))' }}
      mobileOffset={{ bottom: 'calc(100px + env(safe-area-inset-bottom))' }}
      richColors
      closeButton
      toastOptions={{ style: { fontFamily: 'var(--font-sans)', borderRadius: '14px' } }}
    />
  );
}

/** Crashes outside App's own boundary (providers) get the same recovery screen. */
function RethrowRouteError() {
  throw useRouteError();
}

/** Providers that need the router (AuthProvider navigates), then the app's own <Routes>. */
function Root() {
  return (
    <AuthProvider>
      <App />
      <ThemedToaster />
    </AuthProvider>
  );
}

// A data router (rather than <BrowserRouter>) so pages can use useBlocker for unsaved-changes guards.
// A single splat route keeps all route definitions in App.jsx.
const router = createBrowserRouter([
  {
    path: '*',
    element: <Root />,
    errorElement: (
      <ErrorBoundary>
        <RethrowRouteError />
      </ErrorBoundary>
    ),
  },
]);

// Allow another one-time chunk reload only after this session has been healthy for a while.
setTimeout(() => sessionStorage.removeItem('hh-chunk-reload'), 15_000);

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <RouterProvider router={router} />
      </ThemeProvider>
    </QueryClientProvider>
  </StrictMode>
);
