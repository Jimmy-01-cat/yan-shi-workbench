# 研师工作台 3.1（考研 408 · 教资计算机）

Android 备考工作台：刷题、资料阅读、间隔重复、背诵卡片、整卷模考、全站搜索、视频课程、学习计划、番茄钟与学习统计。题库覆盖 **考研 408（计算机学科专业基础）** 与 **教资（计算机学科方向）**。

## 版本与安装

- **单个 APK**：`研师工作台.apk`（约 15 MB），不再内嵌视频；题库、资料、文本等全部离线可用。
- **视频在线播放**：29 节课程托管在 GitHub Release（`video-pack-v1`），App 自带默认在线源，**联网即可直接播放**，支持 0.75×~3× 倍速、±15 秒、自动续播、时间戳笔记、看完推荐练习；看过的视频可下载到本机 IndexedDB 离线重温（本地缓存优先）。
- 可在「视频课程」中填写自己的视频地址（网盘直链 / 局域网 / NAS，指向放有 mp4 的目录）加速，清空后保存恢复默认源。

## 功能

| 模块 | 说明 |
|------|------|
| 首页 | 考试倒计时、今日刷题与连续打卡、复习待办、快捷入口、近 7 日打卡热力图、待办任务，一键切换考研 408 / 教资计算机 |
| 资料 | 内置 320 条资料（PDF 285 + 视频 29 + 知识手册 6），全文搜索、离线阅读 |
| 视频课程 | 29 节在线课程，边下边播；支持缓存离线、0.75×~3× 倍速、±15 秒、自动续播、时间戳笔记；也可从手机导入视频 |
| 题库 | 2845 道题（408 四科 + 教资三科），支持年份/真题类型/掌握度筛选、**整卷模考**（倒计时 + 答题卡 + 评分 + 成绩记录）、错题本、收藏、自定义导入 |
| 复习 | **SM-2 间隔重复**、**背诵卡片**（6 份 408 背诵手册 + 教资考点自测卡） |
| 搜索 | 顶部全站统一搜索：资料名 + 正文 + 题干 + 笔记 + 任务 |
| 计划 / 工具 | 学习任务打卡、番茄钟（可关联任务）、模考计时器、近 14 日学习统计 |
| 我的 | 模考成绩记录、考试日期、每日目标、浅色/深色主题、数据导出/恢复备份、清空数据 |

## 技术架构

- **前端**：纯 HTML/CSS/JS（`www/`），无框架；用户数据存 localStorage，视频缓存存 IndexedDB。
- **打包**：Capacitor 6 → 原生 Android WebView → 签名 APK。
- **构建**：AGP 8.6.1 + Gradle 8.7 + JDK 17 + Android SDK 35。
- **数据**：`www/data/manifest.json` 为资料索引；`www/js/data.js`、`www/js/questions-github.js` 为题库；`www/js/resources.js` / `www/js/text-chunks.json` 为资料全文（异步按需加载，首屏秒开）。
- **视频**：`www/js/video-store.js` 定义默认在线源 `DEFAULT_BASE` 与 IndexedDB 缓存；`www/js/app.js` 的 `resolveVideo` 优先本地缓存，否则在线播放。
- **签名**：`android/app/build.gradle` 读取 `android/keystore.properties`（已 gitignore），仓库中无密钥。

## 重新构建

```powershell
# 依赖：Node 22、JDK 17、Gradle 8.7、Android SDK 35
$env:JAVA_HOME = 'D:\jdk-17'
Set-Location 'D:\teach-inter'
npm install
node scripts/build.js        # → 研师工作台.apk（小体积，视频在线）
```

> 本仓库**不含**签名密钥、SDK、已构建 APK、以及 2.1 GB 视频文件。
> 视频源：29 节压缩视频已上传至 GitHub Release `video-pack-v1`（约 2.1 GB）；如需自建，可按 `scripts/compress_videos_parallel.py` 生成到 `www/data/video/`，再跑 `python scripts/build_data_bundle.py` 重建资源包。

## 目录结构

```
.
├── www/          # 前端源码（不含视频文件，视频走在线源）
├── android/      # Capacitor Android 工程
├── scripts/      # 数据抓取、去重、压缩、上传、构建脚本
├── video-pack/   # 本地视频压缩产物（gitignore，不随仓库分发）
├── capacitor.config.json
└── package.json
```

## 后续可扩展

- 视频直播源可换成自建 CDN/对象存储以进一步提速。
- 继续补充 408 历年真题与教资主观题。
- WebDAV/局域网备份。
- 上架应用商店前需做隐私合规与图标/启动图整套适配。
