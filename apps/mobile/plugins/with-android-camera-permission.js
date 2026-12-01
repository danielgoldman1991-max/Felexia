const { AndroidConfig, withStringsXml } = require("expo/config-plugins");

const FRENCH_CAMERA = "La caméra sert à lire les codes-barres en caisse.";

/** Default Android string. French and Arabic overrides come from app.json locales. */
function withAndroidCameraPermission(config) {
  return withStringsXml(config, (config) => {
    config.modResults = AndroidConfig.Strings.setStringItem(
      [AndroidConfig.Resources.buildResourceItem({ name: "expo_camera_permission", value: FRENCH_CAMERA })],
      config.modResults,
    );
    return config;
  });
}

module.exports = withAndroidCameraPermission;
