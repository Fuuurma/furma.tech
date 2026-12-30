export interface PeekOpenStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export function claimPeekOpen(
  storage: PeekOpenStorage | null,
  productId: string,
): boolean {
  if (storage === null) return true;
  const key = `peek-open-recorded:${productId}`;
  try {
    if (storage.getItem(key) !== null) return false;
    storage.setItem(key, "1");
    return true;
  } catch {
    return true;
  }
}
