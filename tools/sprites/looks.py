"""시트에 없는 의상 만들기. 시트 해상도에서 색을 바꾸고 덧그린 뒤 게임 크기로 줄인다."""
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd

CUT = Path(__file__).resolve().parents[2] / 'art/sprites/cut'
def rd(n): return np.asarray(Image.open(CUT / f'{n}.png').convert('RGBA')).copy()
def hsv(o):
    c=o[...,:3].astype(np.float32)/255; mx=c.max(-1); mn=c.min(-1); d=mx-mn+1e-6
    r,g,b=c[...,0],c[...,1],c[...,2]
    h=np.where(mx==r,((g-b)/d)%6,np.where(mx==g,(b-r)/d+2,(r-g)/d+4))*60
    return h,(mx-mn)/(mx+1e-6),mx
def hx(s): return np.array([int(s[i:i+2],16) for i in (1,3,5)],np.float32)
def dye(o,m,dark,mid,light,lo=None,hi=None):
    """밝기를 세 색 사이로 옮긴다. 주름과 명암은 그대로 남는다."""
    if not m.any(): return o
    l=(o[...,:3]@np.array([.3,.59,.11])).astype(np.float32); v=l[m]
    lo=np.percentile(v,6) if lo is None else lo; hi=np.percentile(v,94) if hi is None else hi
    t=np.clip((l-lo)/(hi-lo+1e-6),0,1)[...,None]
    D,M,L=hx(dark),hx(mid),hx(light)
    c=np.where(t<.5,D+(M-D)*t*2,M+(L-M)*(t-.5)*2)
    o=o.copy(); o[...,:3][m]=c[m].astype(np.uint8); return o
def yy(o): return np.arange(o.shape[0])[:,None]/o.shape[0]*np.ones((1,o.shape[1]))
def skin(o):
    h,s,v=hsv(o); return (h>8)&(h<40)&(s>.12)&(s<.5)&(v>.86)&(o[...,3]>0)
def face(o):
    """얼굴의 가운데 x, 턱 y"""
    k=skin(o); k[int(len(k)*.62):]=0; lab,n=nd.label(nd.binary_opening(k,iterations=2)); sz=nd.sum(k,lab,np.arange(n+1)); sz[0]=0
    ys,xs=np.where(lab==int(np.argmax(sz))); return int(np.median(xs)),int(np.percentile(ys,99)),int(np.percentile(ys,1)),xs.max()-xs.min()
SS=4
def hat(o,band='#3f9fd8'):
    """밀짚모자를 얼굴 크기에 맞춰 씌운다."""
    fx,chin,top,fw=face(o); u=o.shape[0]/294*1.0
    pad=int(26*u); H=o.shape[0]+pad; Wd=o.shape[1]+2*pad
    base=np.zeros((H,Wd,4),np.uint8); base[pad:,pad:pad+o.shape[1]]=o
    im=Image.new('RGBA',(Wd*SS,H*SS)); d=ImageDraw.Draw(im)
    cx=(fx+pad)*SS; by=(pad+46*u)*SS; U=u*SS
    def el(x,y,rx,ry,c): d.ellipse([cx+(x-rx)*U,by+(y-ry)*U,cx+(x+rx)*U,by+(y+ry)*U],fill=c)
    K='#4a2c14'
    el(0,2,98,21,K); el(0,1,94,17,'#d9a950'); el(0,-2,93,14,'#f0cf7e'); el(-34,-5,46,6,'#fbe6a6')
    el(0,-24,60,42,K); el(0,-24,56,38,'#f0cf7e'); el(-16,-36,32,18,'#fbe6a6')
    for i in (-46,-34,-22): d.arc([cx-54*U,by+(i-10)*U,cx+54*U,by+(i+12)*U],20,160,fill='#d9a950',width=max(1,int(2*U)))
    d.pieslice([cx-60*U,by-26*U,cx+60*U,by+8*U],0,180,fill=K); d.rectangle([cx-60*U,by-22*U,cx+60*U,by-9*U],fill=K)
    d.rectangle([cx-57*U,by-20*U,cx+57*U,by-9*U],fill=band); d.pieslice([cx-57*U,by-24*U,cx+57*U,by+5*U],0,180,fill=band)
    im=im.resize((Wd,H),Image.BOX); b=Image.fromarray(base); b.alpha_composite(im); r=np.asarray(b).copy()
    ys,xs=np.where(r[...,3]>40); return r[ys.min():ys.max()+1,xs.min():xs.max()+1]
