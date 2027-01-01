"""1장 방해꾼·보스. 결과를 art/sprites/cut/에 둔다(고쳤을 때만 python3 tools/sprites/chapter1.py).
시트 원본(NO.06~10)을 크게 내려받지 못해 같은 디자인을 직접 그린다.
모양을 크게 칠한 뒤 높낮이를 셈해 네 단계로 명암을 넣고, 다른 그림과 같은 규칙으로 줄인다."""
import math
from multiprocessing import Pool
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd

S=6
def hx(s): return np.array([int(s[i:i+2],16) for i in (1,3,5)],np.float32)
class Art:
    def __init__(s,w,h): s.w,s.h=w*S,h*S; s.c=np.zeros((s.h,s.w,4),np.float32)
    def mask(s,f):
        im=Image.new('L',(s.w,s.h)); f(ImageDraw.Draw(im)); return np.asarray(im)>127
    def solid(s,m,tones,line='#140c1e',lw=1.1,depth=9,soft=2.):
        """tones: 어두움→밝음. 가장자리에서의 거리로 둥근 높낮이를 만들어 왼쪽 위에서 비춘다."""
        if line:
            o=nd.distance_transform_edt(~m)<=lw*S; s.c[o]=[*hx(line),255]
        d=np.minimum(nd.distance_transform_edt(m),depth*S)/(depth*S); z=np.sqrt(np.clip(1-(1-d)**2,0,1))*depth*S; z=nd.gaussian_filter(z,soft*S)
        gy,gx=np.gradient(z); n=np.sqrt(gx*gx+gy*gy+1); l=(gx*.5+gy*.72+.55)/n
        k=len(tones); q=np.digitize(l,np.linspace(.02,.86,k-1)) if k>1 else np.zeros_like(l,int); q=np.clip(q,0,k-1)
        T=np.stack([hx(t) for t in tones]); s.c[m]=np.concatenate([T[q[m]],np.full((m.sum(),1),255)],1); return m
    def paint(s,m,color,clip=None): 
        if clip is not None: m=m&clip
        s.c[m]=[*hx(color),255]
    def out(s): 
        a=s.c[...,3]>0; ys,xs=np.where(a); return s.c.astype(np.uint8)[ys.min():ys.max()+1,xs.min():xs.max()+1]
P=lambda *v:[x*S for x in v]
def ell(cx,cy,rx,ry): return lambda d:d.ellipse(P(cx-rx,cy-ry,cx+rx,cy+ry),fill=255)
def poly(*p): return lambda d:d.polygon([(x*S,y*S) for x,y in p],fill=255)
def path(pts,w): 
    def f(d):
        q=[(x*S,y*S) for x,y in pts]; d.line(q,fill=255,width=int(w*S),joint='curve')
        for x,y in (q[0],q[-1]): r=w*S/2; d.ellipse([x-r,y-r,x+r,y+r],fill=255)
    return f
def curve(f,a,b,n=40): return [f(a+(b-a)*i/n) for i in range(n+1)]
def drop(A,x,y,r=2.2,ang=0):
    p=[(x,y-r*2.1),(x+r,y),(x,y+r),(x-r,y)]; c,s=math.cos(ang),math.sin(ang); p=[(x+(a-x)*c-(b-y)*s,y+(a-x)*s+(b-y)*c) for a,b in p]
    m=A.mask(lambda d:(poly(*p)(d),ell(x,y,r,r)(d))); A.solid(m,['#4fb0e8','#9fe0ff','#e8fbff'],'#123a6a',.8,2,.4)
def eye(A,x,y,rx,ry,px,py,pr,iris='#1a1026',white='#ffffff'):
    A.solid(A.mask(ell(x,y,rx,ry)),[white],'#140c1e',.9); A.paint(A.mask(ell(x+px,y+py,pr,pr*1.1)),iris); A.paint(A.mask(ell(x+px-pr*.35,y+py-pr*.4,pr*.38,pr*.38)),'#ffffff')
