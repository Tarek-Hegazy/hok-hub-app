// src/lib/notificationsModule.ts
//
// استيراد expo-notifications مرة واحدة، استيراد ثابت (مش eval/require كنص).
// السبب: الـrequire المكتوب كنص مش بيدخل في رسم الاعتماديات بتاع الميترو،
// فالحزمة مكانتش في باندل الجافاسكريبت خالص — يعني على الجهاز كان بيرمي
// "Requiring unknown module" ويرجع null، والتوكن عمره ما اتسجل.
//
// على الويب الميترو بيختار notificationsModule.web.ts اللي بيرجّع null،
// فنسخة الويب مابتدخّلش الحزمة زي الأول بالظبط.

import * as Notifications from "expo-notifications";

export const notificationsModule: typeof Notifications = Notifications;
