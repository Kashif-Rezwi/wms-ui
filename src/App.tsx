import { useEffect, useRef, type FormEvent } from 'react';
import { Link, Navigate, NavLink, Outlet, Route, Routes, useLocation, useNavigate } from 'react-router';
import { useAuth } from './AuthProvider';
import { DashboardPage } from './DashboardPage';
import type { Role } from './types';
import { WarehousePage } from './WarehousePage';
import { ShuttlePage } from './ShuttlePage';

const roleLabel = { admin: 'Admin', auditor: 'Auditor', technician: 'Technician' };
const routes = [
  { path: '/warehouse', label: 'Warehouse', roles: ['admin', 'auditor', 'technician'] },
  { path: '/shuttle', label: 'Shuttle', roles: ['admin', 'auditor', 'technician'] },
  { path: '/dashboard', label: 'Dashboard', roles: ['admin', 'auditor'] },
  { path: '/users', label: 'Users', roles: ['admin'] },
];

function Login() {
  const { session, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const error = useRef<HTMLParagraphElement>(null);
  const requested = location.state?.from;
  const destination = routes.some(route => route.path === requested) ? requested : '/warehouse';
  useEffect(() => { if (session.message) error.current?.focus(); }, [session.message]);
  if (session.status === 'authenticated') return <Navigate to={destination} replace />;
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    if (await login(String(form.get('username') || ''), String(form.get('password') || ''))) {
      // Internal known routes only; current permissions are checked by guards.
      navigate(destination, { replace: true });
    }
  }
  const busy = session.status === 'signingIn';
  return <div className="login-layout">
    <section className="login-intro" aria-labelledby="intro-title">
      <p className="eyebrow">WAREHOUSE OPERATIONS</p>
      <h1 id="intro-title">A clear view.<br />The right access.</h1>
      <p>Sign in to your warehouse workspace. Your current role determines which tools are available.</p>
      <div className="access-note"><span className="status-dot" aria-hidden="true" />Role-based account access<span>8-hour sessions · Current permissions</span></div>
    </section>
    <section className="panel login-panel" aria-labelledby="login-title">
      <p className="eyebrow">ACCOUNT ACCESS</p>
      <h2 id="login-title">Sign in</h2>
      <p className="muted">Use the credentials supplied for this environment.</p>
      {session.message && <p className="notice" role="status" aria-live="polite" tabIndex={-1} ref={error}>{session.message}</p>}
      <form onSubmit={submit} aria-busy={busy}>
        <label htmlFor="username">Username</label>
        <input id="username" name="username" autoComplete="username" spellCheck={false} autoCapitalize="none" required maxLength={150} />
        <label htmlFor="password">Password</label>
        <input id="password" name="password" type="password" autoComplete="current-password" required />
        <button className="primary" type="submit" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
      </form>
      <p className="form-note">Your session stays in this tab after a reload. Access is checked with the server.</p>
    </section>
  </div>;
}

function SessionGate() {
  const { session, hasToken, validate, logout } = useAuth();
  const checking = session.status === 'validating';
  return <section className="panel session-panel" aria-labelledby="session-title" aria-busy={checking}>
    <p className="eyebrow">SESSION CHECK</p>
    <h1 id="session-title">{checking ? 'Checking your session…' : 'Connection interrupted'}</h1>
    <p role="status" aria-live="polite">{checking ? 'Confirming your account and current permissions before opening the workspace.' : session.message}</p>
    <div className="actions">
      {!checking && <button className="primary" onClick={() => void validate()}>Retry session check</button>}
      {hasToken && <button onClick={logout}>Sign out</button>}
    </div>
  </section>;
}

function Protected({ roles }: { roles?: Role[] }) {
  const { session } = useAuth();
  const location = useLocation();
  if (session.status !== 'authenticated' || !session.user) return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  if (roles && !roles.includes(session.user.role)) return <Navigate to="/warehouse" replace />;
  return <Outlet />;
}

function PendingPage({ name }: { name: string }) {
  return <section className="panel feature-panel" aria-labelledby="feature-title">
    <div className="section-heading"><div><p className="eyebrow">WORKSPACE</p><h1 id="feature-title">{name}</h1></div><span className="badge">Pending</span></div>
    <p className="feature-copy">The {name.toLowerCase()} feature is not implemented yet.</p>
    <p className="muted">Account access and session checks are available. This feature is pending.</p>
    <div className="pending-rule" aria-hidden="true" />
    <p className="form-note">Warehouse information and actions will appear here when this feature is ready.</p>
  </section>;
}

export function App() {
  const { session, logout, validate } = useAuth();
  const location = useLocation();
  const user = session.status === 'authenticated' ? session.user : null;
  const gated = session.status === 'validating' || session.status === 'retryable';
  useEffect(() => {
    const name = routes.find(route => route.path === location.pathname)?.label || 'Sign in';
    document.title = `${name} · Warehouse`;
  }, [location.pathname]);
  return <>
    <a className="skip-link" href="#main-content">Skip to content</a>
    <header className="site-header"><div className="header-inner">
      <Link className="brand" to="/warehouse" aria-label="Warehouse home"><span className="brand-mark" aria-hidden="true">W</span><span>Warehouse<span className="brand-caption">OPERATIONS WORKSPACE</span></span></Link>
      {user && <div className="identity"><span className="identity-name" translate="no">{user.username}</span><span className="role-badge">{roleLabel[user.role]}</span><button onClick={logout}>Sign out</button></div>}
    </div></header>
    {user && <nav className="navigation" aria-label="Workspace"><div>{routes.filter(route => route.roles.includes(user.role)).map(route => <NavLink key={route.path} to={route.path}>{route.label}</NavLink>)}</div></nav>}
    <main id="main-content" tabIndex={-1}>
      {gated ? <SessionGate /> : <Routes>
        <Route path="/login" element={<Login />} />
        <Route element={<Protected />}>
          <Route path="/warehouse" element={<WarehousePage />} />
          <Route path="/shuttle" element={<ShuttlePage />} />
          <Route element={<Protected roles={['admin', 'auditor']} />}><Route path="/dashboard" element={<DashboardPage />} /></Route>
          <Route element={<Protected roles={['admin']} />}><Route path="/users" element={<PendingPage name="Users" />} /></Route>
        </Route>
        <Route path="*" element={<Navigate to={user ? '/warehouse' : '/login'} replace />} />
      </Routes>}
      {user && <aside className="session-footer" aria-label="Session details"><span>Session validated with current {roleLabel[user.role].toLowerCase()} permissions.</span><button className="text-button" onClick={() => void validate()}>Check session</button></aside>}
    </main>
    <footer className="site-footer"><span>Warehouse Management System</span><span>Account access</span></footer>
  </>;
}
