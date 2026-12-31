const fs = require('fs');
const path = require('path');
const {
  withInfoPlist,
  withXcodeProject,
  withAndroidManifest,
} = require('@expo/config-plugins');

const EXTENSION_NAME = 'PlayonLiveActivityExtension';
const EXTENSION_BUNDLE_SUFFIX = 'LiveActivity';
const EXTENSION_DEPLOYMENT_TARGET = '17.0';
const EXTENSION_FONT_FILES = [
  'ArchivoExtraCondensed-BlackItalic.ttf',
  'ArchivoExtraCondensed-ExtraBoldItalic.ttf',
  'Archivo-SemiBold.ttf',
];

function buildExtensionInfoPlist(marketingVersion, buildNumber, fontFiles) {
  const fontEntries = fontFiles.map((f) => `    <string>${f}</string>`).join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>CFBundleDevelopmentRegion</key>
  <string>$(DEVELOPMENT_LANGUAGE)</string>
  <key>CFBundleDisplayName</key>
  <string>PlayOn Live Activity</string>
  <key>CFBundleExecutable</key>
  <string>$(EXECUTABLE_NAME)</string>
  <key>CFBundleIdentifier</key>
  <string>$(PRODUCT_BUNDLE_IDENTIFIER)</string>
  <key>CFBundleInfoDictionaryVersion</key>
  <string>6.0</string>
  <key>CFBundleName</key>
  <string>$(PRODUCT_NAME)</string>
  <key>CFBundlePackageType</key>
  <string>$(PRODUCT_BUNDLE_PACKAGE_TYPE)</string>
  <key>CFBundleShortVersionString</key>
  <string>${marketingVersion}</string>
  <key>CFBundleVersion</key>
  <string>${buildNumber}</string>
  <key>UIAppFonts</key>
  <array>
${fontEntries}
  </array>
  <key>NSExtension</key>
  <dict>
    <key>NSExtensionPointIdentifier</key>
    <string>com.apple.widgetkit-extension</string>
  </dict>
</dict>
</plist>
`;
}

function copyWidgetExtensionSources(projectRoot, iosPlatformRoot, marketingVersion, buildNumber) {
  const moduleIosDir = path.join(projectRoot, 'modules', 'playon-live-activity', 'ios');
  const fontsSourceDir = path.join(projectRoot, 'assets', 'fonts');
  const destDir = path.join(iosPlatformRoot, EXTENSION_NAME);
  fs.mkdirSync(destDir, { recursive: true });

  const filesToCopy = [
    path.join(moduleIosDir, 'Shared', 'RunActivityAttributes.swift'),
    path.join(moduleIosDir, 'Shared', 'RunLiveActivityIntents.swift'),
    path.join(moduleIosDir, 'Widget', 'RunLiveActivityWidget.swift'),
    path.join(moduleIosDir, 'Widget', 'PlayonLiveActivityBundle.swift'),
  ];

  const copiedSwiftNames = [];
  for (const src of filesToCopy) {
    if (!fs.existsSync(src)) {
      throw new Error(`[withPlayonLiveActivity] Missing required Swift file: ${src}`);
    }
    const base = path.basename(src);
    fs.copyFileSync(src, path.join(destDir, base));
    copiedSwiftNames.push(base);
  }

  const copiedFontNames = [];
  for (const fontFile of EXTENSION_FONT_FILES) {
    const src = path.join(fontsSourceDir, fontFile);
    if (!fs.existsSync(src)) {
      throw new Error(`[withPlayonLiveActivity] Missing required font file: ${src}`);
    }
    fs.copyFileSync(src, path.join(destDir, fontFile));
    copiedFontNames.push(fontFile);
  }

  fs.writeFileSync(
    path.join(destDir, 'Info.plist'),
    buildExtensionInfoPlist(marketingVersion, buildNumber, copiedFontNames),
    'utf8',
  );

  return { swiftFileNames: copiedSwiftNames, fontFileNames: copiedFontNames };
}

function withLiveActivityInfoPlist(config) {
  return withInfoPlist(config, (cfg) => {
    cfg.modResults.NSSupportsLiveActivities = true;
    cfg.modResults.NSSupportsLiveActivitiesFrequentUpdates = true;
    return cfg;
  });
}

function withLiveActivityWidgetTarget(config) {
  return withXcodeProject(config, (cfg) => {
    const xcodeProject = cfg.modResults;
    const projectRoot = cfg.modRequest.projectRoot;
    const iosRoot = cfg.modRequest.platformProjectRoot;
    const mainBundleId = cfg.ios?.bundleIdentifier || 'com.playon.dev';
    const extensionBundleId = `${mainBundleId}.${EXTENSION_BUNDLE_SUFFIX}`;
    const marketingVersion = cfg.version || '1.0.3';
    const buildNumber = cfg.ios?.buildNumber || '1';

    const { swiftFileNames, fontFileNames } = copyWidgetExtensionSources(
      projectRoot,
      iosRoot,
      marketingVersion,
      buildNumber,
    );

    // Avoid duplicating target if prebuild runs without --clean
    const existingTargets = xcodeProject.pbxNativeTargetSection();
    const alreadyExists = Object.values(existingTargets).some(
      (t) => t && typeof t === 'object' && (t.name === EXTENSION_NAME || t.name === `"${EXTENSION_NAME}"`),
    );
    if (alreadyExists) {
      return cfg;
    }

    // Grab main app's DEVELOPMENT_TEAM if set so signing stays synced
    let devTeam = null;
    const allBuildConfigs = xcodeProject.pbxXCBuildConfigurationSection();
    for (const key of Object.keys(allBuildConfigs)) {
      const bc = allBuildConfigs[key];
      if (bc && typeof bc === 'object' && bc.buildSettings && bc.buildSettings.DEVELOPMENT_TEAM) {
        devTeam = bc.buildSettings.DEVELOPMENT_TEAM;
        break;
      }
    }

    // Create the Widget Extension native target
    const extTarget = xcodeProject.addTarget(
      EXTENSION_NAME,
      'app_extension',
      EXTENSION_NAME,
      extensionBundleId,
    );

    // Create PBXGroup for extension source & font files and attach to main project group
    const extGroupFiles = [...swiftFileNames, ...fontFileNames, 'Info.plist'];
    const extGroup = xcodeProject.addPbxGroup(extGroupFiles, EXTENSION_NAME, EXTENSION_NAME);
    const mainGroupId = xcodeProject.getFirstProject().firstProject.mainGroup;
    xcodeProject.addToPbxGroup(extGroup.uuid, mainGroupId);

    // Add build phases to the Widget Extension target (including bundled Archivo TTF fonts!)
    xcodeProject.addBuildPhase(
      swiftFileNames,
      'PBXSourcesBuildPhase',
      'Sources',
      extTarget.uuid,
    );
    xcodeProject.addBuildPhase(
      fontFileNames,
      'PBXResourcesBuildPhase',
      'Resources',
      extTarget.uuid,
    );
    xcodeProject.addBuildPhase(
      ['WidgetKit.framework', 'SwiftUI.framework', 'ActivityKit.framework', 'AppIntents.framework'],
      'PBXFrameworksBuildPhase',
      'Frameworks',
      extTarget.uuid,
    );

    // Configure Debug & Release build settings on the Widget Extension target
    const targetConfigListId = extTarget.pbxNativeTarget.buildConfigurationList;
    const configLists = xcodeProject.pbxXCConfigurationList();
    const targetConfigList = configLists[targetConfigListId];
    if (targetConfigList && Array.isArray(targetConfigList.buildConfigurations)) {
      for (const ref of targetConfigList.buildConfigurations) {
        const cfgObj = allBuildConfigs[ref.value];
        if (!cfgObj || !cfgObj.buildSettings) continue;
        cfgObj.buildSettings.CLANG_ENABLE_MODULES = 'YES';
        cfgObj.buildSettings.CODE_SIGN_STYLE = 'Automatic';
        cfgObj.buildSettings.CURRENT_PROJECT_VERSION = `"${buildNumber}"`;
        cfgObj.buildSettings.GENERATE_INFOPLIST_FILE = 'NO';
        cfgObj.buildSettings.INFOPLIST_FILE = `"${EXTENSION_NAME}/Info.plist"`;
        cfgObj.buildSettings.IPHONEOS_DEPLOYMENT_TARGET = EXTENSION_DEPLOYMENT_TARGET;
        cfgObj.buildSettings.LD_RUNPATH_SEARCH_PATHS =
          '"$(inherited) @executable_path/Frameworks @executable_path/../../Frameworks"';
        cfgObj.buildSettings.MARKETING_VERSION = `"${marketingVersion}"`;
        cfgObj.buildSettings.PRODUCT_BUNDLE_IDENTIFIER = `"${extensionBundleId}"`;
        cfgObj.buildSettings.PRODUCT_NAME = '"$(TARGET_NAME)"';
        cfgObj.buildSettings.SKIP_INSTALL = 'YES';
        cfgObj.buildSettings.SWIFT_EMIT_LOC_STRINGS = 'YES';
        cfgObj.buildSettings.SWIFT_VERSION = '5.0';
        cfgObj.buildSettings.TARGETED_DEVICE_FAMILY = '"1,2"';
        if (devTeam) {
          cfgObj.buildSettings.DEVELOPMENT_TEAM = devTeam;
        }
      }
    }

    // Ensure Main App embeds PlayonLiveActivityExtension.appex cleanly
    const mainTarget = xcodeProject.getFirstTarget();
    if (mainTarget && mainTarget.uuid) {
      xcodeProject.addTargetDependency(mainTarget.uuid, [extTarget.uuid]);

      // Ensure the Embed App Extensions copy-files phase exists on Main App
      const buildPhases = mainTarget.firstTarget.buildPhases || [];
      const copyPhases = xcodeProject.hash.project.objects.PBXCopyFilesBuildPhase || {};
      const hasEmbedPhase = buildPhases.some((bp) => {
        const phase = copyPhases[bp.value];
        return phase && (phase.dstSubfolderSpec === 13 || phase.dstSubfolderSpec === '13');
      });

      if (!hasEmbedPhase) {
        xcodeProject.addBuildPhase(
          [`${EXTENSION_NAME}.appex`],
          'PBXCopyFilesBuildPhase',
          'Embed Foundation Extensions',
          mainTarget.uuid,
          'app_extension',
        );
      }
    }

    return cfg;
  });
}

function withAndroidLiveUpdatesManifest(config) {
  return withAndroidManifest(config, (cfg) => {
    const manifest = cfg.modResults.manifest;
    manifest['uses-permission'] = manifest['uses-permission'] || [];
    const existing = new Set(
      manifest['uses-permission'].map((p) => p.$ && p.$['android:name']).filter(Boolean),
    );

    const requiredPerms = [
      'android.permission.POST_NOTIFICATIONS',
      'android.permission.FOREGROUND_SERVICE',
      'android.permission.FOREGROUND_SERVICE_LOCATION',
      'android.permission.POST_PROMOTED_NOTIFICATIONS',
    ];

    for (const perm of requiredPerms) {
      if (!existing.has(perm)) {
        manifest['uses-permission'].push({ $: { 'android:name': perm } });
      }
    }

    return cfg;
  });
}

module.exports = function withPlayonLiveActivity(config) {
  config = withLiveActivityInfoPlist(config);
  config = withLiveActivityWidgetTarget(config);
  config = withAndroidLiveUpdatesManifest(config);
  return config;
};
