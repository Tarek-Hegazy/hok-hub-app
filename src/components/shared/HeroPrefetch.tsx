// مكوّن صغير بيفعّل تحميل تفاصيل الأبطال في الخلفية ومالوش أي واجهة.
import { useHeroPrefetch } from "../../hooks/useHeroPrefetch";

export default function HeroPrefetch() {
  useHeroPrefetch();
  return null;
}