PUR=['#3d2a78','#5a45a8','#7a6cc8','#a99cf0']
def yarn(A,body,cx,cy,rx,ry,seed=0):
    for k,(ang,n) in enumerate(((.5,7),(-.6,7),(1.5,4))):
        c,s=math.cos(ang),math.sin(ang)
        for i in range(n):
            t=(i+.5)/n*2-1; pts=[]
            for u in np.linspace(-1.1,1.1,30):
                x=u; y=t+.28*(1-u*u)*(1 if k!=1 else -1); pts.append((cx+(x*c-y*s)*rx,cy+(x*s+y*c)*ry))
            reg=A.mask(ell(cx+(-.35+.5*k)*rx*.7,cy+(-.3+.35*k)*ry,rx*(.95-.1*k),ry*(.8-.12*k)))
            A.paint(A.mask(path(pts,.75)),'#33226a',body&reg); A.paint(A.mask(path([(x-.5,y-.8) for x,y in pts],.5)),'#b9aef6',body&reg)
def jitter(p):
    A=Art(110,80); cx=50; cy,rx,ry={'front':(50,22,20),'attack':(52,26,17),'hit':(60,25,10)}[p]
    if p=='hit':
        for sx in (-1,1): A.solid(A.mask(path([(cx+sx*(18+i*1.0),66+math.sin(i*.8)*2.6) for i in range(22)],1.8)),PUR[1:3],lw=.9,depth=2,soft=.3)
    th=curve(lambda t:(cx+2+math.sin(t*3.6)*6*t,cy-ry+1-t*13),0,1)+curve(lambda t:(cx+2+math.sin(3.6)*6+math.cos(math.pi*t+math.pi)*4+4,cy-ry-12-math.sin(math.pi*t)*3+t*5),0,1)
    A.solid(A.mask(path(th,2.1)),PUR[1:],lw=.95,depth=2,soft=.3)
    b=A.mask(ell(cx,cy,rx,ry)); A.solid(b,PUR,depth=16,soft=3); yarn(A,b,cx,cy,rx,ry)
    A.solid(A.mask(ell(cx,cy+ry*.5,4.2,3)),PUR[1:],'#33226a',.8,3,.4)
    if p=='front': eye(A,cx-8,cy-2,4,4.6,1,.5,2.2); eye(A,cx+7,cy-2,4,4.6,1,.5,2.2)
    if p=='attack': eye(A,cx-9,cy-2,5,5.2,1.2,0,1.4); eye(A,cx+9,cy-2,5,5.2,1.2,0,1.4); A.solid(A.mask(path([(cx-5+i*1.6,cy+7.5+(i%2)*1.8) for i in range(7)],1)),['#1a1026'],None)
    if p=='hit':
        for sx in (-8,8): A.paint(A.mask(path([(cx+sx-3,cy-3),(cx+sx,cy-1),(cx+sx-3,cy+1)] if sx<0 else [(cx+sx+3,cy-3),(cx+sx,cy-1),(cx+sx+3,cy+1)],1.3)),'#1a1026')
    D={'front':[(-25,-10,-.6),(25,-12,.6),(21,-20,.5),(-20,-19,-.5)],'attack':[(-34,-8,-1),(34,-8,1),(-30,-20,-.8),(30,-20,.8),(-37,4,-1.4),(37,4,1.4)],'hit':[(-14,-18,-.5),(16,-18,.5)]}[p]
    for x,y,a in D: drop(A,cx+x,cy+y,2.3,a)
    return A
