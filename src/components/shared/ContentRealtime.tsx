// مكوّن بيفعّل قناة تحديثات المحتوى ومالوش أي واجهة.
import { useContentRealtime } from "../../hooks/useContentRealtime";

export default function ContentRealtime() {
  useContentRealtime();
  return null;
}
