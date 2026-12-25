// src/screens/auth/GameplayQuestionsScreen.tsx

import React, { useState, useMemo, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  ScrollView,
} from "react-native";
import { useTheme } from "../../context/ThemeContext";
import ScreenContainer from "../../components/shared/ScreenContainer";
import { APP_FONT, TYPOGRAPHY } from "../../theme/typography";
import { supabase } from "../../lib/supabaseClient";
import { useSelector, useDispatch } from "react-redux";
import { RootState, AppDispatch } from "../../store/store";
import { useNavigation } from "@react-navigation/native";
import { AppNavigationProp } from "../../navigation/types";
import { fetchProfile } from "../../store/slices/profileSlice";
import { fetchRanks } from "../../store/slices/ranksSlice";
import { fetchHeroes } from "../../store/slices/heroesSlice";
import {
  setSelectedHero,
  setSelectedRoles,
  setHighestRankId,
  resetOnboardingState,
} from "../../store/slices/onboardingSlice";
import AlertModal from "../../components/shared/AlertModal";
import GameplayEditor from "../../components/shared/GameplayEditor"; // ١. استيراد المكون الجديد
import { ThemeColors } from "../../theme/theme";

export default function GameplayQuestionsScreen() {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const navigation = useNavigation<AppNavigationProp>();
  const dispatch = useDispatch<AppDispatch>();

  const user = useSelector((state: RootState) => state.auth.session?.user);
  const onboardingState = useSelector((state: RootState) => state.onboarding);
  const { selectedHero, selectedRoles, highest_rank_id } = onboardingState;

  // الرانكات والأبطال في البروفايل بيتجيبوا من الداتا وقت فتح البروفايل؛
  // هنا بنجيبهم من نفس المصدر عشان صور الرانكات والأبطال تطلع زي البروفايل بالظبط.
  const ranksStatus = useSelector((state: RootState) => state.ranks.status);
  const heroesStatus = useSelector((state: RootState) => state.heroes.status);
  const heroesLastSync = useSelector((state: RootState) => state.heroes.lastSync);

  useEffect(() => {
    if (ranksStatus === "idle") void dispatch(fetchRanks());
    if (heroesStatus === "idle") void dispatch(fetchHeroes(heroesLastSync));
  }, [ranksStatus, heroesStatus, heroesLastSync, dispatch]);

  const [isAlertVisible, setAlertVisible] = useState(false);
  const [alertInfo, setAlertInfo] = useState({ title: "", message: "" });
  const [loading, setLoading] = useState(false);

  const handleFinish = async () => {
    if (!user || !selectedHero || selectedRoles.length === 0) {
      setAlertInfo({
        title: "بيانات ناقصة",
        message: "الرجاء اختيار بطلك المفضل ودور واحد على الأقل.",
      });
      setAlertVisible(true);
      return;
    }

    setLoading(true);
    try {
      const finalTags = {
        gender: onboardingState.gender ?? null,
        main_hero_id: selectedHero.id,
        roles: selectedRoles,
        highest_rank_id,
      };

      const { error } = await supabase
        .from("profiles")
        .update({ tags: finalTags, highest_rank_id })
        .eq("id", user.id);

      if (error) throw error;

      await dispatch(fetchProfile({ user, lastSync: null }));
      dispatch(resetOnboardingState());
      navigation.replace("MainApp");
    } catch (err) {
      setLoading(false);
      setAlertInfo({
        title: "خطأ",
        message: (err as { message?: string })?.message || "حدث خطأ أثناء حفظ البيانات.",
      });
      setAlertVisible(true);
    }
  };

  return (
    <ScreenContainer edges={["top", "left", "right", "bottom"]}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        style={styles.scrollView}
        contentContainerStyle={styles.container}
      >
        <Text style={styles.title}>تفضيلات اللعب</Text>
        <Text style={styles.subtitle}>اختر بطلك وأدوارك المفضلة لبدء رحلتك.</Text>

        {/* ٢. استخدام المكون الجديد هنا بدلاً من الكود المكرر */}
        <GameplayEditor
          initialHero={selectedHero}
          initialRoles={selectedRoles}
          initialHighestRankId={highest_rank_id}
          onSelectionChange={({ hero, roles, highestRankId }) => {
            // ٣. تحديث حالة الـ Onboarding في Redux مباشرةً مع كل تغيير
            dispatch(setSelectedHero(hero));
            dispatch(setSelectedRoles(roles));
            dispatch(setHighestRankId(highestRankId));
          }}
        />

        <View style={styles.buttonsContainer}>
          <TouchableOpacity style={styles.button} onPress={handleFinish} disabled={loading}>
            {loading ? (
              <ActivityIndicator color={theme.onPrimaryFill} />
            ) : (
              <Text style={styles.buttonText}>إنهاء وبدء التصفح</Text>
            )}
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => navigation.goBack()}
            disabled={loading}
          >
            <Text style={styles.backButtonText}>رجوع</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>

      <AlertModal
        visible={isAlertVisible}
        title={alertInfo.title}
        message={alertInfo.message}
        onClose={() => setAlertVisible(false)}
      />
    </ScreenContainer>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    scrollView: { flex: 1 },
    container: { flexGrow: 1, padding: 20, paddingBottom: 28 },
    title: {
      ...TYPOGRAPHY.h1,
      color: theme.textPrimary,
      marginBottom: 10,
      textAlign: "right",
      writingDirection: "rtl",
    },
    subtitle: {
      ...TYPOGRAPHY.body,
      color: theme.textSecondary,
      marginBottom: 40,
      textAlign: "right",
      writingDirection: "rtl",
    },
    buttonsContainer: { width: "100%", marginTop: 24 },
    button: {
      width: "100%",
      height: 50,
      backgroundColor: theme.primaryFill,
      borderRadius: 4,
      justifyContent: "center",
      alignItems: "center",
    },
    buttonText: {
      ...TYPOGRAPHY.h3,
      color: theme.onPrimaryFill,
      fontFamily: APP_FONT.bold,
    },
    backButton: {
      width: "100%",
      height: 50,
      borderRadius: 4,
      justifyContent: "center",
      alignItems: "center",
      marginTop: 10,
    },
    backButtonText: { ...TYPOGRAPHY.body, color: theme.textSecondary },
  });
