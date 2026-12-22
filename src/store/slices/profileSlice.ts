import { createSlice, createAsyncThunk, PayloadAction } from "@reduxjs/toolkit";
import { supabase } from "../../lib/supabaseClient";
import { User } from "@supabase/supabase-js";
import { getProfileBackgroundId, ProfileBackgroundId } from "../../constants/profileBackgrounds";
import { getItem, setItem } from "../../lib/offlineStore";

/** كاش البروفايل المحلي: بيفضل معروض أوفلاين بدل شاشة خطأ. */
export const profileCacheKey = (userId: string) => `profile:${userId}`;

export interface ProfileTags {
  gender: "male" | "female" | null;
  main_hero_id: string | null;
  roles: string[] | null;
  highest_rank_id?: string | null;
}
// ١. تحديث شكل البروفايل ليشمل كل الحقول
export interface Profile {
  id: string;
  updated_at: string | null;
  username: string;
  avatar_url: string | null;
  background_url: string | null;

  // الحقول الجديدة
  age: number | null;
  country?: string | null;
  gender: "male" | "female" | null;
  is_verified: boolean;
  is_premium: boolean;
  account_type: string | null;
  is_banned?: boolean;
  last_seen_at?: string | null;
  username_changed_at?: string | null;
  tags: ProfileTags | null;
  short_id: string | null;
  active_background_id: string | null; // ✨ أضف هذا السطر
  active_color_id: string | null;
  active_font_id: string | null;
  active_border_id: string | null;
  highest_rank_id: string | null;
}

// ٢. تحديث شكل الحالة لإضافة lastSync
interface ProfileState {
  profile: Profile | null;
  status: "idle" | "loading" | "succeeded" | "failed";
  lastSync: string | null;
  /** سبب فشل إنشاء/قراءة صف البروفايل — بيظهر للمستخدم بدل ما يتوه كزائر. */
  error: string | null;
}

const initialState: ProfileState = {
  profile: null,
  status: "idle",
  lastSync: null, // إضافة القيمة الابتدائية
  error: null,
};

// ٣. تحديث الـ Thunk ليصبح أذكى ويقبل بارامترات جديدة
export const fetchProfile = createAsyncThunk(
  "profile/fetchProfile",
  async (params: { user: User; lastSync: string | null }) => {
    const wrap = (row: Record<string, unknown>) => {
      const profile = {
        ...row,
        active_background_id: getProfileBackgroundId(
          typeof row.active_background_id === "string" ? row.active_background_id : null,
        ),
      } as unknown as Profile;
      // نحفظ نسخة محلية عشان الشاشة تفتح أوفلاين بنفس البيانات.
      if (profile?.id) void setItem(profileCacheKey(profile.id), profile);
      return { profile, syncTime: new Date().toISOString() };
    };

    const selectProfile = async () => {
      const { data, error } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", params.user.id)
        .maybeSingle();
      if (error) throw error;
      return data;
    };

    // Incremental sync: only return the row when it changed.
    if (params.lastSync) {
      const { data, error } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", params.user.id)
        .gt("updated_at", params.lastSync)
        .maybeSingle();
      if (error) throw error;
      if (data) return wrap(data);
      // مفيش تغيير مسجّل. لو مفيش صف في الريدكس أصلًا (أول دخول بحساب جوجل،
      // أو آخر مزامنة قديمة) لازم نقرا الصف كامل — وإلا المستخدم يفضل من غير
      // بروفايل ويقع على شاشة «مش قادرين نجهّز حسابك» بدل الأونبوردنج.
      const current = await selectProfile();
      if (current) return wrap(current);
      // الصف مش موجود خالص: بنكمّل لإنشائه تحت.
    }

    const existing = await selectProfile();
    if (existing) return wrap(existing);

    // First login: create the profile row. A DB trigger may create it at
    // the same moment, and the email prefix may already be taken as a
    // username, so recover from both instead of failing into guest mode.
    const baseUsername =
      params.user.email?.split("@")[0]?.replace(/[^a-zA-Z0-9_]/g, "") || "player";
    const candidates = [
      baseUsername,
      `${baseUsername}_${params.user.id.slice(0, 6)}`,
      `player_${params.user.id.slice(0, 8)}`,
    ];
    let lastError: unknown = null;
    for (const username of candidates) {
      // الحقول المسموح بها للـauthenticated هنا: id وusername بس. account_type
      // باخد default 'USER' من الداتا، وأي محاولة لكتابته بتترفض قبل RLS
      // (permission denied for table profiles).
      const { data: newProfile, error: insertError } = await supabase
        .from("profiles")
        .insert({ id: params.user.id, username })
        .select()
        .single();
      if (!insertError && newProfile) return wrap(newProfile);
      lastError = insertError;
      // Row may have appeared meanwhile (trigger/race): use it.
      const raced = await selectProfile().catch(() => null);
      if (raced) return wrap(raced);
    }
    throw lastError instanceof Error
      ? lastError
      : new Error(
          (lastError as { message?: string } | null)?.message ?? "Could not create profile",
        );
  },
);

/** بيقرا البروفايل المتخزن محليًا (أوفلاين) قبل ما نحاول الشبكة. */
export const loadCachedProfile = createAsyncThunk(
  "profile/loadCachedProfile",
  async (userId: string) => {
    const cached = await getItem<Profile>(profileCacheKey(userId));
    if (!cached?.id) return null;
    return {
      ...cached,
      active_background_id: getProfileBackgroundId(cached.active_background_id),
    } as Profile;
  },
);

const profileSlice = createSlice({
  name: "profile",
  initialState,
  reducers: {
    setProfileAvatarUrl: (state, action: PayloadAction<string>) => {
      if (state.profile) state.profile.avatar_url = action.payload;
    },
    setActiveBackgroundId: (state, action: PayloadAction<ProfileBackgroundId>) => {
      if (state.profile) state.profile.active_background_id = action.payload;
    },
    clearProfile: (state) => {
      state.profile = null;
      state.status = "idle";
      state.lastSync = null;
      state.error = null; // إعادة تعيين وقت المزامنة عند الخروج
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchProfile.pending, (state) => {
        // نغير الحالة إلى loading فقط إذا كنا نجلب البيانات لأول مرة
        if (!state.profile) {
          state.status = "loading";
        }
      })
      .addCase(fetchProfile.fulfilled, (state, action) => {
        state.status = "succeeded";
        state.error = null;
        // ٤. نحدّث البروفايل فقط إذا جاءت بيانات جديدة في الرد
        if (action.payload.profile) {
          state.profile = action.payload.profile;
        }
        // نحدّث دائمًا وقت آخر مزامنة
        state.lastSync = action.payload.syncTime;
      })
      .addCase(fetchProfile.rejected, (state, action) => {
        // عندنا نسخة محلية؟ نكمل بيها بدل شاشة الخطأ.
        if (state.profile) {
          state.status = "succeeded";
          state.error = null;
          return;
        }
        state.status = "failed";
        state.error = action.error.message ?? "تعذر تجهيز البروفايل";
      })
      .addCase(loadCachedProfile.fulfilled, (state, action) => {
        if (!action.payload) return;
        if (!state.profile) {
          state.profile = action.payload;
          if (state.status !== "succeeded") state.status = "succeeded";
        }
      });
  },
});

export const { clearProfile, setProfileAvatarUrl, setActiveBackgroundId } = profileSlice.actions;
export default profileSlice.reducer;
