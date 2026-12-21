import os, hashlib, json, sys

roots = [
    r"C:\Users\LENOVO\Desktop\sql\11.2025下fb 科三信息",
    r"C:\Users\LENOVO\Desktop\sql\【西米学府】最新科三知识点汇编+思维导图-高中",
]

def sha(path, block=1 << 20):
    h = hashlib.sha256()
    with open(path, "rb") as f:
        while True:
            b = f.read(block)
            if not b:
                break
            h.update(b)
    return h.hexdigest()

files = []
for root in roots:
    for dp, _, fns in os.walk(root):
        for fn in fns:
            p = os.path.join(dp, fn)
            try:
                files.append({"path": p, "size": os.path.getsize(p)})
            except OSError:
                pass

print("total files:", len(files), "total GB:", round(sum(f["size"] for f in files) / 2**30, 2))

# Hash only same-size groups (fast)
from collections import defaultdict
by_size = defaultdict(list)
for f in files:
    by_size[f["size"]].append(f)
dups = []
for size, group in by_size.items():
    if len(group) < 2 or size == 0:
        continue
    by_hash = defaultdict(list)
    for f in group:
        try:
            by_hash[sha(f["path"])].append(f["path"])
        except OSError:
            pass
    for h, paths in by_hash.items():
        if len(paths) > 1:
            dups.append({"size": size, "hash": h[:16], "paths": paths})

print("duplicate groups:", len(dups))
print("wasted GB:", round(sum(d["size"] * (len(d["paths"]) - 1) for d in dups) / 2**30, 3))
with open(r"D:\teach-inter\scripts\dedup_report.json", "w", encoding="utf-8") as out:
    json.dump({"files": files, "duplicates": dups}, out, ensure_ascii=False, indent=1)
for d in dups:
    print("DUPLICATE", round(d["size"] / 2**20, 1), "MB", d["paths"])
