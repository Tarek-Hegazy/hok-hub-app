import React, { useState, useMemo } from "react";
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "../../context/ThemeContext";
import { ThemeColors } from "../../theme/theme";
import ScreenContainer from "../../components/shared/ScreenContainer";
import { APP_FONT, TYPOGRAPHY } from "../../theme/typography";
import { supabase } from "../../lib/supabaseClient";
import { useSelector, useDispatch } from "react-redux"; // ١. استيراد useDispatch
import { RootState, AppDispatch } from "../../store/store"; // ١. استيراد AppDispatch
import { useNavigation } from "@react-navigation/native";
import { OnboardingNavigationProp } from "../../navigation/types";
import { setAge, setGender, setCountry } from "../../store/slices/onboardingSlice";
import CountryPicker from "../../components/shared/CountryPicker";
import { countryLabel } from "../../constants/countries"; // ٢. استيراد Actions
import AlertModal from "../../components/shared/AlertModal"; // استيراد المودال الجديد
export default function PersonalQuestionsScreen() {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const navigation = useNavigation<OnboardingNavigationProp>();
  const dispatch = useDispatch<AppDispatch>(); // ٣. تعريف dispatch

  const user = useSelector((state: RootState) => state.auth.session?.user);

  // ٤. قراءة البيانات من Redux بدلاً من useState
  const { age, gender, country } = useSelector((state: RootState) => state.onboarding);

  // اختيار الدولة
  const [countryPickerOpen, setCountryPickerOpen] = useState(false);

  // الحالة المحلية فقط للتحميل
  const [loading, setLoading] = useState(false);

  // حالة جديدة للتحكم في المودال
  const [isAlertVisible, setAlertVisible] = useState(false);
  const [alertInfo, setAlertInfo] = useState({ title: "", message: "" });

  const handleNext = async () => {
    // ٥. القراءة من Redux عند التحقق
    const ageNumber = parseInt(age, 10);

    if (
      !user ||
      !gender ||
      !country ||
      !age.trim() ||
      isNaN(ageNumber) ||
      ageNumber < 13 ||
      ageNumber > 99
    ) {
      setAlertInfo({
        title: "بيانات غير مكتملة",
        message: "الرجاء إدخال عمر صحيح واختيار الجنس والدولة.",
      });
      setAlertVisible(true);
      return;
    }

    setLoading(true);

    try {
      // ٦. تحديث البيانات من Redux
      const { error } = await supabase
        .from("profiles")
        .update({
          age: ageNumber,
          gender: gender,
          country: country,
        })
        .eq("id", user.id);

      if (error) throw error;

      setLoading(false);
      navigation.navigate("GameplayQuestions");
    } catch {
      setLoading(false);
      setAlertInfo({
        title: "خطأ",
        message: "حدث خطأ أثناء حفظ البيانات.",
      });
      setAlertVisible(true);
    }
  };

  return (
    <ScreenContainer edges={["top", "left", "right", "bottom"]}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          automaticallyAdjustKeyboardInsets
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.container}>
            <Text style={styles.title}>بعض المعلومات عنك</Text>
            <Text style={styles.subtitle}>هذه المعلومات تساعدنا في تخصيص تجربتك.</Text>

            <Text style={styles.fieldLabel}>العمر</Text>
            <TextInput
              style={styles.input}
              value={age} // ٧. القيمة مقروءة من Redux
              onChangeText={(text) => dispatch(setAge(text))} // ٨. التحديث يذهب إلى Redux
              placeholder="كم عمرك؟"
              placeholderTextColor={theme.textSecondary}
              keyboardType="number-pad"
              maxLength={2}
            />

            <View style={styles.genderContainer}>
              <TouchableOpacity
                style={[
                  styles.genderButton,
                  gender === "male" && styles.genderSelected, // ٩. القيمة مقروءة من Redux
                ]}
                onPress={() => dispatch(setGender("male"))} // ١٠. التحديث يذهب إلى Redux
              >
                <Text
                  style={[
                    styles.genderButtonText,
                    gender === "male" && styles.genderButtonTextSelected,
                  ]}
                >
                  ذكر
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.genderButton,
                  gender === "female" && styles.genderSelected, // ٩. القيمة مقروءة من Redux
                ]}
                onPress={() => dispatch(setGender("female"))} // ١٠. التحديث يذهب إلى Redux
              >
                <Text
                  style={[
                    styles.genderButtonText,
                    gender === "female" && styles.genderButtonTextSelected,
                  ]}
                >
                  أنثى
                </Text>
              </TouchableOpacity>
            </View>

            <Text style={styles.fieldLabel}>الدولة</Text>
            <TouchableOpacity
              style={styles.pickerField}
              onPress={() => setCountryPickerOpen(true)}
              activeOpacity={0.8}
            >
              <Text style={[styles.pickerFieldText, !country && { color: theme.textMuted }]}>
                {country ? countryLabel(country) : "اختر الدولة"}
              </Text>
              <Ionicons name="chevron-down" size={16} color={theme.primary} />
            </TouchableOpacity>

            {/* ✨✨✨ التعديل هنا: إضافة أزرار التالي والرجوع ✨✨✨ */}
            <View style={styles.buttonsContainer}>
              <TouchableOpacity style={styles.button} onPress={handleNext} disabled={loading}>
                {loading ? (
                  <ActivityIndicator color={theme.onPrimaryFill} />
                ) : (
                  <Text style={styles.buttonText}>التالي</Text>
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
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
      <CountryPicker
        visible={countryPickerOpen}
        selected={country}
        onSelect={(code) => dispatch(setCountry(code))}
        onClose={() => setCountryPickerOpen(false)}
      />
      <AlertModal
        visible={isAlertVisible}
        title={alertInfo.title}
        message={alertInfo.message}
        onClose={() => setAlertVisible(false)}
      />
    </ScreenContainer>
  );
}

