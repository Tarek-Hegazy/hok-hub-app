import { registerRootComponent } from "expo";

import { installGlobalErrorHandlers, markLaunchStage, primeErrorContext } from "./src/lib/errorLog";

// قبل أي حاجة تانية: بنجهّز سياق الخطأ (مفتاح الجهاز/الجلسة/الشبكة) وبعدين
// بنركّب المعالج. الترتيب مهم: المعالج بيرسل من غير أي await، فالمحتاج جاهز.
primeErrorContext();
installGlobalErrorHandlers();
markLaunchStage("boot");

// مراحل أدق بين "boot" وأول رسم: لو العملية ماتت جوّه تحميل موديولات App،
// المرحلة اللي بعدها مابتتكتبش، فالسجل بيقول بالظبط فين وقفت.
declare const require: (path: string) => { default: typeof import("./App").default };
markLaunchStage("app:require");
const App = require("./App").default;
markLaunchStage("app:required");

// registerRootComponent calls AppRegistry.registerComponent('main', () => App);
// It also ensures that whether you load the app in Expo Go or in a native build,
// the environment is set up appropriately
registerRootComponent(App);
markLaunchStage("app:registered");
