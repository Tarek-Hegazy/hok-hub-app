import React from "react";
import { Modal, ModalProps, KeyboardAvoidingView, Platform } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import ToastHost from "./ToastHost";

type Props = ModalProps & { children?: React.ReactNode };

export default function ToastAwareModal({ children, visible = false, ...props }: Props) {
  return (
    <Modal {...props} visible={visible}>
      <SafeAreaProvider style={{ flex: 1 }}>
        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
          {children}
        </KeyboardAvoidingView>
        {visible && <ToastHost />}
      </SafeAreaProvider>
    </Modal>
  );
}
