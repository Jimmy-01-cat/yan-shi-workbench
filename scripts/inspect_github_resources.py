import json, os, re, sys

def show(s):
    sys.stdout.buffer.write((s + '\n').encode('utf-8', 'replace'))

b = json.loads(open('www/js/questions-github.js', encoding='utf-8').read().split('=', 1)[1].strip().rstrip(';'))
show('GITHUB_QUESTION_BANK count=%d' % len(b))
show('sample keys=%s' % list(b[0].keys()))
for f in ['github_resources/paopao-jyzn.js', 'github_resources/paopao-zhsz.js',
          'github_resources/jiaozi-app.js', 'github_resources/408master-handbook.md']:
    show('%s size=%s' % (f, os.path.getsize(f) if os.path.exists(f) else 'MISSING'))

for f in ['github_resources/paopao-jyzn.js', 'github_resources/paopao-zhsz.js']:
    s = open(f, encoding='utf-8').read()
    m = re.search(r'window\.QUIZ_DATA\["([^"]+)"\]\s*=\s*(\{.*\});', s, re.S)
    show('\nFILE %s name=%s' % (f, m.group(1) if m else None))
    if m:
        d = json.loads(m.group(2))
        show('top keys=%s' % list(d.keys()))
        show('first question=%s' % json.dumps(d['questions'][0], ensure_ascii=False)[:900])