GOLD=['#a8701c','#d9a42c','#f2cf48','#fff2a0']
def offkey(p):
    A=Art(130,90); cx,cy=40,58; tilt={'front':0,'attack':-.12,'hit':.34}[p]; c,s=math.cos(tilt),math.sin(tilt)
    R=lambda x,y:(cx+(x*c-y*s),cy+(x*s+y*c))
    if p!='hit':
        A.solid(A.mask(lambda d:(poly((18,76),(34,72),(38,80),(20,83))(d),poly((44,80),(48,73),(66,75),(62,83))(d))),['#4a4e66','#7a8098','#b8bed0'],depth=3,soft=.5)
        for y in (77,80): A.paint(A.mask(path([(20,y),(36,y-2)],.6)),'#2a2c40'); A.paint(A.mask(path([(47,y-1),(63,y)],.6)),'#2a2c40')
    A.solid(A.mask(lambda d:(ell(*R(-7,19),4.5,2.8)(d),ell(*R(7,19),4.5,2.8)(d))),['#c8452c','#ff7a5a'],depth=2,soft=.3)
    A.solid(A.mask(poly(R(11,-8),R(15.5,-8),R(15.5,-46),R(11,-46))),GOLD[1:],depth=3,soft=.4)
    A.solid(A.mask(poly(R(13,-47),R(30,-38),R(24,-31),R(34,-24),R(27,-15),R(29,-24),R(19,-28),R(24,-35),R(13,-38))),GOLD,depth=4,soft=.6)
    b=A.mask(lambda d:d.polygon([tuple(np.array(R(20*math.cos(t),17.5*math.sin(t)))*S) for t in np.linspace(0,6.283,60)],fill=255)); A.solid(b,GOLD,depth=14,soft=2.6)
    A.paint(A.mask(path([R(4,-17),R(7,-12),R(3,-9),R(8,-4),R(5,-1)],1.3)),'#8a3a1c',b); A.paint(A.mask(path([R(15,8),R(11,10),R(13,14)],1.1)),'#8a3a1c',b)
    for x in (-13,11): A.paint(A.mask(ell(*R(x,5),3,2)),'#ff9a7a',b)
    if p=='front':
        for x in (-8,5): A.paint(A.mask(ell(*R(x,-1),2.3,3.2)),'#2a1608'); A.paint(A.mask(ell(*R(x-.7,-2.2),.9,1)),'#ffffff')
        A.paint(A.mask(path([R(-5,7),R(-3,9),R(-1,7),R(1,9),R(3,7)],1.2)),'#2a1608')
    if p=='attack':
        A.paint(A.mask(path([R(-11,-5),R(-5,-3)],1.6)),'#2a1608'); A.paint(A.mask(path([R(7,-3),R(13,-5)],1.6)),'#2a1608')
        for x in (-7,8): A.paint(A.mask(ell(*R(x,-.5),2,2.2)),'#2a1608')
        A.solid(A.mask(ell(*R(3,9),6,6.4)),['#7a1c1c'],'#2a1608',.9); A.paint(A.mask(ell(*R(3,12.5),4,2.6)),'#ff7a7a')
        z=[(64+i*4.4,60+(-1)**i*(5+i*.55)) for i in range(12)]; A.solid(A.mask(path(z,2.4)),['#ff5a3a','#ff9a7a'],'#7a1c1c',.8,2,.3)
    if p=='hit':
        for x in (-8,6): A.paint(A.mask(path([R(x-2.6,-3.5),R(x+1.4,-1),R(x-2.6,1.5)] if x<0 else [R(x+2.6,-3.5),R(x-1.4,-1),R(x+2.6,1.5)],1.4)),'#2a1608')
        A.solid(A.mask(ell(*R(-1,8),3,2.6)),['#7a1c1c'],'#2a1608',.7)
        for x,y in ((72,40),(80,54)): A.solid(A.mask(lambda d,x=x,y=y:(ell(x,y,2.6,2)(d),path([(x+2,y),(x+2,y-8),(x+6,y-6)],1.1)(d))),['#ff7a5a'],'#7a1c1c',.7)
    return A
