# -*- coding: utf-8 -*-
"""并行批量压缩视频：720p源 -> 480p H.264 高压缩，全部嵌入APP。4路并行。"""
import json, os, subprocess, time
from concurrent.futures import ThreadPoolExecutor, as_completed

FFMPEG = r"D:\teach-inter\tooldownloads\ffmpeg.exe"
ROOT = r"C:\Users\LENOVO\Desktop\sql\11.2025下fb 科三信息"
OUT_DIR = r"D:\teach-inter\www\data\video"
MANIFEST = r"D:\teach-inter\www\data\manifest.json"
VF = "scale=-2:480,fps=15"
WORKERS = 4

def compress_one(r, idx, total):
    src = os.path.join(ROOT, r["rel"])
    out = os.path.join(OUT_DIR, r["id"] + ".mp4")
    if not os.path.exists(src):
        return r["id"], "缺失", 0
    if os.path.exists(out) and os.path.getsize(out) > 100000:
        return r["id"], "跳过", os.path.getsize(out)/1048576
    cmd = [FFMPEG, "-hide_banner", "-loglevel", "error", "-y", "-i", src,
           "-vf", VF, "-c:v", "libx264", "-preset", "veryfast", "-crf", "29",
           "-c:a", "aac", "-b:a", "64k", "-movflags", "+faststart", out]
    sw = time.time()
    p = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE)
    if p.returncode == 0 and os.path.exists(out):
        return r["id"], "完成", os.path.getsize(out)/1048576, time.time()-sw
    return r["id"], "失败:"+p.stderr.decode("utf-8","ignore")[-200:], 0

def main():
    os.makedirs(OUT_DIR, exist_ok=True)
    man = json.load(open(MANIFEST, encoding="utf-8"))
    vids = [r for r in man if r.get("type") == "video"]
    t0 = time.time()
    results = []
    with ThreadPoolExecutor(max_workers=WORKERS) as ex:
        futs = {ex.submit(compress_one, r, i, len(vids)): r for i, r in enumerate(vids, 1)}
        for f in as_completed(futs):
            res = f.result()
            results.append(res)
            print("[%d/%d] %s %s" % (len(results), len(vids), res[0], res[1]), flush=True)
    ok = sum(1 for r in results if r[1] in ("完成","跳过"))
    total_mb = sum(r[2] for r in results if len(r) > 2)
    print("全部结束: 成功%d/%d, 总计%.1fMB, 耗时%.1f分钟" % (ok, len(vids), total_mb, (time.time()-t0)/60), flush=True)

if __name__ == "__main__":
    main()
