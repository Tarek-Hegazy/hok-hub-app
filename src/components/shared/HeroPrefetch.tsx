import { useEffect } from "react";
import { useHeroPrefetch } from "../../hooks/useHeroPrefetch";
import { useHeroImagePrefetch } from "../../hooks/useHeroImagePrefetch";
import { hydrateOfflineHeroDetails } from "../../store/store";

/**
 * مالوش واجهة: بيرجّع تفاصيل الأبطال المتخزنة محليًا عند الفتح، وبعدها بيكمّل
 * تحميل الباقي في الخلفية.
 */
export default function HeroPrefetch() {
  useEffect(() => {
    void hydrateOfflineHeroDetails();
  }, []);
  useHeroPrefetch();
  useHeroImagePrefetch();
  return null;
}
