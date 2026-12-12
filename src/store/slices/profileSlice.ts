import { createSlice, createAsyncThunk, PayloadAction } from "@reduxjs/toolkit";
import { supabase } from "../../lib/supabaseClient";
import { User } from "@supabase/supabase-js";
import { getProfileBackgroundId, ProfileBackgroundId } from "../../constants/profileBackgrounds";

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
  gender: "male" | "female" | null;
  points: number;
  level: number;
  xp: number;
  is_verified: boolean;
  is_premium: boolean;
  account_type: string | null;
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
}

const initialState: ProfileState = {
  profile: null,
  status: "idle",
  lastSync: null, // إضافة القيمة الابتدائية
};

// ٣. تحديث الـ Thunk ليصبح أذكى ويقبل بارامترات جديدة
export const fetchProfile = createAsyncThunk(
  "profile/fetchProfile",
  async (params: { user: User; lastSync: string | null }) => {
    // نبدأ ببناء الاستعلام الأساسي
    let query = supabase.from("profiles").select("*").eq("id", params.user.id);

    // إذا كان لدينا تاريخ مزامنة سابق، نطلب فقط التحديثات الجديدة
    if (params.lastSync) {
      query = query.gt("updated_at", params.lastSync);
    }

    // ننفذ الاستعلام
    const { data, error } = await query.single();

    // إذا حدث خطأ غير متوقع (غير "عدم وجود نتائج")، نوقفه
    if (error && error.code !== "PGRST116") {
      throw error;
    }

    // إذا لم يرجع الاستعلام أي بيانات (إما لأن البروفايل غير موجود أو لأنه لم يتم تحديثه)
    if (!data) {
      // حالة خاصة: إذا لم يكن هناك بروفايل على الإطلاق، نقوم بإنشاء واحد
      // هذا سيحدث مرة واحدة فقط للمستخدم الجديد
      if (!params.lastSync) {
        // نتأكد أننا لا نملك بروفايل قديم
        const { data: existingProfile } = await supabase
          .from("profiles")
          .select("id")
          .eq("id", params.user.id)
          .single();
        if (!existingProfile) {
          const { data: newProfile, error: insertError } = await supabase
            .from("profiles")
            .insert({
              id: params.user.id,
              username: params.user.email?.split("@")[0],
            })
            .select()
            .single();
          if (insertError) throw insertError;
          // نرجع البروفايل الجديد مع وقت المزامنة
          return {
            profile: {
              ...newProfile,
              active_background_id: getProfileBackgroundId(newProfile.active_background_id),
            } as Profile,
            syncTime: new Date().toISOString(),
          };
        }
      }
      // إذا كان البروفايل موجودًا ولكنه لم يتغير، نرجع null مع وقت المزامنة الجديد
      return { profile: null, syncTime: new Date().toISOString() };
    }

    // إذا تم العثور على بروفايل محدث، نرجعه مع وقت المزامنة
    return {
      profile: {
        ...data,
        active_background_id: getProfileBackgroundId(data.active_background_id),
      } as Profile,
      syncTime: new Date().toISOString(),
    };
  }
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
      state.lastSync = null; // إعادة تعيين وقت المزامنة عند الخروج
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
        // ٤. نحدّث البروفايل فقط إذا جاءت بيانات جديدة في الرد
        if (action.payload.profile) {
          state.profile = action.payload.profile;
        }
        // نحدّث دائمًا وقت آخر مزامنة
        state.lastSync = action.payload.syncTime;
      })
      .addCase(fetchProfile.rejected, (state) => {
        state.status = "failed";
      });
  },
});

export const { clearProfile, setProfileAvatarUrl, setActiveBackgroundId } = profileSlice.actions;
export default profileSlice.reducer;
