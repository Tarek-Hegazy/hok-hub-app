import React from "react";
import FeedbackFormScreen from "../components/shared/FeedbackFormScreen";

export default function ContactScreen() {
  return (
    <FeedbackFormScreen
      category="contact"
      title="تواصل معنا"
      description="أرسل استفسارك إلى فريق HOK Hub. يمكن للزوار إرسال رسالة مع بريد اختياري للرد."
      submitLabel="إرسال الرسالة"
    />
  );
}
