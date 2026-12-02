import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { ApiError, apiRequest } from './api';
import { readSession, writeSession } from './sessionStorage';
import type { LoginResult, Session, StoredSession, User } from './types';
import { isUser } from './types';

interface Auth {
  session: Session;
  hasToken: boolean;
  sessionGeneration: number;
  login: (username: string, password: string) => Promise<boolean>;
  logout: () => void;
  forgetSession: (message?: string) => void;
  validate: () => Promise<void>;
  request: <T>(path: string, options?: { method?: string; body?: unknown; signal?: AbortSignal }) => Promise<T>;
}
const Context = createContext<Auth | null>(null);
const signedOut = (message = ''): Session => ({ status: 'signedOut', user: null, message, expiresAt: null });

export function AuthProvider({ children }: { children: ReactNode }) {
  const stored = useRef<StoredSession | null>(readSession());
  const generation = useRef(0);
  const pending = useRef<AbortController | null>(null);
  const [session, setSession] = useState<Session>(() => stored.current
    ? { status: 'validating', user: null, message: '', expiresAt: stored.current.expiresAt } : signedOut());

  const clear = useCallback((message = '') => {
    generation.current += 1;
    pending.current?.abort();
    pending.current = null;
    stored.current = null;
    try { writeSession(null); } catch { /* In-memory data is still cleared. */ }
    setSession(signedOut(message));
  }, []);

  const validate = useCallback(async () => {
    const captured = stored.current;
    if (!captured || pending.current) return;
    const version = generation.current;
    const controller = new AbortController();
    pending.current = controller;
    setSession(current => current.status === 'authenticated' ? current
      : { status: 'validating', user: null, message: '', expiresAt: captured.expiresAt });
    try {
      const user = await apiRequest<User>('/api/auth/me/', { token: captured.token, signal: controller.signal });
      if (version !== generation.current) return;
      if (!isUser(user)) throw new ApiError('Unable to validate this session. Try again.');
      setSession({ status: 'authenticated', user, message: '', expiresAt: captured.expiresAt });
    } catch (error) {
      if (version !== generation.current) return;
      if (error instanceof ApiError && error.status === 401) clear('Your session has ended. Sign in again.');
      else setSession({ status: 'retryable', user: null, message: 'We could not validate your session. Your token is retained. Try again.', expiresAt: captured.expiresAt });
    } finally {
      if (pending.current === controller) pending.current = null;
    }
  }, [clear]);

  const login = useCallback(async (username: string, password: string) => {
    clear();
    const version = generation.current;
    const controller = new AbortController();
    pending.current = controller;
    setSession({ ...signedOut(), status: 'signingIn' });
    try {
      const result = await apiRequest<LoginResult>('/api/auth/login/', { method: 'POST', body: { username, password }, signal: controller.signal });
      if (version !== generation.current) return false;
      if (!result || !/^[a-f0-9]{40}$/.test(result.token) || !Number.isFinite(Date.parse(result.expires_at)) || !isUser(result.user)) {
        throw new ApiError('The server returned an unexpected sign-in response. Try again.');
      }
      const value = { token: result.token, expiresAt: result.expires_at };
      try { writeSession(value); } catch {
        void apiRequest('/api/auth/logout/', { method: 'POST', token: result.token }).catch(() => {});
        throw new ApiError('Browser session storage is unavailable. Enable it and sign in again.');
      }
      stored.current = value;
      setSession({ status: 'authenticated', user: result.user, message: '', expiresAt: value.expiresAt });
      return true;
    } catch (error) {
      if (version !== generation.current) return false;
      const message = error instanceof ApiError ? error.status === 429
        ? `Too many sign-in attempts. Try again in ${error.retryAfter || '60'} seconds.` : error.message : 'Unable to sign in. Try again.';
      setSession(signedOut(message));
      return false;
    } finally {
      if (pending.current === controller) pending.current = null;
    }
  }, [clear]);

  const logout = useCallback(() => {
    const token = stored.current?.token;
    clear('You have signed out.');
    const version = generation.current;
    if (token) void apiRequest('/api/auth/logout/', { method: 'POST', token }).catch(() => {
      if (version === generation.current) setSession(signedOut('Signed out on this tab. Server sign-out could not be confirmed; signing in again replaces the old token.'));
    });
  }, [clear]);

  const request = useCallback(async <T,>(path: string, options: { method?: string; body?: unknown; signal?: AbortSignal } = {}): Promise<T> => {
    const captured = stored.current;
    const version = generation.current;
    if (!captured) throw new ApiError('Sign in again.', 401, 'not_authenticated');
    try {
      const value = await apiRequest<T>(path, { ...options, token: captured.token });
      if (version !== generation.current) throw new ApiError('This session changed.', 0, 'obsolete_session');
      return value;
    } catch (error) {
      if (version !== generation.current) throw new ApiError('This session changed.', 0, 'obsolete_session');
      if (error instanceof ApiError && error.status === 401) clear('Your session has ended. Sign in again.');
      if (error instanceof ApiError && error.status === 403) void validate();
      throw error;
    }
  }, [clear, validate]);

  useEffect(() => { void validate(); return () => { generation.current += 1; pending.current?.abort(); }; }, [validate]);
  useEffect(() => {
    if (session.status !== 'authenticated') return;
    const refresh = () => { if (document.visibilityState === 'visible') void validate(); };
    const timer = setInterval(refresh, 2000);
    window.addEventListener('focus', refresh);
    document.addEventListener('visibilitychange', refresh);
    return () => { clearInterval(timer); window.removeEventListener('focus', refresh); document.removeEventListener('visibilitychange', refresh); };
  }, [session.status, validate]);

  return <Context.Provider value={{ session, hasToken: !!stored.current, sessionGeneration: generation.current, login, logout, forgetSession: clear, validate, request }}>{children}</Context.Provider>;
}

export function useAuth() {
  const auth = useContext(Context);
  if (!auth) throw new Error('AuthProvider is required.');
  return auth;
}
