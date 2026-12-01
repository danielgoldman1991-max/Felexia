const { withAppBuildGradle } = require("expo/config-plugins");

/** The debug APK must contain the JavaScript bundle. Otherwise it waits for Metro and the smoke test only sees a blank loader. */
function withBundledDebug(config) {
  return withAppBuildGradle(config, (config) => {
    const assignment = config.modResults.language === "kt"
      ? "debuggableVariants.set(emptyList())"
      : "debuggableVariants = []";
    let contents = config.modResults.contents;
    const active = contents.split("\n").some((line) => {
      const code = line.replace(/\/\/.*$/, "").trim();
      return /^debuggableVariants\b/.test(code);
    });
    if (!active) {
      if (!contents.includes("react {")) {
        throw new Error("Android app/build.gradle has no react block, so the debug APK cannot embed its bundle.");
      }
      contents = contents.replace("react {", `react {\n    ${assignment}`);
    }
    config.modResults.contents = contents;
    return config;
  });
}

module.exports = withBundledDebug;
