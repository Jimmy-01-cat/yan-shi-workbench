import re, sys, json
def show(s): sys.stdout.buffer.write((s+'\n').encode('utf-8','replace'))
s = open(r'D:\teach-inter\github_resources\jiaozi-app.js', encoding='utf-8').read()
for name in ['subject3Questions','subject3Papers','subject3Modules','subject3Flashcards','subject3Materials']:
    m = re.search(r'(?:const|let|var)\s+' + name + r'\s*=\s*\[', s)
    if not m:
        show(name + ' NOT FOUND'); continue
    start = m.end() - 1
    depth = 0; i = start; instr = None; esc = False
    while i < len(s):
        c = s[i]
        if instr:
            if esc: esc = False
            elif c == '\\': esc = True
            elif c == instr: instr = None
        else:
            if c in "'\"`": instr = c
            elif c == '[': depth += 1
            elif c == ']':
                depth -= 1
                if depth == 0: break
        i += 1
    arr_txt = s[start:i+1]
    try:
        arr = json.loads(arr_txt)
        show('%s: %d items; first=%s' % (name, len(arr), json.dumps(arr[0], ensure_ascii=False)[:300] if arr else '[]'))
    except Exception as e:
        show('%s: parse failed %s; len=%d' % (name, e, len(arr_txt)))
