# 研师工作台（考研 408 · 教资计算机）

一个可离线使用的 Android 备考工作台，包含刷题、资料阅读（含内嵌视频）、笔记、学习计划、模考成绩与考试倒计时。题库覆盖**考研 408（计算机学科专业基础）**与**教资（计算机学科方向）**。

## 功能

| 模块 | 说明 |
|------|------|
| 首页 | 考试倒计时、累计刷题/正确率、快捷入口、学习概览、待办任务，一键切换考研 408 / 教资计算机 |
| 资料 | 内置 320 条资料条目（PDF 文本 285 + 视频 29 + 知识手册 6），支持全文搜索、离线阅读与视频离线播放 |
| 题库 | 内置 2386 道离线题（408 四科 + 教资三科），答错自动进错题本；支持导入自定义题目 |
| 笔记 | 新建/编辑/删除，按考研/教资归属，本地保存 |
| 计划 | 添加/勾选/删除学习任务，进度条统计，含复习模板 |
| 我的 | 模考成绩记录、考试日期设置、每日刷题目标、数据清空 |

## 技术架构

- **前端**：纯 HTML/CSS/JS（`www/`），无框架、离线可用，数据存于 localStorage。
- **打包**：Capacitor 6 将 Web 应用装入原生 Android WebView，产出真正的 APK。
- **构建**：AGP 8.6.1 + Gradle 8.7 + JDK 17 + Android SDK 35。
- **数据**：`www/data/manifest.json` 为资料索引，`www/data/*.txt` 为文本，`www/data/video/*.mp4` 为内嵌视频。
- **题库**：`www/js/data.js`（`QUESTION_BANK` 等）+ `www/js/questions-github.js`（`GITHUB_QUESTION_BANK`，2386 题）。

## 重新构建

```powershell
# 依赖：Node 22、JDK 17、Gradle 8.7、Android SDK 35
$env:JAVA_HOME = 'D:\jdk-17'
$env:ANDROID_HOME = 'D:\teach-inter\android-sdk'
$env:ANDROID_SDK_ROOT = 'D:\teach-inter\android-sdk'
Set-Location 'D:\teach-inter'
npm install
node scripts/build.js   # 内部执行 cap copy + gradle assembleRelease
```

> 说明：本仓库**不含**签名密钥 `android/app/yanshi-release.jks`、SDK、已构建 APK、以及 2.1 GB 的内嵌视频。
> 自行构建前请：① 放置你自己的 release 签名密钥（并在 `android/app/build.gradle` 中改 `storeFile`）；
> ② 如需视频，用 `scripts/compress_videos_parallel.py`（依赖 ffmpeg）从原始视频生成到 `www/data/video/`，
> 再执行 `python scripts/build_data_bundle.py` 重建 `www/js/resources.js`。

## 目录结构

```
.
├── www\                    # Web 前端源码（主体）
│   ├── index.html
│   ├── css\style.css
│   ├── js\                 # data / store / app / questions-github / resources
│   └── data\               # manifest.json + 文本资料（视频被 .gitignore 排除）
├── android\                # Capacitor 生成的 Android 工程（源码/配置）
├── scripts\                # 数据抓取、去重、压缩、构建脚本
├── capacitor.config.json
└── package.json
```

## 后续可扩展

- 继续补充 408 历年真题与更多解析。
- 增加简答题文字作答与批改。
- 增加番茄钟、错题重练、学习统计图表。
- 上架应用商店前需更换正式签名密钥并做隐私合规。
