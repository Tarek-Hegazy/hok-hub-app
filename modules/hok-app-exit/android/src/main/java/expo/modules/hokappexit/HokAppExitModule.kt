package expo.modules.hokappexit

import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/**
 * إغلاق حقيقي للتطبيق: BackHandler.exitApp() بينهي الشاشة بس، فالمهمة بتفضل
 * في «التطبيقات المفتوحة» والتطبيق بيرجع زي ما هو. finishAndRemoveTask()
 * بتقفل المهمة وتشيلها من الريكوتس.
 */
class HokAppExitModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("HokAppExit")

    Function("finishAndRemoveTask") {
      val activity = appContext.currentActivity
      if (activity == null) {
        false
      } else {
        activity.runOnUiThread { activity.finishAndRemoveTask() }
        true
      }
    }
  }
}
