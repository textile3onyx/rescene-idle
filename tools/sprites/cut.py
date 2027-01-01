"""1단계. 디자인 시트에서 그림만 오려 art/sprites/cut/에 둔다. 시트가 바뀌었을 때만 돌린다.

쓰는 법: python3 tools/sprites/cut.py <멤버 시트 폴더> <방해꾼·인물 시트 폴더>
  멤버 시트: 1.jpg 원이 · 2.jpg 미나미 · 3.jpg 제나 · 4.jpg 리브 · 5.jpg 메이 (2000x1125)
  나머지 시트: 13.png … 61.png, 의상 62.png … 70.png, 일본편·백제 자객·응원군 71.png … 83.png (1536x864). 번호는 art/sheets/prompts.md의 NO.와 같다
시트 원본은 크고 다른 글자와 장식이 섞여 있어 저장소에 넣지 않는다.
도면의 남색 바탕과 격자선을 바깥에서부터 채워 지우고, 남은 덩어리 가운데 몸을 고른다.
"""
import sys
from multiprocessing import Pool
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage as nd
OUT = Path(__file__).resolve().parents[2] / 'art/sprites/cut'
LINE=np.array([90,160,215],np.float32)
def load(no): return np.asarray(Image.open(Path(sys.argv[1]) / f'{no}.jpg' if no < 6 else Path(sys.argv[2]) / f'{no}.png').convert('RGB')).astype(np.float32)
def paper(a,tol=30):
    """바탕색·격자선에 가까운 점(거리)과 그 점이 격자선 쪽으로 얼마나 밝은지"""
    h,w,_=a.shape; small=a[::8,::8]
    bg=np.stack([np.asarray(Image.fromarray(nd.median_filter(small[...,c],size=25)).resize((w,h),Image.BILINEAR)) for c in range(3)],-1)
    d=LINE-bg; L=(d*d).sum(-1)
    t=np.clip(((a-bg)*d).sum(-1)/L,-0.15,1.1)
    dist=np.sqrt(((a-(bg+t[...,None]*d))**2).sum(-1))
    green=(a[...,1]-a[...,0])>18          # 남색 바지·외곽선과 가르는 조건
    return (dist<tol)&green, dist, t
def split(a,tol=30):
    near,dist,t=paper(a,tol)
    lab,n=nd.label(near); sz=nd.sum(near,lab,np.arange(n+1))
    edge=np.unique(np.concatenate([lab[0],lab[-1],lab[:,0],lab[:,-1]]))
    gone=(sz>900); gone[edge]=True; gone[0]=False
    return ~gone[lab], near, dist, t
def figure(a,parts,box,holes=True,shadow=True,iters=1,extra=0):
    """box 안에서 가장 큰 덩어리를 오린다. extra>0이면 그보다 큰 곁덩어리도 함께 담는다."""
    fg,near,dist,t=parts; x0,y0,x1,y1=box
    f=fg[y0:y1,x0:x1].copy(); c=a[y0:y1,x0:x1]; r,g,b=c[...,0],c[...,1],c[...,2]
    if shadow:
        ys=np.where(nd.binary_opening(f,iterations=2).any(1))[0]; bot=ys.max(); top=ys.min()
        sh=((g-r)>14)&(b-r>22)&(b<118)&(r<48)
        low=np.zeros_like(f); low[int(bot-(bot-top)*0.12):]=1
        f&=~(sh&low)
    if holes:
        h=near[y0:y1,x0:x1]&(t[y0:y1,x0:x1]<.45)&(dist[y0:y1,x0:x1]<24)&f
        lab,n=nd.label(h); sz=nd.sum(h,lab,np.arange(n+1)); sz[0]=0
        f&=~(sz>14)[lab]
    core=nd.binary_opening(f,iterations=iters)
    lab,n=nd.label(core); sz=nd.sum(core,lab,np.arange(n+1)); sz[0]=0
    keep=np.zeros(n+1,bool); keep[int(np.argmax(sz))]=True
    if extra: keep|=sz>extra
    m=nd.binary_dilation(keep[lab],iterations=iters+1)&f
    ys,xs=np.where(m)
    return np.dstack([c,m*255.]).astype(np.uint8)[ys.min():ys.max()+1,xs.min():xs.max()+1]
