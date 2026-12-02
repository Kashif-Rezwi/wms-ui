import { Link } from 'react-router';
import { useEffect, useState } from 'react';
import { useAuth } from './AuthProvider';
import { useWarehouse } from './WarehouseProvider';
interface Sample { date: string; occupied: number; free: number }
interface Dashboard { current: { occupied: number; free: number; capacity: number; revision: number }; server_time: string; history: { source: string; timezone: string; samples: Sample[] } }
const dateLabel = (date: string) => new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', timeZone: 'UTC' }).format(new Date(`${date}T00:00:00Z`));
export function DashboardPage() {
  const { request } = useAuth();
  const { snapshot, stale } = useWarehouse();
  const [data, setData] = useState<Dashboard | null>(null);
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    let alive = true; let pending = false; const controller = new AbortController();
    const read = async () => {
      if (pending || document.visibilityState !== 'visible') return;
      pending = true;
      try { const next = await request<Dashboard>('/api/dashboard/', { signal: controller.signal }); if (alive) { setData(next); setFailed(false); } }
      catch { if (alive) setFailed(true); } finally { pending = false; }
    };
    void read(); const timer = setInterval(() => void read(), 2000);
    window.addEventListener('focus', read); document.addEventListener('visibilitychange', read);
    return () => { alive = false; controller.abort(); clearInterval(timer); window.removeEventListener('focus', read); document.removeEventListener('visibilitychange', read); };
  }, [request, retry]);
  const current = snapshot && (!data || snapshot.revision >= data.current.revision) ? snapshot.counts : data?.current;
  return <section aria-labelledby="dashboard-title">
    <div className="section-heading"><div><p className="eyebrow">WAREHOUSE INSPECTION</p><h1 id="dashboard-title">Dashboard</h1></div><button onClick={() => setRetry(value => value + 1)}>Refresh dashboard</button></div>
    {(failed || stale) && <p className="notice" role="status">Some information may be stale. Retry the refresh to confirm current counts.</p>}
    <section className="panel" aria-labelledby="live-title"><h2 id="live-title">Live now</h2>
      {current ? <p className="live-counts"><strong>{current.occupied} occupied</strong><strong>{current.free} free</strong><span>24 storage locations · A1 excluded</span></p> : <p role="status">Loading live counts…</p>}
      <Link to="/warehouse">Inspect pallet placement and details</Link>
    </section>
    <section className="panel history-panel" aria-labelledby="pallet-list-title"><h2 id="pallet-list-title">Live pallet inspection</h2>
      {stale && <p className="muted">These are the last received pallet details; refresh warehouse data before relying on them.</p>}
      {!snapshot ? <p role="status">Loading current pallets…</p> : snapshot.counts.occupied === 0 ? <p>No pallets are currently stored. All 24 storage locations are free.</p> :
        <div className="table-scroll"><table className="pallet-table"><caption>Current warehouse pallets</caption><thead><tr><th scope="col">Location</th><th scope="col">Pallet number</th><th scope="col">Item</th><th scope="col">Quantity</th></tr></thead>
          <tbody>{snapshot.locations.filter(position => position.pallet).map(position => <tr key={position.code}><th scope="row" translate="no">{position.code}</th><td translate="no">{position.pallet!.pallet_number}</td><td>{position.pallet!.item_name}</td><td>{new Intl.NumberFormat().format(position.pallet!.quantity)}</td></tr>)}</tbody></table></div>}
    </section>
    <section className="panel history-panel" aria-labelledby="history-title"><h2 id="history-title">Sample history — seven completed UTC days</h2>
      <p>Reproducible samples illustrate capacity; they are not observed warehouse activity. Each date has a fixed sample value. Live stock changes do not change these samples, and the last sample may differ from live counts.</p>
      {data ? <>
        <p className="muted">Source: <code>{data.history.source}</code> · UTC · Red: occupied; green: free.</p>
        <svg className="history-chart" viewBox="0 0 560 240" role="img" aria-labelledby="chart-title chart-description">
          <title id="chart-title">Sample occupied and free capacity</title><desc id="chart-description">Seven stacked bars, each totalling 24 locations. Exact dated values follow in the table.</desc>
          {data.history.samples.map((sample, index) => <g key={sample.date}>
            <rect x={index * 80 + 15} y={15} width={45} height={sample.free * 7} fill="#367047" />
            <rect x={index * 80 + 15} y={15 + sample.free * 7} width={45} height={sample.occupied * 7} fill="#a43f35" />
            <text x={index * 80 + 37} y={205} textAnchor="middle">{dateLabel(sample.date)}</text>
          </g>)}
        </svg>
        <div className="table-scroll"><table><caption>Exact sample values — UTC dates</caption><thead><tr><th scope="col">Date</th><th scope="col">Occupied</th><th scope="col">Free</th></tr></thead>
          <tbody>{data.history.samples.map(sample => <tr key={sample.date}><th scope="row"><time dateTime={sample.date}>{sample.date}</time></th><td>{sample.occupied}</td><td>{sample.free}</td></tr>)}</tbody></table></div>
      </> : <p role="status">{failed ? 'History unavailable. Retry the dashboard refresh.' : 'Loading reproducible samples…'}</p>}
    </section>
  </section>;
}
