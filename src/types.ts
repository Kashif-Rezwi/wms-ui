export type Role = 'admin' | 'auditor' | 'technician';
export interface User {
  id: number;
  username: string;
  role: Role;
  is_active: boolean;
  version: number;
}
export interface LoginResult { token: string; expires_at: string; user: User }
export interface StoredSession { token: string; expiresAt: string | null }
export type SessionStatus = 'signedOut' | 'signingIn' | 'validating' | 'authenticated' | 'retryable';
export interface Session {
  status: SessionStatus;
  user: User | null;
  message: string;
  expiresAt: string | null;
}

export function isUser(value: unknown): value is User {
  if (!value || typeof value !== 'object') return false;
  const user = value as User;
  return Number.isInteger(user.id) && typeof user.username === 'string'
    && ['admin', 'auditor', 'technician'].includes(user.role)
    && user.is_active === true && Number.isInteger(user.version) && user.version >= 0;
}
