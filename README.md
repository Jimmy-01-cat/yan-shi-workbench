# 研师工作台 3.0（考研 408 · 教资计算机）

可离线使用的 Android 备考工作台，包含刷题、资料阅读、间隔重复、背诵卡片、整卷模考、全站搜索、视频学习、学习计划、番茄钟与学习统计。题库覆盖**考研 408（计算机学科专业基础）**与**教资（计算机学科方向）**。

## 双版本分发

| 版本 | 文件 | 体积 | 特点 |
|------|------|------|------|
| **轻量版（推荐）** | `研师工作台-轻量版.apk` | ~14 MB | 全部题库 + 320 份资料 + 全部功能；**不含 29 节视频**，可在 App 内「视频按需获取」中①从手机文件导入（零流量）、②填写视频服务器地址逐节点播/缓存（低网络要求） |
| **全量版** | `研师工作台.apk` | ~2.16 GB | 内含 29 节压缩视频（2.1 GB），装好即完全离线，无需任何网络 |

两个版本共用同一套代码与数据，App 会自动识别当前版本（我的页脚 / 首页视频入口有标注）。

## 功能

| 模块 | 说明 |
|------|------|
| 首页 | 考试倒计时、今日刷题与连续打卡、复习待办、快捷入口、近 7 日打卡热力图、待办任务，一键切换考研 408 / 教资计算机 |
| 资料 | 内置 320 条资料（PDF 285 + 视频 29 + 知识手册 6），全文搜索、离线阅读；视频支持 0.75×~3× 倍速、±15 秒、自动续播、**时间戳笔记**、看完推荐练习 |
| 题库 | 2845 道离线题（408 四科 + 教资三科），支持年份/真题类型/掌握度筛选、**整卷模考**（倒计时 + 答题卡 + 评分 + 成绩记录）、错题本、收藏、自定义导入 |
| 复习 | **SM-2 间隔重复**（认识/模糊/忘记自评与排期）、**背诵卡片**（6 份 408 背诵手册 + 教资考点转自测卡，遮住答案自评） |
| 搜索 | 顶部全站统一搜索：资料名 + 正文 + 题干 + 笔记 + 任务，分类展示与关键词高亮 |
| 视频按需获取 | 配置视频服务器地址（局域网 / NAS / 网盘直链）逐节点播或离线缓存；也可直接从手机文件导入视频，完全不耗流量 |
| 计划 / 工具 | 学习任务打卡、番茄钟（可关联任务）、模考计时器、近 14 日学习统计 |
| 我的 | 模考成绩记录、考试日期、每日目标、浅色/深色主题、数据导出/恢复备份、清空数据 |

## 技术架构

- **前端**：纯 HTML/CSS/JS（`www/`），无框架、离线可用；用户数据存 localStorage，视频缓存存 IndexedDB。
- **打包**：Capacitor 6 → 原生 Android WebView → 签名 APK。
- **构建**：AGP 8.6.1 + Gradle 8.7 + JDK 17 + Android SDK 35。
- **数据**：`www/data/manifest.json` 为资料索引，`www/data/*.txt` 为文本；`www/js/data.js`、`www/js/questions-github.js` 为题库，`www/js/resources.js` / `www/js/text-chunks.json` 为资料全文（异步按需加载，首屏秒开）。
- **双版本**：`www-lite/` 为去除 `data/video` 的轻量前端；`scripts/build-lite.js` 与 `scripts/build.js` 分别构建两个 APK。
- **签名**：`android/app/build.gradle` 读取 `android/keystore.properties`（已 gitignore），仓库中无密钥。

## 重新构建

```powershell
# 依赖：Node 22、JDK 17、Gradle 8.7、Android SDK 35
$env:JAVA_HOME = 'D:\jdk-17'
Set-Location 'D:\teach-inter'
npm install
node scripts/build-lite.js   # 轻量版 → 研师工作台-轻量版.apk
node scripts/build.js        # 全量版 → 研师工作台.apk
```

> 本仓库**不含**签名密钥、SDK、已构建 APK、以及 2.1 GB 视频。
> 自行构建：① 生成自己的 release 密钥并配置 `android/keystore.properties`（格式见 `android/app/build.gradle`）；② 全量版视频可按 `scripts/compress_videos_parallel.py` 从原始视频生成到 `www/data/video/`，再跑 `python scripts/build_data_bundle.py` 重建资源包；③ 轻量版可直接构建。

## 目录结构

```
.
├── www\          # 前端源码（含全量版数据索引）
├── www-lite\     # 轻量版前端（结构与 www 相同，不含 data/video）
├── android\      # Capacitor Android 工程
├── scripts\      # 数据抓取、去重、压缩、构建脚本
├── capacitor.config.json
└── package.json
```

## 后续可扩展

- 继续补充 408 历年真题与教资主观题。
- 视频资源分包（按科目下载）与 WebDAV/局域网备份。
- 上架应用商店前需做隐私合规与图标/启动图整套适配。
