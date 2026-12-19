const fs = require('node:fs');
const path = require('node:path');
const { withAndroidManifest, withDangerousMod, withStringsXml } = require('@expo/config-plugins');

function withVolumeAccessibility(config) {
  config = withAndroidManifest(config, mod => {
    const application = mod.modResults.manifest.application?.[0];
    if (!application) throw new Error('Android application entry is missing from the manifest.');

    application.service ??= [];
    const serviceName = `${config.android.package}.MemoraVolumeAccessibilityService`;
    const existing = application.service.find(service => service.$?.['android:name'] === serviceName);
    const service = {
      $: {
        'android:name': serviceName,
        'android:exported': 'true',
        'android:label': '@string/memora_volume_accessibility_label',
        'android:permission': 'android.permission.BIND_ACCESSIBILITY_SERVICE',
      },
      'intent-filter': [{ action: [{ $: { 'android:name': 'android.accessibilityservice.AccessibilityService' } }] }],
      'meta-data': [{
        $: {
          'android:name': 'android.accessibilityservice',
          'android:resource': '@xml/memora_volume_accessibility_service',
        },
      }],
    };
    if (existing) Object.assign(existing, service);
    else application.service.push(service);
    return mod;
  });

  config = withStringsXml(config, mod => {
    mod.modResults.resources.string ??= [];
    const strings = [
      ['memora_volume_accessibility_label', 'NeoMemory volume shortcut'],
      ['memora_volume_accessibility_description',
        'Double-press Volume Up from the home screen or NeoMemory to capture a voice memory. Press Volume Down to stop recording.'],
    ];
    for (const [name, value] of strings) {
      const existing = mod.modResults.resources.string.find(item => item.$?.name === name);
      if (existing) existing._ = value;
      else mod.modResults.resources.string.push({ $: { name }, _: value });
    }
    return mod;
  });

  return withDangerousMod(config, ['android', async mod => {
    const packagePath = config.android.package.split('.');
    const projectRoot = mod.modRequest.platformProjectRoot;
    const sourceDirectory = path.join(projectRoot, 'app', 'src', 'main', 'java', ...packagePath);
    const xmlDirectory = path.join(projectRoot, 'app', 'src', 'main', 'res', 'xml');
    fs.mkdirSync(sourceDirectory, { recursive: true });
    fs.mkdirSync(xmlDirectory, { recursive: true });

    const source = fs.readFileSync(
      path.join(__dirname, 'android', 'MemoraVolumeAccessibilityService.kt'), 'utf8'
    ).replaceAll('__PACKAGE_NAME__', config.android.package);
    fs.writeFileSync(path.join(sourceDirectory, 'MemoraVolumeAccessibilityService.kt'), source);
    fs.writeFileSync(path.join(xmlDirectory, 'memora_volume_accessibility_service.xml'),
      `<?xml version="1.0" encoding="utf-8"?>
<accessibility-service xmlns:android="http://schemas.android.com/apk/res/android"
  android:accessibilityEventTypes="typeWindowStateChanged|typeWindowsChanged|typeWindowContentChanged"
  android:accessibilityFeedbackType="feedbackGeneric"
  android:accessibilityFlags="flagRequestFilterKeyEvents"
  android:canRequestFilterKeyEvents="true"
  android:canRetrieveWindowContent="true"
  android:description="@string/memora_volume_accessibility_description"
  android:notificationTimeout="100" />
`);
    return mod;
  }]);
}

module.exports = withVolumeAccessibility;
