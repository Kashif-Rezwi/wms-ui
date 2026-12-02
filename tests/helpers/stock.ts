import type { APIRequestContext } from '@playwright/test';

export interface TestPallet {
  location: string;
  version: number;
  id: string;
  palletNumber: string;
  barcode: string;
}
interface Position { code: string; version: number; pallet: { id: string; pallet_number: string; barcode: string } | null }

// A fresh observation may stop cleanup; it must never upgrade its preconditions.
export async function cleanupTestPallet(
  request: Pick<APIRequestContext, 'get' | 'post'>, api: string,
  headers: Record<string, string>, owned: TestPallet,
): Promise<'removed' | 'changed'> {
  const response = await request.get(`${api}/api/warehouse/`, { headers });
  if (!response.ok()) throw new Error(`Cleanup snapshot failed (${response.status()}).`);
  const row: Position | undefined = (await response.json()).data.locations.find((value: Position) => value.code === owned.location);
  if (!row || row.version !== owned.version || row.pallet?.id !== owned.id
      || row.pallet.pallet_number !== owned.palletNumber || row.pallet.barcode !== owned.barcode) return 'changed';
  const result = await request.post(`${api}/api/warehouse/unload/`, { headers, data: {
    location: owned.location, location_version: owned.version, pallet_id: owned.id,
  } });
  if (result.status() === 409) return 'changed'; // A replacement after the read remains protected.
  if (result.status() !== 200) throw new Error(`Test pallet cleanup failed (${result.status()}).`);
  return 'removed';
}
