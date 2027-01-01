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
def woni_turned():
    """나아가는 쪽을 보는 대기 자세. 시트의 대기 그림은 정면이라 혼자만 객석을 본다.
    달리기 그림의 윗몸에, 옆으로 돌아선 다리(m1_legs)를 잇는다."""
    o=rd('m1_run'); H,W=o.shape[:2]; X=np.arange(W)
    hem=np.interp(X,[0,39,40,45,49,58,72,80,87,91,92,W],[101,101,104,112,117,121,122.5,121.5,118.5,115,101,101])   # 치맛단
    o[...,3][np.arange(H)[:,None]>hem[None]]=0
    legs=rd('m1_legs'); C=Image.new('RGBA',(W,150)); C.alpha_composite(Image.fromarray(legs),(50,123)); C.alpha_composite(Image.fromarray(o))
    return trim(np.asarray(C).copy())
# 모습마다의 밑그림. m은 멤버 시트, c는 의상 그림(NO.62~64), d는 무대 의상 그림(NO.66~70)
SOURCE={'woni':{'woni':'m1','woni:geoje':'c62','woni:stage':'d1'},
'minami':{'minami':'c63','minami:geoje':'m2','minami:stage':'d2'},   # 멤버 시트의 갸루 차림이 거제 의상이다
'zena':{'zena':'c64','zena:silla':'m3','zena:stage':'d3'},
'liv':{'liv':'m4','liv:stage':'d4'},'may':{'may':'m5','may:stage':'d5'}}
# 새로 그린 의상은 멤버 시트보다 몸이 길게 나왔다. 턱 아래만 세로로 줄여 머리 비율을 멤버 시트에 맞춘다: (턱 높이의 비율, 몸 길이 배율)
SHORTEN={'c62':(.45,.82),'d1':(.45,.82),'c64':(.44,.82),'d3':(.43,.8),'d4':(.5,.84)}
def proportion(src,o):
    if src not in SHORTEN: return o
    chin,k=SHORTEN[src]; y=round(len(o)*chin); low=Image.fromarray(o[y:]).convert('RGBa'); low=low.resize((low.width,round(low.height*k)),Image.BOX).convert('RGBA')
    return np.concatenate([o[:y],np.asarray(low)])
def all_looks(who):
    """멤버 한 명의 모든 모습. 열쇠는 `멤버 또는 의상 id|동작`"""
    out={f'{look}|{p}':proportion(src,rd(f'{src}_{p}')) for look,src in SOURCE[who].items() for p in ('front','idle','run','act','cheer') if (CUT/f'{src}_{p}.png').exists()}
    if who=='woni': out['woni|idle']=woni_turned()
    return out
