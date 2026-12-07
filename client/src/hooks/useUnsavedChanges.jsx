import { useCallback, useEffect, useRef } from 'react';
import { useBlocker } from 'react-router-dom';
import { ConfirmDialog } from '@/components/ui';

/**
 * Guards a dirty form against being left by accident.
 *
 * - In-app navigation (links, back button, `?tab=` switches) is held by React
 *   Router's `useBlocker` and a "Discard changes?" dialog asks first.
 * - Closing or reloading the tab gets the browser's own beforeunload prompt.
 *
 * Returns `{ prompt, allowNext }`: render `prompt` once, and call `allowNext()`
 * right before a navigation that should go through anyway (e.g. after saving).
 *
 *   const { prompt, allowNext } = useUnsavedChanges(dirty && !saving);
 */
export function useUnsavedChanges(when, { title = 'Discard changes?', description = 'You have unsaved changes. If you leave now they will be lost.', confirmLabel = 'Discard changes', cancelLabel = 'Keep editing' } = {}) {
  const bypass = useRef(false);

  const shouldBlock = useCallback(
    ({ currentLocation, nextLocation }) =>
      Boolean(when) && !bypass.current && (currentLocation.pathname !== nextLocation.pathname || currentLocation.search !== nextLocation.search),
    [when]
  );
  const blocker = useBlocker(shouldBlock);

  // The form became clean (saved or reverted) while the dialog was up: let the navigation go.
  useEffect(() => {
    if (blocker.state === 'blocked' && !when) blocker.proceed();
  }, [blocker, when]);

  // Re-arm after a bypassed navigation once the form is dirty again.
  useEffect(() => {
    if (when) bypass.current = false;
  }, [when]);

  useEffect(() => {
    if (!when) return undefined;
    const onBeforeUnload = (e) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [when]);

  const allowNext = useCallback(() => {
    bypass.current = true;
  }, []);

  const prompt = (
    <ConfirmDialog
      open={blocker.state === 'blocked'}
      onClose={() => blocker.state === 'blocked' && blocker.reset()}
      onConfirm={() => blocker.state === 'blocked' && blocker.proceed()}
      title={title}
      description={description}
      confirmLabel={confirmLabel}
      cancelLabel={cancelLabel}
      tone="danger"
    />
  );

  return { prompt, allowNext };
}
