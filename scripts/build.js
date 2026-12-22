/* Build helper: sync web assets into Android and build the signed APK. */
const { execSync } = require('child_process');
const path = require('path');
const fs = require('fs');

const root = path.resolve(__dirname, '..');
const env = { ...process.env };
// 允许通过环境变量覆盖本地 SDK / JDK / Gradle 路径，默认使用本机路径
const sdk = env.ANDROID_HOME || path.join(root, 'android-sdk');
const javaHome = env.JAVA_HOME || 'D:\\jdk-17';
const gradle = env.GRADLE_BIN || 'D:\\gradle\\gradle-8.7\\bin\\gradle.bat';
env.ANDROID_HOME = sdk;
env.ANDROID_SDK_ROOT = sdk;
env.JAVA_HOME = javaHome;
env.PATH = path.join(javaHome, 'bin') + ';' + env.PATH;

function run(cmd, cwd) {
  console.log('> ' + cmd);
  execSync(cmd, { cwd: cwd || root, env, stdio: 'inherit' });
}

function main() {
  const nodeBin = process.execPath;
  const capCli = path.join(root, 'node_modules', '@capacitor', 'cli', 'bin', 'capacitor');
  run('"' + nodeBin + '" "' + capCli + '" copy android', root);
  run('"' + gradle + '" assembleRelease --no-daemon', path.join(root, 'android'));

  const apk = path.join(root, 'android', 'app', 'build', 'outputs', 'apk', 'release', 'app-release.apk');
  if (fs.existsSync(apk)) {
    const size = (fs.statSync(apk).size / 1024 / 1024).toFixed(2);
    console.log(`\nAPK built: ${apk} (${size} MB)`);
    // 同步一份到项目根目录，方便直接取用
    const dst = path.join(root, '研师工作台.apk');
    fs.copyFileSync(apk, dst);
    console.log(`Copied to: ${dst}`);
  } else {
    console.error('APK not found at expected path');
    process.exit(1);
  }
}

main();
