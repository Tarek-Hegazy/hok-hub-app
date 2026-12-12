export interface ShopAvailabilityItem {
  is_active: boolean;
  available_until?: string | null;
}

export function isShopItemAvailable(item: ShopAvailabilityItem, now = Date.now()): boolean {
  if (!item.is_active) return false;
  if (!item.available_until) return true;
  const expiry = new Date(item.available_until).getTime();
  return Number.isFinite(expiry) && expiry > now;
}
