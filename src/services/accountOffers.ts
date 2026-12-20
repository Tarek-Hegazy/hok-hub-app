// src/services/accountOffers.ts
// Account offers (عروض الحسابات): one listing per user.
// Table/bucket/policies: see account_offers SQL (RLS enforced server-side).

import { Platform } from "react-native";
import { supabase } from "../lib/supabaseClient";
import { uploadImage, deleteImage } from "../lib/storage";

export const ACCOUNT_IMAGES_BUCKET = "account-images";
export const MAX_GALLERY_IMAGES = 10;

export interface OfferSection {
  title: string;
  body: string;
}

export interface AccountOffer {
  id: string;
  owner_id: string;
  title: string;
  cover_image_url: string | null;
  gallery_images: string[];
  sections: OfferSection[];
  price: number;
  currency: string;
  negotiable: boolean;
  rank_key: string;
  skins_count: number;
  whatsapp_number: string | null;
  facebook_url: string | null;
  views_count: number;
  is_active: boolean;
  /** pending = مستني مراجعة، approved = اتنشر. */
  review_status: string;
  created_at: string;
  updated_at: string;
  owner_username?: string;
  owner_avatar_url?: string | null;
  owner_account_type?: string | null;
}

async function attachOwners(offers: AccountOffer[]): Promise<AccountOffer[]> {
  const ownerIds = [...new Set(offers.map((o) => o.owner_id))];
  if (ownerIds.length === 0) return offers;
  const { data: owners } = await supabase
    .from("community_author_profiles")
    .select("id, username, avatar_url, account_type")
    .in("id", ownerIds);
  type OwnerRow = {
    id: string;
    username: string | null;
    avatar_url: string | null;
    account_type: string | null;
  };
  const byId = new Map(((owners ?? []) as OwnerRow[]).map((o) => [o.id, o]));
  for (const offer of offers) {
    const owner = byId.get(offer.owner_id);
    if (owner) {
      offer.owner_username = owner.username ?? undefined;
      offer.owner_avatar_url = owner.avatar_url ?? undefined;
      offer.owner_account_type = owner.account_type ?? undefined;
    }
  }
  return offers;
}

export interface AccountOfferInput {
  title: string;
  cover_image_url: string | null;
  gallery_images: string[];
  sections: OfferSection[];
  price: number;
  currency: string;
  negotiable: boolean;
  rank_key: string;
  skins_count: number;
  whatsapp_number: string | null;
  facebook_url: string | null;
}

export interface OfferFilters {
  currency?: string | null;
  rankKey?: string | null;
  minPrice?: number | null;
  maxPrice?: number | null;
  minSkins?: number | null;
  maxSkins?: number | null;
}

const normalize = (row: Record<string, unknown>): AccountOffer =>
  ({
    ...row,
    price: Number(row.price),
    gallery_images: Array.isArray(row.gallery_images) ? row.gallery_images : [],
    sections: Array.isArray(row.sections) ? row.sections : [],
    views_count: Number(row.views_count ?? 0),
  }) as AccountOffer;

export async function fetchOffersPage(
  page: number,
  pageSize: number,
  filters: OfferFilters,
): Promise<{ offers: AccountOffer[]; hasMore: boolean }> {
  let query = supabase
    .from("account_offers")
    .select("*")
    .eq("is_active", true)
    .order("created_at", { ascending: false })
    .range(page * pageSize, page * pageSize + pageSize - 1);

  if (filters.currency) query = query.eq("currency", filters.currency);
  if (filters.rankKey) query = query.eq("rank_key", filters.rankKey);
  if (filters.minPrice != null && filters.minPrice > 0) {
    query = query.gte("price", filters.minPrice);
  }
  if (filters.maxPrice != null && filters.maxPrice > 0) {
    query = query.lte("price", filters.maxPrice);
  }
  if (filters.minSkins != null && filters.minSkins > 0) {
    query = query.gte("skins_count", filters.minSkins);
  }
  if (filters.maxSkins != null && filters.maxSkins > 0) {
    query = query.lte("skins_count", filters.maxSkins);
  }

  const { data, error } = await query;
  if (error) throw error;
  const offers = await attachOwners((data ?? []).map(normalize));
  return { offers, hasMore: offers.length === pageSize };
}

/** Currencies that actually have active offers (for the filter chips). */
export async function fetchAvailableCurrencies(): Promise<string[]> {
  const { data, error } = await supabase
    .from("account_offers")
    .select("currency")
    .eq("is_active", true)
    .limit(1000);
  if (error) throw error;
  return Array.from(new Set(((data ?? []) as { currency: string }[]).map((r) => r.currency)));
}

export async function fetchOfferById(id: string): Promise<AccountOffer | null> {
  const { data, error } = await supabase
    .from("account_offers")
    .select("*")
    .eq("id", id)
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  const [offer] = await attachOwners([normalize(data)]);
  return offer;
}

export async function fetchMyOffer(userId: string): Promise<AccountOffer | null> {
  const { data, error } = await supabase
    .from("account_offers")
    .select("*")
    .eq("owner_id", userId)
    .maybeSingle();
  if (error) throw error;
  return data ? normalize(data) : null;
}

