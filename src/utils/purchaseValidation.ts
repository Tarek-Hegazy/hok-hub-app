import { Profile } from "../store/slices/profileSlice";

export interface PurchasableItem {
  cost: number;
  is_pro: boolean;
}

export function getPurchaseValidationMessage(
  item: PurchasableItem,
  profile: Pick<Profile, "is_premium" | "points"> | null | undefined,
): string | null {
  if (!profile) return null;
  if (item.is_pro && !profile.is_premium) {
    return "هذا العنصر حصري لمشتركي Pro فقط";
  }
  if (profile.points < item.cost) {
    return "ليس لديك نقاط كافية";
  }
  return null;
}
