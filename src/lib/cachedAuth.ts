/**
 * Remembers the last logged-in user on this device so the app can open and work OFFLINE
 * even when the login session cannot be refreshed without internet.
 * Stores NO password and no tokens: only id + username (the pending data stays in IndexedDB).
 */
const KEY = 'dukkanak_v4_last_user';

export interface CachedUser {
  id: string;
  username: string;
}

export const readCachedUser = (): CachedUser | null => {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as CachedUser) : null;
  } catch {
    return null;
  }
};

export const writeCachedUser = (u: CachedUser) => {
  try {
    localStorage.setItem(KEY, JSON.stringify(u));
  } catch {
    /* ignore */
  }
};

export const clearCachedUser = () => {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
};