# ── 원이 ──
def woni_cloth(o):
    h,s,v=hsv(o); y=yy(o); a=o[...,3]>0
    fx=face(o)[0]; near=np.abs(np.arange(o.shape[1])[None]-fx)<o.shape[0]*.26   # 머리카락 끝은 빼고 몸통만
    g=a&near&(s<.42)&(v>.25)&(v<.62)&(y>.5)&((h>190)&(h<260)|(s<.16))
    c=o[...,:3].astype(int); w=a&(s<.2)&(v>.68)&(y>.5)&(y<.845)&(c[...,2]>=c[...,0]-3)
    k=nd.binary_opening(g); lab,n=nd.label(nd.binary_dilation(k)&g); sz=nd.sum(g,lab,np.arange(n+1)); sz[0]=0
    return (sz>sz.max()*.06)[lab],w
def woni_geoje(o):
    g,w=woni_cloth(o); o=dye(o,g,'#1f5f9a','#3f9fd8','#8fd4f5'); return hat(o)
def woni_stage(o,waist=.735):
    g,w=woni_cloth(o); y=yy(o)
    o=dye(o,g&(y<waist),'#15151f','#2b2b3d','#5a5a78'); o=dye(o,g&(y>=waist),'#a8301c','#ff5a3a','#ffa27a')
    return dye(o,w,'#c88a1e','#ffd24c','#fff0a8')
# ── 미나미 ──
def mina(o):
    h,s,v=hsv(o); y=yy(o); a=o[...,3]>0
    pink=a&((h>300)|(h<8))&(s>.12)&(v>.45)|a&(y<.335)&((h>290)|(h<22))&(s>.015)&(v>.3)|a&(y<.30)&(s<.06)&(v>.8)
    teal=a&(h>160)&(h<205)&(s>.25)&(v>.3)
    return pink,teal,y
def mina_geoje(o):
    p,t,y=mina(o); o=dye(o,p&(y<.335),'#b8863a','#eccb7c','#fff0bd'); o=dye(o,t&(y>.5),'#d9572c','#ff8f52','#ffd09a')
    return dye(o,p&(y>.66)&(y<.9),'#d8447c','#ff8fb4','#fff3d6')
def mina_stage(o):
    p,t,y=mina(o); o=dye(o,p&(y<.335),'#1a1626','#38304e','#7a6c9c'); o=dye(o,t&(y>.5),'#15151f','#2e2c42','#6a6684')
    return dye(o,p&(y>.66)&(y<.9),'#c02a70','#ff5aa0','#ffc0dc')
# ── 리브 · 메이 ──
def rugby(o):
    """럭비 셔츠의 어두운 줄과 밝은 줄, 바지"""
    h,s,v=hsv(o); fx,chin,_,_=face(o); H=o.shape[0]; a=o[...,3]>0; Y=np.arange(H)[:,None]*np.ones((1,o.shape[1]))
    below=Y>chin+1; hem=chin+(H-chin)*.56
    c=o[...,:3].astype(int); navy=a&below&(c[...,2]-c[...,0]>12)&(v<.55)&(v>.2)
    k=nd.binary_opening(navy); navy=nd.binary_dilation(k)&navy   # 외곽선에 낀 점은 물들이지 않는다
    return dict(navy=navy&(Y<hem),pants=navy&(Y>=hem)&(Y<H*.955),white=a&below&(s<.28)&(v>.62)&(Y<hem)&~skin(o),green=a&below&(h>120)&(h<185)&(s>.2),hem=hem,chin=chin)
PANTS=('#2c2e4c','#4d5180','#8489b8')   # 어두운 카드와 무대에서도 다리가 보이게
def liv_stage(o):
    m=rugby(o); o=dye(o,m['navy'],'#2a5fb0','#5aa8f0','#a8dcff'); o=dye(o,m['white'],'#14141e','#2c2c40','#5c5c7c'); return dye(o,m['pants'],*PANTS)
def may_stage(o):
    m=rugby(o); o=dye(o,m['green'],'#2f8c78','#74dcc0','#c4ffec'); o=dye(o,m['navy'],'#14141e','#2c2c40','#5c5c7c'); return dye(o,m['pants'],*PANTS)
