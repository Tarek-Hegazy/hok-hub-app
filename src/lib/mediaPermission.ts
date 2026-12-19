// src/lib/mediaPermission.ts
//
// طلب إذن الصور مرة واحدة بس في عمر التطبيق. قبل كده كل فتح للمعرض كان
// بينادي requestMediaLibraryPermissionsAsync من جديد، وده على أندرويد بيكلّف
// دورة كاملة (وأحيانًا حوار صلاحية) قبل ما المعرض يفتح أصلًا.

import { Platform } from "react-native";
import * as ImagePicker from "expo-image-picker";

let grantedOnce = false;

/** بيرجّع true لو مسموح. أول مرة بس بيسأل النظام، وبعدها بيرجّع من الكاش. */
export const ensureMediaPermission = async (): Promise<boolean> => {
  if (Platform.OS === "web") return true;
  if (grantedOnce) return true;
  const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (permission.granted) grantedOnce = true;
  return permission.granted;
};
