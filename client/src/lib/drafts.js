/**
 * Unsent composer drafts live in sessionStorage under DRAFT_PREFIX + `${userId}:${communityId}`.
 * Keyed by user so one account never sees another's text, and cleared whenever the
 * signed-in account changes (login, register, logout, session expiry).
 */
export const DRAFT_PREFIX = 'hh-draft-post:';

/** Removes every stored composer draft from this tab. */
export function clearAllDrafts() {
  try {
    for (let i = sessionStorage.length - 1; i >= 0; i -= 1) {
      const k = sessionStorage.key(i);
      if (k && k.startsWith(DRAFT_PREFIX)) sessionStorage.removeItem(k);
    }
  } catch {
    /* storage unavailable */
  }
}
