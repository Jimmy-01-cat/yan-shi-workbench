# -*- coding: utf-8 -*-
"""把 408Master 冲刺背诵手册按四科拆分, 追加到资料库 manifest 并生成全文文本。"""
import json, os, re, sys, gzip, base64

def show(s):
    sys.stdout.buffer.write((s + '\n').encode('utf-8', 'replace'))

BASE = r'D:\teach-inter'
MANIFEST = os.path.join(BASE, r'www\data\manifest.json')
TEXT_DIR = os.path.join(BASE, r'www\data')
SRC = os.path.join(BASE, r'github_resources\408master-handbook.md')

s = open(SRC, encoding='utf-8').read()
lines = s.splitlines()
# 按一级标题定位各部分: CO组成原理 / OS操作系统 / NC计网 / DS数据结构 / DS算法
marks = []
for i, line in enumerate(lines):
    m = re.match(r'^# (CO|OS|NC|DS)(.*?)冲刺背诵手册|^# (DS算法复习)', line)
    if m:
        marks.append((i, m.group(1) or 'DS算法'))
show('章节定位: %s' % [(i, l[:20]) for i, l in marks])

SUBJ = {
    'CO': ('计算机组成原理', '冲刺背诵手册', '408背诵手册·组成原理'),
    'OS': ('操作系统', '冲刺背诵手册', '408背诵手册·操作系统'),
    'NC': ('计算机网络', '冲刺背诵手册', '408背诵手册·计算机网络'),
    'DS': ('数据结构', '冲刺背诵手册', '408背诵手册·数据结构'),
    'DS算法': ('数据结构', '算法复习', '408背诵手册·DS算法'),
}

manifest = json.load(open(MANIFEST, encoding='utf-8'))
# 重建：移除旧的 408 手册条目，重新生成（保证各章节 id 唯一）
manifest = [x for x in manifest if not x['id'].startswith('gh408h-')]
for old in os.listdir(TEXT_DIR):
    if old.startswith('gh408h-'):
        os.remove(os.path.join(TEXT_DIR, old))
added = []
for idx, (start, key) in enumerate(marks):
    end = marks[idx + 1][0] if idx + 1 < len(marks) else len(lines)
    body = '\n'.join(lines[start:end]).strip()
    if len(body) < 100:
        continue
    rid = 'gh408h-' + ('DSALG' if key == 'DS算法' else re.sub(r'[^A-Za-z]', '', key))
    if any(x['id'] == rid for x in manifest):
        continue
    subject, category, name = SUBJ[key]
    # 提取该部分下的二级标题作为目录, 保存到文本首部
    heads = re.findall(r'^## (.+)$', body, re.M)
    toc = '\n'.join('· ' + h.strip() for h in heads[:60])
    text = name + '\n\n【章节目录】\n' + toc + '\n\n' + body
    txtfile = rid + '.txt'
    with open(os.path.join(TEXT_DIR, txtfile), 'w', encoding='utf-8') as f:
        f.write(text)
    manifest.append({
        'id': rid,
        'src': 'GitHub/SanctuaryChan-408Master',
        'rel': '408冲刺背诵手册/' + name,
        'name': name,
        'subject': subject,
        'category': category,
        'bytes': os.path.getsize(SRC),
        'pages': len(heads),
        'chars': len(text),
        'scanned': False,
        'textFile': txtfile,
        'type': 'md',
        'ext': 'md',
    })
    added.append(rid)
    show('%s: %d 字, %d 节' % (rid, len(text), len(heads)))

with open(MANIFEST, 'w', encoding='utf-8') as f:
    json.dump(manifest, f, ensure_ascii=False, separators=(',', ':'))
show('manifest 现有 %d 项, 新增 %d 项' % (len(manifest), len(added)))
