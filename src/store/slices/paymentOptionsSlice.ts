// src/store/slices/paymentOptionsSlice.ts

import { createSlice, createAsyncThunk, PayloadAction } from "@reduxjs/toolkit";
import { supabase } from "../../lib/supabaseClient";

// 1. تعريف شكل الداتا
export interface PaymentOption {
  id: string;
  name: string;
  icon_url: string;
}

// 2. تعريف شكل الحالة (State)
interface PaymentOptionsState {
  options: PaymentOption[];
  status: "idle" | "loading" | "succeeded" | "failed";
  error: string | null;
}

// 3. الحالة الابتدائية
const initialState: PaymentOptionsState = {
  options: [],
  status: "idle",
  error: null,
};

// 4. الـ Thunk (لجلب الداتا من سوبا بيز)
export const fetchAllPaymentOptions = createAsyncThunk(
  "paymentOptions/fetchAll",
  async (_, { rejectWithValue }) => {
    console.log("🔄 Fetching all payment options...");
    const { data, error } = await supabase
      .from("payment_options")
      .select("id, name, icon_url")
      .order("name", { ascending: true }); // نرتبهم أبجديًا

    if (error) {
      console.error("Error fetching payment options:", error.message);
      return rejectWithValue(error.message);
    }

    console.log(`✅ Fetched ${data.length} payment options.`);
    return data as PaymentOption[];
  }
);

// 5. الـ Slice
const paymentOptionsSlice = createSlice({
  name: "paymentOptions",
  initialState,
  reducers: {}, // ما عندناش reducers عادية حاليًا
  extraReducers: (builder) => {
    builder
      .addCase(fetchAllPaymentOptions.pending, (state) => {
        state.status = "loading";
      })
      .addCase(
        fetchAllPaymentOptions.fulfilled,
        (state, action: PayloadAction<PaymentOption[]>) => {
          state.status = "succeeded";
          state.options = action.payload; // تحديث الداتا
        }
      )
      .addCase(fetchAllPaymentOptions.rejected, (state, action) => {
        state.status = "failed";
        state.error = action.payload as string;
      });
  },
});

export default paymentOptionsSlice.reducer;
