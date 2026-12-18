import { registerRootComponent } from 'expo';

import App from './App';
import { installGlobalErrorHandlers } from './src/lib/errorLog';

// قبل أي حاجة تانية: عشان أي خطأ يحصل أثناء التحميل نفسه يتسجل.
installGlobalErrorHandlers();

// registerRootComponent calls AppRegistry.registerComponent('main', () => App);
// It also ensures that whether you load the app in Expo Go or in a native build,
// the environment is set up appropriately
registerRootComponent(App);
