import os, json, base64, gzip

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.path.join(ROOT, 'www', 'data')
OUT = os.path.join(ROOT, 'www', 'js', 'resources.js')
manifest = json.load(open(os.path.join(DATA, 'manifest.json'), encoding='utf-8'))

texts = {}
for r in manifest:
    if r.get('type') == 'video':
        continue
    rid = r['id']
    # prefer OCR text when present (scanned docs), otherwise extracted text
    ocr = os.path.join(DATA, rid + '.ocr.txt')
    src = ocr if (os.path.exists(ocr) and os.path.getsize(ocr) > 500) else os.path.join(DATA, rid + '.txt')
    if not os.path.exists(src) or os.path.getsize(src) < 20:
        continue
    raw = open(src, 'rb').read()
    texts[rid] = base64.b64encode(gzip.compress(raw, compresslevel=9)).decode('ascii')

lines = []
lines.append('window.RESOURCE_MANIFEST=' + json.dumps(manifest, ensure_ascii=False, separators=(',', ':')) + ';')
lines.append('window.RESOURCE_TEXTS=' + json.dumps(texts, ensure_ascii=False, separators=(',', ':')) + ';')
with open(OUT, 'w', encoding='utf-8') as f:
    f.write('\n'.join(lines))

print('resources.js size:', round(os.path.getsize(OUT)/1024), 'KB; docs with text:', len(texts))
