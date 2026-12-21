# -*- coding: utf-8 -*-
"""视频压缩完成后：验证 → 重建resources.js → 输出构建说明。"""
import json, os, sys

ROOT = r"D:\teach-inter"
VIDEO_DIR = os.path.join(ROOT, "www", "data", "video")
MANIFEST = os.path.join(ROOT, "www", "data", "manifest.json")

def main():
    man = json.load(open(MANIFEST, encoding="utf-8"))
    vids = [r for r in man if r.get("type") == "video"]
    missing = [r["id"] for r in vids if not os.path.exists(os.path.join(VIDEO_DIR, r["id"] + ".mp4"))]
    if missing:
        print("缺失视频:", missing)
        sys.exit(1)
    total = sum(os.path.getsize(os.path.join(VIDEO_DIR, r["id"] + ".mp4")) for r in vids)
    print("视频验证通过: %d 个, 总计 %.1f MB" % (len(vids), total/1048576))
    print("下一步: python scripts/build_data_bundle.py 然后 npm run build:apk")

if __name__ == "__main__":
    main()
