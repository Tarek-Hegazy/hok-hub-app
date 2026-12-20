// src/store/slices/paymentOptionsSlice.ts

import { createSlice, createAsyncThunk } from "@reduxjs/toolkit";
import { loadVersionedDataset } from "../../lib/datasetVersion";

// 1. تعريف شكل الداتا
export interface PaymentOption {
  id: string;
  name: string;
  icon_url: string;
}

// 2. تعريف شكل الحالة (State)
interface PaymentOptionsState {
  options: PaymentOption[];
  /** بصمة إصدار طرق الدفع على السيرفر (عدد الصفوف:آخر updated_at). */
  datasetVersion: string | null;
  status: "idle" | "loading" | "succeeded" | "failed";
  error: string | null;
}

// 3. الحالة الابتدائية
const initialState: PaymentOptionsState = {
  options: [],
  datasetVersion: null,
  status: "idle",
  error: null,
};

// 4. الـ Thunk (لجلب الداتا من سوبا بيز)
export const fetchAllPaymentOptions = createAsyncThunk(
  "paymentOptions/fetchAll",
  async (_, { rejectWithValue, getState }) => {
    // بإصدار: بصمة الطرق الأول، وتنزيل بس لو اتغيّرت، واستبدال كامل.
    const current = (getState() as Record<string, { datasetVersion: string | null; options: unknown[] }>)[
      "paymentOptions"
    ];
    try {
      const load = await loadVersionedDataset<PaymentOption>({
        table: "payment_options",
        select: "id, name, icon_url",
        // payment_options مفيهوش updated_at: نزّل كل مرة واستبدل.
        fingerprint: "none",
        order: { column: "name", ascending: true },
        knownVersion: current?.datasetVersion ?? null,
        knownRows: current?.options.length ?? 0,
      });
      return { options: load.rows, version: load.version, unchanged: load.unchanged };
    } catch (error) {
      return rejectWithValue(error instanceof Error ? error.message : String(error));
    }
  },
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
      .addCase(fetchAllPaymentOptions.fulfilled, (state, action) => {
        state.status = "succeeded";
        if (action.payload.unchanged) return;
        // استبدال كامل: الطريقة اللي تتشال من السيرفر بتختفي من الجهاز.
        state.options = action.payload.options;
        state.datasetVersion = action.payload.version;
      })
      .addCase(fetchAllPaymentOptions.rejected, (state, action) => {
        state.status = "failed";
        state.error = action.payload as string;
      });
  },
});

export default paymentOptionsSlice.reducer;