BOX={1:dict(front=(170,200,385,520),idle=(535,895,680,1075),run=(740,895,880,1075),act=(985,942,1185,1075),acth=(985,895,1108,942),cheer=(1260,895,1390,1075)),
2:dict(front=(190,200,415,520),idle=(540,890,695,1075),run=(760,890,920,1075),act=(990,890,1135,1075),cheer=(1255,890,1385,1075)),
3:dict(front=(200,200,410,520),idle=(545,890,690,1075),run=(770,890,900,1075),act=(975,890,1180,1075),cheer=(1260,890,1390,1075)),
4:dict(front=(215,180,395,520),idle=(560,885,690,1075),run=(780,885,905,1075),act=(1010,885,1130,1075),cheer=(1265,885,1375,1075)),
5:dict(front=(200,200,410,520),idle=(560,895,690,1075),run=(770,895,905,1075),act=(1000,560,1190,795),cheer=(1260,895,1380,1075))}
def drop(o,rule,low=0.,size=10):
    """rule에 맞는 점이 size보다 크게 뭉친 곳을 지운다. low는 그 아래(높이 비율)만 본다."""
    c=o[...,:3].astype(np.float32); r,g,b=c[...,0],c[...,1],c[...,2]; a=o[...,3]>0
    k=rule(r,g,b)&a; k[:int(len(k)*low)]=0
    lab,n=nd.label(k,structure=np.ones((3,3))); sz=nd.sum(k,lab,np.arange(n+1)); sz[0]=0
    a&=~(sz>size)[lab]
    lab,n=nd.label(nd.binary_opening(a)); sz=nd.sum(a,lab,np.arange(n+1)); sz[0]=0
    a=nd.binary_dilation(sz[lab]>40,iterations=2)&a
    o=o.copy(); o[...,3]=a*255
    ys,xs=np.where(a); return o[ys.min():ys.max()+1,xs.min():xs.max()+1]
NAVY=lambda r,g,b:(r<48)&(b>52)&(b-r>42)&(g-r>10)&(b<150)
def members(no):
    a=load(no); p=split(a,34); d={}
    for k,bx in BOX[no].items():
        if k=='acth': continue
        if no==1 and k=='act':
            fg=p[0].copy(); fg[895:948,1108:1200]=0; o=figure(a,(fg,)+p[1:],(985,895,1185,1075),extra=150)
        else: o=figure(a,p,bx,holes=no<4,shadow=k!='front')
        if no==2: o=drop(o,NAVY,size=6)
        if no>3: o=drop(o,lambda r,g,b:(g-r>20)&(b-r>52)&(r<36)&(b<135),size=5)
        if no==4 and k=='cheer': o[:int(len(o)*.1),int(o.shape[1]*.9):,3]=0   # 머리 옆 반짝이
        d[k]=o
    return f'm{no}',d
DRESS={66:dict(front=(86,135,246,384),idle=(395,615,500,785),run=(535,622,662,785),act=(700,622,820,785),cheer=(880,618,982,785)),
67:dict(front=(80,138,232,380),idle=(442,616,548,784),run=(604,616,728,784),act=(782,616,896,784),cheer=(956,616,1064,784)),
68:dict(front=(106,135,250,360),idle=(410,598,518,770),run=(546,612,674,770),act=(716,598,844,770),cheer=(898,598,1004,770)),
69:dict(front=(110,124,234,356),idle=(424,590,520,770),run=(566,598,670,770),act=(720,590,828,770),cheer=(900,590,990,770)),
70:dict(front=(83,148,216,352),idle=(413,600,520,770),run=(573,602,682,770),act=(736,596,846,770),cheer=(916,600,1018,770))}
# 의상 시트. 62 원이 거제 갸루 · 63 미나미 기본 · 64 제나 기본(정면은 팔짱 낀 두 번째 자세)
WEAR={62:dict(front=(98,143,222,345),legs=(1340,312,1414,382),idle=(392,620,502,778),run=(552,620,664,778),act=(752,616,838,778),cheer=(924,620,1032,778)),
63:dict(front=(98,143,222,334),idle=(412,606,508,772),run=(562,608,684,772),act=(736,612,850,772),cheer=(930,606,1020,772)),
64:dict(front=(920,186,1034,406),idle=(440,606,530,774),run=(580,606,692,774),act=(752,606,868,774),cheer=(954,606,1046,774))}
BG=lambda r,g,b:(r<38)&(g>44)&(b>84)&(b-r>58)&(g-r>26)&(b<155)&(g>b*.5)   # 팔과 몸 사이에 갇힌 도면 바탕
def wear(no):
    a=load(no); p=split(a,30); d={k:drop(figure(a,p,bx,shadow=False,holes=False),BG,size=6) for k,bx in WEAR[no].items()}
    if no==62:   # 정면 그림의 발은 치수선에 가려 있어 뒷모습의 발을 잇는다
        o,g=d['front'],d.pop('legs')[32:]; r=np.zeros((168+len(g),o.shape[1],4),np.uint8); r[:168]=o[:168]; r[168:,23:23+g.shape[1]]=g; d['front']=r
    return f'c{no}',d
