// src/components/tools/ToolArt.tsx
//
// صورة كارت الأداة في تاب «الأدوات»: تركيب من صور اللعبة نفسها (بورتريهات
// الأبطال، أيقونات المعدات، أيقونات الأركانا) — مفيش رسم ولا صورة بديلة
// «تزويق». لو الداتا لسه ماوصلتش، الكارت بيبان بخلفية سادة بدل ما يكدب.
//
// الشكل صفوف: كل صف بياخد نفس الارتفاع، وكل صورة في الصف بتاخد نفس العرض.

import React, { memo } from "react";
import { StyleSheet, View } from "react-native";
import { Image } from "expo-image";

import { useTheme } from "../../context/ThemeContext";
import { ThemeColors } from "../../theme/theme";
import { BORDER, RADIUS } from "../../theme/layout";

interface Props {
  /** صفوف الصور: صف = قايمة روابط. صف فاضي بيتشال. */
  rows: (string | null | undefined)[][];
  size?: number;
  /** تملأ عرض الأب (كارت الشبكة) بدل مقاس ثابت. */
  fill?: boolean;
}

function ToolArt({ rows, size = 92, fill = false }: Props) {
  const { theme } = useTheme();
  const styles = createStyles(theme, size, fill);
  const clean = rows
    .map((row) => row.filter((uri): uri is string => Boolean(uri)))
    .filter((row) => row.length > 0);

  return (
    <View style={styles.frame}>
      {clean.length === 0
        ? null
        : clean.map((row, rowIndex) => (
            <View key={`row-${rowIndex}`} style={styles.row}>
              {row.map((uri, index) => (
                <Image
                  key={`${rowIndex}-${index}-${uri.slice(-12)}`}
                  source={{ uri }}
                  style={styles.cell}
                  contentFit="cover"
                  transition={120}
                  cachePolicy="memory-disk"
                />
              ))}
            </View>
          ))}
    </View>
  );
}

const createStyles = (theme: ThemeColors, size: number, fill: boolean) =>
  StyleSheet.create({
    frame: fill
      ? {
          width: "100%",
          aspectRatio: 1,
          backgroundColor: theme.surface,
          overflow: "hidden",
          gap: 2,
        }
      : {
          width: size,
          height: size,
          borderRadius: RADIUS.md,
          borderWidth: BORDER.hairline,
          borderColor: theme.goldHairline,
          backgroundColor: theme.surface,
          overflow: "hidden",
          gap: 2,
        },
    row: { flex: 1, flexDirection: "row-reverse", gap: 2 },
    cell: { flex: 1, backgroundColor: theme.surfaceElevated },
  });

export default memo(ToolArt);
