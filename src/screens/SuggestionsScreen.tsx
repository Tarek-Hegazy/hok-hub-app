import React from "react";
import FeedbackFormScreen from "../components/shared/FeedbackFormScreen";

export default function SuggestionsScreen() {
  return (
    <FeedbackFormScreen
      category="suggestion"
      title="الاقتراحات"
      description="شاركنا فكرة تساعد على تطوير تجربة HOK Hub للاعبي Honor of Kings."
      submitLabel="إرسال الاقتراح"
    />
  );
}
