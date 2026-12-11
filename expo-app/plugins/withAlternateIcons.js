/**
 * Bundle alternate app icons into the iOS binary (D-196).
 *
 * Why: App Store Connect "Product Page Optimization" can only test icons that
 * already ship inside the app's asset catalog. This plugin copies each icon
 * into ios/<App>/Images.xcassets/<Name>.appiconset and tells Xcode to compile
 * them all (ASSETCATALOG_COMPILER_INCLUDE_ALL_APPICON_ASSETS and
 * ASSETCATALOG_COMPILER_ALTERNATE_APPICON_NAMES). The app never switches its
 * icon itself; the default icon stays `ios.icon`.
 *
 * Usage in app.json:
 *   ["./plugins/withAlternateIcons", { "AppIconGold": "./assets/brand/icon-alt-gold.png" }]
 * Each image: 1024x1024 PNG, opaque (no alpha).
 *
 * Google Play store listing experiments need none of this: icons are uploaded
 * in the Play Console.
 */
const fs = require('fs');
const path = require('path');
const { withDangerousMod, withXcodeProject, IOSConfig } = require('@expo/config-plugins');

const NAME = /^[A-Za-z][A-Za-z0-9]*$/;

function validate(icons) {
  const entries = Object.entries(icons || {});
  for (const [name, file] of entries) {
    if (!NAME.test(name)) throw new Error(`withAlternateIcons: bad icon set name "${name}" (letters and digits only)`);
    if (name === 'AppIcon') throw new Error('withAlternateIcons: "AppIcon" is the primary icon; pick another name');
    if (typeof file !== 'string' || path.extname(file).toLowerCase() !== '.png') {
      throw new Error(`withAlternateIcons: "${name}" must point to a .png file`);
    }
  }
  return entries;
}

function contentsJson() {
  return {
    images: [{ filename: 'icon-1024.png', idiom: 'universal', platform: 'ios', size: '1024x1024' }],
    info: { author: 'expo', version: 1 },
  };
}

/** Write <Name>.appiconset folders. Exported for tests. */
function writeIconSets(projectRoot, xcassetsDir, entries) {
  for (const [name, file] of entries) {
    const src = path.resolve(projectRoot, file);
    if (!fs.existsSync(src)) throw new Error(`withAlternateIcons: missing ${file}`);
    const dir = path.join(xcassetsDir, `${name}.appiconset`);
    fs.mkdirSync(dir, { recursive: true });
    fs.copyFileSync(src, path.join(dir, 'icon-1024.png'));
    fs.writeFileSync(path.join(dir, 'Contents.json'), JSON.stringify(contentsJson(), null, 2) + '\n');
  }
}

/** Set the two build settings on every app-target build configuration. Exported for tests. */
function setBuildSettings(project, names) {
  const configs = project.pbxXCBuildConfigurationSection();
  for (const key of Object.keys(configs)) {
    const settings = configs[key] && configs[key].buildSettings;
    // Target-level configurations carry PRODUCT_NAME; project-level ones don't.
    if (!settings || settings.PRODUCT_NAME === undefined) continue;
    settings.ASSETCATALOG_COMPILER_INCLUDE_ALL_APPICON_ASSETS = 'YES';
    settings.ASSETCATALOG_COMPILER_ALTERNATE_APPICON_NAMES = `"${names.join(' ')}"`;
  }
  return project;
}

const withAlternateIcons = (config, icons) => {
  const entries = validate(icons);
  if (entries.length === 0) return config;

  config = withDangerousMod(config, [
    'ios',
    async (cfg) => {
      const root = cfg.modRequest.projectRoot;
      const appName = IOSConfig.XcodeUtils.getProjectName(root);
      writeIconSets(root, path.join(cfg.modRequest.platformProjectRoot, appName, 'Images.xcassets'), entries);
      return cfg;
    },
  ]);

  return withXcodeProject(config, (cfg) => {
    setBuildSettings(cfg.modResults, entries.map(([name]) => name));
    return cfg;
  });
};

module.exports = withAlternateIcons;
module.exports.writeIconSets = writeIconSets;
module.exports.setBuildSettings = setBuildSettings;
module.exports.validate = validate;
