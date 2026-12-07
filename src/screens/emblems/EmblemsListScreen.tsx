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
import AppLoader from "../../components/shared/AppLoader";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { TYPOGRAPHY } from "../../theme/typography";
import { RADIUS, SPACING } from "../../theme/layout";
import { SHADOWS } from "../../theme/shadows";
import ImageWithFallback from "../../components/shared/ImageWithFallback";
import ArcanaDetailModal from "../../components/emblems/ArcanaDetailModal";
export default function EmblemsListScreen() {
  const [selectedEmblem, setSelectedEmblem] = useState<Emblem | null>(null);
  const [selectedArcana, setSelectedArcana] = useState<Talent | null>(null);
  const [selectedArcanaTab, setSelectedArcanaTab] = useState<
    "red" | "blue" | "green"
  >("red");
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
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
              {item.name?.ar}
            </Text>
          </TouchableOpacity>
        ))}
      </View>
    </View>
  );

  if (status !== "succeeded" && emblems.length === 0) {
    return (
      <ScreenContainer withImage>
        <AppLoader
          visible={true}
          mode="fullscreen"
          text="جاري تحميل المميزات..."
        />
      </ScreenContainer>
    );
  }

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
                  selectedArcanaTab === "red" && styles.redTabActive,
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
                  selectedArcanaTab === "blue" && styles.blueTabActive,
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
                  selectedArcanaTab === "green" && styles.greenTabActive,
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
                    style={[
                      styles.itemImage,

                      selectedArcanaTab === "red" && {
                        borderColor: "#EF4444",
                      },

                      selectedArcanaTab === "blue" && {
                        borderColor: "#3B82F6",
                      },

                      selectedArcanaTab === "green" && {
                        borderColor: "#22C55E",
                      },
                    ]}
                  />

                  <Text style={styles.itemName} numberOfLines={2}>
                    {item.name?.ar}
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

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    scrollContent: {
      paddingHorizontal: SPACING.lg,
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
      width: 64,
      height: 64,

      borderRadius: RADIUS.pill,

      borderWidth: 1.5,
      borderColor: theme.border,

      backgroundColor: theme.surface,

      ...SHADOWS.card,
    },

    itemName: {
      ...TYPOGRAPHY.caption,

      color: theme.textPrimary,

      textAlign: "center",

      marginTop: SPACING.sm,

      minHeight: 36,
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

      marginBottom: 18,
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

    redTabActive: {
      backgroundColor: "rgba(239,68,68,0.15)",
      borderColor: "#EF4444",
    },

    blueTabActive: {
      backgroundColor: "rgba(59,130,246,0.15)",
      borderColor: "#3B82F6",
    },

    greenTabActive: {
      backgroundColor: "rgba(34,197,94,0.15)",
      borderColor: "#22C55E",
    },

    tabText: {
      ...TYPOGRAPHY.bigCaption,

      color: theme.textSecondary,
    },

    tabTextActive: {
      color: theme.textPrimary,
    },
  });
