import * as Dialog from '@radix-ui/react-dialog';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useWarehouse, type Position, type StockIntent } from './WarehouseProvider';

export function StockDialog({ kind, position, onClose }: { kind: 'load' | 'unload'; position: Position; onClose: () => void }) {
  const { snapshot, stale, busy, reviewRequired, mutate, message, validationFields, acknowledge } = useWarehouse();
  const [target, setTarget] = useState(position);
  const cancel = useRef<HTMLButtonElement>(null);
  const error = useRef<HTMLParagraphElement>(null);
  const opener = useRef(document.activeElement as HTMLElement | null);
  const form = useRef<HTMLFormElement>(null);
  const [feedback, setFeedback] = useState(false);
  const [rejected, setRejected] = useState(false);
  const [draft, setDraft] = useState({ pallet_number: '', barcode: '', item_name: '', quantity: '1' });
  useEffect(() => {
    if (!feedback) return;
    const control = validationFields ? form.current?.elements.namedItem(Object.keys(validationFields)[0]) : null;
    if (control instanceof HTMLElement) control.focus(); else error.current?.focus();
  }, [validationFields, feedback]);
  const isLoad = kind === 'load';
  const label = isLoad ? 'Load pallet' : 'Unload pallet';
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (stale || busy || reviewRequired || rejected) return;
    const intent: StockIntent = { kind, location: target.code, payload: isLoad
      ? { ...draft, quantity: Number(draft.quantity), destination: target.code, location_version: target.version }
      : { location: target.code, pallet_id: target.pallet?.id, location_version: target.version } };
    setFeedback(false);
    const result = await mutate(intent);
    if (result === 'success') onClose();
    else { setFeedback(true); setRejected(result === 'review'); }
  }
  return <Dialog.Root open onOpenChange={open => { if (!open) onClose(); }}>
    <Dialog.Portal><Dialog.Overlay className="dialog-overlay" /><Dialog.Content className="stock-dialog"
      onCloseAutoFocus={event => { event.preventDefault(); (opener.current?.isConnected ? opener.current : document.getElementById('main-content'))?.focus(); }}
      onOpenAutoFocus={event => { if (!isLoad) { event.preventDefault(); cancel.current?.focus(); } }}>
      <Dialog.Title>{label}</Dialog.Title>
      <Dialog.Description>{isLoad ? 'The shuttle transfers this pallet from A1 into the selected free location.' : `Return ${target.pallet?.pallet_number} from ${target.code} through A1 and remove it from warehouse stock. This cannot be undone.`}</Dialog.Description>
      <form ref={form} onSubmit={submit} aria-busy={busy}>
        {isLoad && <>
          <label htmlFor="destination">Destination</label><select id="destination" name="destination" value={target.code} autoComplete="off" aria-invalid={!!validationFields?.destination} aria-describedby={validationFields?.destination ? 'destination-error' : undefined} disabled={busy || rejected} onChange={event => {
            const next = snapshot?.locations.find(row => row.code === event.target.value); if (next) setTarget(next);
          }}>{snapshot?.locations.filter(row => row.code !== 'A1' && !row.pallet).map(row => <option key={row.code} value={row.code}>{row.code}</option>)}</select>
          {validationFields?.destination && <p id="destination-error" className="field-error">{validationFields.destination.join(' ')}</p>}
          {([['pallet_number', 'Pallet number', 100], ['barcode', 'Barcode', 100], ['item_name', 'Item name', 200]] as const).map(([name, title, length]) => <div className="form-field" key={name}>
            <label htmlFor={name}>{title}</label><input id={name} name={name} autoComplete="off" spellCheck={name === 'item_name'} value={draft[name]} onChange={event => setDraft({ ...draft, [name]: event.target.value })} maxLength={length} required disabled={busy} aria-invalid={!!validationFields?.[name]} aria-describedby={validationFields?.[name] ? `${name}-error` : undefined} />
            {validationFields?.[name] && <p id={`${name}-error`} className="field-error">{validationFields[name].join(' ')}</p>}
          </div>)}
          <label htmlFor="quantity">Quantity</label><input id="quantity" name="quantity" autoComplete="off" type="number" inputMode="numeric" required min={1} max={1000000000} step={1} aria-invalid={!!validationFields?.quantity} aria-describedby={validationFields?.quantity ? 'quantity-error' : undefined} value={draft.quantity} onChange={event => setDraft({ ...draft, quantity: event.target.value })} disabled={busy} />
          {validationFields?.quantity && <p id="quantity-error" className="field-error">{validationFields.quantity.join(' ')}</p>}
        </>}
        {(feedback || rejected || stale) && <p className="notice" role="status" tabIndex={-1} ref={error}>{stale ? 'Current stock is stale. Wait for a successful refresh before continuing.' : message}
          {rejected && ' Entered values are retained. Review current stock before starting a new operation.'}</p>}
        {rejected && <button type="button" disabled={stale || busy || (!isLoad && snapshot?.locations.find(row => row.code === target.code)?.pallet?.id !== target.pallet?.id)} onClick={() => {
          const current = snapshot?.locations.find(row => row.code === target.code);
          const next = isLoad && current?.pallet ? snapshot?.locations.find(row => row.code !== 'A1' && !row.pallet) : current;
          if (next) { acknowledge(); setTarget(next); setRejected(false); setFeedback(false); }
        }}>Start new intent</button>}
        <div className="actions dialog-actions"><Dialog.Close asChild><button type="button" ref={cancel}>{busy ? 'Close dialog' : 'Cancel'}</button></Dialog.Close>
          <button type="submit" className="primary" disabled={stale || busy || reviewRequired || rejected}>{busy ? 'Transferring…' : isLoad ? 'Confirm load' : 'Confirm unload'}</button></div>
        {busy && <p className="form-note">Closing this dialog does not cancel the server operation.</p>}
      </form>
    </Dialog.Content></Dialog.Portal>
  </Dialog.Root>;
}
