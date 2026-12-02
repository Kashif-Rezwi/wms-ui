import * as Dialog from '@radix-ui/react-dialog';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { ApiError } from './api';
import { useAuth } from './AuthProvider';
import type { User } from './types';
export type AdminAction = 'create' | 'role' | 'reset' | 'disable' | 'enable';
const titles = { create: 'Create user', role: 'Change role', reset: 'Reset password', disable: 'Disable access', enable: 'Enable access' };
interface Props {
  action: AdminAction; target?: User; currentTarget?: User; stale: boolean;
  onClose: () => void; refresh: () => Promise<User[]>; starting: () => void;
  changed: (message?: string) => Promise<User[]>;
}
export function AdminDialog({ action, target, currentTarget, stale, onClose, refresh, starting, changed }: Props) {
  const { request, session, forgetSession } = useAuth();
  const [captured, setCaptured] = useState(target);
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const [needsReview, setNeedsReview] = useState(false);
  const [review, setReview] = useState<{ target?: User; usernameExists: boolean } | null>(null);
  const [message, setMessage] = useState('');
  const [fields, setFields] = useState<Record<string, string[]> | null>(null);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState(target?.role === 'technician' ? 'technician' : 'auditor');
  const opener = useRef(document.activeElement as HTMLElement | null);
  const form = useRef<HTMLFormElement>(null);
  const summary = useRef<HTMLParagraphElement>(null);
  const cancel = useRef<HTMLButtonElement>(null);
  const alive = useRef(true);
  const selfReset = action === 'reset' && target?.id === session.user?.id;
  const targetChanged = !!captured && (!currentTarget || captured.version !== currentTarget.version);
  const blocked = stale || needsReview || targetChanged;
  useEffect(() => () => { alive.current = false; }, []);
  useEffect(() => { if (stale) { setNeedsReview(true); setReview(null); } }, [stale]);
  useEffect(() => {
    if (!message) return;
    const control = fields && form.current?.elements.namedItem(Object.keys(fields)[0]);
    if (control instanceof HTMLElement) control.focus(); else summary.current?.focus();
  }, [message, fields]);
  function rememberReview(users: User[]) {
    setReview({ target: target ? users.find(user => user.id === target.id) : undefined,
      usernameExists: users.some(user => user.username === username.trim()) });
  }
  async function refreshForReview() {
    setBusy(true); setReview(null);
    try {
      if (saved) { await changed(`${titles[action]} saved.`); if (alive.current) onClose(); }
      else {
        const users = await refresh();
        if (alive.current) { rememberReview(users); setMessage('Account data refreshed. Review the current data below, then explicitly use it for a new confirmation.'); }
      }
    } catch {
      if (alive.current) setMessage(saved ? `${titles[action]} saved, but the account list could not be refreshed. Retry the account refresh; do not resubmit the saved change.`
        : 'Account data could not be refreshed. Retry the account refresh before confirming.');
    } finally { if (alive.current) setBusy(false); }
  }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (busy || blocked || saved) return;
    setBusy(true); setMessage(''); setFields(null); setReview(null); starting();
    const expected_version = captured?.version;
    const path = action === 'create' ? '/api/users/' : `/api/users/${captured!.id}/${action === 'reset' ? 'reset-password/' : ''}`;
    const body = action === 'create' ? { username, password, role } : action === 'reset' ? { expected_version, password }
      : action === 'role' ? { expected_version, role } : { expected_version, is_active: action === 'enable' };
    try {
      await request<User>(path, { method: action === 'create' || action === 'reset' ? 'POST' : 'PATCH', body });
      if (selfReset) { forgetSession('Password changed. Sign in with your new password.'); return; }
      setSaved(true);
      try { await changed(`${titles[action]} saved.`); if (alive.current) onClose(); }
      catch { if (alive.current) setMessage(`${titles[action]} saved, but the account list could not be refreshed. Retry the account refresh; do not resubmit the saved change.`); }
    } catch (error) {
      if (error instanceof ApiError && error.code === 'obsolete_session') return;
      const uncertain = !(error instanceof ApiError) || error.status === 0 || error.status >= 500 || error.code === 'invalid_response';
      if (selfReset && uncertain) { forgetSession('Password reset could not be confirmed. Sign in with your new password; if rejected, try the previous password.'); return; }
      const requiresReview = uncertain || (error instanceof ApiError && error.status === 409);
      let refreshed = false;
      try { const users = await changed(); refreshed = true; if (alive.current && requiresReview) rememberReview(users); } catch { /* The list and dialog both expose the failure. */ }
      if (!alive.current) return;
      if (error instanceof ApiError && error.status === 400) setFields(error.fields);
      setNeedsReview(requiresReview || !refreshed);
      setMessage(`${uncertain ? 'The outcome is unconfirmed. No request was replayed.' : error instanceof Error ? error.message : 'Unable to save.'} ${refreshed
        ? requiresReview ? 'Account data refreshed. Review it before a deliberate new confirmation.' : 'Account list refreshed. Check the fields and retry.'
        : 'The account list could not be refreshed. Retry the account refresh before continuing.'}`);
    } finally { if (alive.current) setBusy(false); }
  }
  function fieldError(name: string) { return fields?.[name] ? <p className="field-error" id={`${name}-error`}>{fields[name].join(' ')}</p> : null; }
  return <Dialog.Root open onOpenChange={open => { if (!open && !busy) onClose(); }}><Dialog.Portal><Dialog.Overlay className="dialog-overlay" />
    <Dialog.Content className="stock-dialog" onEscapeKeyDown={event => { if (busy) event.preventDefault(); }} onPointerDownOutside={event => { if (busy) event.preventDefault(); }}
      onOpenAutoFocus={event => { if (action !== 'create') { event.preventDefault(); cancel.current?.focus(); } }}
      onCloseAutoFocus={event => { event.preventDefault(); (opener.current?.isConnected ? opener.current : document.getElementById('main-content'))?.focus(); }}>
      <Dialog.Title>{titles[action]}</Dialog.Title><Dialog.Description>{target ? `Account: ${target.username}. ` : 'Create an auditor or technician account. '}
        {action === 'reset' ? selfReset ? 'Resetting your password signs you out immediately. The old password and token will no longer work.' : 'Resetting revokes existing sessions. The user must sign in with the new password.'
          : action === 'disable' ? 'This removes access and revokes the current session.' : action === 'enable' ? 'This restores access; the user must sign in again.' : action === 'role' ? 'Current permissions change immediately. Existing sessions remain valid.' : 'Passwords must be 12–128 characters with no whitespace.'}</Dialog.Description>
      <form ref={form} onSubmit={submit} aria-busy={busy}>
        {action === 'create' && <><label htmlFor="admin-username">Username</label><input id="admin-username" name="username" autoComplete="off" autoCapitalize="none" spellCheck={false} required minLength={3} maxLength={150} pattern="[A-Za-z0-9_.@+\-]{3,150}" value={username} onChange={event => setUsername(event.target.value)} disabled={busy || saved} aria-invalid={!!fields?.username} aria-describedby={fields?.username ? 'username-error' : undefined} />{fieldError('username')}</>}
        {(action === 'create' || action === 'reset') && <><label htmlFor="admin-password">New password</label><input id="admin-password" name="password" type="password" autoComplete="new-password" required minLength={12} maxLength={128} value={password} onChange={event => setPassword(event.target.value)} disabled={busy || saved} aria-invalid={!!fields?.password} aria-describedby={fields?.password ? 'password-error' : undefined} />{fieldError('password')}</>}
        {(action === 'create' || action === 'role') && <><label htmlFor="admin-role">Role</label><select id="admin-role" name="role" autoComplete="off" value={role} onChange={event => setRole(event.target.value)} disabled={busy || saved} aria-invalid={!!fields?.role} aria-describedby={fields?.role ? 'role-error' : undefined}><option value="auditor">Auditor</option><option value="technician">Technician</option></select>{fieldError('role')}</>}
        {message && <p className="notice" role="status" tabIndex={-1} ref={summary}>{message}</p>}
        {!saved && blocked && <p className="notice" role="status">Account data is stale or changed. Refresh successfully and review current data before confirming.</p>}
        {(blocked || saved) && <button type="button" disabled={busy} onClick={() => void refreshForReview()}>{saved ? 'Retry account refresh' : 'Refresh account data'}</button>}
        {review && !saved && <div className="notice">
          <p>{target ? review.target ? `Current account: ${review.target.username} · ${review.target.role} · ${review.target.is_active ? 'Active' : 'Disabled'} · version ${review.target.version}.`
            : 'This account no longer exists. Close the dialog.' : review.usernameExists ? 'This username is now present in the account list. Choose another username to create a different account.' : 'The account list was fetched after your refresh. Review your entered details.'}</p>
          <button type="button" disabled={busy || stale || (!!target && (!review.target || currentTarget?.version !== review.target.version))} onClick={() => {
            setCaptured(review.target); setNeedsReview(false); setReview(null); setFields(null); setMessage('Current account data reviewed. Confirm deliberately to submit a new intent.');
          }}>Use refreshed account data</button>
        </div>}
        <div className="actions dialog-actions"><button type="button" ref={cancel} disabled={busy} onClick={onClose}>Cancel</button><button type="submit" className="primary" disabled={busy || blocked || saved}>{busy ? 'Saving…' : `Confirm ${action}`}</button></div>
        {busy && <p className="form-note">Wait for the request outcome before closing this dialog.</p>}
      </form>
    </Dialog.Content></Dialog.Portal></Dialog.Root>;
}
