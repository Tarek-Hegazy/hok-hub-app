import React from "react";
import LegalPageScreen from "../components/shared/LegalPageScreen";
import { privacyUrl } from "../config/site";

// النص نفسه منشور على /privacy/ ومش متكرر هنا، عشان مفيش نسختين يتناقضوا.
export default function PrivacyPolicyScreen() {
  return <LegalPageScreen title="سياسة الخصوصية" url={privacyUrl()} />;
}
