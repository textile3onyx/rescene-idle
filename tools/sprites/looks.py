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
    ys,xs=np.where(lab==int(np.argmax(sz)))
    if np.percentile(ys,99)<len(o)*.4: H,W=o.shape[:2]; return int(W*.48),int(H*.51),int(H*.325),H*.3   # 눈을 감고 웃는 얼굴은 이마만 잡힌다
    return int(np.median(xs)),int(np.percentile(ys,99)),int(np.percentile(ys,1)),xs.max()-xs.min()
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
def mic(o):
    """마이크 머리. 옷과 빛깔이 비슷해 따로 가려 둔다."""
    h,s,v=hsv(o); u=o.shape[0]/294; fx,chin,top,fw=face(o); Y,X=np.mgrid[:o.shape[0],:o.shape[1]]; a=o[...,3]>0
    k=a&(s<.34)&(v>.16)&(v<.80)&(Y>chin)&(np.abs(X-fx)>o.shape[0]*.13); r=max(2,round(5*u)); ball=np.hypot(*np.mgrid[-r:r+1,-r:r+1])<=r+.3
    return nd.binary_dilation(nd.binary_opening(k,ball),iterations=max(2,round(4*u)))&a
# ── 원이 ──
def woni_cloth(o):
    h,s,v=hsv(o); y=yy(o); a=o[...,3]>0
    fx=face(o)[0]; near=np.abs(np.arange(o.shape[1])[None]-fx)<o.shape[0]*.26   # 머리카락 끝은 빼고 몸통만
    g=a&near&(s<.42)&(v>.25)&(v<.62)&(y>.5)&((h>190)&(h<260)|(s<.16))
    c=o[...,:3].astype(int); w=a&(s<.2)&(v>.68)&(y>.5)&(y<.845)&(c[...,2]>=c[...,0]-3)
    k=nd.binary_opening(g); lab,n=nd.label(nd.binary_dilation(k)&g); sz=nd.sum(g,lab,np.arange(n+1)); sz[0]=0
    g=(sz>sz.max()*.06)[lab]
    if o.shape[0]>220:   # 앞모습은 마이크가 치마에 겹친다
        Y,X=np.mgrid[:o.shape[0],:o.shape[1]]; r=np.hypot(X-fx-o.shape[0]*.115,Y-o.shape[0]*.815)<o.shape[0]*.047; g&=~r; w&=~r
    return g,w
def woni_hair(o):
    h,s,v=hsv(o); y=yy(o); a=o[...,3]>0; g,w=woni_cloth(o); fx,chin,top,fw=face(o); H,W=a.shape; Y,X=np.mgrid[:H,:W]; F=chin-top
    crown=a&(Y<top+F*.10)&(s<.45)                                             # 이마 위는 윤기까지 모두 머리카락
    hair=(a&(v<.56)&(s<.34)|crown)&~skin(o)
    eyes=((np.abs(X-fx)<fw*.45)&(Y>top+F*.20)&(Y<chin+3))|((np.abs(X-fx)<fw*.56)&(Y>top+F*.30)&(Y<top+F*.72))                        # 눈과 눈썹은 그대로 둔다
    cloth=nd.binary_dilation(g|w,iterations=max(1,round(H/110))); legs=(Y>H*.835)&(np.abs(X-fx)<H*.17)
    body=(np.abs(X-fx)<H*.13)&(Y>chin+H*.055)&nd.binary_dilation(g|w,iterations=max(2,round(H/40)))
    ball=(np.hypot(X-fx-H*.115,Y-H*.815)<H*.062)&(H>220)   # 앞모습의 마이크
    return hair&~eyes&~cloth&~legs&~body&~ball
def flower(im,cx,cy,r,petal,edge,core,n=5,turn=0.3):
    """다섯 장 꽃. im은 SS배로 키운 그림판"""
    d=ImageDraw.Draw(im)
    for grow,c in ((1.16,edge),(1.0,petal)):
        for i in range(n):
            t=turn+i*2*np.pi/n; x,y=cx+np.cos(t)*r*.62,cy+np.sin(t)*r*.62; q=r*.5*grow; d.ellipse([x-q,y-q,x+q,y+q],fill=c)
    d.ellipse([cx-r*.3,cy-r*.3,cx+r*.3,cy+r*.3],fill=core)
