import React from "react";
import { StyleSheet, View } from "react-native";
import Toast, { BaseToastProps } from "react-native-toast-message";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ToastCard } from "./ToastCard";

const toastConfig = {
  success: (props: BaseToastProps) => <ToastCard {...props} type="success" />,
  error: (props: BaseToastProps) => <ToastCard {...props} type="error" />,
  info: (props: BaseToastProps) => <ToastCard {...props} type="info" />,
};

export default function ToastHost() {
  const insets = useSafeAreaInsets();

  return (
    <View pointerEvents="box-none" style={[StyleSheet.absoluteFill, styles.layer]}>
      {/* ٣ ثواني وبيمشي لوحده، والضغط على التوست نفسه بيقفله فورًا،
          وزرار الإغلاق (X) بينده Toast.hide() — كله من مكان واحد لكل
          التوستات في التطبيق. */}
      <Toast
        config={toastConfig}
        topOffset={insets.top + 12}
        visibilityTime={3000}
        onPress={() => Toast.hide()}
        autoHide
      />
    </View>
  );
}

const styles = StyleSheet.create({
  layer: {
    zIndex: 999999,
    elevation: 999999,
  },
});
