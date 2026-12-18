import React, { useState, useMemo, useEffect } from "react";
import {
  View,
  Text,
  FlatList,
  StyleSheet,
  TouchableOpacity,
  I18nManager,
} from "react-native";
import { useDispatch, useSelector } from "react-redux";
import ScreenContainer from "../../components/shared/ScreenContainer";
import LoadErrorState from "../../components/shared/LoadErrorState";
import EmblemCard from "../../components/emblems/EmblemCard";
import EmblemDetailModal from "../../components/emblems/EmblemDetailModal";
import { useTheme } from "../../context/ThemeContext";
import { useNetworkStatus } from "../../hooks/useNetworkStatus";
import { ThemeColors } from "../../theme/theme";
import { Emblem, fetchEmblems } from "../../store/slices/emblemsSlice";
import { Talent } from "../../store/slices/talentsSlice";
import { AppDispatch, RootState } from "../../store/store";
import { useNavigation } from "@react-navigation/native";
import CustomHeader from "../../components/shared/CustomHeader";
import SkeletonPlaceholder from "../../components/shared/SkeletonPlaceholder";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { TYPOGRAPHY, SECTION_TYPE, APP_FONT } from "../../theme/typography";
import { RADIUS, SPACING } from "../../theme/layout";
import { getSchemeShadows } from "../../theme/shadows";
import ImageWithFallback from "../../components/shared/ImageWithFallback";
import ArcanaDetailModal from "../../components/emblems/ArcanaDetailModal";
import { localizedText } from "../../components/heroes/heroData";
export default function EmblemsListScreen() {
  const [selectedEmblem, setSelectedEmblem] = useState<Emblem | null>(null);
  const [selectedArcana, setSelectedArcana] = useState<Talent | null>(null);
  const [selectedArcanaTab, setSelectedArcanaTab] = useState<
    "red" | "blue" | "green"
  >("red");
  const { theme, mode } = useTheme();
  const styles = useMemo(() => createStyles(theme, mode), [theme, mode]);
  const navigation = useNavigation();
  const dispatch = useDispatch<AppDispatch>();
  const isConnected = useNetworkStatus();
  const insets = useSafeAreaInsets();

  const {
    data: emblems,
    status,
    // lastSync,
  } = useSelector((state: RootState) => state.emblems);

  const allArcana = useSelector((state: RootState) => state.talents.data);

  // useEffect(() => {
  //   dispatch(fetchEmblems(lastSync));
  // }, [dispatch]);

  const redArcana = useMemo(
    () => allArcana.filter((item) => item.arcana_color === "red"),
    [allArcana],
  );

  const blueArcana = useMemo(
    () => allArcana.filter((item) => item.arcana_color === "blue"),
    [allArcana],
  );

  const greenArcana = useMemo(
    () => allArcana.filter((item) => item.arcana_color === "green"),
    [allArcana],
  );

  const sectionHead = (title: string, sub: string) => (
    <View style={styles.sectionHead}>
      <View style={styles.sectionHeadRight}>
        <View style={styles.sectionRule} />
        <View>
          <Text style={styles.sectionTitle}>{title}</Text>
          <Text style={styles.sectionSub}>{sub}</Text>
        </View>
      </View>
    </View>
  );

  const renderArcanaSection = (title: string, data: Talent[]) => (
    <View style={styles.categoryContainer}>
      <Text style={styles.categoryTitle}>{title}</Text>

      <View style={styles.itemsGrid}>
        {data.map((item) => (
          <TouchableOpacity
            key={item.id}
            style={styles.itemCard}
            onPress={() => setSelectedArcana(item)}
          >
            <ImageWithFallback uri={item.icon_url} style={styles.itemImage} />
            <Text style={styles.itemName} numberOfLines={2}>
              {localizedText(item.name, "أركانا")}
            </Text>
          </TouchableOpacity>
        ))}
      </View>
    </View>
  );

  const currentArcana = useMemo(() => {
    switch (selectedArcanaTab) {
      case "red":
        return redArcana;
      case "blue":
        return blueArcana;
      case "green":
        return greenArcana;
      default:
        return redArcana;
    }
  }, [selectedArcanaTab, redArcana, blueArcana, greenArcana]);
  const arcanaColor = selectedArcanaTab === "red" ? theme.error
    : selectedArcanaTab === "blue" ? "#3B82F6" : theme.success;

  if (emblems.length === 0) {
    return (
      <ScreenContainer withImage>
        <CustomHeader title="الأركانا" subtitle="الشعارات وأحجار الأركانا" canGoBack={navigation.canGoBack()} />
        {status === "failed" ? (
          <LoadErrorState
            message="تعذر تحميل الأركانا. جرّب تاني."
            offline={isConnected === false}
            onRetry={() => void dispatch(fetchEmblems(null))}
          />
        ) : status === "succeeded" ? (
          <LoadErrorState message="لا توجد أركانا متاحة حاليًا." onRetry={() => void dispatch(fetchEmblems(null))} />
        ) : (
          <SkeletonPlaceholder variant="grid" columns={3} rows={6} />
        )}
      </ScreenContainer>
    );
  }

  return (
    <ScreenContainer withImage={false}>
      <CustomHeader
        title="الأركانا"
        subtitle="الشعارات وأحجار الأركانا"
        canGoBack={navigation.canGoBack()}
      />
      <FlatList
        data={emblems}
        numColumns={3}
        columnWrapperStyle={{
          justifyContent: "space-between",
        }}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <EmblemCard emblem={item} onPress={() => setSelectedEmblem(item)} />
        )}
        contentContainerStyle={[styles.scrollContent]}
        ListHeaderComponent={sectionHead("الشعارات", "اختر شعارًا لعرض تفاصيله")}
        ListFooterComponent={
          <View style={styles.arcanaSection}>
            {sectionHead("أحجار الأركانا", "اختر الحجر لعرض تفاصيله")}

            <View style={styles.tabsContainer}>
              <TouchableOpacity
                style={[
                  styles.tabChip,
                  selectedArcanaTab === "red" && [
                    styles.tabChipActive,
                    { borderColor: theme.error, backgroundColor: theme.errorWash },
                  ],
                ]}
                onPress={() => setSelectedArcanaTab("red")}
              >
                <View style={[styles.tabDot, { backgroundColor: theme.error }]} />
                <Text
                  style={[
                    styles.tabText,
                    selectedArcanaTab === "red" && styles.tabTextActive,
                  ]}
                >
                  أحمر
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.tabChip,
                  selectedArcanaTab === "blue" && [
                    styles.tabChipActive,
                    { borderColor: theme.info, backgroundColor: theme.infoWash },
                  ],
                ]}
                onPress={() => setSelectedArcanaTab("blue")}
              >
                <View style={[styles.tabDot, { backgroundColor: theme.info }]} />
                <Text
                  style={[
                    styles.tabText,
                    selectedArcanaTab === "blue" && styles.tabTextActive,
                  ]}
                >
                  أزرق
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.tabChip,
                  selectedArcanaTab === "green" && [
                    styles.tabChipActive,
                    { borderColor: theme.success, backgroundColor: theme.successWash },
                  ],
                ]}
                onPress={() => setSelectedArcanaTab("green")}
              >
                <View style={[styles.tabDot, { backgroundColor: theme.success }]} />
                <Text
                  style={[
                    styles.tabText,
                    selectedArcanaTab === "green" && styles.tabTextActive,
                  ]}
                >
                  أخضر
                </Text>
              </TouchableOpacity>
            </View>

            <View style={styles.itemsGrid}>
              {currentArcana.map((item) => (
                <TouchableOpacity
                  key={item.id}
                  style={styles.itemCard}
                  onPress={() => setSelectedArcana(item)}
                >
                  <ImageWithFallback
                    uri={item.icon_url}
                    style={[styles.itemImage, { borderColor: arcanaColor }]}
                  />

                  <Text style={styles.itemName} numberOfLines={2}>
                    {localizedText(item.name, "أركانا")}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        }
      />
      <EmblemDetailModal
        emblem={selectedEmblem}
        onClose={() => setSelectedEmblem(null)}
      />
      <ArcanaDetailModal
        arcana={selectedArcana}
        onClose={() => setSelectedArcana(null)}
      />
    </ScreenContainer>
  );
}

