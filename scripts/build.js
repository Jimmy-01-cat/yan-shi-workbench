/* Build helper: sync web assets into Android and build the signed APK. */
const { execSync } = require('child_process');
const path = require('path');
const fs = require('fs');

const root = path.resolve(__dirname, '..');
const env = { ...process.env };
env.ANDROID_HOME = path.join(root, 'android-sdk');
env.ANDROID_SDK_ROOT = path.join(root, 'android-sdk');
env.JAVA_HOME = 'D:\\jdk-17';
env.PATH = 'D:\\jdk-17\\bin;' + env.PATH;

function run(cmd, cwd) {
  console.log('> ' + cmd);
  execSync(cmd, { cwd: cwd || root, env, stdio: 'inherit' });
}

function main() {
  // 1. Sync web assets (call local cap CLI directly; npx may not be on PATH here)
  const nodeBin = process.execPath;
  const capCli = path.join(root, 'node_modules', '@capacitor', 'cli', 'bin', 'capacitor');
  run('"' + nodeBin + '" "' + capCli + '" copy android', root);

  // 2. Build signed APK (use local Gradle 8.7; wrapper download is unreliable here)
  const gradle = 'D:\\gradle\\gradle-8.7\\bin\\gradle.bat';
  run('"' + gradle + '" assembleRelease --no-daemon', path.join(root, 'android'));

  const apk = path.join(root, 'android', 'app', 'build', 'outputs', 'apk', 'release', 'app-release.apk');
  if (fs.existsSync(apk)) {
    const size = (fs.statSync(apk).size / 1024 / 1024).toFixed(2);
    console.log(`\nAPK built: ${apk} (${size} MB)`);
  } else {
    console.error('APK not found at expected path');
    process.exit(1);
  }
}

main();