def bow(im,cx,cy,r,c,edge,light):
    d=ImageDraw.Draw(im)
    for k,col in ((1.16,edge),(1.0,c)):
        for sgn in (-1,1): d.polygon([(cx,cy),(cx+sgn*r*k,cy-r*.62*k),(cx+sgn*r*.82*k,cy),(cx+sgn*r*k,cy+r*.62*k)],fill=col)
        d.ellipse([cx-r*.24*k,cy-r*.24*k,cx+r*.24*k,cy+r*.24*k],fill=col)
    for sgn in (-1,1): d.line([(cx+sgn*r*.3,cy-r*.12),(cx+sgn*r*.8,cy-r*.38)],fill=light,width=max(1,int(r*.13)))
def canvas(o): return Image.new('RGBA',(o.shape[1]*SS,o.shape[0]*SS))
def over(o,im,keep=None):
    a=np.asarray(im.resize((o.shape[1],o.shape[0]),Image.BOX)).copy(); a[...,3]=np.where(a[...,3]>110,255,0)
    if keep is not None: a[...,3][keep]=0
    b=Image.fromarray(o); b.alpha_composite(Image.fromarray(a)); return np.asarray(b).copy()
def grow(o,pad):
    r=np.zeros((o.shape[0]+pad,o.shape[1]+2*pad,4),np.uint8); r[pad:,pad:pad+o.shape[1]]=o; return r
def trim(o):
    ys,xs=np.where(o[...,3]>40); return o[ys.min():ys.max()+1,xs.min():xs.max()+1]
