// كارت تعديلات المهارة: أيقونة المهارة واسمها العربي وتحته الإنجليزي،
// وبعدين كل حقل اتغير بصف «قبل» و«بعد» وأرقام معزولة LTR.
//
// الكارت ده بيستخدم في مكانين: سجل التعديلات في شاشة البطل، وقسم الموسم
// في شاشة التحديثات — عشان الشكل يفضل واحد في الاتنين.

import React, { useMemo } from "react";
import { StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "../../context/ThemeContext";
import { ThemeColors } from "../../theme/theme";
import { APP_FONT, TYPE } from "../../theme/typography";
import { BORDER, RADIUS } from "../../theme/layout";
import ImageWithFallback from "../shared/ImageWithFallback";
import {
  PatchFieldChange,
  PatchSkillChange,
  changeCountLabel,
  isLatinText,
  isolateNumbers,
  skillRoleLabel,
} from "../../lib/patchNotes";

const SKILL_ICON = 36;

type Tone = {
  color: string;
  icon: "caret-up" | "caret-down" | "diamond" | "remove" | "sparkles";
  label: string;
};

/**
 * الشيب بيقول اللي حصل فعلًا (تقوية/تضعيف) بعد ما بنحسب اتجاه الرقم مع
 * طبيعة الحقل: التبريد لما يزيد ده تضعيف، والضرر لما يزيد ده تقوية.
 */
function toneFor(theme: ThemeColors, kind: PatchFieldChange["kind"]): Tone {
  if (kind === "buff") return { color: theme.success, icon: "caret-up", label: "تعزيز" };
  if (kind === "nerf") return { color: theme.error, icon: "caret-down", label: "تخفيض" };
  if (kind === "new") return { color: theme.primary, icon: "sparkles", label: "جديد" };
  if (kind === "note") return { color: theme.textSecondary, icon: "diamond", label: "توضيح" };
  if (kind === "adjust" || kind === "flat")
    return { color: theme.textSecondary, icon: "remove", label: "تعديل" };
  return { color: theme.textSecondary, icon: "remove", label: "تعديل" };
}

function ChangeChip({ kind }: { kind: PatchFieldChange["kind"] }) {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const tone = toneFor(theme, kind);
  return (
    <View
      style={[
        styles.chip,
        {
          borderColor:
            kind === "note" || kind === "adjust" || kind === "flat" ? theme.goldBorder : tone.color,
        },
      ]}
    >
      <Ionicons name={tone.icon} size={9} color={tone.color} />
      <Text style={[styles.chipText, { color: tone.color }]}>{tone.label}</Text>
    </View>
  );
}

function ValueLine({
  label,
  value,
  note,
  highlight,
}: {
  label: string;
  value: string;
  note?: string;
  highlight?: boolean;
}) {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  return (
    <View style={styles.valueLine}>
      <View style={[styles.valueTag, highlight ? styles.valueTagAfter : null]}>
        <Text style={[styles.valueTagText, highlight ? styles.valueTagTextAfter : null]}>
          {label}
        </Text>
      </View>
      <Text style={[styles.valueText, highlight ? styles.valueTextAfter : styles.valueTextBefore]}>
        {isolateNumbers(value)}
      </Text>
      {note ? <Text style={styles.valueNote}>{isolateNumbers(note)}</Text> : null}
    </View>
  );
}

/** صف تغيير واحد: اسم الحقل + شيب نوعه + مربع قبل/بعد. */
export function PatchFieldRow({ change, last }: { change: PatchFieldChange; last?: boolean }) {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const hasValues = !!change.before || !!change.after;
  return (
    <View style={[styles.field, last ? styles.fieldLast : null]}>
      <View style={styles.fieldHead}>
        <Text style={styles.fieldName}>{change.field}</Text>
        <ChangeChip kind={change.kind} />
      </View>
      {hasValues ? (
        <View style={styles.valueBox}>
          {change.before ? (
            <ValueLine label="قبل" value={change.before} note={change.beforeNote} />
          ) : null}
          {change.after ? (
            <ValueLine label="بعد" value={change.after} note={change.afterNote} highlight />
          ) : null}
        </View>
      ) : change.note ? (
        <Text style={[styles.noteText, isLatinText(change.note) ? styles.noteTextLatin : null]}>
          {isolateNumbers(change.note)}
        </Text>
      ) : null}
    </View>
  );
}

function SkillHeader({
  iconUrl,
  role,
  nameAr,
  nameEn,
  count,
}: {
  iconUrl?: string;
  role?: string;
  nameAr: string;
  nameEn?: string;
  count: number;
}) {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  return (
    <View style={styles.skillHead}>
      <View style={styles.skillLead}>
        {/* الأيقونة من نفس أصول المهارات اللي في التطبيق؛ لو مش موجودة بنسيبها فاضية */}
        {iconUrl ? (
          <View style={styles.skillIconRing}>
            <ImageWithFallback uri={iconUrl} style={styles.skillIcon} contentFit="cover" />
          </View>
        ) : null}
        <View style={styles.skillNames}>
          {role ? <Text style={styles.skillRole}>{role}</Text> : null}
          <Text style={styles.skillName}>{nameAr}</Text>
          {nameEn ? <Text style={styles.skillNameEn}>{nameEn}</Text> : null}
        </View>
      </View>
      <Text style={styles.skillCount}>{changeCountLabel(count)}</Text>
    </View>
  );
}

/** كارت مهارة واحدة في موسم واحد. */
export function PatchSkillCard({ skill, index }: { skill: PatchSkillChange; index: number }) {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  if (skill.changes.length === 0) return null;
  return (
    <View style={styles.skillCard}>
      <SkillHeader
        iconUrl={skill.iconUrl}
        role={skillRoleLabel(skill, index)}
        nameAr={skill.nameAr || `المهارة ${index + 1}`}
        nameEn={skill.nameEn}
        count={skill.changes.length}
      />
      <View style={styles.skillBody}>
        {skill.changes.map((change, changeIndex) => (
          <PatchFieldRow
            key={`${change.field}-${changeIndex}`}
            change={change}
            last={changeIndex === skill.changes.length - 1}
          />
        ))}
      </View>
    </View>
  );
}

/**
 * كارت التعديلات اللي مش تابعة لمهارة (سرعة حركة، صحة قصوى...).
 * من غير أيقونة عن قصد: مفيش مهارة تتعلّق بيها، وأي أيقونة هنا تبقى غلط.
 */
export function PatchGeneralCard({ changes }: { changes: PatchFieldChange[] }) {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  if (changes.length === 0) return null;
  return (
    <View style={styles.skillCard}>
      <SkillHeader
        role="عام"
        nameAr="تعديلات عامة"
        nameEn="General · Base Stats"
        count={changes.length}
      />
      <View style={styles.skillBody}>
        {changes.map((change, index) => (
          <PatchFieldRow
            key={`${change.field}-${index}`}
            change={change}
            last={index === changes.length - 1}
          />
        ))}
      </View>
    </View>
  );
}

export const patchSourceNote = "الأرقام من ملاحظات التحديث الرسمية للعبة · تُترجم وتتحدث مع كل موسم";

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    skillCard: {
      backgroundColor: theme.card,
      borderRadius: RADIUS.card,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldHairline,
      overflow: "hidden",
    },
    skillHead: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      gap: 8,
      paddingHorizontal: 12,
      paddingTop: 10,
      paddingBottom: 9,
      borderBottomWidth: BORDER.hairline,
      borderBottomColor: theme.separator,
    },
    skillLead: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 9,
      flexShrink: 1,
    },
    skillIconRing: {
      width: SKILL_ICON,
      height: SKILL_ICON,
      borderRadius: RADIUS.pill,
      borderWidth: BORDER.hairline,
      borderColor: theme.primary,
      overflow: "hidden",
      backgroundColor: theme.surfaceElevated,
    },
    skillIcon: { width: SKILL_ICON, height: SKILL_ICON, borderRadius: RADIUS.pill },
    skillNames: { alignItems: "flex-end", flexShrink: 1 },
    skillRole: {
      fontFamily: APP_FONT.regular,
      fontSize: TYPE.caption,
      color: theme.textMuted,
      writingDirection: "rtl",
      textAlign: "right",
    },
    skillName: {
      fontFamily: APP_FONT.semibold,
      fontSize: TYPE.body,
      color: theme.textPrimary,
      writingDirection: "rtl",
      textAlign: "right",
    },
    skillNameEn: {
      fontFamily: APP_FONT.regular,
      fontSize: TYPE.caption,
      color: theme.textMuted,
      writingDirection: "ltr",
      textAlign: "right",
    },
    skillCount: {
      fontFamily: APP_FONT.regular,
      fontSize: TYPE.caption,
      color: theme.textMuted,
      borderWidth: BORDER.hairline,
      borderColor: theme.separator,
      borderRadius: RADIUS.pill,
      paddingHorizontal: 8,
      paddingVertical: 1,
      writingDirection: "rtl",
      overflow: "hidden",
    },
    skillBody: { paddingHorizontal: 12, paddingTop: 4, paddingBottom: 10 },
    field: {
      paddingVertical: 9,
      borderBottomWidth: BORDER.hairline,
      borderBottomColor: theme.separator,
      borderStyle: "dashed",
    },
    fieldLast: { borderBottomWidth: 0 },
    fieldHead: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      gap: 8,
      marginBottom: 5,
    },
    fieldName: {
      flexShrink: 1,
      fontFamily: APP_FONT.semibold,
      fontSize: TYPE.label,
      color: theme.textSecondary,
      writingDirection: "rtl",
      textAlign: "right",
    },
    chip: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 3,
      borderWidth: BORDER.hairline,
      borderRadius: RADIUS.pill,
      paddingHorizontal: 7,
      paddingVertical: 1,
    },
    chipText: {
      fontFamily: APP_FONT.semibold,
      fontSize: TYPE.caption,
      writingDirection: "rtl",
    },
    valueBox: {
      alignSelf: "flex-start",
      gap: 2,
      paddingHorizontal: 9,
      paddingVertical: 6,
      borderRadius: 10,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldHairline,
      backgroundColor: theme.goldWash,
    },
    valueLine: { flexDirection: "row-reverse", alignItems: "center", gap: 7, flexWrap: "wrap" },
    valueTag: {
      borderWidth: BORDER.hairline,
      borderColor: theme.separator,
      borderRadius: RADIUS.xs,
      paddingHorizontal: 5,
      backgroundColor: theme.card,
    },
    valueTagAfter: { borderColor: theme.goldBorder, backgroundColor: theme.goldWash },
    valueTagText: {
      fontFamily: APP_FONT.regular,
      fontSize: TYPE.caption,
      color: theme.textMuted,
      writingDirection: "rtl",
    },
    valueTagTextAfter: { color: theme.primary, fontFamily: APP_FONT.semibold },
    valueText: { fontFamily: APP_FONT.bold, fontSize: TYPE.body },
    valueTextBefore: {
      color: theme.textMuted,
      textDecorationLine: "line-through",
      textDecorationColor: theme.goldBorder,
    },
    valueTextAfter: { color: theme.primary },
    valueNote: {
      fontFamily: APP_FONT.regular,
      fontSize: TYPE.caption,
      color: theme.textSecondary,
      writingDirection: "rtl",
    },
    noteTextLatin: { textAlign: "left", writingDirection: "ltr" },
    noteText: {
      fontFamily: APP_FONT.regular,
      fontSize: TYPE.label,
      lineHeight: 18,
      color: theme.textSecondary,
      textAlign: "right",
      writingDirection: "rtl",
    },
  });
