// src/components/shared/AppAlertHost.tsx
//
// بيترسم مرة واحدة في جذر التطبيق وبيعرض تنبيهات showAppAlert فوق أي شاشة،
// بنفس شكل AlertModal. ده اللي بيخلي النداءات من الـ services (اللي مالهاش
// شجرة React) تشتغل على الويب كمان.

import React, { useEffect, useState } from "react";
import AlertModal from "./AlertModal";
import {
  AppAlertButton,
  AppAlertOptions,
  dismissAppAlert,
  subscribeAppAlert,
} from "../../lib/appAlert";

const DEFAULT_BUTTON: AppAlertButton = { text: "تمام" };

function runButton(button?: AppAlertButton) {
  if (!button?.onPress) return;
  const result = button.onPress();
  if (result && typeof (result as Promise<void>).then === "function") {
    void (result as Promise<void>).catch(() => {});
  }
}

export default function AppAlertHost() {
  const [alert, setAlert] = useState<AppAlertOptions | null>(null);

  useEffect(() => subscribeAppAlert(setAlert), []);

  if (!alert) return null;

  const buttons = alert.buttons?.length ? alert.buttons : [DEFAULT_BUTTON];
  const cancelButton = buttons.find((button) => button.style === "cancel");
  const confirmButton = buttons.find((button) => button !== cancelButton);
  const isConfirm = !!cancelButton && !!confirmButton;

  const closeWith = (button?: AppAlertButton) => {
    dismissAppAlert();
    runButton(button);
  };

  return (
    <AlertModal
      visible
      title={alert.title}
      message={alert.message ?? ""}
      onClose={() => closeWith(isConfirm ? cancelButton : buttons[0])}
      onConfirm={isConfirm ? () => closeWith(confirmButton) : undefined}
      confirmText={(confirmButton ?? buttons[0]).text}
      cancelText={cancelButton?.text}
      destructive={confirmButton?.style === "destructive"}
    />
  );
}
