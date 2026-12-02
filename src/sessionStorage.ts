import type { StoredSession } from './types';

export const SESSION_KEY = 'wms.session';
export function readSession(): StoredSession | null {
  try {
    const value = JSON.parse(sessionStorage.getItem(SESSION_KEY) || 'null');
    if (value && typeof value.token === 'string' && /^[a-f0-9]{40}$/.test(value.token)) {
      return { token: value.token, expiresAt: typeof value.expiresAt === 'string' ? value.expiresAt : null };
    }
  } catch { /* Unreadable storage is handled by a fresh login. */ }
  return null;
}
export function writeSession(value: StoredSession | null) {
  if (value) sessionStorage.setItem(SESSION_KEY, JSON.stringify(value));
  else sessionStorage.removeItem(SESSION_KEY);
}
