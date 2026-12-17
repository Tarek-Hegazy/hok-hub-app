// src/lib/appAlert.ts
//
// Alert.alert في react-native-web دالة فاضية (static alert() {})، فأي نداء ليها
// على الويب بيتبلع بصمت من غير أي خطأ. الملف ده بيدي نفس شكل Alert.alert
// (title / message / buttons) لكن المودال بيترسم جوّه شجرة التطبيق عن طريق
// AppAlertHost، فبيشتغل على الويب والموبايل بنفس السلوك.

export type AppAlertButtonStyle = "default" | "cancel" | "destructive";

export interface AppAlertButton {
  text: string;
  style?: AppAlertButtonStyle;
  onPress?: () => void | Promise<void>;
}

export interface AppAlertOptions {
  title: string;
  message?: string;
  buttons?: AppAlertButton[];
}

let current: AppAlertOptions | null = null;
const pending: AppAlertOptions[] = [];
const listeners = new Set<(alert: AppAlertOptions | null) => void>();

function emit() {
  listeners.forEach((listener) => listener(current));
}

export function showAppAlert(
  title: string,
  message?: string,
  buttons?: AppAlertButton[],
) {
  const next: AppAlertOptions = { title, message, buttons };
  // لو فيه تنبيه مفتوح، الجديد يستنى دوره بدل ما يقطعه.
  if (current) {
    pending.push(next);
    return;
  }
  current = next;
  emit();
}

export function dismissAppAlert() {
  current = pending.shift() ?? null;
  emit();
}

export function subscribeAppAlert(
  listener: (alert: AppAlertOptions | null) => void,
) {
  listeners.add(listener);
  listener(current);
  return () => {
    listeners.delete(listener);
  };
}
