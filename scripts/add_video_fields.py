# -*- coding: utf-8 -*-
"""给视频条目加 videoFile/duration 标记，供APP内嵌播放。"""
import json, re, subprocess

MANIFEST = r"D:\teach-inter\www\data\manifest.json"
FFMPEG = r"D:\teach-inter\tooldownloads\ffmpeg.exe"
ROOT = r"C:\Users\LENOVO\Desktop\sql\11.2025下fb 科三信息"

man = json.load(open(MANIFEST, encoding="utf-8"))
for r in man:
    if r.get("type") != "video":
        continue
    r["videoFile"] = "video/" + r["id"] + ".mp4"
    # 从ffmpeg读时长
    import os
    src = os.path.join(ROOT, r["rel"])
    try:
        p = subprocess.run([FFMPEG, "-hide_banner", "-i", src], stdout=subprocess.PIPE, stderr=subprocess.PIPE)
        m = re.search(rb"Duration:\s*(\d+):(\d+):([\d.]+)", p.stderr)
        if m:
            sec = int(m.group(1))*3600 + int(m.group(2))*60 + float(m.group(3))
            r["duration"] = round(sec)
    except Exception as e:
        print("时长读取失败", r["id"], e)

json.dump(man, open(MANIFEST, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
print("已更新", sum(1 for r in man if r.get("type")=="video"), "个视频条目")
