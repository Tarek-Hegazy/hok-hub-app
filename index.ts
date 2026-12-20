import { registerRootComponent } from "expo";

import { installGlobalErrorHandlers, markLaunchStage, primeErrorContext } from "./src/lib/errorLog";

// قبل أي حاجة تانية: بنجهّز سياق الخطأ (مفتاح الجهاز/الجلسة/الشبكة) وبعدين
// بنركّب المعالج. الترتيب مهم: المعالج بيرسل من غير أي await، فالمحتاج جاهز.
primeErrorContext();
installGlobalErrorHandlers();
markLaunchStage("boot");

// App بيتحمّل **بعد** تركيب المعالج. الاستيراد الثابت بيترفع لفوق فبيتحمّل قبل
// أي سطر هنا، يعني أي خطأ أثناء تحميل موديولاته كان بيضيع.
declare const require: (path: string) => { default: typeof import("./App").default };
const App = require("./App").default;

// registerRootComponent calls AppRegistry.registerComponent('main', () => App);
// It also ensures that whether you load the app in Expo Go or in a native build,
// the environment is set up appropriately
registerRootComponent(App);
