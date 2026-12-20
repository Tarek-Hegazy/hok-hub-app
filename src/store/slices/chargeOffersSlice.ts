// src/store/slices/chargeOffersSlice.ts

import { createSlice, createAsyncThunk, PayloadAction } from "@reduxjs/toolkit";
import { deleteImage } from "../../lib/storage"; // (بنستخدم دالة المسح من التطبيق)
import { supabase } from "../../lib/supabaseClient";
import { loadVersionedDataset } from "../../lib/datasetVersion";
import { RootState } from "../store";

export type UpsertChargeOffer = Omit<ChargeOffer, "id" | "created_at" | "updated_at">;

// 1. تعريف شكل الداتا (مطابق للجدول)
export interface ChargeOffer {
  id: string;
  owner_id: string;
  company_name: string;
  company_logo_url?: string;
  card_image_url?: string;
  offer_title: string;
  description?: string;
  offer_images: string[];
  badge_text?: string;
  badge_visible: boolean;
  whatsapp_number?: string;
  facebook_url?: string;
  pricing?: { label: string; price: string }[];
  // Owner identity comes from the account profile, not the offer form.
  owner_username?: string;
  owner_avatar_url?: string | null;
  owner_account_type?: string | null;
  payment_method_ids: string[];
  created_at: string;
  updated_at: string;
}

// 2. تعريف شكل الحالة (State)
interface ChargeOffersState {
  /** بصمة إصدار عروض الشحن على السيرفر (عدد الصفوف:آخر updated_at). */
  datasetVersion: string | null;
  offers: ChargeOffer[];
  status: "idle" | "loading" | "succeeded" | "failed";
  error: string | null;
}

// 3. الحالة الابتدائية
const initialState: ChargeOffersState = {
  offers: [],
  datasetVersion: null,
  status: "idle",
  error: null,
};

// 4. الـ Thunk (لجلب الداتا من سوبا بيز)
export const fetchAllChargeOffers = createAsyncThunk(
  "chargeOffers/fetchAll",
  async (_, { rejectWithValue, getState }) => {
    // بإصدار: بصمة العروض الأول، وتنزيل بس لو اتغيّرت، واستبدال كامل — العرض
    // اللي يتشال مايفضلش على الجهاز.
    const current = (getState() as Record<string, { datasetVersion: string | null; offers: unknown[] }>)[
      "chargeOffers"
    ];
    let loaded;
    try {
      loaded = await loadVersionedDataset<ChargeOffer>({
        table: "charge_offers",
        select: "*",
        order: { column: "created_at", ascending: false },
        knownVersion: current?.datasetVersion ?? null,
        knownRows: current?.offers.length ?? 0,
      });
    } catch (error) {
      return rejectWithValue(error instanceof Error ? error.message : String(error));
    }
    if (loaded.unchanged) {
      return { offers: [] as ChargeOffer[], version: loaded.version, unchanged: true };
    }

    const offers = loaded.rows;
    const ownerIds = [...new Set(offers.map((o) => o.owner_id))];
    if (ownerIds.length > 0) {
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
    }
    return { offers, version: loaded.version, unchanged: false };
  },
);

// 5. الـ Thunk (إنشاء عرض)
export const createChargeOffer = createAsyncThunk(
  "chargeOffers/create",
  async (newOfferData: UpsertChargeOffer, { rejectWithValue }) => {
    const { data, error } = await supabase
      .from("charge_offers")
      .insert(newOfferData)
      .select()
      .single();

    if (error) {
      return rejectWithValue(error.message);
    }

    return data as ChargeOffer;
  },
);

// 6. الـ Thunk (تعديل عرض)
export const updateChargeOffer = createAsyncThunk(
  "chargeOffers/update",
  async (updatedOfferData: Partial<UpsertChargeOffer>, { rejectWithValue, getState }) => {
    const { profile } = (getState() as RootState).profile;
    const { offers } = (getState() as RootState).chargeOffers;

    if (!profile) return rejectWithValue("User not logged in");

    const myOffer = offers.find((o) => o.owner_id === profile.id);
    if (!myOffer) return rejectWithValue("No offer found to update");

    const { data, error } = await supabase
      .from("charge_offers")
      .update(updatedOfferData)
      .eq("id", myOffer.id)
      .select()
      .single();

    if (error) {
      return rejectWithValue(error.message);
    }

    return data as ChargeOffer;
  },
);

