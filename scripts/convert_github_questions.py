# -*- coding: utf-8 -*-
"""把 GitHub 上找到的两套题库转换为研师工作台 APP 的题库格式。
输出 www/js/questions-github.js -> window.GITHUB_QUESTION_BANK
"""
import json, re, os

BASE = r'D:\teach-inter'
OUT = os.path.join(BASE, r'www\js\questions-github.js')
bank = []

# ---------- 1) 408 题库（lij768423-svg/408-quiz, data.json, 2386 题） ----------
d = json.load(open(os.path.join(BASE, r'github_resources\408-data.json'), encoding='utf-8'))
for q in d['questions']:
    keys = sorted(q['options'].keys())
    opts = [q['options'][k] for k in keys]
    k2i = {k: i for i, k in enumerate(keys)}
    ans = sorted({k2i[a] for a in q['answer'] if a in k2i})
    if not ans:
        continue
    bank.append({
        'id': 'gh408-' + q['id'],
        'exam': 'kaoyan',
        'subject': q['book'],
        'type': 'multiple' if len(q['answer']) > 1 else 'single',
        'q': re.sub(r'\s+', ' ', q['question']).strip(),
        'options': opts,
        'answer': ans,
        'explain': re.sub(r'\s+', ' ', q['explanation']).strip(),
    })

# ---------- 2) 教资题库（yx1-1/jiaozi, general-questions.js, 50 题） ----------
s = open(os.path.join(BASE, r'github_resources\general-questions.js'), encoding='utf-8').read()
s = s.replace('window.generalQuestionBanks =', '', 1).strip().rstrip(';')
g = json.loads(s)
SUBJ = {'subject1': '综合素质', 'subject2': '教育知识与能力'}
for key, subject in SUBJ.items():
    for q in g.get(key, []):
        a = q['answer']
        ans = [int(x) for x in a] if isinstance(a, list) else [int(a)]
        stem = re.sub(r'[\u2000-\u206f\ue000-\uf8ff]', '', q['stem'])
        explain = re.sub(r'[\u2000-\u206f\ue000-\uf8ff]', '', q.get('explain', ''))
        bank.append({
            'id': 'ghjz-' + q['id'],
            'exam': 'jiaozi',
            'subject': subject,
            'type': 'multiple' if len(ans) > 1 else 'single',
            'q': re.sub(r'\s+', ' ', stem).strip(),
            'options': [re.sub(r'\s+', ' ', o).strip() for o in q['options']],
            'answer': ans,
            'explain': re.sub(r'\s+', ' ', explain).strip(),
        })

with open(OUT, 'w', encoding='utf-8') as f:
    f.write('/* GitHub 开源题库：408 真题(lij768423-svg/408-quiz) + 教资真题(yx1-1/jiaozi) */\n')
    f.write('window.GITHUB_QUESTION_BANK = ')
    json.dump(bank, f, ensure_ascii=False, separators=(',', ':'))
    f.write(';\n')

from collections import Counter
print('题目总数', len(bank))
print('分布', dict(Counter((x['exam'], x['subject']) for x in bank)))
print('输出大小 %.2f MB' % (os.path.getsize(OUT) / 1048576))
print('样例', json.dumps(bank[0], ensure_ascii=False)[:300])
