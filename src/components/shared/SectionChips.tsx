// src/components/shared/SectionChips.tsx
//
// شريط تنقل بين أقسام الشاشة: chip لكل قسم، والقسم اللي انت فيه محدد بذهبي
// مليان. التطبيق LTR على مستوى النظام وRTL بالكود (row-reverse)، فالمحتوى
// بيرصّ من اليمين — يعني لازم الشريط يبدأ من آخره عشان أول قسم يبان.
// عرض المحتوى بيتقاس من onLayout على الصف نفسه (مش onContentSizeChange،
// اللي مش موثوق على الويب).

import React, { useMemo } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useTheme } from "../../context/ThemeContext";
import { ThemeColors } from "../../theme/theme";
import { APP_FONT } from "../../theme/typography";
import { BORDER, RADIUS } from "../../theme/layout";

export interface SectionChip {
  id: string;
  label: string;
}

interface Props {
  items: SectionChip[];
  activeId: string;
  onSelect: (id: string) => void;
  /** الشريط بيلزق فوق المحتوى: خلفية كاملة بعرض الشاشة وفاصل تحته. */
  pinned?: boolean;
  onHeight?: (height: number) => void;
}

export default function SectionChips({ items, activeId, onSelect, pinned, onHeight }: Props) {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  // الشريط بيلفّ بدل ما يتسحب أفقيًا: كل الأقسام باينة من غير سكرول ولا سحب،
  // والدوسة على أي قسم بتنزّل عليه على طول.
  return (
    <View
      style={[styles.wrap, pinned ? styles.wrapPinned : null]}
      onLayout={(event) => onHeight?.(event.nativeEvent.layout.height)}
    >
      <View style={styles.row}>
        {items.map((item) => {
          const active = item.id === activeId;
          return (
            <Pressable
              key={item.id}
              onPress={() => onSelect(item.id)}
              style={[styles.chip, active ? styles.chipActive : null]}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              accessibilityLabel={item.label}
            >
              <Text
                style={[styles.chipText, active ? styles.chipTextActive : null]}
                numberOfLines={1}
              >
                {item.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    wrap: {
      marginHorizontal: -15,
      paddingVertical: 6,
      backgroundColor: theme.background,
      overflow: "hidden",
    },
    wrapPinned: {
      borderBottomWidth: BORDER.hairline,
      borderBottomColor: theme.separator,
    },
    row: {
      flexDirection: "row-reverse",
      flexWrap: "wrap",
      alignItems: "center",
      gap: 5,
      paddingHorizontal: 15,
      paddingVertical: 1,
    },
    chip: {
      minHeight: 36,
      justifyContent: "center",
      paddingHorizontal: 10,
      borderRadius: RADIUS.pill,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldHairline,
      backgroundColor: theme.surface,
    },
    chipActive: { backgroundColor: theme.selectedFill, borderColor: theme.primary },
    chipText: {
      fontFamily: APP_FONT.medium,
      fontSize: 11,
      color: theme.textSecondary,
      writingDirection: "rtl",
    },
    chipTextActive: { color: theme.onSelectedFill },
  });
