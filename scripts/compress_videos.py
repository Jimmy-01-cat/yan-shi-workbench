# -*- coding: utf-8 -*-
"""批量压缩视频：720p源 -> 480p H.264 高压缩，全部嵌入APP。"""
import json, os, subprocess, sys, time

FFMPEG = r"D:\teach-inter\tooldownloads\ffmpeg.exe"
ROOT = r"C:\Users\LENOVO\Desktop\sql\11.2025下fb 科三信息"
OUT_DIR = r"D:\teach-inter\www\data\video"
MANIFEST = r"D:\teach-inter\www\data\manifest.json"

# 压缩参数：480p / 15fps / CRF29 / AAC 64k；平衡清晰度与体积
VF = "scale=-2:480,fps=15"

def main():
    os.makedirs(OUT_DIR, exist_ok=True)
    man = json.load(open(MANIFEST, encoding="utf-8"))
    vids = [r for r in man if r.get("type") == "video"]
    done, fail = 0, 0
    t0 = time.time()
    for i, r in enumerate(vids, 1):
        src = os.path.join(ROOT, r["rel"])
        out = os.path.join(OUT_DIR, r["id"] + ".mp4")
        if not os.path.exists(src):
            print("[%d/%d] 缺失 %s %s" % (i, len(vids), r["id"], r["rel"]), flush=True)
            fail += 1
            continue
        if os.path.exists(out) and os.path.getsize(out) > 100000:
            print("[%d/%d] 跳过(已存在) %s" % (i, len(vids), r["id"]), flush=True)
            done += 1
            continue
        cmd = [FFMPEG, "-hide_banner", "-loglevel", "error", "-y", "-i", src,
               "-vf", VF, "-c:v", "libx264", "-preset", "veryfast", "-crf", "29",
               "-c:a", "aac", "-b:a", "64k", "-movflags", "+faststart", out]
        sw = time.time()
        print("[%d/%d] 开始 %s -> %s" % (i, len(vids), r["id"], r["name"]), flush=True)
        p = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE)
        if p.returncode == 0 and os.path.exists(out):
            mb = os.path.getsize(out) / 1048576
            print("[%d/%d] 完成 %s: %.1fMB, 耗时%.0fs" % (i, len(vids), r["id"], mb, time.time()-sw), flush=True)
            done += 1
        else:
            print("[%d/%d] 失败 %s: %s" % (i, len(vids), r["id"], p.stderr.decode("utf-8", "ignore")[-300:]), flush=True)
            fail += 1
    print("全部结束: 成功%d 失败%d 总耗时%.1f分钟" % (done, fail, (time.time()-t0)/60), flush=True)

if __name__ == "__main__":
    main()
