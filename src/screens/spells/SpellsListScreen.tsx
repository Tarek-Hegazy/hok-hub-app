import React, { useState, useMemo, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
} from "react-native";
import { useSelector } from "react-redux";
import { RootState } from "../../store/store";
import { Spell } from "../../store/slices/spellsSlice";
import ScreenContainer from "../../components/shared/ScreenContainer";
import ImageWithFallback from "../../components/shared/ImageWithFallback";
import SpellDetailModal from "../../components/spells/SpellDetailModal";
import { useTheme } from "../../context/ThemeContext";
import { ThemeColors } from "../../theme/theme";
import { TYPOGRAPHY } from "../../theme/typography";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useNavigation } from "@react-navigation/native";
import CustomHeader from "../../components/shared/CustomHeader";
import AppLoader from "../../components/shared/AppLoader";
import { Ionicons } from "@expo/vector-icons";

export default function SpellsListScreen() {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();
  // const dispatch = useDispatch<AppDispatch>();

  const [selectedItem, setSelectedItem] = useState<Spell | null>(null);

  // 1. تم تحديث useSelector ليجلب كل البيانات اللازمة
  const {
    data: spells,
    status,
    // lastSync,
  } = useSelector((state: RootState) => state.spells);

  // 2. تم إضافة useEffect لتحميل البيانات عند فتح الشاشة
  // useEffect(() => {
  //   dispatch(fetchSpells(lastSync));
  // }, [dispatch]);

  // 3. تم تحديث شرط التحميل ليكون متوافقًا مع AppLoader
  if (status !== "succeeded" && spells.length === 0) {
    return (
      <ScreenContainer withImage>
        <CustomHeader title="التعويذات" canGoBack={navigation.canGoBack()} />
        <AppLoader
          visible={true}
          mode="fullscreen"
          text="جاري تحميل التعويذات..."
        />
      </ScreenContainer>
    );
  }

  return (
    <ScreenContainer withImage>
      {/* <CustomHeader title="التعويذات" canGoBack={navigation.canGoBack()} /> */}
      <SpellDetailModal
        item={selectedItem}
        onClose={() => setSelectedItem(null)}
      />

      {/* 4. تم الإبقاء على ScrollView والهيكل الداخلي كما هو */}
      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          { paddingTop: 0, paddingBottom: insets.bottom + 20 },
        ]}
      >
        <View style={styles.listContainer}>
          {spells.map((item) => (
            <TouchableOpacity
              key={item.id}
              activeOpacity={0.85}
              style={styles.spellRow}
              onPress={() => setSelectedItem(item)}
            >
              <ImageWithFallback
                uri={item.image_url}
                style={styles.spellImage}
              />

              <View style={styles.spellInfo}>
                <Text style={styles.spellName}>{item.name?.ar}</Text>

                <Text style={styles.spellDescription} numberOfLines={1}>
                  {item.summary?.ar}
                </Text>

                <Text style={styles.spellHint}>اضغط لعرض التفاصيل</Text>
              </View>

              {/* <Ionicons name="chevron-back" size={20} color={theme.textMuted} /> */}
            </TouchableOpacity>
          ))}
        </View>
      </ScrollView>
    </ScreenContainer>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    centered: {
      flex: 1,
      justifyContent: "center",
      alignItems: "center",
    },

    scrollContent: {
      paddingHorizontal: 10,
      flexGrow: 1,
      paddingBottom: 20,
    },

    listContainer: {
      gap: 10,
    },

    spellRow: {
      flexDirection: "row-reverse",

      alignItems: "center",

      backgroundColor: theme.surface,

      borderRadius: 16,

      borderWidth: 1,
      borderColor: theme.border,

      padding: 12,
    },

    spellImage: {
      width: 60,
      height: 60,

      borderRadius: 30,

      borderWidth: 2,
      borderColor: theme.primary,
    },

    spellInfo: {
      flex: 1,
      marginRight: 12,
    },

    spellName: {
      ...TYPOGRAPHY.bigCaption,
      color: theme.textPrimary,
    },

    spellDescription: {
      ...TYPOGRAPHY.chip,

      color: theme.textSecondary,

      marginTop: 2,
    },

    spellHint: {
      ...TYPOGRAPHY.chip,

      color: theme.primary,

      marginTop: 4,
    },

    arrow: {
      fontSize: 28,

      color: theme.textMuted,

      marginLeft: 4,
    },
  });
