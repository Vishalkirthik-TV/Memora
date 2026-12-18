const fs = require('node:fs');
const path = require('node:path');
const { withAndroidManifest, withDangerousMod, withMainApplication } = require('@expo/config-plugins');

function ensurePermission(manifest, name, extra = {}) {
  manifest['uses-permission'] ??= [];
  const existing = manifest['uses-permission'].find(item => item.$?.['android:name'] === name);
  if (existing) {
    Object.assign(existing.$, { 'android:name': name, ...extra });
  } else {
    manifest['uses-permission'].push({ $: { 'android:name': name, ...extra } });
  }
}

function withBluetoothProximity(config) {
  config = withAndroidManifest(config, mod => {
    const manifest = mod.modResults.manifest;
    ensurePermission(manifest, 'android.permission.BLUETOOTH', { 'android:maxSdkVersion': '30' });
    ensurePermission(manifest, 'android.permission.BLUETOOTH_ADMIN', { 'android:maxSdkVersion': '30' });
    ensurePermission(manifest, 'android.permission.BLUETOOTH_CONNECT');
    return mod;
  });

  config = withMainApplication(config, mod => {
    const contents = mod.modResults.contents;
    if (!contents.includes('MemoraBluetoothPackage()')) {
      mod.modResults.contents = contents.replace(
        'PackageList(this).packages.apply {',
        'PackageList(this).packages.apply {\n          add(MemoraBluetoothPackage())'
      );
    }
    return mod;
  });

  return withDangerousMod(config, ['android', async mod => {
    const packagePath = config.android.package.split('.');
    const projectRoot = mod.modRequest.platformProjectRoot;
    const sourceDirectory = path.join(projectRoot, 'app', 'src', 'main', 'java', ...packagePath);
    fs.mkdirSync(sourceDirectory, { recursive: true });

    for (const filename of ['MemoraBluetoothModule.kt', 'MemoraBluetoothPackage.kt']) {
      const source = fs.readFileSync(path.join(__dirname, 'android', filename), 'utf8')
        .replaceAll('__PACKAGE_NAME__', config.android.package);
      fs.writeFileSync(path.join(sourceDirectory, filename), source);
    }
    return mod;
  }]);
}

module.exports = withBluetoothProximity;
