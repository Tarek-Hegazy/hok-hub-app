// src/components/shared/ImageConfirmProvider.tsx
//
// معاينة موحّدة لأي صورة بيختارها المستخدم من بيكر النظام: بنعرضها في مودال
// من عندنا بزرار «استخدم الصورة» بارز، وبعدها بنرجّع قراره لصاحب الطلب.
//
// الاستخدام في أي شاشة:
//   const confirmImage = useImageConfirm();
//   const picked = await ImagePicker.launchImageLibraryAsync({...});
//   if (picked.canceled) return;
//   const ok = await confirmImage(picked.assets[0].uri);
//   if (!ok) return;
//
// JS/UI بس — مفيش أي مكتبة جديدة ولا rebuild.

import React, { createContext, useCallback, useContext, useMemo, useRef, useState } from "react";
import ImageConfirmSheet from "./ImageConfirmSheet";

type ConfirmFn = (uri: string, title?: string) => Promise<boolean>;

type BusyFn = (uri: string, label?: string) => void;

type ImageConfirmApi = { confirm: ConfirmFn; beginBusy: BusyFn; endBusy: () => void };

const ImageConfirmContext = createContext<ImageConfirmApi | null>(null);

const FALLBACK: ImageConfirmApi = {
  confirm: async () => true,
  beginBusy: () => {},
  endBusy: () => {},
};

const useApi = (): ImageConfirmApi => useContext(ImageConfirmContext) ?? FALLBACK;

export const useImageConfirm = (): ConfirmFn => useApi().confirm;

/** أوفرلاي «بيتم الرفع» على نفس الصورة — من لحظة التأكيد لحد ما الرفع يخلص. */
export const useImageBusy = (): { beginBusy: BusyFn; endBusy: () => void } => {
  const api = useApi();
  return { beginBusy: api.beginBusy, endBusy: api.endBusy };
};

export default function ImageConfirmProvider({ children }: { children: React.ReactNode }) {
  const [uri, setUri] = useState<string | null>(null);
  const [title, setTitle] = useState<string>("الصورة جاهزة");
  const [busy, setBusy] = useState(false);
  const [busyLabel, setBusyLabel] = useState("جارٍ الرفع…");
  const resolver = useRef<((ok: boolean) => void) | null>(null);

  const confirm = useCallback<ConfirmFn>((nextUri, nextTitle) => {
    setUri(nextUri);
    if (nextTitle) setTitle(nextTitle);
    return new Promise<boolean>((resolve) => {
      resolver.current = resolve;
    });
  }, []);

  const finish = useCallback((ok: boolean) => {
    resolver.current?.(ok);
    resolver.current = null;
    setUri(null);
  }, []);

  const beginBusy = useCallback<BusyFn>((nextUri, label) => {
    setUri(nextUri);
    if (label) setBusyLabel(label);
    setBusy(true);
  }, []);

  const endBusy = useCallback(() => {
    setBusy(false);
    setUri(null);
  }, []);

  const value = useMemo(() => ({ confirm, beginBusy, endBusy }), [confirm, beginBusy, endBusy]);

  return (
    <ImageConfirmContext.Provider value={value}>
      {children}
      {uri ? (
        <ImageConfirmSheet
          visible
          uri={uri}
          title={title}
          busy={busy}
          busyLabel={busyLabel}
          onUse={() => finish(true)}
          onRetry={() => finish(false)}
          onCancel={() => finish(false)}
        />
      ) : null}
    </ImageConfirmContext.Provider>
  );
}
