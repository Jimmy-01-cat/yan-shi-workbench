# -*- coding: utf-8 -*-
"""纯Python读取MP4元数据(mvhd时长/tkhd分辨率)，估算压缩目标。"""
import json, os, struct, sys

def box_size(data, off):
    if off + 8 > len(data): return 0, b''
    sz = struct.unpack('>I', data[off:off+4])[0]
    typ = data[off+4:off+8]
    if sz == 1:
        sz = struct.unpack('>Q', data[off+8:off+16])[0]
        return sz, typ
    if sz == 0:
        sz = len(data) - off
    return sz, typ

def find_boxes(data, start, end, target, depth=0):
    off = start
    res = []
    while off + 8 <= end and depth < 6:
        sz, typ = box_size(data, off)
        if sz < 8 or off + sz > end:
            break
        if typ in target:
            res.append((typ, off+8, off+sz))
        if typ in (b'moov', b'trak', b'mdia', b'minf', b'stbl', b'udta', b'edts'):
            res += find_boxes(data, off+8, off+sz, target, depth+1)
        off += sz
    return res

def probe(path):
    data = open(path, 'rb').read(2*1024*1024)
    dur = 0
    for typ, s, e in find_boxes(data, 0, len(data), {b'mvhd'}):
        ver = data[s]
        if ver == 0:
            ts, d = struct.unpack('>II', data[s+12:s+20])
        else:
            ts, d = struct.unpack('>IQ', data[s+20:s+32])
        if ts: dur = d / ts
    w = h = 0
    for typ, s, e in find_boxes(data, 0, len(data), {b'tkhd'}):
        ver = data[s]
        base = s + (32 if ver == 0 else 44)
        if base + 8 <= e:
            ww, hh = struct.unpack('>II', data[base:base+8])
            ww >>= 16; hh >>= 16
            if ww > w: w, h = ww, hh
    return dur, w, h

if __name__ == '__main__':
    m = json.load(open('www/data/manifest.json', encoding='utf-8'))
    vids = [x for x in m if x.get('type') == 'video']
    root = r'C:\Users\LENOVO\Desktop\sql\11.2025下fb 科三信息'
    total_dur = 0
    out = []
    for x in vids:
        p = os.path.join(root, x['rel'])
        dur, w, h = probe(p)
        total_dur += dur
        line = '%s %dx%d %s %.1fMB' % (x['id'], w, h, '%02d:%02d:%02d' % (dur//3600, dur%3600//60, dur%60), x['bytes']/2**20)
        out.append(line)
    sys.stdout.buffer.write(('\n'.join(out) + '\n').encode('utf-8', 'replace'))
    sys.stdout.buffer.write(('总时长 %.2f 小时\n' % (total_dur/3600)).encode('utf-8', 'replace'))
    for kbps in (350, 450, 600, 800):
        gb = total_dur * (kbps+64) / 8 / 1024 / 1024
        sys.stdout.buffer.write(('%d kbps → %.2f GB\n' % (kbps, gb)).encode('utf-8', 'replace'))
