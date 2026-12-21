# -*- coding: utf-8 -*-
"""泡泡刷题中学题库 → 研师工作台题库格式，去重后并入 questions-github.js。"""
import json, re, os, sys
from collections import Counter

def show(s):
    sys.stdout.buffer.write((s + '\n').encode('utf-8', 'replace'))

BASE = r'D:\teach-inter'
OUT = os.path.join(BASE, r'www\js\questions-github.js')

def norm(s):
    """归一化题干用于去重: 去空白与常见标点。"""
    s = re.sub(r'[\s\u3000]+', '', str(s))
    s = re.sub(r'[（）()【】\[\]“”"\'，,。．\.、；;：:？?！!]', '', s)
    return s.lower()

# 读取现有题库
raw = open(OUT, encoding='utf-8').read()
bank = json.loads(raw.split('=', 1)[1].strip().rstrip(';'))
show('原题库 %d 题' % len(bank))
seen = {norm(q['q']) for q in bank}
dup = 0
added = 0

SOURCES = [
    ('github_resources/paopao-jyzn.js', '教育知识与能力'),
    ('github_resources/paopao-zhsz.js', '综合素质'),
]
for path, subject in SOURCES:
    s = open(os.path.join(BASE, path), encoding='utf-8').read()
    m = re.search(r'window\.QUIZ_DATA\["([^"]+)"\]\s*=\s*(\{.*\});', s, re.S)
    d = json.loads(m.group(2))
    for q in d['questions']:
        stem = re.sub(r'\s+', ' ', q['question']).strip()
        key = norm(stem)
        if key in seen:
            dup += 1
            continue
        seen.add(key)
        ans = q['answer']
        ans = [int(x) for x in ans] if isinstance(ans, list) else [int(ans)]
        opts = [re.sub(r'\s+', ' ', o).strip() for o in q['options']]
        bank.append({
            'id': 'ghpp-' + subject + '-' + str(q['id']),
            'exam': 'jiaozi',
            'subject': subject,
            'type': 'multiple' if len(ans) > 1 else 'single',
            'q': stem,
            'options': opts,
            'answer': ans,
            'explain': re.sub(r'\s+', ' ', q.get('explanation', '')).strip(),
        })
        added += 1
    show('%s 导入完成' % path)

with open(OUT, 'w', encoding='utf-8') as f:
    f.write('/* GitHub 开源题库：408 真题(lij768423-svg/408-quiz) + 教资真题(yx1-1/jiaozi, 泡泡刷题) */\n')
    f.write('window.GITHUB_QUESTION_BANK = ')
    json.dump(bank, f, ensure_ascii=False, separators=(',', ':'))
    f.write(';\n')

show('新增 %d 题, 去重跳过 %d 题, 总计 %d 题' % (added, dup, len(bank)))
show('分布: %s' % dict(Counter((x['exam'], x['subject']) for x in bank)))
show('输出大小 %.2f MB' % (os.path.getsize(OUT) / 1048576))
