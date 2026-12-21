import re, collections
s = open(r'D:\teach-inter\www\js\data.js', encoding='utf-8').read()
subs = collections.Counter()
for l in s.splitlines():
    m = re.search(r"subject:'([^']+)'", l)
    e = re.search(r"exam:'([^']+)'", l)
    if m:
        subs[(e.group(1) if e else '?', m.group(1))] += 1
for k, v in subs.items():
    print(k, v)
