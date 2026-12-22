# 研师工作台 2.0（考研 408 · 教资计算机）

一个可离线使用的 Android 备考工作台，包含刷题、资料阅读（内嵌视频）、笔记、学习计划、番茄钟/模考计时、学习打卡、模考成绩与考试倒计时。题库覆盖**考研 408（计算机学科专业基础）**与**教资（计算机学科方向）**。

## 功能

| 模块 | 说明 |
|------|------|
| 首页 | 考试倒计时、今日刷题与连续打卡、快捷入口、近 7 日打卡热力图、待办任务，一键切换考研 408 / 教资计算机 |
| 资料 | 内置 320 条资料（PDF 文本 285 + 视频 29 + 知识手册 6），支持全文搜索、离线阅读；**视频支持 0.75×~3× 倍速、±15 秒快进快退、自动续播与进度记忆、标记看完** |
| 题库 | 内置 2845 道离线题（408 四科 + 教资三科），支持题干/解析搜索、错题本、收藏、断点续练、自定义题目导入 |
| 笔记 | 新建/编辑/删除，按考研/教资归属，可一键把资料全文存为笔记 |
| 计划 | 添加/勾选/删除学习任务，进度条统计，含复习模板 |
| 工具 | 番茄钟（可调时长、自动记录专注番茄数）、模考计时器（180/120/45 分钟）、近 14 日学习统计 |
| 我的 | 模考成绩记录、考试日期设置、每日目标、浅色/深色主题、数据导出/恢复备份、清空数据 |

## 技术架构

- **前端**：纯 HTML/CSS/JS（`www/`），无框架、离线可用，数据存于 localStorage。
- **打包**：Capacitor 6 将 Web 应用装入原生 Android WebView，产出真正的 APK。
- **构建**：AGP 8.6.1 + Gradle 8.7 + JDK 17 + Android SDK 35。
- **数据**：`www/data/manifest.json` 为资料索引，`www/data/*.txt` 为文本，`www/data/video/*.mp4` 为内嵌视频。
- **题库**：`www/js/data.js`（`QUESTION_BANK` 等）+ `www/js/questions-github.js`（`GITHUB_QUESTION_BANK`）。
- **签名**：`android/app/build.gradle` 读取 `android/keystore.properties`（已 gitignore），不在仓库中硬编码任何密码。

## 重新构建

```powershell
# 依赖：Node 22、JDK 17、Gradle 8.7、Android SDK 35
$env:JAVA_HOME = 'D:\jdk-17'
Set-Location 'D:\teach-inter'
npm install
node scripts/build.js   # 内部执行 cap copy + gradle assembleRelease，并复制 APK 到项目根目录
```

> 说明：本仓库**不含**签名密钥 `android/app/yanshi-release.jks`、`android/keystore.properties`、SDK、已构建 APK、以及 2.1 GB 的内嵌视频。
> 自行构建前请：① 生成自己的 release 密钥（`keytool -genkeypair ...`）并新建 `android/keystore.properties`（格式见 `android/app/build.gradle`）；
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
- 视频资源包分离为「小 APK + 首次下载」以降低安装体积。
- 上架应用商店前需做隐私合规与图标/启动图整套适配。