# 원이가 정면과 환호에서 쥔 머리 없는 막대: [지울 다각형…], 막대가 머리카락에 걸친 줄
STICK={'front':([[(0,187),(28,187),(22,199),(22,206),(0,206)],[(143,187),(116,187),(121,199),(121,206),(143,206)]],(181,187),(22,120)),
'cheer':([[(0,107),(16,107),(14,114),(0,114)]],(103,107),(14,999))}
def unstick(o,polys,rows,sides):
    from PIL import ImageDraw
    im=Image.new('L',o.shape[1::-1]); d=ImageDraw.Draw(im)
    for q in polys: d.polygon(q,fill=255)
    o=o.copy(); o[...,3][np.asarray(im)>0]=0; x=np.arange(o.shape[1])[None]; y=np.arange(o.shape[0])[:,None]
    o[...,:3][(y>=rows[0])&(y<rows[1])&((x<sides[0])|(x>sides[1]))&(o[...,:3].max(-1)>70)]=(30,30,36); return o
def dress(no):
    """무대 의상 시트. 순서는 멤버 시트와 같다: 66 원이 … 70 메이"""
    a=load(no); p=split(a,30); d={k:drop(figure(a,p,bx,shadow=False),NAVY,size=6) for k,bx in DRESS[no].items()}
    if no==66: d.update({k:unstick(d[k],*q) for k,q in STICK.items()})
    return f'd{no-65}',d
KEEP={27,30,31,36,42,44,48,52,56,57,71,74,78}   # 몸에 남색이 들어 있어 얼룩 지우기를 아래쪽만 하는 것
WHOLE={71,74,78}   # 몸 빛깔이 바탕과 비슷해 얼룩을 지우면 몸이 파이는 것
DARKFOOT={13,14,16,24,42,43,45,49,50,52}
SHADE=lambda r,g,b:(r<26)&(b<72)&(b>=r+6)
def hull(a,o,bx):
    from PIL import ImageDraw
    from scipy.spatial import ConvexHull
    m=o[...,3]>0; m=nd.binary_opening(m,iterations=3); ys,xs=np.where(m); pts=np.stack([xs,ys],1); h=ConvexHull(pts)
    im=Image.new('L',(m.shape[1],m.shape[0])); ImageDraw.Draw(im).polygon([tuple(map(int,pts[i])) for i in h.vertices],fill=255)
    # 오린 그림이 시트 어디였는지 맞춰 본래 색을 되가져온다
    sub=a[bx[1]:bx[3],bx[0]:bx[2]]; c=o[...,:3].astype(np.float32); M=o[...,3]>0; best=(1e18,0,0)
    for dy in range(sub.shape[0]-m.shape[0]+1):
        for dx in range(sub.shape[1]-m.shape[1]+1):
            e=np.abs(sub[dy:dy+m.shape[0]:7,dx:dx+m.shape[1]:7]-c[::7,::7])[M[::7,::7]].sum()
            if e<best[0]: best=(e,dy,dx)
    _,dy,dx=best; r=sub[dy:dy+m.shape[0],dx:dx+m.shape[1]]
    return np.dstack([r,np.maximum(np.asarray(im),o[...,3])]).astype(np.uint8)
