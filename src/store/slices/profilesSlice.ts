// src/store/slices/profilesSlice.ts
//
// مخزن واحد للبروفايلات العامة (الناس اللي بتظهر في أكتر من مكان: كاتب حدث،
// قائد فريق، عضو شات، صاحب عرض).
//
// قبل كده كل مكان كان بيسأل السيرفر لوحده: صف الكاتب في الأحداث، شيت البروفايل،
// شات الفريق (استعلام لكل رسالة داخلة)، الفرق، والملف الشخصي. نفس الشخص كان
// بيتقرأ من السيرفر عشرات المرات في الجلسة الواحدة.
//
// القاعدة هنا: أي حد محتاج بروفايل بيطلب `ensureProfiles([ids])`، والطلب بيروح
// السيرفر بس للصفوف الناقصة أو اللي عدّت مدة الصلاحية، وكله في استعلام واحد.
// مفيش ريال تايم على البروفايلات (مكلف): مدة صلاحية قصيرة + تحديث بروفايلك
// إنت لما يتغير.

import { createSlice, createAsyncThunk, PayloadAction } from "@reduxjs/toolkit";
import { supabase } from "../../lib/supabaseClient";
import { dedupeFetch } from "../../lib/fetchGateway";

/** الحقول اللي بتظهر في أي مكان في التطبيق. */
export interface PublicProfile {
  id: string;
  username: string | null;
  avatar_url: string | null;
  account_type: string | null;
  short_id?: string | null;
  tags?: unknown;
  highest_rank_id?: string | null;
  active_background_id?: unknown;
}

const PROFILE_COLUMNS =
  "id, username, avatar_url, account_type, short_id, tags, highest_rank_id, active_background_id";

/** بعد المدة دي بنسأل السيرفر تاني (الاسم/الصورة ممكن يتغيروا). */
export const PROFILE_TTL_MS = 5 * 60 * 1000;
/** أقصى عدد بروفايلات محفوظة على الجهاز، عشان التخزين مايكبرش. */
export const PROFILE_CAP = 300;

export interface ProfileEntry {
  row: PublicProfile;
  /** وقت آخر قراءة من السيرفر (ملي ثانية). */
  at: number;
}

interface ProfilesState {
  map: Record<string, ProfileEntry>;
}

const initialState: ProfilesState = { map: {} };

/**
 * بتضمن إن البروفايلات دي موجودة في المخزن وحديثة.
 * بترجع الصفوف اللي اتقرأت من السيرفر في النداء ده (أو [] لو كله كان موجود).
 */
export const ensureProfiles = createAsyncThunk(
  "profiles/ensure",
  async (ids: string[], { getState }) => {
    const wanted = [...new Set(ids.filter((id) => !!id))];
    if (wanted.length === 0) return [] as PublicProfile[];
    const map =
      ((getState() as { profiles?: ProfilesState }).profiles?.map as
        | Record<string, ProfileEntry>
        | undefined) ?? {};
    const now = Date.now();
    const missing = wanted.filter((id) => {
      const entry = map[id];
      return !entry || now - entry.at > PROFILE_TTL_MS;
    });
    if (missing.length === 0) return [] as PublicProfile[];
    // البوابة: نفس الدفعة بالظبط لو اتطلبت من مكانين في نفس اللحظة بتتنفّذ مرة.
    return dedupeFetch(`profiles:${missing.slice().sort().join(",")}`, async () => {
      const { data, error } = await supabase
        .from("community_author_profiles")
        .select(PROFILE_COLUMNS)
        .in("id", missing);
      if (error) throw new Error(error.message);
      return (data ?? []) as unknown as PublicProfile[];
    });
  },
);

const profilesSlice = createSlice({
  name: "profiles",
  initialState,
  reducers: {
    /** بروفايلك إنت بعد أي تعديل (اسم/صورة): بيدخل المخزن فورًا. */
    putProfile(state, action: PayloadAction<PublicProfile>) {
      const row = action.payload;
      if (!row?.id) return;
      state.map[String(row.id)] = { row, at: Date.now() };
    },
    clearProfiles(state) {
      state.map = {};
    },
  },
  extraReducers: (builder) => {
    builder.addCase(ensureProfiles.fulfilled, (state, action) => {
      const at = Date.now();
      for (const row of action.payload) {
        if (!row?.id) continue;
        state.map[String(row.id)] = { row, at };
      }
      // طرد الأقدم لما نعدّي السقف.
      const keys = Object.keys(state.map);
      if (keys.length > PROFILE_CAP) {
        keys.sort((a, b) => state.map[a].at - state.map[b].at);
        for (const key of keys.slice(0, keys.length - PROFILE_CAP)) delete state.map[key];
      }
    });
  },
});

export const { putProfile, clearProfiles } = profilesSlice.actions;
export default profilesSlice.reducer;

/** سلكتور: صف البروفايل لو موجود (من غير أي طلب). */
export const selectProfileRow = (
  state: { profiles?: ProfilesState },
  id: string | null | undefined,
): PublicProfile | null => (id ? (state.profiles?.map?.[id]?.row ?? null) : null);
