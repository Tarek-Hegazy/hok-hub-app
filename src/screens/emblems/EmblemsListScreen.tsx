import React, { useEffect, useState, useMemo } from "react";
import { View, Text, FlatList, StyleSheet, TouchableOpacity } from "react-native";
import { useDispatch, useSelector } from "react-redux";
import ScreenContainer from "../../components/shared/ScreenContainer";
import ShareFloatingButton from "../../components/share/ShareFloatingButton";
import SharePosterModal from "../../share/SharePosterModal";
import { useSharePoster } from "../../share/useSharePoster";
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
import { TYPOGRAPHY, SECTION_TYPE, APP_FONT } from "../../theme/typography";
import { RADIUS, SPACING } from "../../theme/layout";
import { getSchemeShadows } from "../../theme/shadows";
import ImageWithFallback from "../../components/shared/ImageWithFallback";
import ArcanaDetailModal from "../../components/emblems/ArcanaDetailModal";
import { localizedText } from "../../components/heroes/heroData";
export default function EmblemsListScreen() {
  // مشاركة الأركانا كبوستر (الزرار مخفي ورا فلاج المشاركة).
  const share = useSharePoster({
    title: "الأركانا",
    subtitle: "شعارات وأحجار الأركانا في هوك هاب",
    tagline: "جرّب دليل الأركانا من تطبيق هوك هاب",
  });
  const [selectedEmblem, setSelectedEmblem] = useState<Emblem | null>(null);
  const [selectedArcana, setSelectedArcana] = useState<Talent | null>(null);
  const [selectedArcanaTab, setSelectedArcanaTab] = useState<"red" | "blue" | "green">("red");
  const { theme, mode } = useTheme();
  const styles = useMemo(() => createStyles(theme, mode), [theme, mode]);
  const navigation = useNavigation();
  const dispatch = useDispatch<AppDispatch>();
  const isConnected = useNetworkStatus();

  const {
    data: emblems,
    status,
    // lastSync,
  } = useSelector((state: RootState) => state.emblems);

  const allArcana = useSelector((state: RootState) => state.talents.data);

  // نفس فكرة المعدات: الشاشة بتسأل عن نسخة الأركانا أول ما تفتح، والتنزيل
  // بيحصل بس لو النسخة اتغيّرت — مفيش اعتماد على فتح الرئيسية.
  useEffect(() => {
    void dispatch(fetchEmblems(null));
  }, [dispatch]);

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
      <View style={styles.sectionRule} />
      {/* كتلة النص متحاذية على اليمين جوّاها (alignItems flex-end) عشان
          العنوان والوصف يبتدوا من نفس الحرف؛ الوصف كان بيقع على الشمال. */}
      <View style={styles.sectionTextBlock}>
        <Text style={styles.sectionTitle}>{title}</Text>
        <Text style={styles.sectionSub}>{sub}</Text>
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
  const arcanaColor =
    selectedArcanaTab === "red"
      ? theme.error
      : selectedArcanaTab === "blue"
        ? theme.arcanaBlue
        : theme.success;

  if (emblems.length === 0) {
    return (
      // من غير "top": CustomHeader بيحجز مساحة شريط الحالة بنفسه، فكانت
      // بتتحجز مرتين وبتعمل فراغ كبير فوق الهيدر.
      <ScreenContainer withImage edges={["left", "right", "bottom"]}>
        <CustomHeader
          title="الأركانا"
          subtitle="الشعارات وأحجار الأركانا"
          canGoBack={navigation.canGoBack()}
        />
        {status === "failed" ? (
          <LoadErrorState
            message="تعذر تحميل الأركانا. حاول مرة أخرى."
            offline={isConnected === false}
            onRetry={() => void dispatch(fetchEmblems(null))}
          />
        ) : status === "succeeded" ? (
          <LoadErrorState
            message="لا توجد أركانا متاحة حاليًا."
            onRetry={() => void dispatch(fetchEmblems(null))}
          />
        ) : (
          <SkeletonPlaceholder variant="grid" columns={3} rows={6} />
        )}
      </ScreenContainer>
    );
  }

  return (
    <ScreenContainer withImage={false} edges={["left", "right", "bottom"]}>
      <CustomHeader
        title="الأركانا"
        subtitle="الشعارات وأحجار الأركانا"
        canGoBack={navigation.canGoBack()}
      />
      <View
        ref={share.contentRef}
        collapsable={false}
        onLayout={share.onContentLayout}
        style={{ flex: 1 }}
      >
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
                {(
                  [
                    { key: "red", label: "أحمر", color: theme.error },
                    { key: "blue", label: "أزرق", color: theme.info },
                    { key: "green", label: "أخضر", color: theme.success },
                  ] as const
                ).map((tab) => {
                  const active = selectedArcanaTab === tab.key;
                  return (
                    <TouchableOpacity
                      key={tab.key}
                      // الخلفية زي التاب غير المفعّل. اللون بقى في الكلمة والنقطة،
                      // والتاب المفعّل بيتميّز بحدود أتخن + نقطة مليانة (مش بخلفية ملوّنة).
                      style={[styles.tabChip, active && { borderWidth: 2, borderColor: tab.color }]}
                      onPress={() => setSelectedArcanaTab(tab.key)}
                      accessibilityRole="button"
                      accessibilityState={{ selected: active }}
                    >
                      <View
                        style={[
                          styles.tabDot,
                          active
                            ? { backgroundColor: tab.color, borderColor: tab.color }
                            : { backgroundColor: "transparent", borderColor: tab.color },
                        ]}
                      />
                      <Text style={[styles.tabText, { color: tab.color }]}>{tab.label}</Text>
                    </TouchableOpacity>
                  );
                })}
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
      </View>
      <ShareFloatingButton onPress={share.capture} busy={share.preparing} />
      <SharePosterModal data={share.posterData} onClose={share.closePoster} />
      <EmblemDetailModal emblem={selectedEmblem} onClose={() => setSelectedEmblem(null)} />
      <ArcanaDetailModal arcana={selectedArcana} onClose={() => setSelectedArcana(null)} />
    </ScreenContainer>
  );
}

const createStyles = (theme: ThemeColors, mode: "light" | "dark") =>
  StyleSheet.create({
    sectionHead: {
      // row-reverse: الشرطة الذهبية على أقصى اليمين والنص جنبها، زي باقي
      // عناوين الأقسام في التطبيق.
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 8,
      // نفس فراغ شاشة المعدات بالظبط: SPACING.xs فوق + SPACING.sm في
      // paddingTop بتاع السكرول = 12.
      marginTop: SPACING.xs,
      marginBottom: SPACING.sm,
    },
    sectionTextBlock: { flexShrink: 1, alignItems: "flex-end" },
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
    tabDot: { width: 8, height: 8, borderRadius: 4, borderWidth: 1 },

    scrollContent: {
      // ٨ = نفس فراغ «عن التطبيق» تحت الهيدر بالظبط (sectionHead مالوش
      // marginTop خلاص، فمفيش حاجة بتتضاف).
      paddingTop: SPACING.sm,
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
      flexDirection: "row-reverse",

      gap: SPACING.sm,

      marginBottom: SPACING.sm,
    },

    tabChip: {
      flex: 1,
      flexDirection: "row-reverse",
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
      color: theme.onImage,
    },
  });
