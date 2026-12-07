// src/theme/typography.ts

import { StyleSheet } from "react-native";

const FONT_FAMILY_REGULAR = "Alexandria-Regular";
const FONT_FAMILY_MEDIUM = "Alexandria-Medium";
const FONT_FAMILY_SEMIBOLD = "Alexandria-SemiBold";
const FONT_FAMILY_BOLD = "Alexandria-Bold";

export const TYPOGRAPHY = StyleSheet.create({
  h1: {
    fontFamily: FONT_FAMILY_BOLD,
    fontSize: 32,
    lineHeight: 42,
  },

  h2: {
    fontFamily: FONT_FAMILY_BOLD,
    fontSize: 24,
    lineHeight: 34,
  },

  h3: {
    fontFamily: FONT_FAMILY_SEMIBOLD,
    fontSize: 20,
    lineHeight: 30,
  },

  h4: {
    fontFamily: FONT_FAMILY_SEMIBOLD,
    fontSize: 16,
    lineHeight: 24,
  },

  body: {
    fontFamily: FONT_FAMILY_REGULAR,
    fontSize: 16,
    lineHeight: 26,
  },

  bigCaption: {
    fontFamily: FONT_FAMILY_SEMIBOLD,
    fontSize: 14,
    lineHeight: 22,
  },

  caption: {
    fontFamily: FONT_FAMILY_REGULAR,
    fontSize: 12,
    lineHeight: 18,
  },

  chip: {
    fontFamily: FONT_FAMILY_REGULAR,
    fontSize: 10,
    lineHeight: 18,
  },

  button: {
    fontFamily: FONT_FAMILY_SEMIBOLD,
    fontSize: 14,
    lineHeight: 20,
  },

  badge: {
    fontFamily: FONT_FAMILY_SEMIBOLD,
    fontSize: 11,
    lineHeight: 16,
  },
});
