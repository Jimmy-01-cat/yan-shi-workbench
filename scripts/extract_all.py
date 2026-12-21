import os, sys, json, re, time
import pymupdf

ROOT2 = r"C:\Users\LENOVO\Desktop\sql\【西米学府】最新科三知识点汇编+思维导图-高中"
ROOT1 = r"C:\Users\LENOVO\Desktop\sql\11.2025下fb 科三信息"
OUT_DIR = r"D:\teach-inter\www\data"
os.makedirs(OUT_DIR, exist_ok=True)

def clean(t):
    t = t.replace('\r', '')
    t = re.sub(r'[ \t]+', ' ', t)
    t = re.sub(r'\n{3,}', '\n\n', t)
    return t.strip()

def subject_of(rel):
    parts = rel.replace('\\', '/').split('/')
    for p in parts:
        m = re.match(r'^\d+\.(.+)$', p)
        if m:
            return m.group(1)
    return '其他'

def category_of(rel):
    parts = rel.replace('\\', '/').split('/')
    for p in parts:
        m = re.match(r'^\d+\.(.+)$', p)
        if m and any(k in m.group(1) for k in ['大纲', '真题', '思维导图', '考点', '模拟', '讲义', '考情', '理论', '主观']):
            return m.group(1)
    return '其他'

manifest = []
total_text_chars = 0
t0 = time.time()
pdfs = []
for root in (ROOT1, ROOT2):
    for dp, _, fns in os.walk(root):
        for fn in fns:
            if fn.lower().endswith('.pdf') and not fn.endswith('.qkdownloading'):
                pdfs.append(os.path.join(dp, fn))

print('PDF count:', len(pdfs))

for i, path in enumerate(pdfs):
    base = os.path.basename(ROOT1) if path.startswith(ROOT1) else os.path.basename(ROOT2)
    rel = os.path.relpath(path, ROOT1 if path.startswith(ROOT1) else ROOT2)
    rec = {'id': f'pdf{i:03d}', 'src': base, 'rel': rel.replace('\\','/'),
           'name': os.path.splitext(os.path.basename(path))[0],
           'subject': subject_of(rel), 'category': category_of(rel),
           'bytes': os.path.getsize(path)}
    try:
        d = pymupdf.open(path)
        rec['pages'] = len(d)
        texts = []
        for pg in d:
            texts.append(clean(pg.get_text()))
        d.close()
        txt = '\n\n'.join(texts)
        rec['chars'] = len(txt)
        rec['scanned'] = rec['chars'] < 100 * max(1, rec['pages'])
        if txt:
            fp = os.path.join(OUT_DIR, rec['id'] + '.txt')
            with open(fp, 'w', encoding='utf-8') as f:
                f.write(f"# {rec['name']}\n来源: {rec['src']} / {rec['rel']}\n\n" + txt)
            rec['textFile'] = rec['id'] + '.txt'
        total_text_chars += rec['chars']
    except Exception as e:
        rec['error'] = str(e)[:200]
        rec['pages'] = 0; rec['chars'] = 0; rec['scanned'] = True
    manifest.append(rec)
    if (i + 1) % 25 == 0:
        print(f'{i+1}/{len(pdfs)} chars={total_text_chars} elapsed={int(time.time()-t0)}s', flush=True)

# Videos
for root, tag in ((ROOT1, 'fb'),):
    for dp, _, fns in os.walk(root):
        for fn in fns:
            if fn.lower().endswith('.mp4'):
                p = os.path.join(dp, fn)
                rel = os.path.relpath(p, root).replace('\\','/')
                manifest.append({'id': 'vid' + str(len(manifest)), 'src': os.path.basename(root),
                                 'rel': rel, 'name': os.path.splitext(fn)[0],
                                 'subject': subject_of(rel), 'category': category_of(rel),
                                 'bytes': os.path.getsize(p), 'type': 'video'})

with open(os.path.join(OUT_DIR, 'manifest.json'), 'w', encoding='utf-8') as f:
    json.dump(manifest, f, ensure_ascii=False, separators=(',', ':'))

print('DONE', len(manifest), 'items, text chars:', total_text_chars, 'seconds:', int(time.time()-t0))
scanned = [r for r in manifest if r.get('scanned')]
print('scanned/image PDFs:', len(scanned), 'their GB:', round(sum(r['bytes'] for r in scanned)/2**30, 2))
print('text bytes total MB:', round(sum(os.path.getsize(os.path.join(OUT_DIR, r['textFile'])) for r in manifest if r.get('textFile'))/2**20, 2))
