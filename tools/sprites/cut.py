"""1단계. 디자인 시트에서 그림만 오려 art/sprites/cut/에 둔다. 시트가 바뀌었을 때만 돌린다.

쓰는 법: python3 tools/sprites/cut.py <멤버 시트 폴더> <방해꾼·인물 시트 폴더>
  멤버 시트: 1.jpg 원이 · 2.jpg 미나미 · 3.jpg 제나 · 4.jpg 리브 · 5.jpg 메이 (2000x1125)
  나머지 시트: 번호는 art/sheets/prompts.md의 NO.와 같다. 멤버 의상과 안무 선생님·리마인은 멤버 시트와 같은 도면 틀(1344x756), 77.png는 글자 없는 한 줄 그림(1376x768), 그 밖은 1536x864다
  뒤에 번호를 적으면 그 시트만 다시 오린다: cut.py <폴더> <폴더> 66 69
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
BG=lambda r,g,b:(r<38)&(g>44)&(b>84)&(b-r>58)&(g-r>26)&(b<155)&(g>b*.5)   # 팔과 몸 사이에 갇힌 도면 바탕
def plain(a,tol=26):
    """단색 바탕을 지운다. 팔과 머리카락 사이에 갇힌 바탕도 함께 지운다."""
    h,w,_=a.shape; edge=np.concatenate([a[:60].reshape(-1,3),a[-60:].reshape(-1,3)]); bg=np.median(edge,0)
    near=np.sqrt(((a-bg)**2).sum(-1))<tol
    lab,n=nd.label(near); sz=nd.sum(near,lab,np.arange(n+1)); sz[0]=0
    return ~(sz>12)[lab]
def bodies(no,count):
    """왼쪽부터 선 차례대로 몸을 오린다."""
    a=load(no); f=plain(a); lab,n=nd.label(f,structure=np.ones((3,3))); sz=nd.sum(f,lab,np.arange(n+1)); ob=nd.find_objects(lab)
    big=sorted(np.argsort(sz)[-count:],key=lambda i:ob[i-1][1].start); out=[]
    for i in big:
        y,x=ob[i-1]; out.append(np.dstack([a[y,x],(lab[y,x]==i)*255.]).astype(np.uint8))
    return out
# 멤버 시트와 같은 도면 틀로 받은 시트(16:9). 기술 동작은 아래 모션 칸보다 크게 그려진 가운데 포즈에서 오린다
BLUE={62:'c62',63:'c63',64:'c64',66:'d1',67:'d2',68:'d3',69:'d4',70:'d5',12:'12'}
CELL=dict(front=(150,195,395,512),idle=(520,895,690,1068),run=(725,895,930,1068),act3=(955,895,1142,1068),cheer=(1235,895,1410,1068))
def blue(no):
    a=np.asarray(Image.open(Path(sys.argv[2])/f'{no}.png').convert('RGB').resize((2000,1125),Image.LANCZOS)).astype(np.float32); p=split(a,30)
    fg=p[0].copy(); fg[560:636,912:1056]&=no!=62; p=(fg,)+p[1:]   # 머리의 꽃에 말풍선이 붙어 있다
    f=fg.copy(); f[:560]=0; f[792:]=0; f[:,1600:]=0; lab,n=nd.label(nd.binary_opening(f,iterations=2)); ob=nd.find_objects(lab); sz=nd.sum(f,lab,np.arange(n+1))
    # 가운데 줄의 포즈 두 칸: 색표와 말풍선은 낮고, 몸만 키가 크다
    L=sorted((o[1].start,o[0].start,o[1].stop,o[0].stop) for i,o in enumerate(ob) if o[0].stop-o[0].start>170 and o[1].stop-o[1].start<230 and o[1].start>620 and sz[i+1]>6000)
    x0,y0,x1,y1=L[0]; box={**CELL,**({'front':(150,195,425,512)} if no in (63,67) else {}),'act':(x0-4,y0-4,x1+4,y1+4)}
    d={k:drop(figure(a,p,bx,holes=True,shadow=k!='front'),BG,size=6) for k,bx in box.items()}
    small=d.pop('act3'); big=Image.fromarray(d['act']).convert('RGBa'); k=len(small)/len(d['act'])
    d['act']=np.asarray(big.resize((round(big.width*k),len(small)),Image.BOX).convert('RGBA'))
    return BLUE[no],{'face':d['front']} if no<60 else d
PAIR={77:('77','84')}   # 한 장에 두 사람: 복서님(식당 서버 차림)과 문구점 사장님
def pair(no): return 'pair',dict(zip(PAIR[no],bodies(no,2)))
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
PEOPLE={18:'front',19:'front',25:'front',26:'front',32:'front',33:'front',39:'front',40:'front',46:'hit',47:'front',53:'front',54:'front',60:'hit',61:'hit',76:'front',79:'front'}
def person(no):
    """인물은 얼굴만 쓰므로 얼굴이 가장 잘 보이는 한 장만 오린다."""
    a=load(no); p=split(a,30); f=p[0].copy(); f[:100]=0; f[556:]=0
    lab,n=nd.label(nd.binary_opening(f,iterations=2)); ob=nd.find_objects(lab); sz=nd.sum(f,lab,np.arange(n+1))
    lo,hi=(60,262) if PEOPLE[no]=='front' else (881,1190)
    L=[(o[1].start,o[0].start,o[1].stop,o[0].stop,sz[i+1]) for i,o in enumerate(ob) if lo<(o[1].start+o[1].stop)/2<hi and o[0].stop-o[0].start>=95]
    q=max(L,key=lambda q:q[4]); o=figure(a,p,(max(0,q[0]-4),max(0,q[1]-4),q[2]+4,min(556,q[3]+4)),holes=no not in (25,26,32,33,39,40,46,47,53,54,60,61,76,79),shadow=False)
    return str(no),{'face':drop(o,BG,size=12) if no>70 else o}
# 응원군과 별이: 온몸을 쓴다. 차는 두 삼촌이 탄 채로 오린다
GUEST={80:dict(idle=(488,592,678,730),run=(690,580,886,722),bump=(900,592,1078,730),seonmin=(640,146,806,382),yeongwoo=(862,150,1002,382)),
81:dict(front=(80,140,214,350),idle=(482,616,566,770),run=(618,616,706,770),cheer=(896,614,1002,768)),
82:dict(idle=(460,642,562,748),run=(600,646,724,748),gather=(766,648,874,748),bark=(918,646,1012,748),front=(76,168,220,322))}
# 리마인 시트(도면 틀, 1344x756 기준 자리): 세 사람이 따로 서 있어 한 무리로 세운다. 배율은 가운데 줄의 키에 맞춘다
FANS=dict(idle=((.7,(98,138,250,346)),(.7,(584,138,752,346)),(.7,(1082,142,1228,346))),
cheer=((1,(400,386,520,528)),(1,(616,388,740,531)),(1,(862,388,970,532))),
sway=((.7,(98,138,250,346)),(1.35,(672,606,760,717)),(1.35,(850,606,922,717))))
DENIM=((160,298,214,344),(438,492,482,524),(703,684,740,702))   # 바탕과 빛깔이 비슷한 청바지와 치마
def fans():
    a=np.asarray(Image.open(Path(sys.argv[2])/'83.png').convert('RGB').resize((2000,1125),Image.LANCZOS)).astype(np.float32); p=split(a,30); u=2000/1344; out={}; fg=p[0].copy(); keep=np.zeros_like(fg)
    for bx in DENIM:
        x0,y0,x1,y1=(round(v*u) for v in bx); m=nd.binary_fill_holes(nd.binary_closing(np.pad(fg[y0:y1,x0:x1],4),iterations=2))[4:-4,4:-4]
        if bx[0]==438: m|=nd.binary_fill_holes(nd.binary_opening(np.sqrt(((a[y0:y1,x0:x1]-np.array([27,74,114]))**2).sum(-1))>24))   # 뛰는 다리는 윤곽이 끊겨 있다
        fg[y0:y1,x0:x1]|=m; keep[y0:y1,x0:x1]=m
    p=(fg,p[1]&~keep)+p[2:]
    for k,row in FANS.items():
        who=[]
        for z,bx in row:
            o=drop(figure(a,p,tuple(round(v*u) for v in bx),holes=True,shadow=z!=.7),BG,size=6); q=Image.fromarray(o).convert('RGBa'); who.append(q.resize((round(q.width*z),round(q.height*z)),Image.BOX).convert('RGBA'))
        if k=='idle': out['face']=np.asarray(who[2])
        C=Image.new('RGBA',(620,320)); at=(110,246,374)
        for i in (0,2,1): q=who[i]; C.alpha_composite(q,(at[i]-q.width//2,312-q.height-(10 if k=='cheer' and i==0 else 0)))
        c=np.asarray(C); ys,xs=np.where(c[...,3]>40); out[k]=c[ys.min():312,xs.min():xs.max()+1].copy()
    return 'g83',out
def guest(no):
    a=load(no); p=split(a,30); car=lambda k:no==80 and k in ('idle','run','bump')   # 차창 너머는 바탕색 그대로 유리로 쓴다
    return f'g{no}',{k:figure(a,p,bx,holes=False,shadow=True) if car(k) else drop(figure(a,p,bx,holes=False,shadow=False),BG,size=6) for k,bx in GUEST[no].items()}
def run(x): return members(-x) if x<0 else blue(x) if x in BLUE else pair(x) if x in PAIR else guest(x) if x in GUEST else fans() if x==83 else person(x) if x in PEOPLE else mob(x)
if __name__ == '__main__':
    OUT.mkdir(parents=True, exist_ok=True)
    with Pool() as pool:
        every = [-1, -2, -3, -4, -5, *BLUE, *PAIR, *MOBS, *PEOPLE, *GUEST, 83]
        for name, poses in pool.imap(run, [int(x) for x in sys.argv[3:]] or every):
            for pose, o in poses.items():
                if name == 'pair': name_, pose_ = pose, 'face'
                else: name_, pose_ = name, pose
                if (name, pose) == ('m5', 'act'): continue   # 메이의 기술 동작은 빛줄기에 몸이 가려져 쓰지 않는다
                Image.fromarray(o).save(OUT / f'{name_}_{pose_}.png', optimize=True)