const createStyles = (theme: ThemeColors, mode: "light" | "dark") =>
  StyleSheet.create({
    sectionHead: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: I18nManager.isRTL ? "flex-start" : "flex-end",
      marginTop: SPACING.sm,
      marginBottom: SPACING.sm,
    },
    sectionHeadRight: {
      flexDirection: I18nManager.isRTL ? "row" : "row-reverse",
      alignItems: "center",
      gap: 8,
    },
    sectionRule: { ...SECTION_TYPE.rule, backgroundColor: theme.primary },
    sectionTitle: {
      ...SECTION_TYPE.title,
      color: theme.textPrimary,
      writingDirection: "rtl",
      textAlign: "right",
    },
    sectionSub: {
      ...SECTION_TYPE.subtitle,
      color: theme.sectionSubtitle,
      writingDirection: "rtl",
      textAlign: "right",
      marginTop: -1,
    },
    tabDot: { width: 7, height: 7, borderRadius: 4 },

    scrollContent: {
      paddingTop: 2,
      paddingHorizontal: SPACING.md,
      paddingBottom: SPACING.lg,
      flexGrow: 1,
    },

    categoryContainer: {
      marginBottom: SPACING.md,
    },

    categoryTitle: {
      ...TYPOGRAPHY.h3,

      color: theme.textHighlight,

      marginBottom: SPACING.sm,

      paddingHorizontal: SPACING.xs,

      writingDirection: "rtl",
    },

    itemsGrid: {
      flexDirection: "row-reverse",
      flexWrap: "wrap",

      marginHorizontal: -SPACING.xs,
    },

    itemCard: {
      width: "25%",

      alignItems: "center",

      paddingHorizontal: SPACING.xs,

      // marginBottom: SPACING.lg,
    },

    itemImage: {
      width: 48,
      height: 48,

      borderRadius: RADIUS.pill,

      borderWidth: 1.5,
      borderColor: theme.goldHairline,

      backgroundColor: theme.surface,

      ...getSchemeShadows(mode).card,
    },

    itemName: {
      ...TYPOGRAPHY.caption,

      color: theme.textPrimary,

      textAlign: "center",

      marginTop: SPACING.xs,

      minHeight: 16,
      lineHeight: 16,
      writingDirection: "rtl",
    },

    noResultsContainer: {
      flex: 1,

      justifyContent: "center",
      alignItems: "center",

      paddingTop: SPACING.xxl * 3,
    },

    noResultsText: {
      ...TYPOGRAPHY.h4,

      color: theme.textSecondary,

      textAlign: "center",
    },
    arcanaSection: {
      marginTop: 0,
    },

    arcanaTitle: {
      ...TYPOGRAPHY.h3,

      color: theme.textHighlight,

      marginBottom: 10,

      writingDirection: "rtl",
    },

    tabsContainer: {
      flexDirection: "row",

      gap: SPACING.sm,

      marginBottom: SPACING.sm,
    },

    tabChip: {
      flex: 1,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 6,
      height: 38,
      borderRadius: RADIUS.chip,
      borderWidth: 1,
      borderColor: theme.goldHairline,
      backgroundColor: theme.backgroundSecondary,
    },

    tabChipActive: {},

    tabText: {
      fontFamily: APP_FONT.bold,
      fontSize: 12.5,
      lineHeight: 18,
      color: theme.textSecondary,
    },

    tabTextActive: {
      color: "#FFFFFF",
    },
  });
