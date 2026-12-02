import { useEffect, useState } from 'react';
import { useAuth } from './AuthProvider';
interface Shuttle { identifier: string; status: string; battery_percent: number }
export function ShuttlePage() {
  const { request } = useAuth();
  const [data, setData] = useState<Shuttle | null>(null);
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    let alive = true; let pending = false; const controller = new AbortController();
    const read = async () => {
      if (pending || document.visibilityState !== 'visible') return;
      pending = true;
      try { const value = await request<Shuttle>('/api/shuttle/', { signal: controller.signal }); if (alive) { setData(value); setFailed(false); } }
      catch { if (alive) setFailed(true); } finally { pending = false; }
    };
    void read(); const timer = setInterval(() => void read(), 2000);
    window.addEventListener('focus', read); document.addEventListener('visibilitychange', read);
    return () => { alive = false; controller.abort(); clearInterval(timer); window.removeEventListener('focus', read); document.removeEventListener('visibilitychange', read); };
  }, [request, retry]);
  return <section className="panel" aria-labelledby="shuttle-title"><p className="eyebrow">EQUIPMENT</p><h1 id="shuttle-title">Shuttle</h1>
    {failed && <p className="notice" role="status">Unable to refresh shuttle status. Previously shown information may be stale.</p>}
    {data ? <dl><dt>Identifier</dt><dd translate="no">{data.identifier}</dd><dt>Status</dt><dd>{data.status}</dd><dt><label htmlFor="shuttle-battery">Battery</label></dt><dd><meter id="shuttle-battery" min={0} max={100} value={data.battery_percent}>{data.battery_percent}%</meter><span className="battery-value">{data.battery_percent}%</span></dd></dl> : <p role="status">{failed ? 'Shuttle information is unavailable.' : 'Loading shuttle…'}</p>}
    <p className="muted">Status and battery are stored information. Transfers are immediate; movement and battery consumption are not simulated.</p>
    <button onClick={() => setRetry(value => value + 1)}>Refresh shuttle</button>
  </section>;
}
