import os, json, time, re
import pymupdf

DATA = r'D:\teach-inter\www\data'
TESS = r'D:\teach-inter\tooldownloads'
manifest = json.load(open(os.path.join(DATA, 'manifest.json'), encoding='utf-8'))

# Priority: 信息技术 subject scanned PDFs (user's major), then 真题 for all subjects (bounded)
targets = [r for r in manifest if r.get('type') != 'video' and r.get('chars', 0) < 1500 and r.get('subject') == '信息技术']
print('OCR priority targets:', len(targets), 'pages:', sum(r.get('pages',0) for r in targets), flush=True)

def clean(t):
    t = t.replace('\r', '')
    t = re.sub(r'[ \t]+', ' ', t)
    t = re.sub(r'\n{3,}', '\n\n', t)
    return t.strip()

t0 = time.time()
done = 0
for r in targets:
    out = os.path.join(DATA, r['id'] + '.ocr.txt')
    if os.path.exists(out) and os.path.getsize(out) > 200:
        continue
    root = r'C:\Users\LENOVO\Desktop\sql\11.2025下fb 科三信息' if r['src'] in os.path.basename(r'C:\Users\LENOVO\Desktop\sql\11.2025下fb 科三信息') else r'C:\Users\LENOVO\Desktop\sql\【西米学府】最新科三知识点汇编+思维导图-高中'
    path = os.path.join(root, r['rel'].replace('/', os.sep))
    if not os.path.exists(path):
        print('MISSING', path, flush=True)
        continue
    try:
        d = pymupdf.open(path)
        chunks = []
        # cap per document to keep runtime bounded
        for i in range(min(len(d), 60)):
            pg = d[i]
            try:
                tp = pg.get_textpage_ocr(language='chi_sim+eng', dpi=130, full=True, tessdata=TESS)
                chunks.append(clean(pg.get_text(textpage=tp)))
            except Exception as e:
                chunks.append(clean(pg.get_text()))
        d.close()
        txt = '\n\n'.join(chunks)
        with open(out, 'w', encoding='utf-8') as f:
            f.write('# ' + r['name'] + '（OCR 识别，可能有误差）\n\n' + txt)
        done += 1
        print(f"OCR {r['id']} {r['name'][:30]} pages={min(r.get('pages',0),60)} chars={len(txt)} elapsed={int(time.time()-t0)}s", flush=True)
    except Exception as e:
        print('ERR', r['id'], str(e)[:150], flush=True)

print('OCR DONE documents:', done, 'seconds:', int(time.time()-t0), flush=True)
