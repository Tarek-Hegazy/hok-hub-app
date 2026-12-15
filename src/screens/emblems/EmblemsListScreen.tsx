import React, { useState, useMemo, useEffect } from "react";
import {
  View,
  Text,
  FlatList,
  StyleSheet,
  TouchableOpacity,
} from "react-native";
import { useSelector } from "react-redux";
import ScreenContainer from "../../components/shared/ScreenContainer";
import EmblemCard from "../../components/emblems/EmblemCard";
import EmblemDetailModal from "../../components/emblems/EmblemDetailModal";
import { useTheme } from "../../context/ThemeContext";
import { ThemeColors } from "../../theme/theme";
import { Emblem } from "../../store/slices/emblemsSlice";
import { Talent } from "../../store/slices/talentsSlice";
import { RootState } from "../../store/store";
import { useNavigation } from "@react-navigation/native";
// import CustomHeader from "../../components/shared/CustomHeader";
import SkeletonPlaceholder from "../../components/shared/SkeletonPlaceholder";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { TYPOGRAPHY } from "../../theme/typography";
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
  // const dispatch = useDispatch<AppDispatch>();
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

  if (status !== "succeeded" && emblems.length === 0) {
    return (
      <ScreenContainer withImage>
        <SkeletonPlaceholder variant="grid" columns={3} rows={6} />
      </ScreenContainer>
    );
  }

  return (
    <ScreenContainer withImage>
      {/* <CustomHeader title="الشعارات" canGoBack={navigation.canGoBack()} /> */}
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
        ListFooterComponent={
          <View style={styles.arcanaSection}>
            <Text style={styles.arcanaTitle}>الأركانا</Text>

            <View style={styles.tabsContainer}>
              <TouchableOpacity
                style={[
                  styles.tabChip,
                  selectedArcanaTab === "red" && [styles.tabChipActive, { borderColor: theme.error }],
                ]}
                onPress={() => setSelectedArcanaTab("red")}
              >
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
                  selectedArcanaTab === "blue" && [styles.tabChipActive, { borderColor: "#3B82F6" }],
                ]}
                onPress={() => setSelectedArcanaTab("blue")}
              >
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
                  selectedArcanaTab === "green" && [styles.tabChipActive, { borderColor: theme.success }],
                ]}
                onPress={() => setSelectedArcanaTab("green")}
              >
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
    scrollContent: {
      paddingTop: 14,
      paddingHorizontal: SPACING.md,
      paddingBottom: SPACING.xxl * 2,
      flexGrow: 1,
    },

    categoryContainer: {
      marginBottom: SPACING.xxl,
    },

    categoryTitle: {
      ...TYPOGRAPHY.h3,

      color: theme.textHighlight,

      marginBottom: SPACING.lg,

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
      borderColor: theme.border,

      backgroundColor: theme.surface,

      ...getSchemeShadows(mode).card,
    },

    itemName: {
      ...TYPOGRAPHY.caption,

      color: theme.textPrimary,

      textAlign: "center",

      marginTop: SPACING.sm,

      minHeight: 36,
      lineHeight: 18,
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
      marginTop: 20,
    },

    arcanaTitle: {
      ...TYPOGRAPHY.h3,

      color: theme.textHighlight,

      marginBottom: 10,

      writingDirection: "rtl",
    },

    tabsContainer: {
      flexDirection: "row",

      gap: 8,

      marginBottom: 10,
    },

    tabChip: {
      flex: 1,

      alignItems: "center",

      paddingVertical: 10,

      borderRadius: 12,

      borderWidth: 1,

      borderColor: theme.border,

      backgroundColor: theme.surface,
    },

    tabChipActive: { backgroundColor: theme.badgeBackground, borderColor: theme.primary },

    tabText: {
      ...TYPOGRAPHY.bigCaption,

      color: theme.textSecondary,
    },

    tabTextActive: {
      color: theme.textPrimary,
    },
  });