MOBS=[13,14,15,16,17,20,21,22,23,24,27,28,29,30,31,34,35,36,37,38,41,42,43,44,45,48,49,50,51,52,55,56,57,58,59,71,72,73,74,75,78]
def mob(no):
    a=load(no); p=split(a,18 if no==44 else 30)
    fg=p[0]
    if no==55: fg=fg.copy(); fg[205:274,760:890]=0
    p=(fg,)+p[1:]
    f=fg.copy(); f[:100]=0; f[556:]=0
    lab,n=nd.label(nd.binary_opening(f,iterations=2)); ob=nd.find_objects(lab); sz=nd.sum(f,lab,np.arange(n+1))
    L=[(o[1].start,o[0].start,o[1].stop,o[0].stop,sz[i+1]) for i,o in enumerate(ob)]
    def best(lo,hi,minh=85,ymax=999):
        c=[q for q in L if lo<(q[0]+q[2])/2<hi and q[3]-q[1]>=minh and q[1]<ymax]
        q=max(c,key=lambda q:q[4]); return (max(0,q[0]-4),max(0,q[1]-4),q[2]+4,min(556,q[3]+4))
    d={'front':best(60,262,85,260),'attack':best(600,880),'hit':best(881,1190)}
    out={}
    for k,bx in d.items():
        o=figure(a,p,bx,holes=no not in KEEP,shadow=False)
        o=drop(o,BG if no in WHOLE else NAVY,low=.86 if no in KEEP-WHOLE else 0.,size=14)
        if no in DARKFOOT: o=drop(o,SHADE,low=.9,size=8)
        if no==44: o=hull(a,o,bx)
        out[k]=o
    return str(no),out
PEOPLE={18:'front',19:'front',25:'front',26:'front',32:'front',33:'front',39:'front',40:'front',46:'hit',47:'front',53:'front',54:'front',60:'hit',61:'hit',76:'front',77:'front',79:'front'}
def person(no):
    """인물은 얼굴만 쓰므로 얼굴이 가장 잘 보이는 한 장만 오린다."""
    a=load(no); p=split(a,30); f=p[0].copy(); f[:100]=0; f[556:]=0
    lab,n=nd.label(nd.binary_opening(f,iterations=2)); ob=nd.find_objects(lab); sz=nd.sum(f,lab,np.arange(n+1))
    lo,hi=(60,262) if PEOPLE[no]=='front' else (881,1190)
    L=[(o[1].start,o[0].start,o[1].stop,o[0].stop,sz[i+1]) for i,o in enumerate(ob) if lo<(o[1].start+o[1].stop)/2<hi and o[0].stop-o[0].start>=95]
    q=max(L,key=lambda q:q[4]); o=figure(a,p,(max(0,q[0]-4),max(0,q[1]-4),q[2]+4,min(556,q[3]+4)),holes=no not in (25,26,32,33,39,40,46,47,53,54,60,61,76,77,79),shadow=False)
    return str(no),{'face':drop(o,BG,size=12) if no>70 else o}
# 응원군과 별이: 온몸을 쓴다. 차는 두 삼촌이 탄 채로 오린다
GUEST={80:dict(idle=(488,592,678,730),run=(690,580,886,722),bump=(900,592,1078,730),seonmin=(640,146,806,382),yeongwoo=(862,150,1002,382)),
81:dict(front=(80,140,214,350),idle=(482,616,566,770),run=(618,616,706,770),cheer=(896,614,1002,768)),
82:dict(idle=(460,642,562,748),run=(600,646,724,748),gather=(766,648,874,748),bark=(918,646,1012,748),front=(76,168,220,322)),
83:dict(idle=(380,602,560,730),cheer=(586,602,786,730),sway=(796,602,992,730))}
def guest(no):
    a=load(no); p=split(a,30); car=lambda k:no==80 and k in ('idle','run','bump')   # 차창 너머는 바탕색 그대로 유리로 쓴다
    return f'g{no}',{k:figure(a,p,bx,holes=False,shadow=True) if car(k) else drop(figure(a,p,bx,holes=False,shadow=False),BG,size=6) for k,bx in GUEST[no].items()}
def run(x): return members(-x) if x<0 else dress(x) if x in DRESS else wear(x) if x in WEAR else guest(x) if x in GUEST else person(x) if x in PEOPLE else mob(x)
if __name__ == '__main__':
    OUT.mkdir(parents=True, exist_ok=True)
    with Pool() as pool:
        for name, poses in pool.imap(run, [-1, -2, -3, -4, -5, *DRESS, *WEAR, *MOBS, *PEOPLE, *GUEST]):
            for pose, o in poses.items():
                if (name, pose) == ('m5', 'act'): continue   # 메이의 기술 동작은 빛줄기에 몸이 가려져 쓰지 않는다
                Image.fromarray(o).save(OUT / f'{name}_{pose}.png', optimize=True)