export async function saveMyOffer(
  userId: string,
  input: AccountOfferInput,
  existingId?: string | null,
): Promise<AccountOffer> {
  if (existingId) {
    const { data, error } = await supabase
      .from("account_offers")
      // التعديل مابينشرش العرض تلقائيًا: النشر قرار المراجع مش صاحب العرض.
      .update({ ...input })
      .eq("id", existingId)
      .eq("owner_id", userId)
      .select("*")
      .single();
    if (error) throw error;
    return normalize(data);
  }
  const { data, error } = await supabase
    .from("account_offers")
    // أي عرض جديد بيتحفظ مخفي (is_active = false) لحد ما حد بصلاحية
    // shop.accounts.review يوافق عليه من شاشة المراجعة.
    .insert({ ...input, owner_id: userId, is_active: false, review_status: "pending" })
    .select("*")
    .single();
  if (error) throw error;
  return normalize(data);
}

export async function deleteMyOffer(offer: AccountOffer): Promise<void> {
  const { error } = await supabase
    .from("account_offers")
    .delete()
    .eq("id", offer.id)
    .eq("owner_id", offer.owner_id);
  if (error) throw error;
  // Row is gone; remove its files from the bucket (best effort).
  const urls = [offer.cover_image_url, ...offer.gallery_images].filter((u): u is string => !!u);
  await Promise.allSettled(
    Array.from(new Set(urls)).map((u) => deleteImage(ACCOUNT_IMAGES_BUCKET, u)),
  );
}

// ─── مراجعة العروض ──────────────────────────────────────────────────────────
// القراءة والكتابة هنا محكومة بسياسات RLS: صاحب الصلاحية shop.accounts.review
// بيشوف كل العروض ويغيّر حالة المراجعة أو يمسح، وغيره بيشوف المنشور بس.

export async function fetchOffersForReview(
  which: "pending" | "published",
): Promise<AccountOffer[]> {
  const { data, error } = await supabase
    .from("account_offers")
    .select("*")
    .eq("review_status", which === "pending" ? "pending" : "approved")
    .order("created_at", { ascending: false })
    .limit(100);
  if (error) throw error;
  return (data ?? []).map(normalize);
}

/** قبول العرض: بيتنشر في السوق على طول. */
export async function approveOffer(offerId: string): Promise<void> {
  const { error } = await supabase
    .from("account_offers")
    .update({ is_active: true, review_status: "approved" })
    .eq("id", offerId);
  if (error) throw error;
}

/** حذف العرض نهائيًا: بيتشال من عند صاحبه ومن الشاشة ومن السوق. */
export async function removeOfferAsReviewer(offer: AccountOffer): Promise<void> {
  const { error } = await supabase.from("account_offers").delete().eq("id", offer.id);
  if (error) throw error;
  const urls = [offer.cover_image_url, ...offer.gallery_images].filter((u): u is string => !!u);
  await Promise.allSettled(
    Array.from(new Set(urls)).map((u) => deleteImage(ACCOUNT_IMAGES_BUCKET, u)),
  );
}

/** عدد الطلبات الجديدة اللي صاحب الصلاحية ده ماشفهاش (عدّاد لكل مستخدم). */
export async function fetchPendingOfferCount(): Promise<number> {
  const { data, error } = await supabase.rpc("offer_review_pending_count");
  if (error) throw error;
  return Number(data ?? 0);
}

/** بيتنادى لما شاشة المراجعة تتفتح: بيصفّر عدّاد صاحب الصلاحية ده لوحده. */
export async function markOfferReviewSeen(): Promise<void> {
  await supabase.rpc("offer_review_mark_seen");
}

export async function incrementOfferViews(offerId: string): Promise<number> {
  const { data, error } = await supabase.rpc("increment_account_offer_views", {
    offer_id: offerId,
  });
  if (error) throw error;
  return Number(data ?? 0);
}

/**
 * Strong compression before upload: resize to max 1280px wide, JPEG 0.65.
 * Falls back to the original file if manipulation is unavailable.
 */
async function compressImage(localUri: string): Promise<string> {
  try {
    const { manipulateAsync, SaveFormat } = await import("expo-image-manipulator");
    const result = await manipulateAsync(localUri, [{ resize: { width: 1280 } }], {
      compress: 0.65,
      format: SaveFormat.JPEG,
    });
    return result.uri;
  } catch {
    return localUri;
  }
}

export async function uploadOfferImage(localUri: string, userId: string): Promise<string> {
  const compressed = await compressImage(localUri);
  if (Platform.OS !== "web") {
    return uploadImage(ACCOUNT_IMAGES_BUCKET, compressed, userId);
  }
  // Web: the picker/manipulator hand back blob: or data: URIs, which the
  // native file-system reader in storage.ts cannot read. Upload the blob
  // directly instead.
  const response = await fetch(compressed);
  const blob = await response.blob();
  const contentType = blob.type || "image/jpeg";
  const ext = contentType === "image/png" ? "png" : contentType === "image/webp" ? "webp" : "jpg";
  const path = `${userId}/${Date.now()}-${Math.random().toString(36).slice(2, 10)}.${ext}`;
  const { error } = await supabase.storage
    .from(ACCOUNT_IMAGES_BUCKET)
    .upload(path, blob, { contentType });
  if (error) throw new Error(error.message);
  const { data } = supabase.storage.from(ACCOUNT_IMAGES_BUCKET).getPublicUrl(path);
  return data.publicUrl;
}

export async function deleteOfferImages(urls: string[]): Promise<void> {
  await Promise.allSettled(urls.map((u) => deleteImage(ACCOUNT_IMAGES_BUCKET, u)));
}
