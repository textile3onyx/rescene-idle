"""게임 격자로 줄이기: 넓이 평균으로 줄이고, 반투명을 없애고, 테두리를 1픽셀 어두운 색으로 다지고, 색 수를 묶는다."""
import numpy as np
from PIL import Image
from scipy import ndimage as nd
def shrink(o,k,edge=.55):
    """k배로 줄인다(k<1). 발밑이 마지막 줄에 닿게 아래를 맞춘다."""
    h,w=o.shape[:2]; H=max(1,round(h*k)); W=max(1,round(w*k))
    im=Image.fromarray(o).convert('RGBa').resize((W,H),Image.BOX).convert('RGBA'); r=np.asarray(im).astype(np.float32).copy()
    # 줄이며 흐려진 만큼 또렷하게
    a=r[...,3]>118; rgb=r[...,:3]; blur=np.stack([nd.uniform_filter(rgb[...,c],3) for c in range(3)],-1); n=nd.uniform_filter(a.astype(np.float32),3)[...,None]
    rgb=np.where(n>.98,np.clip(rgb+(rgb-blur)*.45,0,255),rgb)
    rim=a&~nd.binary_erosion(a,structure=np.array([[0,1,0],[1,1,1],[0,1,0]]),border_value=0)
    lum=rgb@np.array([.3,.59,.11]); t=np.where(rim&(lum>60),edge,0.)[...,None]
    dark=np.minimum(rgb*.32+np.array([10,6,14]),90)
    rgb=rgb*(1-t)+dark*t
    return np.dstack([rgb,a*255.]).clip(0,255).astype(np.uint8)
def pack_colors(frames,n=28):
    """한 벌의 그림이 같은 색표를 쓰게 묶는다."""
    px=np.concatenate([f[f[...,3]>0][:,:3] for f in frames]); im=Image.fromarray(px[None]); pal=im.quantize(n,method=Image.Quantize.MAXCOVERAGE if 0 else Image.Quantize.MEDIANCUT,kmeans=3,dither=Image.Dither.NONE)
    P=np.array(pal.getpalette()[:n*3],np.float32).reshape(-1,3); out=[]
    for f in frames:
        d=((f[...,None,:3].astype(np.float32)-P)**2).sum(-1).argmin(-1); g=f.copy(); g[...,:3]=P[d]; g[f[...,3]==0]=0; out.append(g)
    return out
