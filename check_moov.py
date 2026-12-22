import struct,sys,os,glob
def atoms(path):
    out=[]
    with open(path,'rb') as f:
        size=os.path.getsize(path); pos=0
        while pos+8<=size:
            f.seek(pos); hdr=f.read(8)
            if len(hdr)<8: break
            sz=struct.unpack('>I',hdr[:4])[0]; typ=hdr[4:8].decode('latin1')
            if sz==1:
                sz=struct.unpack('>Q',f.read(8))[0]
            elif sz==0:
                sz=size-pos
            out.append((typ,pos,sz))
            if sz<8: break
            pos+=sz
    return out
for p in sorted(glob.glob(r'D:\teach-inter\www\data\video\vid2*.mp4'))[:6]:
    a=atoms(p); print(os.path.basename(p), [(t,round(s/1048576,2)) for t,_,s in a][:6])
