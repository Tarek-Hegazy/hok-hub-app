import { useEffect } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useHeroPrefetch } from "../../hooks/useHeroPrefetch";
import { useHeroImagePrefetch } from "../../hooks/useHeroImagePrefetch";
import { hydrateOfflineHeroDetails } from "../../store/store";
import { AppDispatch, RootState } from "../../store/store";
import { fetchEquipment } from "../../store/slices/equipmentSlice";
import { fetchTalents } from "../../store/slices/talentsSlice";
import { fetchSpells } from "../../store/slices/spellsSlice";
import { fetchEmblems } from "../../store/slices/emblemsSlice";
import { useNetworkStatus } from "../../hooks/useNetworkStatus";
import { prefetchTopImages } from "../../lib/topImagesPrefetch";

/**
 * مالوش واجهة: بيرجّع تفاصيل الأبطال المتخزنة محليًا عند الفتح، وبعدها بيكمّل
 * تحميل الباقي في الخلفية.
 */
export default function HeroPrefetch() {
  const dispatch = useDispatch<AppDispatch>();
  const isConnected = useNetworkStatus();
  const equipment = useSelector((state: RootState) => state.equipment.data);
  const talents = useSelector((state: RootState) => state.talents.data);
  const spells = useSelector((state: RootState) => state.spells.data);
  const emblems = useSelector((state: RootState) => state.emblems.data);

  useEffect(() => {
    void hydrateOfflineHeroDetails();
  }, []);

  // قوايم الأقسام: لو مش محمّلة (فتحة تانية بعد الأولى) بنجيبها في الخلفية
  // عشان صور المعدات والأركان والتعويذات تعرف تتنزّل أوفلاين.
  useEffect(() => {
    if (isConnected === false) return;
    if (equipment.length === 0) void dispatch(fetchEquipment(null));
    if (talents.length === 0) void dispatch(fetchTalents(null));
    if (spells.length === 0) void dispatch(fetchSpells(null));
    if (emblems.length === 0) void dispatch(fetchEmblems(null));
  }, [isConnected, equipment.length, talents.length, spells.length, emblems.length, dispatch]);

  // أهم الصور بدري: الكاروسيل وأول ٢٠ أيقونة بطل، بعد ~٢.٥ ثانية من الفتح.
  // مش بتعطّل أي حاجة، واللي متخزن بيتخطى فمفيش تحميل متكرر.
  useEffect(() => {
    if (isConnected === false) return;
    const timer = setTimeout(() => {
      void prefetchTopImages();
    }, 2500);
    return () => clearTimeout(timer);
  }, [isConnected]);

  useHeroPrefetch();
  useHeroImagePrefetch();
  return null;
}
