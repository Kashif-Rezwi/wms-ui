import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { ApiError } from './api';
import { useAuth } from './AuthProvider';

export interface Pallet { id: string; pallet_number: string; barcode: string; item_name: string; quantity: number; loaded_at: string }
export interface Position { code: string; version: number; pallet: Pallet | null }
export interface Snapshot { revision: number; server_time: string; counts: { occupied: number; free: number; capacity: number }; locations: Position[] }
export interface StockIntent { kind: 'load' | 'unload'; location: string; payload: Record<string, unknown> }
interface Warehouse {
  snapshot: Snapshot | null; stale: boolean; busy: boolean; lastSuccess: number; message: string;
  validationFields: Record<string, string[]> | null;
  reviewRequired: boolean; refresh: () => Promise<void>; acknowledge: () => void;
  mutate: (intent: StockIntent) => Promise<'success' | 'rejected' | 'review'>;
}
const Context = createContext<Warehouse | null>(null);

export function WarehouseProvider({ children }: { children: ReactNode }) {
  const { request, session } = useAuth();
  const authenticated = useRef(false);
  authenticated.current = session.status === 'authenticated';
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const [lastSuccess, setLastSuccess] = useState(0);
  const [failed, setFailed] = useState(false);
  const [clock, setClock] = useState(Date.now());
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [reviewRequired, setReviewRequired] = useState(false);
  const [validationFields, setValidationFields] = useState<Record<string, string[]> | null>(null);
  const current = useRef<Snapshot | null>(null);
  const unconfirmed = useRef<StockIntent | null>(null);
  const pending = useRef<StockIntent | null>(null);
  const reading = useRef<AbortController | null>(null);
  const epoch = useRef(0);
  const alive = useRef(true);
  const adopt = useCallback((next: Snapshot) => {
    if (!next || !Number.isInteger(next.revision) || !Array.isArray(next.locations) || next.locations.length !== 25) {
      throw new ApiError('The warehouse response was incomplete. Refresh before continuing.');
    }
    if (current.current && next.revision < current.current.revision) return;
    current.current = next;
    setSnapshot(next); setLastSuccess(Date.now()); setFailed(false);
    const intent = unconfirmed.current;
    if (intent) {
      const row = next.locations.find(position => position.code === intent.location);
      const matches = intent.kind === 'load' ? row?.pallet &&
        row.pallet.pallet_number === String(intent.payload.pallet_number).trim() &&
        row.pallet.barcode === String(intent.payload.barcode).trim() &&
        row.pallet.item_name === String(intent.payload.item_name).trim() &&
        row.pallet.quantity === intent.payload.quantity && row.version > Number(intent.payload.location_version)
        : row && row.pallet?.id !== intent.payload.pallet_id && row.version > Number(intent.payload.location_version);
      setMessage(`The ${intent.kind} outcome at ${intent.location} remains unconfirmed. ${matches
        ? 'Current stock is consistent with that operation, but does not prove which request caused it.'
        : 'Current stock does not establish whether the original operation completed.'} ${row?.pallet
        ? `Currently occupied by ${row.pallet.pallet_number} (${row.pallet.barcode}), version ${row.version}.`
        : `Currently free, version ${row?.version}.`} No write was replayed. Review before starting a new operation.`);
      unconfirmed.current = null;
    }
  }, []);
  const refresh = useCallback(async () => {
    if (!authenticated.current || reading.current || pending.current) return;
    const controller = new AbortController(); reading.current = controller;
    const version = epoch.current;
    try {
      const next = await request<Snapshot>('/api/warehouse/', { signal: controller.signal });
      if (alive.current && version === epoch.current) adopt(next);
    } catch (error) {
      if (alive.current && version === epoch.current && !(error instanceof ApiError && error.code === 'obsolete_session')) {
        setFailed(true);
      }
    } finally { if (reading.current === controller) reading.current = null; }
  }, [adopt, request]);
  const mutate = useCallback(async (intent: StockIntent) => {
    if (pending.current || !authenticated.current) return 'rejected' as const;
    pending.current = intent; setBusy(true); setReviewRequired(false); setValidationFields(null);
    setMessage(`${intent.kind === 'load' ? 'Load' : 'Unload'} at ${intent.location} is in progress. Closing the dialog does not cancel it.`);
    epoch.current += 1; reading.current?.abort(); reading.current = null;
    let success = false;
    let reconcile = false;
    try {
      const result = await request<Snapshot>(`/api/warehouse/${intent.kind}/`, { method: 'POST', body: intent.payload });
      if (!alive.current) return 'rejected' as const;
      adopt(result); success = true;
      setMessage(`${intent.kind === 'load' ? 'Loaded into' : 'Unloaded from'} ${intent.location}. Warehouse stock is updated.`);
    } catch (error) {
      if (!alive.current || (error instanceof ApiError && error.code === 'obsolete_session')) return 'rejected' as const;
      if (error instanceof ApiError && error.status === 400) setValidationFields(error.fields);
      const uncertain = !(error instanceof ApiError) || error.status === 0 || error.status >= 500 || error.code === 'invalid_response';
      reconcile = uncertain || (error instanceof ApiError && error.status === 409);
      setReviewRequired(reconcile);
      if (uncertain) unconfirmed.current = intent;
      if (uncertain) setMessage(`The ${intent.kind} outcome at ${intent.location} is unconfirmed. Refreshing current stock; the request will not be replayed. Review the current location before starting a new operation.`);
      else setMessage(error instanceof Error ? error.message : 'The operation was rejected.');
    } finally {
      pending.current = null;
      if (alive.current) { setBusy(false); if (reconcile) { setFailed(true); await refresh(); } }
    }
    return success ? 'success' as const : reconcile ? 'review' as const : 'rejected' as const;
  }, [adopt, refresh, request]);
  useEffect(() => () => { alive.current = false; epoch.current += 1; reading.current?.abort(); }, []);
  useEffect(() => {
    if (session.status !== 'authenticated') { setFailed(true); return; }
    void refresh();
    const clockTimer = setInterval(() => setClock(Date.now()), 500);
    const pollTimer = setInterval(() => { if (document.visibilityState === 'visible') void refresh(); }, 2000);
    const resume = () => { setFailed(true); if (document.visibilityState === 'visible') void refresh(); };
    window.addEventListener('focus', resume); document.addEventListener('visibilitychange', resume);
    return () => { epoch.current += 1; reading.current?.abort(); reading.current = null; clearInterval(clockTimer); clearInterval(pollTimer); window.removeEventListener('focus', resume); document.removeEventListener('visibilitychange', resume); };
  }, [refresh, session.status]);
  const stale = failed || !lastSuccess || clock - lastSuccess > 5000 || document.visibilityState !== 'visible';
  return <Context.Provider value={{ snapshot, stale, busy, lastSuccess, message, reviewRequired, validationFields, refresh, mutate,
    acknowledge: () => { if (!stale && !busy) { setReviewRequired(false); setMessage('Current stock reviewed. Start a new operation with current location details.'); } } }}>{children}</Context.Provider>;
}
export function useWarehouse() { const value = useContext(Context); if (!value) throw new Error('WarehouseProvider required.'); return value; }
