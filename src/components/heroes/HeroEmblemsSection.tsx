import React, { useMemo } from "react";
import { View, Text, StyleSheet } from "react-native";
import { useSelector } from "react-redux";
import { Ionicons } from "@expo/vector-icons";

import { Hero } from "../../store/slices/heroesSlice";
import { RootState } from "../../store/store";

import CollapsibleSection from "../shared/CollapsibleSection";
import ImageWithFallback from "../shared/ImageWithFallback";

import { TYPOGRAPHY } from "../../theme/typography";
import { useTheme } from "../../context/ThemeContext";
import { ThemeColors } from "../../theme/theme";

interface Props {
  recommendedEmblems: Hero["recommendedEmblems"];
}

const TalentIcon = ({
  talentId,
  styles,
}: {
  talentId: string;
  styles: ReturnType<typeof createStyles>;
}) => {
  const talent = useSelector((state: RootState) =>
    state.talents.data.find((t) => t.id === talentId),
  );

  if (!talent) {
    return <View style={styles.talentIconPlaceholder} />;
  }

  return <ImageWithFallback uri={talent.icon_url} style={styles.talentIcon} />;
};

export default function HeroEmblemsSection({ recommendedEmblems }: Props) {
  const { theme } = useTheme();

  const styles = useMemo(() => createStyles(theme), [theme]);

  if (!recommendedEmblems?.length) {
    return null;
  }

  return (
    <CollapsibleSection title="الإمبلم الموصى بها">
      {recommendedEmblems.map((recEmblem, index) => {
        const emblem = useSelector((state: RootState) =>
          state.emblems.data.find((e) => e.id === recEmblem.emblemId),
        );

        return (
          <View key={index} style={styles.card}>
            {/* Main Emblem */}

            <View style={styles.emblemHeader}>
              <ImageWithFallback
                uri={emblem?.icon_url}
                style={styles.emblemIcon}
              />

              <Text style={styles.emblemName}>{emblem?.name?.ar}</Text>
            </View>

            {/* Talents */}

            <View style={styles.talentsContainer}>
              {recEmblem.talents.map((talentId, talentIndex) => (
                <React.Fragment key={talentId}>
                  <TalentIcon talentId={talentId} styles={styles} />

                  {talentIndex < recEmblem.talents.length - 1 && (
                    <Ionicons
                      name="chevron-forward-outline"
                      size={18}
                      color={theme.textSecondary}
                    />
                  )}
                </React.Fragment>
              ))}
            </View>
          </View>
        );
      })}
    </CollapsibleSection>
  );
}

function createStyles(theme: ThemeColors) {
  return StyleSheet.create({
    card: {
      backgroundColor: theme.contentOverlay,

      borderWidth: 1,
      borderColor: theme.border,

      padding: 12,

      marginBottom: 10,
    },

    emblemHeader: {
      flexDirection: "row-reverse",

      alignItems: "center",

      marginBottom: 12,

      gap: 10,
    },

    emblemIcon: {
      width: 44,
      height: 44,
    },

    emblemName: {
      ...TYPOGRAPHY.bigCaption,

      color: theme.textPrimary,

      flex: 1,
    },

    talentsContainer: {
      flexDirection: "row-reverse",

      alignItems: "center",

      justifyContent: "center",

      gap: 6,
    },

    talentIcon: {
      width: 40,
      height: 40,

      borderRadius: 8,

      borderWidth: 1,
      borderColor: theme.border,
    },

    talentIconPlaceholder: {
      width: 40,
      height: 40,
    },
  });
}
