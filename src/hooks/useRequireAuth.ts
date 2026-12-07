// src/hooks/useRequireAuth.ts

import { useSelector } from "react-redux";
import { useNavigation } from "@react-navigation/native";
import { RootState } from "../store/store";
import { AppNavigationProp } from "../navigation/types";

export function useRequireAuth() {
  const session = useSelector((state: RootState) => state.auth.session);
  const navigation = useNavigation<AppNavigationProp>();

  // هذه الدالة هي الحارس
  const runGuardedAction = (action: () => void) => {
    if (session) {
      // إذا كان المستخدم مسجلاً، قم بتنفيذ الإجراء المطلوب
      action();
    } else {
      // إذا كان المستخدم زائرًا، اذهب إلى شاشة التسجيل (التي ستظهر كمودل)
      navigation.navigate("Auth");
    }
  };

  return runGuardedAction;
}