STEEL=['#23263a','#3a3f58','#565c7a','#8890b0']
def lagcam(p):
    A=Art(150,90); cx,cy=46,40; tilt={'front':0,'attack':-.05,'hit':-.3}[p]; c,s=math.cos(tilt),math.sin(tilt); R=lambda x,y:(cx+(x*c-y*s),cy+(x*s+y*c))
    Q=lambda x0,y0,x1,y1:poly(R(x0,y0),R(x1,y0),R(x1,y1),R(x0,y1))
    for dx,fx in ((-10,-19),(0,-1),(10,18)):
        A.solid(A.mask(path([R(dx,14),R((dx+fx)/2-1,25),R(fx,34)],3.6)),STEEL[:3],depth=2.4,soft=.4); A.solid(A.mask(ell(*R(fx,35),3.8,2.4)),STEEL[1:],depth=2,soft=.3)
    A.solid(A.mask(Q(-9,-22,9,-14)),STEEL[1:],depth=3,soft=.5)                     # 손잡이
    A.solid(A.mask(lambda d:(Q(21,-10,38,9)(d))),STEEL[:3],depth=3,soft=.6); A.paint(A.mask(Q(24,-7,36,6)),'#0c2038')   # 옆 화면
    for i in range(7):
        t=i/8*6.283-1.2; A.paint(A.mask(ell(*R(30+4*math.cos(t),-.5+4*math.sin(t)),1.1,1.1)),['#1c6a9a','#2a8ac0','#3aa8dc','#4fc4ee','#6fe0ff','#a8f0ff','#e0fcff'][i])
    b=A.mask(Q(-22,-15,21,15)); A.solid(b,STEEL,depth=7,soft=1.4)
    A.solid(A.mask(Q(-29,-7,-22,8)),STEEL[:3],depth=3,soft=.5)
    A.paint(A.mask(Q(-19,-12,-8,-10)),'#a8b0cc'); A.solid(A.mask(ell(*R(16,-11),1.8,1.8)),['#ff4a4a'],'#23101a',.6)
    A.solid(A.mask(ell(*R(0,1),12.5,12.5)),STEEL[:3],depth=4,soft=.6); A.solid(A.mask(ell(*R(0,1),9.3,9.3)),['#0a1c34','#12365c'],'#0a1020',.7,6,1)
    if p=='hit':
        A.paint(A.mask(path([R(-5,-4),R(5,6)],1.8)),'#6fe0ff'); A.paint(A.mask(path([R(5,-4),R(-5,6)],1.8)),'#6fe0ff')
    else:
        A.paint(A.mask(ell(*R(0,1),6,6)),'#2aa4e0'); A.paint(A.mask(ell(*R(0,1),4,4)),'#9ff0ff'); A.paint(A.mask(ell(*R(.5,1.3),2,2.4)),'#08203c'); A.paint(A.mask(ell(*R(-3,-2.6),1.8,1.8)),'#ffffff')
    for x,y,w,h,k in ((-27,-18,6,4,'#6fe0ff'),(-20,-20,4,3,'#ffffff'),(-32,-13,4,3,'#2aa4e0'),(-16,-16,5,3,'#e0fcff'),(-25,-12,4,3,'#ffffff')): A.paint(A.mask(Q(x,y,x+w,y+h)),k)
    if p=='attack':
        for i,(w,h) in enumerate(((9,8),(7,7),(9,9),(6,6),(8,8),(5,5))): x=27+i*12; m=A.mask(Q(x,1-h/2,x+w,1+h/2)); A.solid(m,['#2aa4e0'],'#0c3a68',.9); A.paint(A.mask(Q(x+1.5,1-h/2+1.5,x+w-1.5,1+h/2-2)),'#c8f8ff')
    if p=='hit':
        for x,y,w in ((26,-22,5),(34,-16,4),(40,-26,3),(44,-10,4),(36,-30,3)): A.solid(A.mask(Q(x,y,x+w,y+w)),['#6fe0ff'],'#0c3a68',.7)
    return A