# ── 제나: 시트의 머리 + 리브의 몸 ──
def zena_head(o):
    """꽃 장식을 뺀 머리. 머리카락과 얼굴만 남긴다."""
    h,s,v=hsv(o); fx,chin,top,fw=face(o); H,W=o.shape[:2]; a=o[...,3]>0
    Y,X=np.mgrid[:H,:W]; hair=a&(v<.42)&~((h>340)&(s>.5))
    hair=nd.binary_opening(hair)|(hair&nd.binary_dilation(nd.binary_opening(hair),iterations=2))
    lab,n=nd.label(hair); sz=nd.sum(hair,lab,np.arange(n+1)); sz[0]=0; hair=(sz>H*.5)[lab]
    oval=((X-fx)/(fw*.56))**2+((Y-(top+chin)/2)/((chin-top)*.60))**2<1
    up=a&(Y<=chin+2)&(oval|hair)
    full=nd.binary_fill_holes(nd.binary_closing(up,iterations=4)&(Y<=chin+2))|up
    full=nd.binary_opening(full,iterations=4)&(Y<=chin+2)|(oval&up)
    r=o.copy(); lost=full&~up
    if lost.any():
        i=nd.distance_transform_edt(~(hair&(v>.16)),return_distances=False,return_indices=True); r[lost]=r[i[0][lost],i[1][lost]]
    r[...,3]=full*255
    tail=o.copy(); t=nd.binary_opening(hair,iterations=3); tail[...,3]=(nd.binary_dilation(t,iterations=2)&hair&(Y>chin-4))*255
    return r,tail,fx,chin
def zena_body(b,c1,c2,c3):
    """리브의 몸에서 머리를 떼고 색을 바꾼다."""
    m=rugby(b); h,s,v=hsv(b); H=b.shape[0]; fx,chin,_,_=face(b); Y=np.arange(H)[:,None]*np.ones((1,b.shape[1]))
    b=dye(b,m['navy'],*c1); b=dye(b,m['white'],*c2); b=dye(b,m['pants'],*c3)
    c=b[...,:3].astype(int); hair=(v<.34)&(c[...,2]-c[...,0]<14)&(Y<chin+(H-chin)*.3)&~m['navy']
    b[...,3]=np.where((Y>chin-3)&~hair,b[...,3],0); return b,fx,chin
def zena_mix(pose,cols,bodypose=None,dx=0,dy=0):
    z=rd(f'm3_{pose}'); head,tail,zx,zc=zena_head(z); b,bx,bc=zena_body(rd(f'm4_{bodypose or pose}'),*cols)
    if pose=='front': pass
    H=max(zc+(b.shape[0]-bc),z.shape[0])+8; L=max(zx,bx+dx)+30; W=L+max(z.shape[1]-zx,b.shape[1]-bx)+30
    C=Image.new('RGBA',(W,H+10)); P=lambda im,x,y:C.alpha_composite(Image.fromarray(im),(int(x),int(y)))
    P(tail,L-zx,0); P(b,L-bx+dx,zc-bc+dy); P(head,L-zx,0)
    r=np.asarray(C).copy(); ys,xs=np.where(r[...,3]>40); return r[ys.min():ys.max()+1,xs.min():xs.max()+1]
ZD=(('#2f7a44','#56b36a','#a4e2a0'),('#cdbb98','#f4ead0','#fffaf0'),('#5a3c28','#8a6244','#b98c68'))
ZS=(('#2c8a4a','#5fd07a','#c0ffc8'),('#14141e','#2c2c40','#5c5c7c'),('#12121b','#26263a','#4a4a66'))
def all_looks(who):
    """멤버 한 명의 모든 모습. 열쇠는 `멤버 또는 의상 id|동작`"""
    P=['front','idle','run','act','cheer']; out={}; same=lambda o:o
    def put(k,f,src,poses=P):
        for p in poses: out[f'{k}|{p}']=f(rd(f'{src}_{p}'))
    if who=='woni': put('woni',same,'m1'); put('woni:geoje',woni_geoje,'m1'); put('woni:stage',woni_stage,'m1')
    if who=='minami': put('minami',same,'m2'); put('minami:geoje',mina_geoje,'m2'); put('minami:stage',mina_stage,'m2')
    if who=='zena':
        # 부채춤은 빛줄기가 몸을 가려, 기술 동작은 걷는 머리에 리브의 몸짓을 붙인다
        for p in P: out[f'zena|{p}']=zena_mix({'act':'run'}.get(p,p),ZD,p); out[f'zena:stage|{p}']=zena_mix({'act':'run'}.get(p,p),ZS,p)
        put('zena:silla',same,'m3')
    if who=='liv': put('liv',same,'m4'); put('liv:stage',liv_stage,'m4')
    if who=='may': Q=['front','idle','run','cheer']; put('may',same,'m5',Q); put('may:stage',may_stage,'m5',Q)
    return out
