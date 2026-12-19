// plugins/withArmOnlyAbis.js
//
// الـAPK كان بينفخ لمكتبات native لأربع معماريات (x86_64 20MB، x86 19.8MB،
// arm64 18.6MB، armeabi 12.8MB = 71MB من 93MB). x86/x86_64 للمحاكي بس ومش
// بيتثبتوا على أي موبايل، فبنقفلهم.
//
// **الطريقة الصح:** `reactNativeArchitectures` في android/gradle.properties —
// ده اللي react-native-gradle-plugin بيقراه ويحطّه على ndk.abiFilters، فلو
// حطينا abiFilters في build.gradle بس، الـplugin بيكتب فوقه (وده اللي حصل
// في بيلد 1.0.1 الأول: فضل ٨٩ ميجا بأربع معماريات).

const { withGradleProperties, withAppBuildGradle } = require("@expo/config-plugins");

const ARM_ONLY = "arm64-v8a,armeabi-v7a";
const MARKER = "// @hok-abi-filters";

function setArchitectures(config) {
  return withGradleProperties(config, (cfg) => {
    let found = false;
    cfg.modResults = cfg.modResults.map((item) => {
      if (item.type === "property" && item.key === "reactNativeArchitectures") {
        found = true;
        return { ...item, value: ARM_ONLY };
      }
      return item;
    });
    if (!found) {
      cfg.modResults.push({
        type: "property",
        key: "reactNativeArchitectures",
        value: ARM_ONLY,
      });
    }
    return cfg;
  });
}

function setAbiFilters(config) {
  return withAppBuildGradle(config, (cfg) => {
    let contents = cfg.modResults.contents;
    if (contents.includes(MARKER)) return cfg;
    const match = contents.match(/defaultConfig\s*\{/);
    if (!match) return cfg;
    const index = match.index + match[0].length;
    const inject =
      "\n        " +
      MARKER +
      '\n        ndk {\n            abiFilters "arm64-v8a", "armeabi-v7a"\n        }';
    cfg.modResults.contents = contents.slice(0, index) + inject + contents.slice(index);
    return cfg;
  });
}

module.exports = function withArmOnlyAbis(config) {
  return setAbiFilters(setArchitectures(config));
};