DK=['#241a56','#382b78','#4f4098','#7464c0']; CL=['#3c4058','#5a6080','#8890b0','#c0c8de']
def fright(p):
    A=Art(150,130); cx=70; w,top={'front':(33,40),'attack':(31,34),'hit':(37,56)}[p]; foot=118
    pts=[(cx-w*.62,top+6),(cx-w*.3,top-2),(cx+w*.3,top-2),(cx+w*.62,top+6),(cx+w*.86,top+(foot-top)*.48),(cx+w*1.14,foot-8),(cx+w*1.02,foot),(cx-w*1.02,foot),(cx-w*1.14,foot-8),(cx-w*.86,top+(foot-top)*.48)]
    m=nd.gaussian_filter(A.mask(poly(*pts)).astype(np.float32),5*S)>.5
    arms=A.mask(lambda d:[path([(cx+q*w*.8,top+30),(cx+q*(w+6),top+12),(cx+q*(w-4),top-8)],9)(d) for q in (-1,1)]) if p=='attack' else A.mask(lambda d:[path([(cx+q*w*.86,top+(foot-top)*.42),(cx+q*(w+3),top+(foot-top)*.7)],9)(d) for q in (-1,1)])
    A.solid(arms,DK,depth=5,soft=1.2); A.solid(m,DK,depth=20,soft=4)
    bx,by=cx,top+(foot-top)*.66; r=17 if p!='hit' else 13
    A.solid(A.mask(ell(bx,by,r,r*.95)),['#1c1448','#2a1f60'],'#140c36',.8,8,1.5)
    sp=curve(lambda t:(bx+math.cos(t*15+(1 if p=='attack' else 0))*t*(r-2.5),by+math.sin(t*15+(1 if p=='attack' else 0))*t*(r-2.5)*.95),.03,1,120); A.paint(A.mask(path(sp,2.7)),'#7ad8f8'); A.paint(A.mask(path([(x-.5,y-.6) for x,y in sp],1.2)),'#dffaff')
    ey=top+17 if p!='hit' else top+14
    for q in (-1,1):
        if p=='hit': A.paint(A.mask(path([(cx+q*16,ey-4),(cx+q*10,ey),(cx+q*16,ey+4)],2.2)),'#0e0828')
        else:
            eye(A,cx+q*12,ey,5.4,6 if p=='front' else 6.6,0,1,2.6 if p=='front' else 1.8); A.solid(A.mask(path([(cx+q*18,ey-7),(cx+q*8,ey-10)],2)),[DK[0]],None)
    mo=ey+11; A.paint(A.mask(path([(cx-7+i*2.4,mo+(i%2)*2.2) for i in range(7)],1.6)),'#0e0828')
    cy=top-8 if p!='attack' else top-12
    cl=A.mask(lambda d:[ell(cx+x,cy+y,a,b)(d) for x,y,a,b in ((-22,4,12,9),(-9,-5,14,12),(8,-7,15,13),(23,3,12,9),(0,5,24,8))]); A.solid(cl,CL,depth=10,soft=1.8)
    if p=='attack':
        for i,(x,y) in enumerate(((-44,20),(-50,46),(45,18),(51,44),(-41,70),(43,70),(-56,8),(57,10))): drop(A,cx+x,top+y,3,(.2 if x>0 else -.2))
    else:
        for x,y in ((-w*.72,18),(w*.74,14),(-w*.8,34),(w*.84,36)): drop(A,cx+x,top+y+4,2.5,0)
    return A
WH=['#7a78b8','#a8aee0','#d2d8f4','#f6f8ff']
def sign(A,cx,cy,w,h,ang=0,txt='0'):
    c,s=math.cos(ang),math.sin(ang); R=lambda x,y:(cx+x*c-y*s,cy+x*s+y*c); Q=lambda a,b:poly(R(-a,-b),R(a,-b),R(a,b),R(-a,b))
    A.solid(A.mask(Q(w,h)),['#5a3c24','#8a6040','#b98a60'],depth=3,soft=.4); A.solid(A.mask(Q(w-3.2,h-3.2)),['#e0c8a0','#f6e6c4'],'#5a3c24',.5,6,1)
    k=h/15
    o=A.mask(lambda d:d.polygon([tuple(np.array(R(6.2*k*math.cos(t),9*k*math.sin(t)))*S) for t in np.linspace(0,6.283,50)],fill=255)); i=A.mask(lambda d:d.polygon([tuple(np.array(R(2.6*k*math.cos(t),5.2*k*math.sin(t)))*S) for t in np.linspace(0,6.283,50)],fill=255))
    if txt=='0': A.paint(o&~i,'#1c1420')
    else: A.paint(A.mask(Q(1.8*k,9*k)),'#1c1420'); A.paint(A.mask(path([R(5*k,-5*k),R(0,-9*k)],3.2*k)),'#1c1420')   # 게임에서 왼쪽을 보게 뒤집으므로 거꾸로 쓴다
