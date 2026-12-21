import os, json, time, re, sys
import pymupdf

ROOT1 = r"C:\Users\LENOVO\Desktop\sql\11.2025下fb 科三信息"
ROOT2 = r"C:\Users\LENOVO\Desktop\sql\【西米学府】最新科三知识点汇编+思维导图-高中"
OUT_DIR = r"D:\teach-inter\www\data"
MANIFEST = os.path.join(OUT_DIR, 'manifest.json')
TESSDATA = r"D:\teach-inter\tooldownloads"

manifest = json.load(open(MANIFEST, encoding='utf-8'))
targets = [r for r in manifest if r.get('type') != 'video' and r.get('chars', 0) < 1500]
print('OCR targets:', len(targets), 'pages:', sum(r.get('pages',0) for r in targets), flush=True)

def clean(t):
    t = t.replace('\r', '')
    t = re.sub(r'[ \t]+', ' ', t)
    t = re.sub(r'\n{3,}', '\n\n', t)
    return t.strip()

t0 = time.time()
for i, rec in enumerate(targets):
    path = os.path.join(ROOT1 if rec['src'] == os.path.basename(ROOT1) else ROOT2, rec['rel'].replace('/', os.sep))
    try:
        d = pymupdf.open(path)
        texts = []
        for pg in d:
            pix = pg.get_pixmap(dpi=130, colorspace=pymupdf.csGRAY, alpha=False)
            try:
                data = pix.tobytes('png')
                txt = pymupdf.get_textpage_ocr(
                    language='chi_sim+eng', tessdata=TESSDATA, dpi=130, full=True,
                    page=d,filename=None) if False else None
            except Exception:
                txt = None
            # use page-level OCR API with pixmap
            try:
                tp = pymupdf.OCRPage  # not used; fallback below
            except Exception:
                pass
            del pix
        d.close()
    except Exception as e:
        print('ERR', rec['id'], str(e)[:100], flush=True)
    if i % 5 == 0:
        print(i, 'elapsed', int(time.time()-t0), flush=True)
