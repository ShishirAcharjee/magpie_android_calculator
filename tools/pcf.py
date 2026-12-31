import gzip,struct
def load(path):
    d=gzip.open(path).read(); assert d[:4]==b'\x01fcp'
    n=struct.unpack('<I',d[4:8])[0]; T={}
    for i in range(n):
        t,f,s,o=struct.unpack('<4I',d[8+16*i:24+16*i]); T[t]=(f,s,o)
    # metrics
    f,s,o=T[4]; f=struct.unpack('<I',d[o:o+4])[0]; E='>' if f&4 else '<'
    M=[]
    if f&0x100:
        c=struct.unpack(E+'H',d[o+4:o+6])[0]
        for i in range(c): M.append([b-128 for b in d[o+6+5*i:o+11+5*i]])
    else:
        c=struct.unpack(E+'I',d[o+4:o+8])[0]
        for i in range(c): M.append(list(struct.unpack(E+'5h',d[o+8+12*i:o+18+12*i])))
    f,s,o=T[8]; f=struct.unpack('<I',d[o:o+4])[0]; E='>' if f&4 else '<'
    c=struct.unpack(E+'I',d[o+4:o+8])[0]; off=struct.unpack(E+'%dI'%c,d[o+8:o+8+4*c]); b=o+8+4*c+16; pad=1<<(f&3); msb=f&8
    f,s,o=T[32]; f=struct.unpack('<I',d[o:o+4])[0]; E='>' if f&4 else '<'
    c0,c1,r0,r1,_=struct.unpack(E+'5H',d[o+4:o+14]); G={}
    for r in range(r0,r1+1):
        for c in range(c0,c1+1):
            k=o+14+2*((r-r0)*(c1-c0+1)+c-c0); g=struct.unpack(E+'H',d[k:k+2])[0]
            if g!=0xffff: G[r*256+c]=g
    out={}
    for u,g in G.items():
        l,r,w,a,de=M[g]; W=r-l; st=((W+7)//8+pad-1)//pad*pad; rows=[]
        for y in range(a+de):
            q=d[b+off[g]+y*st:b+off[g]+(y+1)*st]
            rows.append(''.join('#' if ((q[x>>3]>>(7-(x&7) if msb else x&7))&1) else '.' for x in range(W)))
        out[u]=dict(l=l,w=w,a=a,rows=rows)
    return out
def show(F,txt,H=20,base=14):
    rows=['']*H
    for ch in txt:
        g=F.get(ord(ch)); 
        if not g: g=dict(l=0,w=5,a=0,rows=[])
        for y in range(H):
            line=['.']*(g['w']+1)
            k=y-(base-g['a'])
            if 0<=k<len(g['rows']):
                for x,c in enumerate(g['rows'][k]):
                    if c=='#' and 0<=x+g['l']<len(line): line[x+g['l']]='#'
            rows[y]+=''.join(line)
    print('\n'.join(rows))