// 7. الـ Thunk (المسح)
export const deleteChargeOffer = createAsyncThunk(
  "chargeOffers/delete",
  async (_, { rejectWithValue, getState }) => {
    const { profile } = (getState() as RootState).profile;
    const { offers } = (getState() as RootState).chargeOffers;
    if (!profile) return rejectWithValue("User not logged in");
    const myOffer = offers.find((o) => o.owner_id === profile.id);
    if (!myOffer) return rejectWithValue("No offer found to delete");

    // 1. (هنمسح الصور "الأول")
    try {
      const BUCKET_NAME = "offer-images";
      const urlsToDelete: string[] = [];
      if (myOffer.company_logo_url) urlsToDelete.push(myOffer.company_logo_url);
      if (myOffer.card_image_url) urlsToDelete.push(myOffer.card_image_url);
      if (myOffer.offer_images) urlsToDelete.push(...myOffer.offer_images);

      await Promise.all(urlsToDelete.map((url) => deleteImage(BUCKET_NAME, url)));
    } catch (storageError) {
      // 🔹 (لو مسح الصور فشل، وقف كل حاجة)
      return rejectWithValue((storageError as { message?: string })?.message);
    }

    // 2. (لو مسح الصور نجح، امسح الداتا بيز)
    const { error: dbError } = await supabase.from("charge_offers").delete().eq("id", myOffer.id);
    if (dbError) {
      return rejectWithValue(dbError.message);
    }
    return myOffer.id;
  },
);
// --- 🔹 نهاية التعديل 🔹 ---
// --- (نهاية الـ Thunks) ---

// 8. الـ Slice
const chargeOffersSlice = createSlice({
  name: "chargeOffers",
  initialState,

  // --- 🔹 (هنا الـ Reducers بتاعتك) 🔹 ---
  reducers: {
    // (ده الأكشن بتاع "تسجيل الخروج")
    clearOffers: (state) => {
      state.offers = [];
      state.status = "idle";
      state.error = null;
    },
    // (بتوع الريال تايم)
    realtimeOfferAdded: (state, action: PayloadAction<ChargeOffer>) => {
      if (!state.offers.find((o) => o.id === action.payload.id)) {
        state.offers.push(action.payload); // 🔹 (push زي ما طلبت)
      }
    },
    realtimeOfferUpdated: (state, action: PayloadAction<ChargeOffer>) => {
      const index = state.offers.findIndex((o) => o.id === action.payload.id);
      if (index !== -1) {
        state.offers[index] = {
          ...action.payload,
          owner_username: state.offers[index].owner_username,
          owner_avatar_url: state.offers[index].owner_avatar_url,
          owner_account_type: state.offers[index].owner_account_type,
        };
      }
    },
    realtimeOfferDeleted: (state, action: PayloadAction<{ id: string }>) => {
      state.offers = state.offers.filter((o) => o.id !== action.payload.id);
    },
  },
  // --- --------------------------------- ---

  extraReducers: (builder) => {
    builder
      // ... (حالات جلب الداتا)
      .addCase(fetchAllChargeOffers.pending, (state) => {
        state.status = "loading";
      })
      .addCase(fetchAllChargeOffers.fulfilled, (state, action) => {
        state.status = "succeeded";
        if (action.payload.unchanged) return;
        state.offers = action.payload.offers;
        state.datasetVersion = action.payload.version;
      })
      .addCase(fetchAllChargeOffers.rejected, (state, action) => {
        state.status = "failed";
        state.error = action.payload as string;
      })

      // ... (حالة الإنشاء)
      .addCase(createChargeOffer.pending, (state) => {
        state.status = "loading";
      })
      .addCase(createChargeOffer.fulfilled, (state, action: PayloadAction<ChargeOffer>) => {
        // 🔹 (push زي ما طلبت)
        state.offers.push(action.payload);
        state.status = "succeeded";
      })
      .addCase(createChargeOffer.rejected, (state, action) => {
        state.status = "failed";
        state.error = action.payload as string;
      })

      // ... (حالة التعديل)
      .addCase(updateChargeOffer.pending, (state) => {
        state.status = "loading";
      })
      .addCase(updateChargeOffer.fulfilled, (state, action: PayloadAction<ChargeOffer>) => {
        const index = state.offers.findIndex((o) => o.id === action.payload.id);
        if (index !== -1) {
          state.offers[index] = {
            ...action.payload,
            owner_username: state.offers[index].owner_username,
            owner_avatar_url: state.offers[index].owner_avatar_url,
            owner_account_type: state.offers[index].owner_account_type,
          };
        }
        state.status = "succeeded";
      })
      .addCase(updateChargeOffer.rejected, (state, action) => {
        state.status = "failed";
        state.error = action.payload as string;
      })

      // ... (حالة المسح)
      .addCase(deleteChargeOffer.pending, (state) => {
        state.status = "loading";
      })
      .addCase(deleteChargeOffer.fulfilled, (state, action: PayloadAction<string>) => {
        state.offers = state.offers.filter((o) => o.id !== action.payload);
        state.status = "succeeded";
      })
      .addCase(deleteChargeOffer.rejected, (state, action) => {
        state.status = "failed";
        state.error = action.payload as string;
      });
  },
});

// --- 🔹 (هنا السطر بتاع الـ export بقى سليم) 🔹 ---
export const {
  clearOffers, // (موجود جوه reducers)
  realtimeOfferAdded,
  realtimeOfferUpdated,
  realtimeOfferDeleted,
} = chargeOffersSlice.actions;

export default chargeOffersSlice.reducer;
