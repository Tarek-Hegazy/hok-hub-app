// src/store/slices/chargeOffersSlice.ts

import { createSlice, createAsyncThunk, PayloadAction } from "@reduxjs/toolkit";
import { deleteImage } from "../../lib/storage"; // (بنستخدم دالة المسح من التطبيق)
import { supabase } from "../../lib/supabaseClient";
import { RootState } from "../store";

export type UpsertChargeOffer = Omit<
  ChargeOffer,
  "id" | "created_at" | "updated_at"
>;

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
  payment_method_ids: string[];
  created_at: string;
  updated_at: string;
}

// 2. تعريف شكل الحالة (State)
interface ChargeOffersState {
  offers: ChargeOffer[];
  status: "idle" | "loading" | "succeeded" | "failed";
  error: string | null;
}

// 3. الحالة الابتدائية
const initialState: ChargeOffersState = {
  offers: [],
  status: "idle",
  error: null,
};

// 4. الـ Thunk (لجلب الداتا من سوبا بيز)
export const fetchAllChargeOffers = createAsyncThunk(
  "chargeOffers/fetchAll",
  async (_, { rejectWithValue }) => {
    console.log("🔄 Fetching all charge offers...");
    const { data, error } = await supabase
      .from("charge_offers")
      .select("*")
      .order("created_at", { ascending: false }); // (الأقدم فوق، زي ما طلبت)

    if (error) {
      console.error("Error fetching charge offers:", error.message);
      return rejectWithValue(error.message);
    }

    console.log(`✅ Fetched ${data.length} charge offers.`);
    return data as ChargeOffer[];
  }
);

// 5. الـ Thunk (إنشاء عرض)
export const createChargeOffer = createAsyncThunk(
  "chargeOffers/create",
  async (newOfferData: UpsertChargeOffer, { rejectWithValue }) => {
    console.log("🔄 Creating new charge offer...");
    const { data, error } = await supabase
      .from("charge_offers")
      .insert(newOfferData)
      .select()
      .single();

    if (error) {
      console.error("Error creating charge offer:", error.message);
      return rejectWithValue(error.message);
    }

    console.log("✅ Offer created successfully:", data);
    return data as ChargeOffer;
  }
);

// 6. الـ Thunk (تعديل عرض)
export const updateChargeOffer = createAsyncThunk(
  "chargeOffers/update",
  async (
    updatedOfferData: Partial<UpsertChargeOffer>,
    { rejectWithValue, getState }
  ) => {
    const { profile } = (getState() as RootState).profile;
    const { offers } = (getState() as RootState).chargeOffers;

    if (!profile) return rejectWithValue("User not logged in");

    const myOffer = offers.find((o) => o.owner_id === profile.id);
    if (!myOffer) return rejectWithValue("No offer found to update");

    console.log(`🔄 Updating charge offer (ID: ${myOffer.id})...`);

    const { data, error } = await supabase
      .from("charge_offers")
      .update(updatedOfferData)
      .eq("id", myOffer.id)
      .select()
      .single();

    if (error) {
      console.error("Error updating charge offer:", error.message);
      return rejectWithValue(error.message);
    }

    console.log("✅ Offer updated successfully:", data);
    return data as ChargeOffer;
  }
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

    console.log(`🔄 Deleting charge offer (ID: ${myOffer.id})...`);

    // 1. (هنمسح الصور "الأول")
    try {
      const BUCKET_NAME = "offer-images";
      const urlsToDelete: string[] = [];
      if (myOffer.company_logo_url) urlsToDelete.push(myOffer.company_logo_url);
      if (myOffer.card_image_url) urlsToDelete.push(myOffer.card_image_url);
      if (myOffer.offer_images) urlsToDelete.push(...myOffer.offer_images);

      await Promise.all(
        urlsToDelete.map((url) => deleteImage(BUCKET_NAME, url))
      );
      console.log("✅ All associated images deleted from storage.");
    } catch (storageError: any) {
      // 🔹 (لو مسح الصور فشل، وقف كل حاجة)
      console.error(
        "Critical Error: Failed to delete images:",
        storageError.message
      );
      return rejectWithValue(storageError.message);
    }

    // 2. (لو مسح الصور نجح، امسح الداتا بيز)
    const { error: dbError } = await supabase
      .from("charge_offers")
      .delete()
      .eq("id", myOffer.id);
    if (dbError) {
      console.error("Error deleting charge offer from DB:", dbError.message);
      return rejectWithValue(dbError.message);
    }
    console.log("✅ Offer deleted from database.");
    return myOffer.id;
  }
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
        state.offers[index] = action.payload;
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
      .addCase(
        fetchAllChargeOffers.fulfilled,
        (state, action: PayloadAction<ChargeOffer[]>) => {
          state.status = "succeeded";
          state.offers = action.payload;
        }
      )
      .addCase(fetchAllChargeOffers.rejected, (state, action) => {
        state.status = "failed";
        state.error = action.payload as string;
      })

      // ... (حالة الإنشاء)
      .addCase(createChargeOffer.pending, (state) => {
        state.status = "loading";
      })
      .addCase(
        createChargeOffer.fulfilled,
        (state, action: PayloadAction<ChargeOffer>) => {
          // 🔹 (push زي ما طلبت)
          state.offers.push(action.payload);
          state.status = "succeeded";
        }
      )
      .addCase(createChargeOffer.rejected, (state, action) => {
        state.status = "failed";
        state.error = action.payload as string;
      })

      // ... (حالة التعديل)
      .addCase(updateChargeOffer.pending, (state) => {
        state.status = "loading";
      })
      .addCase(
        updateChargeOffer.fulfilled,
        (state, action: PayloadAction<ChargeOffer>) => {
          const index = state.offers.findIndex(
            (o) => o.id === action.payload.id
          );
          if (index !== -1) {
            state.offers[index] = action.payload;
          }
          state.status = "succeeded";
        }
      )
      .addCase(updateChargeOffer.rejected, (state, action) => {
        state.status = "failed";
        state.error = action.payload as string;
      })

      // ... (حالة المسح)
      .addCase(deleteChargeOffer.pending, (state) => {
        state.status = "loading";
      })
      .addCase(
        deleteChargeOffer.fulfilled,
        (state, action: PayloadAction<string>) => {
          state.offers = state.offers.filter((o) => o.id !== action.payload);
          state.status = "succeeded";
        }
      )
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
