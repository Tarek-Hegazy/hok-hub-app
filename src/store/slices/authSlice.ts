import { createSlice, PayloadAction } from "@reduxjs/toolkit";
import { Session } from "@supabase/supabase-js";

interface AuthState {
  session: Session | null;
  isInitialized: boolean; // لمعرفة هل تم فحص الجلسة الأولية أم لا
}

const initialState: AuthState = {
  session: null,
  isInitialized: false,
};

const authSlice = createSlice({
  name: "auth",
  initialState,
  reducers: {
    setSession: (state, action: PayloadAction<Session | null>) => {
      state.session = action.payload;
      state.isInitialized = true; // تم فحص الجلسة
    },
  },
});

export const { setSession } = authSlice.actions;
export default authSlice.reducer;
