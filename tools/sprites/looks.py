"""멤버와 의상마다 쓸 그림을 고르고, 얼굴 자리와 색을 재는 도구를 둔다."""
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
    ys,xs=np.where(lab==int(np.argmax(sz)))
    if np.percentile(ys,99)<len(o)*.4: H,W=o.shape[:2]; return int(W*.48),int(H*.51),int(H*.325),H*.3   # 눈을 감고 웃는 얼굴은 이마만 잡힌다
    return int(np.median(xs)),int(np.percentile(ys,99)),int(np.percentile(ys,1)),xs.max()-xs.min()
def trim(o):
    ys,xs=np.where(o[...,3]>40); return o[ys.min():ys.max()+1,xs.min():xs.max()+1]
# 원이의 기본과 거제 대기 그림: 달리기 그림에서 치맛단 위만 남기는 선(x, y)과, 그 아래 이을 선 다리(그림, x0, x1, y0, 놓을 자리)
SKIRT=([0,39,40,45,49,58,72,80,87,91,92,130],[101,101,104,112,117,121,122.5,121.5,118.5,115,101,101])
STAND={'m1':(SKIRT,('m1_legs',0,33,0,(50,123))),'c62':(SKIRT,('c62_idle',29,68,129,(53,119)))}
def woni_turned(src):
    """나아가는 쪽을 보는 대기 자세. 시트의 대기 그림은 정면이라 혼자만 객석을 본다."""
    (X,Y),(n,x0,x1,y0,at)=STAND[src]; o=rd(f'{src}_run'); H,W=o.shape[:2]
    o[...,3][np.arange(H)[:,None]>np.interp(np.arange(W),X,Y)[None]]=0
    C=Image.new('RGBA',(W,160)); C.alpha_composite(Image.fromarray(rd(n)[y0:,x0:x1].copy()),at); C.alpha_composite(Image.fromarray(o))
    return trim(np.asarray(C).copy())
# 모습마다의 밑그림. m은 멤버 시트, c는 의상 시트(NO.62~64), d는 무대 의상 시트(NO.66~70)
SOURCE={'woni':{'woni':'m1','woni:geoje':'c62','woni:stage':'d1'},
'minami':{'minami':'c63','minami:geoje':'m2','minami:stage':'d2'},   # 멤버 시트의 갸루 차림이 거제 의상이다
'zena':{'zena':'c64','zena:silla':'m3','zena:stage':'d3'},
'liv':{'liv':'m4','liv:stage':'d4'},'may':{'may':'m5','may:stage':'d5'}}
def all_looks(who):
    """멤버 한 명의 모든 모습. 열쇠는 `멤버 또는 의상 id|동작`"""
    out={f'{look}|{p}':rd(f'{src}_{p}') for look,src in SOURCE[who].items() for p in ('front','idle','run','act','cheer') if (CUT/f'{src}_{p}.png').exists()}
    if who=='woni': out|={f'{look}|idle':woni_turned(src) for look,src in SOURCE[who].items() if src in STAND}
    return out
