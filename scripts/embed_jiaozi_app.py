# -*- coding: utf-8 -*-
"""合并 jiaozi-app 科三真题(15题)到题库, 知识点/速记卡/真题答案嵌入资料库。"""
import json, os, re, sys

def show(s):
    sys.stdout.buffer.write((s + '\n').encode('utf-8', 'replace'))

BASE = r'D:\teach-inter'
DATA = json.load(open(os.path.join(BASE, r'github_resources\jiaozi-app-data.json'), encoding='utf-8'))
QOUT = os.path.join(BASE, r'www\js\questions-github.js')
MANIFEST = os.path.join(BASE, r'www\data\manifest.json')
TXTDIR = os.path.join(BASE, r'www\data')

def norm(s):
    s = re.sub(r'[\s\u3000]+', '', str(s))
    return re.sub(r'[（）()【】\[\]“”"\'，,。．\.、；;：:？?！!]', '', s).lower()

bank = json.loads(open(QOUT, encoding='utf-8').read().split('=', 1)[1].strip().rstrip(';'))
seen = {norm(q['q']) for q in bank}
added = dup = 0
for q in DATA['questions']:
    stem = re.sub(r'\s+', ' ', q['stem']).strip()
    if norm(stem) in seen:
        dup += 1
        continue
    seen.add(norm(stem))
    ans = q['answer']
    ans = [int(x) for x in ans] if isinstance(ans, list) else [int(ans)]
    bank.append({
        'id': 'ghjz3-' + q['id'],
        'exam': 'jiaozi',
        'subject': '计算机学科知识',
        'type': 'multiple' if len(ans) > 1 else 'single',
        'q': stem,
        'options': [re.sub(r'\s+', ' ', o).strip() for o in q['options']],
        'answer': ans,
        'explain': re.sub(r'\s+', ' ', q.get('explain', '')).strip(),
    })
    added += 1
with open(QOUT, 'w', encoding='utf-8') as f:
    f.write('/* GitHub 开源题库：408 真题(lij768423-svg/408-quiz) + 教资真题(yx1-1/jiaozi, 泡泡刷题, 科三历年真题) */\n')
    f.write('window.GITHUB_QUESTION_BANK = ')
    json.dump(bank, f, ensure_ascii=False, separators=(',', ':'))
    f.write(';\n')
show('科三真题新增 %d, 去重 %d, 题库共 %d' % (added, dup, len(bank)))

# 知识点 + 速记卡 → 资料库文档
manifest = json.load(open(MANIFEST, encoding='utf-8'))
existing = {x['id'] for x in manifest}
knowledge = ['# 教资科三 · 核心知识点速记\n']
for mod in DATA['modules']:
    knowledge.append('\n## ' + mod['title'] + '\n')
    knowledge.append(mod.get('desc', '') + '\n')
    for p in mod.get('points', []):
        knowledge.append('- ' + p + '\n')
    for f in mod.get('formula', []):
        knowledge.append('- 公式：' + f + '\n')
knowledge.append('\n## 高频速记卡\n')
for q, a in DATA['flashcards']:
    knowledge.append('\n**Q：' + q + '**\n\nA：' + a + '\n')

# 真题答案索引
knowledge.append('\n## 历年真题答案索引\n')
for p in DATA['papers']:
    knowledge.append('- %s：%s %s\n' % (p['title'], p.get('key', ''), p.get('warn', '')))

text = ''.join(knowledge)
rid = 'ghjz3-knowledge'
if rid not in existing:
    with open(os.path.join(TXTDIR, rid + '.txt'), 'w', encoding='utf-8') as f:
        f.write(text)
    manifest.append({
        'id': rid,
        'src': 'GitHub/jiaozi-app(科三)',
        'rel': '教资科三/核心知识点与速记卡',
        'name': '教资科三·核心知识点与真题答案',
        'subject': '计算机学科知识',
        'category': '背诵总结',
        'bytes': len(text.encode('utf-8')),
        'pages': len(DATA['modules']),
        'chars': len(text),
        'scanned': False,
        'textFile': rid + '.txt',
        'type': 'md',
        'ext': 'md',
    })
    show('嵌入科三知识点 %d 字' % len(text))
with open(MANIFEST, 'w', encoding='utf-8') as f:
    json.dump(manifest, f, ensure_ascii=False, separators=(',', ':'))
show('manifest 共 %d 项' % len(manifest))
