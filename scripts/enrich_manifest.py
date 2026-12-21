import os, json, re
DATA = r'D:\teach-inter\www\data'
p = os.path.join(DATA, 'manifest.json')
m = json.load(open(p, encoding='utf-8'))

def infer_type(r):
    name = (r.get('name') or '') + (r.get('rel') or '')
    # videos are .mp4 files
    if name.lower().endswith('.mp4'):
        return 'video'
    return 'pdf'

def infer_ext(r):
    for e in ('.mp4', '.pdf'):
        if (r.get('rel') or '').lower().endswith(e):
            return e[1:]
    return 'pdf'

for r in m:
    r['type'] = infer_type(r)
    r['ext'] = infer_ext(r)
    # group 科三信息 into a sensible subject based on path
    if r.get('src') == '11.2025下fb 科三信息':
        rel = r.get('rel', '')
        if '信息技术' in rel:
            r['subject'] = '信息技术'
        elif '考情' in rel:
            r['subject'] = '考情介绍'
        else:
            r['subject'] = '科三培训'
json.dump(m, open(p, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
print('enriched', len(m), 'entries')
