// plugins/withArmOnlyAbis.js
//
// الـAPK كان بينفخ لمكتبات native لأربع معماريات (x86_64 20MB، x86 19.8MB،
// arm64 18.6MB، armeabi 12.8MB = 71MB من 93MB). x86/x86_64 للمحاكي بس ومش
// بيتثبتوا على أي موبايل، فبنقفلهم. الـAAB بيتقسم لوحده على جوجل بلاي،
// والتقييد ده بيشيل نفس المعماريات منه كمان (مفيش موبايل x86).

const { withAppBuildGradle } = require("@expo/config-plugins");

const MARKER = "// @hok-abi-filters";

module.exports = function withArmOnlyAbis(config) {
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
    contents = contents.slice(0, index) + inject + contents.slice(index);
    cfg.modResults.contents = contents;
    return cfg;
  });
};
