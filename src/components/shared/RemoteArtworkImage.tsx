import React from "react";
import { StyleSheet, View, StyleProp, ViewStyle } from "react-native";

// Wikia/Fandom answer any request that carries a Referer with a generic
// 300x171 "no image" graphic instead of the real file, so remote artwork only
// loads when the browser sends no referrer. expo-image exposes no
// referrerPolicy, so those images go through a plain img on web instead.
const REMOTE_ARTWORK_HOSTS = /(^|\.)(wikia\.nocookie\.net|wikia\.com|fandom\.com)$/i;

export const isRemoteArtworkUrl = (uri: string | null | undefined): uri is string => {
  if (!uri) return false;
  try {
    const parsed = new URL(uri);
    return (parsed.protocol === "https:" || parsed.protocol === "http:") && REMOTE_ARTWORK_HOSTS.test(parsed.hostname);
  } catch {
    return false;
  }
};

interface Props {
  uri: string;
  style?: StyleProp<ViewStyle>;
  objectFit?: "cover" | "contain" | "fill" | "scale-down" | "none";
  onError?: () => void;
  children?: React.ReactNode;
}

export default function RemoteArtworkImage({ uri, style, objectFit = "cover", onError, children }: Props) {
  return (
    <View style={[style, { overflow: "hidden" }]}>
      <img
        src={uri}
        referrerPolicy="no-referrer"
        style={{ width: "100%", height: "100%", objectFit }}
        onError={onError}
      />
      {children ? <View style={StyleSheet.absoluteFill}>{children}</View> : null}
    </View>
  );
}