// الستايلات بدون تغيير
const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    scrollContent: { flexGrow: 1 },
    container: {
      flexGrow: 1,
      justifyContent: "center",
      alignItems: "center",
      padding: 20,
      backgroundColor: theme.background,
    },
    title: {
      ...TYPOGRAPHY.h1,
      color: theme.textPrimary,
      marginBottom: 10,
      width: "100%",
      textAlign: "right",
      writingDirection: "rtl",
    },
    subtitle: {
      ...TYPOGRAPHY.body,
      color: theme.textSecondary,
      marginBottom: 40,
      width: "100%",
      textAlign: "right",
      writingDirection: "rtl",
    },
    fieldLabel: {
      width: "100%",
      marginBottom: 6,
      fontFamily: APP_FONT.bold,
      fontSize: 13,
      lineHeight: 20,
      color: theme.textPrimary,
      textAlign: "right",
      writingDirection: "rtl",
    },
    input: {
      ...TYPOGRAPHY.h3,
      width: "100%",
      height: 50,
      backgroundColor: theme.surface,
      borderRadius: 4,
      paddingHorizontal: 15,
      // الرقم بيتكتب من اليمين زي أي حقل عربي.
      textAlign: "right",
      writingDirection: "rtl",
      color: theme.textPrimary,
      borderWidth: 1,
      borderColor: theme.border,
      marginBottom: 20,
    },
    genderContainer: {
      flexDirection: "row-reverse",
      justifyContent: "space-around",
      width: "100%",
      marginBottom: 30,
    },
    genderButton: {
      paddingVertical: 15,
      paddingHorizontal: 40,
      borderRadius: 8,
      borderWidth: 1,
      borderColor: theme.border,
      backgroundColor: theme.surface,
    },
    genderSelected: {
      backgroundColor: theme.selectedFill,
      borderColor: theme.primary,
    },
    pickerField: {
      width: "100%",
      height: 50,
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: 15,
      backgroundColor: theme.surface,
      borderRadius: 4,
      borderWidth: 1,
      borderColor: theme.border,
      marginBottom: 20,
    },
    pickerFieldText: {
      ...TYPOGRAPHY.h3,
      color: theme.textPrimary,
    },
    genderButtonText: {
      ...TYPOGRAPHY.h3,
      color: theme.textPrimary,
    },
    genderButtonTextSelected: {
      color: theme.onSelectedFill,
    },
    // ✨✨✨ الستايلات الجديدة هنا ✨✨✨
    buttonsContainer: {
      width: "100%",
      marginTop: "auto", // لدفع الأزرار لأسفل الشاشة
      paddingBottom: 20,
    },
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
    backButtonText: {
      ...TYPOGRAPHY.body,
      color: theme.textSecondary,
    },
  });
