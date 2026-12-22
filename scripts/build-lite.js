/* 构建轻量版 APK：29MB 前端资源（不含视频），视频走按需获取/离线缓存 */
const { execSync } = require('child_process');
const path = require('path');
const fs = require('fs');

const root = path.resolve(__dirname, '..');
const env = { ...process.env };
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

const liteWeb = path.join(root, 'www-lite');
const pkgWeb = path.join(root, 'android', 'app', 'src', 'main', 'assets', 'public');
if (!fs.existsSync(path.join(liteWeb, 'index.html'))) {
  console.error('www-lite 不存在，请先生成轻量版资源');
  process.exit(1);
}

// 备份当前全量版 assets/public（若尚未备份）
const backup = path.join(root, 'android-sdk', 'public-full-backup');
if (!fs.existsSync(backup)) {
  fs.cpSync(pkgWeb, backup, { recursive: true });
  console.log('已备份全量版 public 到 ' + backup);
}

fs.rmSync(pkgWeb, { recursive: true, force: true });
fs.cpSync(liteWeb, pkgWeb, { recursive: true });
console.log('已切换为轻量版资源（不含视频）');

run('"' + gradle + '" assembleRelease --no-daemon', path.join(root, 'android'));

const apk = path.join(root, 'android', 'app', 'build', 'outputs', 'apk', 'release', 'app-release.apk');
const dst = path.join(root, '研师工作台-轻量版.apk');
fs.copyFileSync(apk, dst);
console.log('轻量版 APK: ' + dst + ' (' + (fs.statSync(dst).size/1048576).toFixed(2) + ' MB)');

// 还原全量版 public，确保下次 scripts/build.js 构建全量版不受影响
fs.rmSync(pkgWeb, { recursive: true, force: true });
fs.cpSync(backup, pkgWeb, { recursive: true });
console.log('已还原全量版 public');