def zero(p):
    A=Art(190,170); tilt={'front':0,'attack':0,'hit':.16}[p]; cx=95; top=18; foot=128
    def X(x,y): return (cx+x+(foot-y)*tilt,y)
    L=[X(38*math.sin(t)*1.0,top+34-34*math.cos(t)) for t in np.linspace(-1.57,1.57,30)]
    fl={'front':44,'attack':58,'hit':48}[p]
    R_=[X(38+(fl-38)*((y-52)/76)**1.6,y) for y in np.linspace(52,foot,14)]; Lf=[X(-(38+(fl-38)*((y-52)/76)**1.6),y) for y in np.linspace(foot,52,14)]
    hem=[X(fl-2*fl*i/14,foot+(9 if i%2 else -2)) for i in range(1,14)]
    body=A.mask(poly(*(L+R_+hem+Lf))); body=nd.gaussian_filter(body.astype(np.float32),1.3*S)>.5
    if p=='attack':
        arm=A.mask(lambda d:[path([(cx+q*30,60),(cx+q*56,78),(cx+q*50,98)],20)(d) for q in (-1,1)]); body=body|arm
    A.solid(body,WH,'#2a2250',1.2,22,4)
    for x in (-26,-9,10,27): A.paint(A.mask(path([X(x*.8,96),X(x,108),X(x*1.08,122)],2)),WH[1],body)
    rng=np.random.default_rng(7); 
    for i in range(46):
        x=-fl+2*fl*rng.random(); y=foot+rng.random()**1.4*24-2; w=3.4-(y-foot)*.07+rng.random(); a,b=X(x,y); k=['#5a45a8','#7a6cc8','#a99cf0','#d2d8f4'][int(rng.integers(4))]
        A.solid(A.mask(poly((a,b),(a+w,b),(a+w,b+w),(a,b+w))),[k],'#2a2250',.5)
    ey=58
    for q in (-1,1):
        x=q*14; wd,hg=(8,6.5) if p!='hit' else (7,8.5); m=A.mask(poly(X(x-wd,ey-hg),X(x+wd,ey-hg),X(x+wd,ey+hg),X(x-wd,ey+hg))); A.solid(m,['#1a1438'],'#4a3c8c',.8)
        A.paint(A.mask(poly(X(x-wd+1.6,ey-hg+1.6),X(x-wd+5,ey-hg+1.6),X(x-wd+5,ey-hg+3.2),X(x-wd+1.6,ey-hg+3.2))),'#7a6cc8')
        if p=='attack': A.paint(A.mask(path([X(x-4,ey+1),X(x+4,ey+1)],1.6)),'#ff6a8a')
    if p=='front': sign(A,cx,94,19,16); hands=((-20,96),(20,96))
    elif p=='attack': sign(A,cx,100,36,30); hands=((-38,104),(38,104))
    else: sign(A,cx+38,84,17,15,.35,'1'); hands=((26,92),(54,98))
    for x,y in hands: A.solid(A.mask(ell(cx+x,y,6.4,7.4)),WH[1:],'#2a2250',1,5,.9)
    return A
DRAW={'jitter':jitter,'offkey':offkey,'lagcam':lagcam,'fright':fright,'zeroView':zero}
def save(job):
    name,pose=job; Image.fromarray(DRAW[name](pose).out()).save(Path(__file__).resolve().parents[2] / f'art/sprites/cut/{name}_{pose}.png', optimize=True)
if __name__ == '__main__':
    with Pool() as pool: pool.map(save, [(n, p) for n in DRAW for p in ('front', 'attack', 'hit')], chunksize=1)
