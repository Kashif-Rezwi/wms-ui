import { useState } from 'react';
import { useAuth } from './AuthProvider';
import { StockDialog } from './StockDialog';
import { useWarehouse, type Position } from './WarehouseProvider';

export function WarehousePage() {
  const { session } = useAuth();
  const { snapshot, stale, busy, lastSuccess, message, reviewRequired, refresh, acknowledge } = useWarehouse();
  const [selected, setSelected] = useState('B2');
  const [dialog, setDialog] = useState<{ kind: 'load' | 'unload'; position: Position } | null>(null);
  const canOperate = session.user?.role === 'admin' || session.user?.role === 'technician';
  const position = snapshot?.locations.find(row => row.code === selected);
  const free = snapshot?.locations.find(row => row.code !== 'A1' && !row.pallet);
  const disabled = stale || busy || reviewRequired;
  return <section aria-labelledby="warehouse-title">
    <div className="section-heading"><div><p className="eyebrow">STOCK OPERATIONS</p><h1 id="warehouse-title">Warehouse</h1></div>
      {canOperate && <button className="primary" disabled={disabled || !free} onClick={() => {
        const target = position && position.code !== 'A1' && !position.pallet ? position : free;
        if (target) setDialog({ kind: 'load', position: target });
      }}>Load pallet</button>}</div>
    <div className="freshness"><span>{snapshot ? `${snapshot.counts.occupied} occupied · ${snapshot.counts.free} free · 24 storage locations` : 'Loading warehouse…'}</span>
      <span>{lastSuccess ? `Last updated ${new Intl.DateTimeFormat(undefined, { timeStyle: 'medium' }).format(lastSuccess)}` : 'No successful update yet'}</span>
      <button onClick={() => void refresh()}>Refresh stock</button></div>
    {stale && <p className="notice" role="status">{snapshot ? 'Stock is stale. Actions are disabled until a successful refresh.' : 'Waiting for current warehouse data. If it does not load, retry Refresh stock.'}</p>}
    {message && <div className="notice" role="status"><p>{message}</p>{reviewRequired && <button disabled={stale || busy} onClick={acknowledge}>Review refreshed state</button>}</div>}
    {snapshot && <div className="warehouse-layout">
      <section className="panel map-panel" aria-labelledby="map-title"><h2 id="map-title">Warehouse map</h2>
        <p className="legend">Green: Free · Red: Occupied · A1: Transfer point</p>
        <div className="warehouse-map" aria-label="Warehouse locations">
          {snapshot.locations.map(row => <button key={row.code} className={`location ${row.code === 'A1' ? 'transfer' : row.pallet ? 'occupied' : 'free'}`}
            disabled={row.code === 'A1'} aria-pressed={selected === row.code} aria-label={`${row.code} ${row.code === 'A1' ? 'Transfer point' : row.pallet ? 'Occupied' : 'Free'}`} onClick={() => setSelected(row.code)}>
            <strong translate="no">{row.code}</strong><span>{row.code === 'A1' ? 'Transfer' : row.pallet ? 'Occupied' : 'Free'}</span></button>)}
        </div>
      </section>
      <section className="panel pallet-details" aria-labelledby="details-title"><h2 id="details-title">Location <span translate="no">{selected}</span></h2>
        {position?.pallet ? <><dl>
          <dt>Pallet number</dt><dd translate="no">{position.pallet.pallet_number}</dd>
          <dt>Barcode</dt><dd translate="no">{position.pallet.barcode}</dd>
          <dt>Item name</dt><dd>{position.pallet.item_name}</dd>
          <dt>Quantity</dt><dd>{new Intl.NumberFormat().format(position.pallet.quantity)}</dd>
          <dt>Loaded</dt><dd>{new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(position.pallet.loaded_at))}</dd>
        </dl>{canOperate && <button disabled={disabled} onClick={() => setDialog({ kind: 'unload', position })}>Unload pallet</button>}</>
          : <p>{selected === 'A1' ? 'Transfer point only. Pallets enter and leave here without remaining in stock.' : 'This storage location is free.'}</p>}
      </section>
    </div>}
    {dialog && <StockDialog {...dialog} onClose={() => setDialog(null)} />}
  </section>;
}
