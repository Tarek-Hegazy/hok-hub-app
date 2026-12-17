import React from "react";
import LegalPageScreen from "../components/shared/LegalPageScreen";
import { termsUrl } from "../config/site";

// النص نفسه منشور على /terms/ ومش متكرر هنا، عشان مفيش نسختين يتناقضوا.
export default function TermsOfServiceScreen() {
  return <LegalPageScreen title="الشروط والأحكام" url={termsUrl()} />;
}
