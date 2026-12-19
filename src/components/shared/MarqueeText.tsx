// src/components/shared/MarqueeText.tsx
//
// A single line of text that never grows taller than one line. When the text is
// wider than the space it has, it slides slowly to the right (the hidden part of
// an RTL line lives on the left), pauses, and slides back. Short text stays put
// and never animates. The movement is a transform on the wrapper, so the layout
// is measured once and nothing re-renders while it runs.

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Animated,
  Easing,
  Platform,
  StyleSheet,
  Text,
  TextStyle,
  StyleProp,
  View,
} from "react-native";

interface Props {
  text: string;
  style?: StyleProp<TextStyle>;
}

const START_PAUSE = 1400;
const END_PAUSE = 1000;
const RETURN_MS = 500;

export default function MarqueeText({ text, style }: Props) {
  const shift = useRef(new Animated.Value(0)).current;
  const textNode = useRef<View | null>(null);
  const [boxWidth, setBoxWidth] = useState(0);
  const [textWidth, setTextWidth] = useState(0);
  const overflow = Math.max(0, Math.ceil(textWidth - boxWidth));

  // The line is clipped by its own box, so on web its layout width is the box
  // width and says nothing about how long the text really is. scrollWidth does.
  const measureText = useCallback(() => {
    // scrollWidth خاصية DOM على الويب (مش موجودة في أنواع View).
    const node = textNode.current as unknown as { scrollWidth?: number } | null;
    if (
      Platform.OS === "web" &&
      node &&
      typeof node.scrollWidth === "number" &&
      node.scrollWidth > 0
    ) {
      setTextWidth(node.scrollWidth);
    }
  }, []);

  useEffect(() => {
    measureText();
  }, [text, boxWidth, measureText]);

  useEffect(() => {
    shift.setValue(0);
    if (overflow <= 0) return;
    const duration = Math.max(2600, Math.round(overflow * 26));
    const loop = Animated.loop(
      Animated.sequence([
        Animated.delay(START_PAUSE),
        Animated.timing(shift, {
          toValue: overflow,
          duration,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: Platform.OS !== "web",
        }),
        Animated.delay(END_PAUSE),
        Animated.timing(shift, {
          toValue: 0,
          duration: RETURN_MS,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: Platform.OS !== "web",
        }),
      ]),
    );
    loop.start();
    return () => {
      loop.stop();
      shift.setValue(0);
    };
  }, [overflow, shift, text]);

  return (
    <View style={styles.box} onLayout={(event) => setBoxWidth(event.nativeEvent.layout.width)}>
      <Animated.View style={[styles.track, { transform: [{ translateX: shift }] }]}>
        <Text
          ref={textNode}
          numberOfLines={1}
          ellipsizeMode="clip"
          onLayout={(event) => {
            if (Platform.OS !== "web") setTextWidth(event.nativeEvent.layout.width);
          }}
          style={[
            styles.text,
            Platform.OS === "web" ? ({ textOverflow: "clip" } as TextStyle) : null,
            style,
          ]}
        >
          {text}
        </Text>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  // The card aligns its children to the far edge, so the box has to stretch
  // itself to the card width or it would size to the text and never clip.
  box: { alignSelf: "stretch", overflow: "hidden" },
  track: { flexDirection: "row-reverse", alignItems: "center" },
  text: { flexShrink: 0, textAlign: "right" },
});
