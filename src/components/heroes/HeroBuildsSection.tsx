import React, { useMemo, useState } from "react";
import { View, Text, StyleSheet, TouchableOpacity, ScrollView } from "react-native";
import ToastAwareModal from "../shared/ToastAwareModal";
import { Ionicons } from "@expo/vector-icons";
import CollapsibleSection from "../shared/CollapsibleSection";
import EquipmentAvatar from "../equipments/EquipmentAvatar";

import { APP_FONT, TYPOGRAPHY } from "../../theme/typography";
import { useTheme } from "../../context/ThemeContext";
import { ThemeColors } from "../../theme/theme";

import { useSelector } from "react-redux";
import { RootState } from "../../store/store";

import { Hero, HeroBuild } from "../../store/slices/heroesSlice";
import { Equipment } from "../../store/slices/equipmentSlice";
import ImageWithFallback from "../shared/ImageWithFallback";
import { getHeroBuilds, localizedText } from "./heroData";
import { RADIUS, BORDER } from "../../theme/layout";

interface Props {
  builds: Hero["builds"];
  recommendedArcana?: Hero["recommended_arcana"];
  onOpenAIModal?: () => void;
}

export default function HeroBuildsSection({ builds, recommendedArcana, onOpenAIModal }: Props) {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  const [selectedBuildIndex, setSelectedBuildIndex] = useState(0);
  const [quickViewItemId, setQuickViewItemId] = useState<string | null>(null);

  const allItems = useSelector((state: RootState) => state.equipment.data);
  const allArcana = useSelector((state: RootState) => state.talents.data);
  const allSpells = useSelector((state: RootState) => state.spells.data);
  const arcanaRows = [
    ...(recommendedArcana?.red || []),
    ...(recommendedArcana?.blue || []),
    ...(recommendedArcana?.green || []),
  ];
  const normalizedBuilds = getHeroBuilds(builds);
  if (!normalizedBuilds.length) return null;

  const selectedBuild: HeroBuild =
    normalizedBuilds[Math.min(selectedBuildIndex, normalizedBuilds.length - 1)];
  // Boots are itemIds[0] in the data; keep source order so boots come first.
  const renderedItemIds = [...(selectedBuild.itemIds || [])];

  const spell = allSpells.find((s) => String(s.id) === String(selectedBuild.spellId));
  const quickViewItem = allItems.find((item) => String(item.id) === quickViewItemId) ?? null;

  return (
    <CollapsibleSection title="بناء المعدات" defaultExpanded>
      {/* Build Tabs */}
      {/* صف واحد بيتزحلق أفقيًا مهما كان عدد البيلدات (طلب طارق): الشيبس جنب
          بعض مش فوق بعض، والسحب بيغيّر البيلد اللي تحته. */}
      {normalizedBuilds.length > 1 && (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.tabsContainer}
          style={styles.tabsScroll}
        >
          {normalizedBuilds.map((build, index) => {
            const isActive = Math.min(selectedBuildIndex, normalizedBuilds.length - 1) === index;

            return (
              <TouchableOpacity
                key={index}
                activeOpacity={0.8}
                onPress={() => setSelectedBuildIndex(index)}
                style={[styles.tabChip, isActive && styles.tabChipActive]}
              >
                <Text
                  numberOfLines={1}
                  ellipsizeMode="clip"
                  style={[styles.tabText, isActive && styles.tabTextActive]}
                >
                  {localizedText(build.name)}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      )}
      {/* Selected Build */}
      <View style={styles.buildContainer}>
        <View style={styles.itemsGrid}>
          {renderedItemIds.map((itemId) => (
            <View key={itemId} style={styles.itemWrapper}>
              <EquipmentAvatar itemId={itemId} onPress={setQuickViewItemId} />
            </View>
          ))}
        </View>

        {!!(selectedBuild.arcanas?.length || arcanaRows.length) && (
          <View style={styles.arcanaContainer}>
            <Text style={styles.sectionLabel}>الأركانا</Text>

            <View style={styles.arcanaList}>
              {(selectedBuild.arcanas?.length
                ? selectedBuild.arcanas
                : arcanaRows.map((arcanaId) => ({ arcanaId: String(arcanaId), count: 1 }))
              ).map((arcana) => {
                const talent = allArcana.find((a) => String(a.id) === String(arcana.arcanaId));

                if (!talent) return null;

                return (
                  <View key={arcana.arcanaId} style={styles.arcanaCard}>
                    <ImageWithFallback uri={talent.icon_url} style={styles.arcanaIcon} />

                    <Text style={styles.arcanaCount}>{`\u00D7${arcana.count}`}</Text>

                    <Text style={styles.arcanaName} numberOfLines={1}>
                      {talent.name?.ar}
                    </Text>
                  </View>
                );
              })}
            </View>
          </View>
        )}

        {spell && (
          <View style={styles.spellContainer}>
            <Text style={styles.sectionLabel}>التعويذة</Text>
            <View style={styles.spellCard}>
              <ImageWithFallback uri={spell.image_url} style={styles.spellIcon} />

              <Text style={styles.spellText} numberOfLines={1}>
                {spell.name?.ar}
              </Text>
            </View>
          </View>
        )}

        {/* Optional Description */}

        {localizedText(selectedBuild.description) && (
          <Text style={styles.buildDescription}>{localizedText(selectedBuild.description)}</Text>
        )}
      </View>
      {/* زر الذكاء الاصطناعي */}
      <TouchableOpacity style={styles.aiButton} activeOpacity={0.8} onPress={onOpenAIModal}>
        <Ionicons name="sparkles-outline" size={20} color={theme.accent} />
        <Text style={styles.aiButtonText}>اقترح لي بيلد بالذكاء الاصطناعي</Text>
      </TouchableOpacity>
      <EquipmentQuickView item={quickViewItem} onClose={() => setQuickViewItemId(null)} />
    </CollapsibleSection>
  );
}

function EquipmentQuickView({ item, onClose }: { item: Equipment | null; onClose: () => void }) {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  return (
    <ToastAwareModal visible={!!item} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.modalBackdrop}>
        <TouchableOpacity
          style={StyleSheet.absoluteFill}
          activeOpacity={1}
          onPress={onClose}
          accessibilityLabel="إغلاق"
        />
        {item && (
          <View style={styles.quickViewCard}>
            <View style={styles.quickViewHeader}>
              <TouchableOpacity
                onPress={onClose}
                style={styles.closeButton}
                accessibilityLabel="إغلاق"
              >
                <Ionicons name="close" size={22} color={theme.textPrimary} />
              </TouchableOpacity>
              <Text style={styles.quickViewTitle} numberOfLines={1}>
                {localizedText(item.name, "تفاصيل المعدة")}
              </Text>
            </View>
            <ScrollView
              showsVerticalScrollIndicator={false}
              contentContainerStyle={styles.quickViewContent}
            >
              <ImageWithFallback uri={item.image_url} style={styles.quickViewImage} />
              {item.cost != null && (
                <Text style={styles.quickViewCost}>{`التكلفة: ${item.cost}`}</Text>
              )}
              {!!item.attributes?.length && (
                <View style={styles.quickViewGroup}>
                  <Text style={styles.quickViewLabel}>الخصائص</Text>
                  {item.attributes.map((attribute, index) => (
                    <Text
                      key={`${localizedText(attribute.name)}-${index}`}
                      style={styles.quickViewText}
                    >
                      {`${localizedText(attribute.name)}${attribute.value != null ? ": " : ""}`}
                      {attribute.value != null && (
                        <Text
                          style={styles.quickViewValue}
                        >{`\u200E${String(attribute.value)}\u200E`}</Text>
                      )}
                    </Text>
                  ))}
                </View>
              )}
              {item.passives?.map((passive, index) => (
                <View key={`${localizedText(passive.name)}-${index}`} style={styles.quickViewGroup}>
                  {index === 0 && <Text style={styles.quickViewLabel}>التأثيرات</Text>}
                  {!!localizedText(passive.name) && (
                    <Text style={styles.quickViewLabel}>{localizedText(passive.name)}</Text>
                  )}
                  {!!localizedText(passive.description) && (
                    <Text style={styles.quickViewText}>{localizedText(passive.description)}</Text>
                  )}
                </View>
              ))}
              {!!localizedText(item.active_skill?.description) && (
                <View style={styles.quickViewGroup}>
                  <Text style={styles.quickViewLabel}>
                    {localizedText(item.active_skill?.name, "المهارة النشطة")}
                  </Text>
                  <Text style={styles.quickViewText}>
                    {localizedText(item.active_skill?.description)}
                  </Text>
                </View>
              )}
            </ScrollView>
          </View>
        )}
      </View>
    </ToastAwareModal>
  );
}

function createStyles(theme: ThemeColors) {
  return StyleSheet.create({
    // صف واحد بس: من غير wrap، وبيتزحلق لو الشيبس زادت عن عرض الشاشة.
    // RTL حقيقي (طلب طارق ٢٥ ديسمبر): قبل كده كان row-reverse، فأول شيب كان
    // بيروح أقصى اليمين بره الشاشة والـScrollView واقف على أقصى الشمال — يعني
    // أول بيلد مش باين ولازم تسحب عشان تلاقيه.
    // الحل: قلب أفقي (scaleX: -1) على الـScrollView، وقلب تاني على كل شيب.
    // القلبين بيلغوا بعض على النص (الحروف تفضل مظبوطة) وبيسيبوا الصف نفسه
    // معكوس: أول شيب بيقع أقصى اليمين، والـoffset صفر بقى عند اليمين، والسحب
    // من اليمين للشمال بيكشف الباقي. مفيش اعتماد على direction: rtl لأن
    // أندرويد مش بيعكس اتجاه سكرول HorizontalScrollView معاه.
    tabsContainer: {
      flexDirection: "row",
      flexWrap: "nowrap",
      alignItems: "center",
      gap: 8,
      paddingBottom: 10,
    },
    tabsScroll: {
      flexGrow: 0,
      marginBottom: 10,
      transform: [{ scaleX: -1 }],
    },

    tabChip: {
      // القلب التاني: بيرجّع الشيب (ونصه) مظبوط بعد قلب الصف.
      transform: [{ scaleX: -1 }],
      backgroundColor: theme.surfaceElevated,

      borderWidth: BORDER.hairline,
      borderColor: theme.border,
      borderRadius: RADIUS.pill,
      paddingHorizontal: 14,
      paddingVertical: 8,
    },

    tabChipActive: {
      backgroundColor: theme.badgeBackground,
      borderColor: theme.primary,
      elevation: 2,
      shadowColor: theme.primary,
      shadowOpacity: 0.15,
      shadowRadius: 5,
    },

    tabText: {
      ...TYPOGRAPHY.chip,

      color: theme.textSecondary,
    },

    tabTextActive: {
      color: theme.textPrimary,
    },

    buildContainer: {
      gap: 12,
    },

    itemsGrid: {
      // row (مش row-reverse): ترتيب عناصر البيلد بقى يقرأ من الشمال لليمين،
      // فأول عنصر (الحذية) على الشمال زي تتابع الكومبو. باقي السكشن مالمتوس.
      flexDirection: "row",
      flexWrap: "wrap",
      justifyContent: "center",
      alignItems: "center",
      gap: 8,
      paddingHorizontal: 8,
      paddingVertical: 10,
      borderRadius: RADIUS.lg,
      borderWidth: BORDER.hairline,
      borderColor: theme.border,
      backgroundColor: theme.surfaceElevated,
    },
    itemWrapper: {
      width: "30%",
      alignItems: "center",
      justifyContent: "center",
      minHeight: 68,
    },

    buildDescription: {
      ...TYPOGRAPHY.caption,

      color: theme.textSecondary,
    },
    aiButton: {
      display: "none",
      flexDirection: "row-reverse",

      alignItems: "center",

      justifyContent: "center",

      gap: 8,

      marginTop: 16,

      paddingVertical: 10,

      backgroundColor: theme.contentOverlay,

      borderWidth: BORDER.hairline,

      borderColor: theme.accent,
    },

    aiButtonText: {
      ...TYPOGRAPHY.bigCaption,

      color: theme.accent,
    },
    sectionLabel: {
      ...TYPOGRAPHY.bigCaption,

      color: theme.textHighlight,

      // «الأركانا» و«التعويذة» على اليمين زي باقي عناوين الأقسام.
      textAlign: "right",
      writingDirection: "rtl",
    },

    arcanaContainer: {
      gap: 8,
      padding: 12,
      borderRadius: RADIUS.card,
      borderWidth: BORDER.hairline,
      borderColor: theme.border,
      backgroundColor: theme.surface,
    },

    arcanaList: {
      flexDirection: "row-reverse",
      justifyContent: "center",
      flexWrap: "wrap",

      // gap: 4,
    },

    arcanaCard: {
      width: 58,
      minHeight: 82,
      margin: 3,
      paddingVertical: 5,
      borderRadius: RADIUS.chip,
      borderWidth: BORDER.hairline,
      borderColor: theme.border,
      backgroundColor: theme.surfaceElevated,

      alignItems: "center",
    },

    arcanaIcon: {
      width: 40,
      height: 40,

      borderRadius: RADIUS.xl,
    },

    arcanaCount: {
      ...TYPOGRAPHY.chip,

      color: theme.accent,

      marginTop: 2,
    },

    arcanaName: {
      ...TYPOGRAPHY.chip,

      color: theme.textPrimary,

      textAlign: "center",

      marginTop: 2,
    },

    spellContainer: {
      gap: 4,
    },

    spellCard: {
      alignItems: "center",
      minWidth: 76,
      padding: 8,
      borderRadius: RADIUS.md,
      borderWidth: BORDER.hairline,
      borderColor: theme.border,
      backgroundColor: theme.surfaceElevated,
    },

    spellIcon: {
      width: 40,
      height: 40,

      borderRadius: RADIUS.xl,

      borderWidth: BORDER.focus,

      borderColor: theme.primary,
    },

    spellText: {
      ...TYPOGRAPHY.chip,

      color: theme.textPrimary,

      marginTop: 4,
      // اسم التعويذة («وميض») في نص الكارت تحت الأيقونة مباشرة — الأيقونة
      // والاسم الاتنين متوسّطين.
      alignSelf: "stretch",
      textAlign: "center",
      writingDirection: "rtl",
    },
    modalBackdrop: {
      flex: 1,
      justifyContent: "center",
      alignItems: "center",
      padding: 20,
      backgroundColor: theme.backdrop,
    },
    quickViewCard: {
      width: "100%",
      maxWidth: 440,
      maxHeight: "82%",
      borderRadius: RADIUS.xl,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldHairline,
      backgroundColor: theme.surface,
      overflow: "hidden",
      shadowColor: theme.shadowInk,
      shadowOpacity: 0.45,
      shadowRadius: 20,
      shadowOffset: { width: 0, height: 18 },
    },
    quickViewHeader: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      padding: 16,
      borderBottomWidth: 1,
      borderBottomColor: theme.separator,
    },
    quickViewTitle: {
      fontFamily: APP_FONT.semibold,
      fontSize: 17,
      lineHeight: 26,
      color: theme.textPrimary,
      flex: 1,
      minWidth: 0,
      textAlign: "right",
      writingDirection: "rtl",
    },
    closeButton: {
      width: 44,
      height: 44,
      borderRadius: RADIUS.pill,
      backgroundColor: theme.surfaceElevated,
      alignItems: "center",
      justifyContent: "center",
      marginStart: 12,
    },
    quickViewContent: { alignItems: "center", padding: 15, gap: 10 },
    quickViewImage: {
      width: 76,
      height: 76,
      borderRadius: RADIUS.pill,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldHairline,
    },
    quickViewCost: {
      fontFamily: APP_FONT.semibold,
      fontSize: 12.5,
      lineHeight: 20,
      color: theme.primary,
    },
    quickViewGroup: {
      width: "100%",
      borderRadius: RADIUS.card,
      padding: 10,
      gap: 5,
      backgroundColor: theme.surfaceElevated,
      borderWidth: BORDER.hairline,
      borderColor: theme.separator,
    },
    quickViewLabel: {
      fontFamily: APP_FONT.semibold,
      fontSize: 12,
      lineHeight: 20,
      color: theme.primary,
      textAlign: "right",
      writingDirection: "rtl",
    },
    quickViewText: {
      fontFamily: APP_FONT.medium,
      fontSize: 12.5,
      lineHeight: 20,
      color: theme.textSecondary,
      textAlign: "right",
      writingDirection: "rtl",
    },
    // Attribute values are latin: "+10%" has to keep its own direction inside
    // the Arabic line, or the sign jumps to the wrong end.
    quickViewValue: { writingDirection: "ltr" },
    passiveRow: { gap: 3, paddingTop: 4 },
  });
}
