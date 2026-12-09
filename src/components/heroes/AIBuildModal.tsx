import React, { useState, useMemo } from "react";
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  TextInput,
  ScrollView,
  Pressable,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useSelector } from "react-redux";
import { RootState } from "../../store/store";
import { Hero } from "../../store/slices/heroesSlice";
import { useTheme } from "../../context/ThemeContext";
import { ThemeColors } from "../../theme/theme";
import { APP_FONT, TYPOGRAPHY } from "../../theme/typography";
import BuildItem from "./BuildItem";
import { generateBuild } from "../../services/buildGenerator";
import { localizedText } from "./heroData";

interface Props {
  visible: boolean;
  hero: Hero;
  onClose: () => void;
}

export default function AIBuildModal({ visible, hero, onClose }: Props) {
  const [prompt, setPrompt] = useState("");
  const [enemyNames, setEnemyNames] = useState(""); // State جديد للأعداء
  const [result, setResult] = useState<string[] | null>(null);

  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const { data: allEquipment } = useSelector(
    (state: RootState) => state.equipment,
  );
  const { data: allEmblems } = useSelector((state: RootState) => state.emblems);
  const { data: allHeroes } = useSelector((state: RootState) => state.heroes);

  const handleGenerate = () => {
    // --- 👇 بداية التعديل 👇 ---
    // 1. بنقرأ أسماء الأعداء وبنحولها لمصفوفة نضيفة
    const enemyNameList = enemyNames
      .split(",")
      .map((name) => name.trim())
      .filter(Boolean); // بنشيل أي أسماء فاضية

    // 2. بنستدعي المحرك الجديد مع كل البيانات
    const generatedItems = generateBuild(
      hero,
      prompt,
      allEquipment,
      allEmblems,
      allHeroes,
      enemyNameList,
    );
    // --- 👆 نهاية التعديل 👆 ---

    setResult(generatedItems);
  };

  const handleClose = () => {
    setPrompt("");
    setEnemyNames("");
    setResult(null);
    onClose();
  };

  return (
    <Modal
      visible={visible}
      transparent={true}
      animationType="fade"
      onRequestClose={handleClose}
      statusBarTranslucent={true}
    >
      <Pressable style={styles.overlay} onPress={handleClose}>
        <Pressable style={styles.container}>
          <TouchableOpacity style={styles.closeButton} onPress={handleClose}>
            <Ionicons
              name="close-circle"
              size={32}
              color={theme.textSecondary}
            />
          </TouchableOpacity>
          <ScrollView>
            <Pressable>
              <Text style={styles.title}>بناء ذكي للبطل: {localizedText(hero.name, "بطل")}</Text>
              <Text style={styles.subtitle}>
                صف طريقة اللعب أو الهدف من البناء، وسيقوم النظام باقتراح أفضل
                المعدات.
              </Text>

              <TextInput
                style={styles.input}
                placeholder="مثال: ضرر انفجاري ضد الدروع"
                placeholderTextColor={theme.textSecondary}
                value={prompt}
                onChangeText={setPrompt}
              />

              {result && (
                <View style={styles.resultContainer}>
                  <Text style={styles.resultTitle}>البيلد المقترح:</Text>
                  <View style={styles.buildRow}>
                    {result.slice(0, 3).map((itemId) => (
                      <BuildItem key={itemId} itemId={itemId} />
                    ))}
                  </View>
                  <View style={styles.buildRow}>
                    {result.slice(3, 6).map((itemId) => (
                      <BuildItem key={itemId} itemId={itemId} />
                    ))}
                  </View>
                </View>
              )}

              <TouchableOpacity
                style={[
                  styles.generateButton,
                  !prompt && styles.disabledButton,
                ]}
                onPress={handleGenerate}
                disabled={!prompt}
              >
                <Text style={styles.generateButtonText}>إنشاء البيلد</Text>
              </TouchableOpacity>
            </Pressable>
          </ScrollView>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

function createStyles(theme: ThemeColors) {
  return StyleSheet.create({
    overlay: {
      flex: 1,
      backgroundColor: "rgba(0,0,0,0.85)",
      justifyContent: "center",
      alignItems: "center",
      padding: 20,
    },
    container: {
      width: "100%",
      maxHeight: "90%",
      backgroundColor: theme.surface,
      borderRadius: 12,
      padding: 20,
    },
    closeButton: { position: "absolute", top: 10, right: 10, zIndex: 1 },
    title: {
      ...TYPOGRAPHY.h3,
      color: theme.accent,
      marginBottom: 8,
      marginRight: 25,
      writingDirection: "rtl",
    },
    subtitle: {
      ...TYPOGRAPHY.bigCaption,
      color: theme.textSecondary,
      marginBottom: 20,
      writingDirection: "rtl",
    },
    input: {
      backgroundColor: theme.background,
      borderRadius: 8,
      padding: 15,
      textAlignVertical: "top",
      ...TYPOGRAPHY.body,
      color: theme.textPrimary,
      writingDirection: "rtl",
      marginBottom: 20,
    },
    generateButton: {
      backgroundColor: theme.accent,
      borderRadius: 8,
      padding: 12,
      alignItems: "center",
      marginTop: 20,
    },
    disabledButton: { backgroundColor: theme.surface },
    generateButtonText: {
      ...TYPOGRAPHY.h3,
      color: theme.background,
      fontFamily: APP_FONT.bold,
    },
    resultContainer: { marginTop: 25 },
    resultTitle: {
      ...TYPOGRAPHY.h3,
      color: theme.primary,
      marginBottom: 15,
      writingDirection: "rtl",
    },
    buildRow: {
      flexDirection: "row-reverse",
      justifyContent: "space-around",
      marginBottom: 10,
    },
  });
}
