import { useCallback, useEffect, useRef, useState } from 'react';
import { AdminDialog, type AdminAction } from './AdminDialog';
import { useAuth } from './AuthProvider';
import type { User } from './types';

export function UsersPage() {
  const { request, session } = useAuth();
  const [users, setUsers] = useState<User[] | null>(null);
  const [notice, setNotice] = useState('');
  const [failed, setFailed] = useState(false);
  const [updated, setUpdated] = useState(0);
  const [clock, setClock] = useState(Date.now());
  const [dialog, setDialog] = useState<{ action: AdminAction; target?: User } | null>(null);
  const reading = useRef<{ promise: Promise<User[]>; controller: AbortController } | null>(null);
  const generation = useRef(0);
  const mutating = useRef(false);
  const alive = useRef(true);
  const invalidateRead = useCallback(() => {
    generation.current += 1;
    reading.current?.controller.abort();
    reading.current = null;
  }, []);
  const refresh = useCallback((fresh = false): Promise<User[]> => {
    if (fresh) invalidateRead();
    else if (reading.current) return reading.current.promise;
    const version = generation.current;
    const controller = new AbortController();
    const operation = (async () => {
      try {
        const data = await request<{ users: User[] }>('/api/users/', { signal: controller.signal });
        if (!alive.current || version !== generation.current) throw new Error('Account read is obsolete.');
        setUsers(data.users); setUpdated(Date.now()); setFailed(false);
        return data.users;
      } catch (error) {
        if (alive.current && version === generation.current) setFailed(true);
        throw error;
      } finally {
        if (reading.current?.controller === controller) reading.current = null;
      }
    })();
    reading.current = { promise: operation, controller };
    return operation;
  }, [invalidateRead, request]);
  const refreshAfterMutation = useCallback(async (savedMessage?: string) => {
    mutating.current = false;
    if (savedMessage) setNotice(`${savedMessage} Refreshing the account list…`);
    try {
      // Never reuse a GET that began before the mutation completed.
      const next = await refresh(true);
      if (savedMessage) setNotice(`${savedMessage} Account list refreshed.`);
      return next;
    } catch (error) {
      if (alive.current) setNotice(savedMessage
        ? `${savedMessage} The account list could not be refreshed. Retry Refresh users.`
        : 'The account list could not be refreshed. Retry Refresh users before another action.');
      throw error;
    }
  }, [refresh]);
  useEffect(() => {
    alive.current = true;
    const read = () => { if (!mutating.current && document.visibilityState === 'visible') void refresh().catch(() => {}); };
    read(); const timer = setInterval(read, 2000); const tick = setInterval(() => setClock(Date.now()), 500);
    window.addEventListener('focus', read); document.addEventListener('visibilitychange', read);
    return () => { alive.current = false; invalidateRead(); clearInterval(timer); clearInterval(tick); window.removeEventListener('focus', read); document.removeEventListener('visibilitychange', read); };
  }, [invalidateRead, refresh]);
  const stale = failed || !updated || clock - updated > 5000 || document.visibilityState !== 'visible';
  return <section aria-labelledby="users-title"><div className="section-heading"><div><p className="eyebrow">ACCESS MANAGEMENT</p><h1 id="users-title">Users</h1></div>
    <button className="primary" disabled={stale} onClick={() => setDialog({ action: 'create' })}>Create user</button></div>
    <p className="muted">Assign auditor/technician roles, reset passwords and remove or restore access. Admin promotion is not offered.</p>
    <button onClick={() => { void refresh(true).then(() => setNotice('Account list refreshed.')).catch(() => setNotice('The account list could not be refreshed. Retry Refresh users.')); }}>Refresh users</button>
    {notice && <p className="notice" role="status">{notice}</p>}
    {stale && <p className="notice" role="status">{users ? 'Account information may be stale. Actions are disabled until refreshed.' : 'Loading accounts. If unavailable, retry Refresh users.'}</p>}
    {users && <ul className="user-list" aria-label="Accounts">{users.map(user => <li className="panel user-account" key={user.id}>
      <div><h2 translate="no">{user.username}</h2><p>{user.role} · {user.is_active ? 'Active' : 'Disabled'}{user.id === session.user?.id ? ' · Your account' : ''}</p></div>
      <div className="actions">
        {user.role !== 'admin' && <button disabled={stale} aria-label={`Change role for ${user.username}`} onClick={() => setDialog({ action: 'role', target: user })}>Change role</button>}
        <button disabled={stale} aria-label={`Reset password for ${user.username}`} onClick={() => setDialog({ action: 'reset', target: user })}>Reset password</button>
        <button disabled={stale || user.id === session.user?.id} aria-label={`${user.is_active ? 'Disable' : 'Enable'} access for ${user.username}`} onClick={() => setDialog({ action: user.is_active ? 'disable' : 'enable', target: user })}>{user.is_active ? 'Disable access' : 'Enable access'}</button>
      </div>
    </li>)}</ul>}
    {dialog && <AdminDialog {...dialog} stale={stale} currentTarget={users?.find(user => user.id === dialog.target?.id)}
      refresh={() => refresh(true)} changed={refreshAfterMutation}
      starting={() => { mutating.current = true; invalidateRead(); }} onClose={() => setDialog(null)} />}
  </section>;
}
