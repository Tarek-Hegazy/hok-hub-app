// src/components/admin/SectionEditGate.tsx
//
// بوابة زرار التعديل: بتسأل useHasPermission بالمفتاح، ولو مفتوح بترسم الزرار،
// ولو مقفول مش بترسم حاجة خالص. الضغط بيفتح تنبيه إن المحرر جاي في المرحلة
// الجاية — الشاشة دي أصلًا الهيكل اللي هيستقبله.

import React, { useState } from "react";
import { StyleSheet, View } from "react-native";
import useHasPermission from "../../hooks/useHasPermission";
import EditSectionButton from "./EditSectionButton";
import AlertModal from "../shared/AlertModal";

interface Props {
  permissionKey: string;
  title: string;
  /** نص اختياري للتنبيه بدل النص الافتراضي. */
  message?: string;
}

export default function SectionEditGate({ permissionKey, title, message }: Props) {
  const canEdit = useHasPermission(permissionKey);
  const [open, setOpen] = useState(false);
  if (!canEdit) return null;

  return (
    <View style={styles.wrap}>
      <EditSectionButton onPress={() => setOpen(true)} />
      <AlertModal
        visible={open}
        title={title}
        message={message ?? "المحرر بتاع القسم ده هيتفتح من هنا في المرحلة الجاية. السويتش شغال، والشاشة جاهزة تستقبله."}
        confirmText="تمام"
        onClose={() => setOpen(false)}
        onConfirm={() => setOpen(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: "flex-start" },
});