def woni_geoje(o):
    """거제 갸루: 꿀빛 머리, 커다란 히비스커스, 진분홍 윗옷, 표범 무늬 치마"""
    o=grow(o,10); g,w=woni_cloth(o); hair=woni_hair(o); y=yy(o); fx,chin,top,fw=face(o); H=o.shape[0]; waist=.745
    o=dye(o,hair,'#9a6430','#e2b566','#fff2c4'); o=dye(o,g&(y<waist),'#b81e6c','#ff4f9c','#ffb0d4')
    sk=g&(y>=waist); o=dye(o,sk,'#b9803a','#ecc078','#fff0c8')
    Y,X=np.mgrid[:H,:o.shape[1]]; st=max(4,round(H/34)); cell=((X//st)+(Y//st)*3)%5==0; spot=sk&cell&((X%st)<st*.75)&((Y%st)<st*.7); o[...,:3][spot]=(96,52,24)
    im=canvas(o); u=fw/100*SS; flower(im,(fx+fw*.52)*SS,(top-fw*.10)*SS,24*u,'#ff5a86','#8e1a44','#ffd24c')
    return trim(over(o,im))
WHITE=('#8b93b6','#e6eaf7','#ffffff')
def woni_stage(o,waist=.735):
    """무대: 허리에 은빛 리본을 맨 흰 미니 드레스"""
    o=grow(o,10); g,w=woni_cloth(o); y=yy(o); fx,chin,top,fw=face(o); H=o.shape[0]
    o=dye(o,g,*WHITE); im=canvas(o); u=fw/100*SS
    bow(im,(fx-fw*.44)*SS,(top-fw*.16)*SS,19*u,'#eef2ff','#6f78a4','#ffffff'); bow(im,(fx+1)*SS,(chin+H*.155)*SS,13*u,'#b9c6ee','#6f78a4','#ffffff')
    return trim(sparkle(over(o,im),g&(y>waist),7))
def sparkle(o,m,step):
    """드레스에 박힌 반짝이"""
    Y,X=np.mgrid[:o.shape[0],:o.shape[1]]; k=max(3,round(o.shape[0]/294*step)); p=m&(((X//2)+(Y//2)*3)%k==0)&((Y//2)%3==0); o=o.copy(); o[...,:3][p]=(176,196,255); return o
# ── 미나미 ──
def mina(o):
    h,s,v=hsv(o); y=yy(o); a=o[...,3]>0
    pink=a&((h>300)|(h<8))&(s>.12)&(v>.45)|a&(y<.335)&((h>290)|(h<22))&(s>.015)&(v>.3)|a&(y<.30)&(s<.06)&(v>.8)
    teal=a&(h>160)&(h<205)&(s>.25)&(v>.3)
    return pink,teal,y
BROWN=('#3a2218','#6f4630','#b98660')
def hair_of(o):
    """메이의 단발에서 머리카락만"""
    h,s,v=hsv(o); fx,chin,top,fw=face(o); H,W=o.shape[:2]; Y,X=np.mgrid[:H,:W]; a=o[...,3]>0
    inner=((X-fx)/(fw*.47))**2+((Y-(chin+top)/2-(chin-top)*.1)/((chin-top)*.58))**2<1
    m=a&(Y<chin+2)&~(inner&(skin(o)|(Y>top+(chin-top)*.36))); return m,fx,chin,top,fw
def mina_plain(o,pose):
    """모자를 벗기고, 메이의 정수리와 앞머리를 얼굴 크기에 맞춰 얹은 뒤 긴 머리까지 밤색으로 물들인다."""
    h,s,v=hsv(o); fx,chin,top,fw=face(o); H,W=o.shape[:2]; Y,X=np.mgrid[:H,:W]; a=o[...,3]>0; F=chin-top
    real=nd.binary_dilation(nd.binary_opening(skin(o),iterations=max(1,round(H/110))),iterations=1)&skin(o)&~((h>31)&(s>.27))   # 넓은 살갗만 진짜 살갗이다
    inner=(np.abs(X-fx)<fw*.47)&(Y<=chin)&(Y>top); cloth=(np.abs(X-fx)<H*.15)&(Y>chin+H*.03)
    yellow=a&(h>18)&(h<66)&(s>.07)&~real&~inner&(~cloth|(v<.8)&(s>.2)&(Y<H*.8))
    hand=a&(Y>top)&~yellow&(np.abs(X-fx)>fw*.5)&((h<24)|(h>330)|((h>170)&(h<345))); hand=nd.binary_opening(hand)
    palm=nd.binary_opening(skin(o)&(h<31)&(np.abs(X-fx)>fw*.5)&(Y>chin-F*.3),iterations=max(1,round(H/110)))   # 손바닥에서 뻗은 손가락까지 살갗으로 본다
    yellow&=~(nd.binary_dilation(palm,iterations=max(3,round(H*.075)))&(h<31.5)&(v>.55)&(s<.52)&(np.abs(X-fx)>fw*.5)&(Y<chin+F*.55))
    tone=np.median(o[...,:3][real&inner],axis=0) if (real&inner).any() else hx('#fce2cb')
    o=dye(o,yellow,*BROWN,lo=60,hi=236); o[...,3][a&(Y<top+F*.16)&~hand]=0
    brow=(((X-fx)/(fw*.5))**2+((Y-top-F*.3)/(F*.75))**2<1)&(Y<top+F*.24)&(o[...,3]==0); o[...,:3][brow]=tone.astype(np.uint8); o[...,3][brow]=255
    d=rd(f"m5_{dict(act='front',cheer='front').get(pose,pose)}"); m,bx,bc,bt,bw=hair_of(d); d=dye(d,m,*BROWN); d[...,3]=np.where(m,d[...,3],0)
    k=F/(bc-bt)*1.02; kx=max(k,fw/bw); D=Image.fromarray(d).resize((round(d.shape[1]*kx),round(d.shape[0]*k)),Image.NEAREST if k>.8 else Image.BOX)
    pad=60; C=Image.new('RGBA',(W+2*pad,H+pad)); C.alpha_composite(Image.fromarray(o),(pad,pad)); C.alpha_composite(D,(round(pad+fx-bx*kx),round(pad+chin-bc*k)))
    r=np.asarray(C).copy(); k2=np.zeros(r.shape[:2],bool); k2[pad:,pad:pad+W]=hand; src=np.zeros_like(r); src[pad:,pad:pad+W]=o; r[k2]=src[k2]
    return r,pad
def mina_body(o,top3,bow3,skirt3,sock3):
    p,t,y=mina(o); fx=face(o)[0]; near=np.abs(np.arange(o.shape[1])[None]-fx)<o.shape[0]*.17; p=p&near; o=dye(o,t&(y>.5)&near,*top3); o=dye(o,p&(y>.5)&(y<.66),*bow3); o=dye(o,p&(y>=.66)&(y<.875),*skirt3); return dye(o,p&(y>=.875),*sock3)
def mina_base(o,pose):
    return trim(mina_plain(mina_body(o,('#a79a8c','#f1e9dc','#ffffff'),('#8e2238','#d8485e','#ff9aa4'),('#232b54','#3c4a88','#7f8fce'),('#9aa0b8','#eef0f8','#ffffff')),pose)[0])
def mina_stage(o,pose):
    """무대: 소매가 봉긋하고 층층이 퍼지는 흰 드레스"""
    r,pad=mina_plain(mina_body(o,WHITE,('#c87a9c','#ffc4da','#ffffff'),('#a58fb0','#f8eef8','#ffffff'),WHITE),pose); fx,chin,top,fw=face(r); im=canvas(r); u=fw/100*SS
    bow(im,(fx+fw*.44)*SS,(top-fw*.16)*SS,18*u,'#ffe6f0','#9a5a78','#ffffff'); return trim(over(r,im))
# ── 리브 · 메이 ──
def rugby(o):
    """럭비 셔츠의 어두운 줄과 밝은 줄, 바지"""
    h,s,v=hsv(o); fx,chin,_,_=face(o); H=o.shape[0]; a=o[...,3]>0; Y=np.arange(H)[:,None]*np.ones((1,o.shape[1]))
    below=Y>chin+1; hem=chin+(H-chin)*.56
    c=o[...,:3].astype(int); navy=a&below&(c[...,2]-c[...,0]>12)&(v<.55)&(v>.2)
    k=nd.binary_opening(navy); navy=nd.binary_dilation(k)&navy   # 외곽선에 낀 점은 물들이지 않는다
    return dict(navy=navy&(Y<hem),pants=navy&(Y>=hem)&(Y<H*.955),white=a&below&(s<.28)&(v>.62)&(Y<hem)&~skin(o),green=a&below&(h>120)&(h<185)&(s>.2),hem=hem,chin=chin)
LEGS=('#c98468','#f7c6a6','#ffe6d2')
def skirt(o,m,c,flare=1.5,length=.62,tiers=1,belt=None,slant=0.0,knot=None):
    """바지 위에 치마를 덧그리고 아래로 나온 다리는 맨다리로 물들인다. 손과 마이크는 치마 앞에 남긴다."""
    pad=round(o.shape[0]*.14); o=np.pad(o,((0,4),(pad,pad),(0,0))); P=np.pad(m['pants'],((0,4),(pad,pad))); H,W=o.shape[:2]
    lab,n=nd.label(nd.binary_dilation(P,iterations=1)); sz=nd.sum(P,lab,np.arange(n+1)); sz[0]=0; P&=(sz>=sz.max()*.34)[lab]&(np.abs(np.arange(W)[None]-face(o)[0])<H*.36); ys,xs=np.where(P); y0=ys.min(); near=P&(np.arange(H)[:,None]<y0+max(4,H*.03)); nx=np.where(near)[1]; x0,x1=np.percentile(nx,2),np.percentile(nx,98)
    end=np.percentile(ys,99); cx=(x0+x1)/2; w=(x1-x0)*1.06; L=(end-y0)*length; u=H/294; top=y0-5*u
    hand=(o[...,3]>0)&~nd.binary_dilation(P,iterations=2)&((np.arange(W)[None]<x0-1)|(np.arange(W)[None]>x1+1))&(np.arange(H)[:,None]>top-14*u)&(np.arange(H)[:,None]<end)
    h,s,v=hsv(o); shoe=(s<.22)&(v>.6)&(np.arange(H)[:,None]>y0+L*.8); hand&=~shoe
    hl,hn=nd.label(hand); far=nd.maximum(np.abs(np.arange(W)[None]-cx)*np.ones((H,1)),hl,np.arange(hn+1)) if hn else np.zeros(1); far[0]=0; hand&=(far>w*.72)[hl]&(np.abs(np.arange(W)[None]-cx)>w*.6)   # 몸통 옆선은 치마에 덮인다
    o=dye(o,P,*LEGS); im=canvas(o); d=ImageDraw.Draw(im); K,D,M,Lt=c
    for t in range(tiers,0,-1):
        bot=top+L*t/tiers+5*u; wb=w*(1+(flare-1)*t/tiers); tp=top+L*(t-1)/tiers*.9; wt=w*(1+(flare-1)*(t-1)/tiers*.9); n=5 if H>220 else 4
        def shape(e,col):
            pts=[((cx-wt/2-e)*SS,(tp-e)*SS),((cx+wt/2+e)*SS,(tp-e)*SS),((cx+wb/2+e)*SS,(bot+slant*L)*SS),((cx-wb/2-e)*SS,(bot-slant*L)*SS)]; d.polygon(pts,fill=col)
            for i in range(n):
                f=(i+.5)/n; x=cx-wb/2+wb*f; y=bot-slant*L+2*slant*L*f; r=wb/n/2+e; d.ellipse([(x-r)*SS,(y-r*.62)*SS,(x+r)*SS,(y+r*.62)*SS],fill=col)
        shape(2.2*u,K); shape(0,M)
        for i in range(1,n): f=i/n; d.line([((cx-wt/2+wt*f)*SS,(tp+2*u)*SS),((cx-wb/2+wb*f)*SS,(bot-slant*L+2*slant*L*f)*SS)],fill=D,width=max(2,int(2.4*u*SS)))
        for i in range(n): f=(i+.3)/n; d.line([((cx-wt/2+wt*f)*SS,(tp+4*u)*SS),((cx-wb/2+wb*f)*SS,(bot-4*u-slant*L+2*slant*L*f)*SS)],fill=Lt,width=max(2,int(2.6*u*SS)))
    if belt: d.rectangle([(cx-w/2-1*u)*SS,(top-3*u)*SS,(cx+w/2+1*u)*SS,(top+4*u)*SS],fill=belt)
    if knot:   # 옷깃의 단추를 가리는 가슴 리본
        fx,chin,_,fw=face(o); bow(im,cx*.45*SS+fx*.55*SS,(chin+(y0-chin)*.42)*SS,fw*.13*SS,*knot)
    return over(o,im,hand)
SILK=('#4c5378','#aab4d6','#eef1fb','#ffffff')
def white_top(o,m,line):
    """줄무늬를 없애고 한 벌의 흰 윗도리로"""
    q=mic(o); S=(m['navy']|m['white']|m['green'])&~q; l=o[...,:3].astype(np.float32)@np.array([.3,.59,.11],np.float32); r=o.copy()
    for k in ('navy','white','green'):
        z=m[k]&~q
        if z.any(): lo,hi=np.percentile(l[z],8),np.percentile(l[z],70); r=dye(r,z,*line,lo=lo,hi=hi)
    return r
def liv_stage(o):
    """무대: 은빛 허리띠를 맨 흰 주름치마"""
    m=rugby(o); return skirt(white_top(o,m,('#b9c2de','#eef1fb','#ffffff')),m,SILK,1.55,.58,1,'#b9c6ee',0,('#b9c6ee','#6f78a4','#ffffff'))
def may_stage(o):
    """무대: 세 겹으로 부푼 흰 치마에 민트 머리핀"""
    m=rugby(o); fx,chin,top,fw=face(o); r=skirt(white_top(o,m,('#b4d0c8','#f0faf6','#ffffff')),m,('#47685f','#a4cfc2','#f0fbf7','#ffffff'),1.7,.6,3,None,0,('#a8ead2','#3f7a68','#ffffff'))
    r=grow(r,8); fx,chin,top,fw=face(r); im=canvas(r); u=fw/100*SS; bow(im,(fx-fw*.46)*SS,(top-fw*.12)*SS,17*u,'#c8f4e4','#3f7a68','#ffffff'); return trim(over(r,im))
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
def zena_body(b,c1,c2,c3,dress=None):
    """리브의 몸에서 머리를 떼고 색을 바꾼다. dress를 주면 흰 윗도리에 치마를 덧그린다."""
    m=rugby(b); h,s,v=hsv(b); H=b.shape[0]; fx,chin,_,_=face(b); Y=np.arange(H)[:,None]*np.ones((1,b.shape[1]))
    c=b[...,:3].astype(int); hair=(v<.34)&(c[...,2]-c[...,0]<14)&(Y<chin+(H-chin)*.3)&~m['navy']
    if dress:
        w=b.shape[1]; r=skirt(white_top(b,m,c1),m,*dress); pad=(r.shape[1]-w)//2; cut=np.pad((Y<=chin-3)|hair,((0,r.shape[0]-H),(pad,pad))); r[...,3][cut]=0; return r,fx+pad,chin
    b=dye(b,m['navy'],*c1); b=dye(b,m['white'],*c2); b=dye(b,m['pants'],*c3)
    b[...,3]=np.where((Y>chin-3)&~hair,b[...,3],0); return b,fx,chin
def zena_mix(pose,cols,bodypose=None,dx=0,dy=0,dress=None):
    z=rd(f'm3_{pose}'); head,tail,zx,zc=zena_head(z); b,bx,bc=zena_body(rd(f'm4_{bodypose or pose}'),*cols,dress)
    if pose=='front': pass
    H=max(zc+(b.shape[0]-bc),z.shape[0])+8; L=max(zx,bx+dx)+30; W=L+max(z.shape[1]-zx,b.shape[1]-bx)+30
    C=Image.new('RGBA',(W,H+10)); P=lambda im,x,y:C.alpha_composite(Image.fromarray(im),(int(x),int(y)))
    P(tail,L-zx,0); P(b,L-bx+dx,zc-bc+dy); P(head,L-zx,0)
    r=np.asarray(C).copy(); ys,xs=np.where(r[...,3]>40); return r[ys.min():ys.max()+1,xs.min():xs.max()+1]
ZD=(('#2f7a44','#56b36a','#a4e2a0'),('#cdbb98','#f4ead0','#fffaf0'),('#5a3c28','#8a6244','#b98c68'))
ZS=(('#c8c0b4','#f8f3ea','#ffffff'),None,None)
def zena_stage(pose,bodypose):
    """무대: 한쪽이 길게 흐르는 흰 치마와 머리의 흰 꽃"""
    r=grow(zena_mix(pose,ZS,bodypose,dress=(('#6a5a3c','#cdbf9c','#f7f3e8','#ffffff'),1.6,.84,1,'#e6c877',.06,('#f2dc9c','#8a6a30','#ffffff'))),8); fx,chin,top,fw=face(r); im=canvas(r); u=fw/100*SS
    for dx,dy,q in ((.50,-.02,15),(.40,-.20,12),(.58,.14,10)): flower(im,(fx+fw*dx)*SS,(top+fw*dy)*SS,q*u,'#ffffff','#7a6a86','#ffd98a')
    return trim(over(r,im))
def all_looks(who):
    """멤버 한 명의 모든 모습. 열쇠는 `멤버 또는 의상 id|동작`"""
    P=['front','idle','run','act','cheer']; out={}; same=lambda o:o
    def put(k,f,src,poses=P):
        for p in poses: out[f'{k}|{p}']=f(rd(f'{src}_{p}'))
    if who=='woni': put('woni',same,'m1'); put('woni:geoje',woni_geoje,'m1'); put('woni:stage',woni_stage,'m1')
    if who=='minami': 
        for p in P: out[f'minami|{p}']=mina_base(rd(f'm2_{p}'),p); out[f'minami:stage|{p}']=mina_stage(rd(f'm2_{p}'),p)
        put('minami:geoje',same,'m2')   # 시트의 갸루 차림이 거제 의상이다
    if who=='zena':
        # 부채춤은 빛줄기가 몸을 가려, 기술 동작은 걷는 머리에 리브의 몸짓을 붙인다
        for p in P: out[f'zena|{p}']=zena_mix({'act':'run'}.get(p,p),ZD,p); out[f'zena:stage|{p}']=zena_stage({'act':'run'}.get(p,p),p)
        put('zena:silla',same,'m3')
    if who=='liv': put('liv',same,'m4'); put('liv:stage',liv_stage,'m4')
    if who=='may': Q=['front','idle','run','cheer']; put('may',same,'m5',Q); put('may:stage',may_stage,'m5',Q)
    return out
