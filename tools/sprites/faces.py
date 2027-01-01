"""인물 얼굴: 시트 앞모습에서 머리와 어깨만 오린다. 1장 두 사람은 다른 인물의 머리를 고쳐 만든다."""
from looks import *

def head(o,up=1.0):
    fx,chin,top,fw=face(o); side=int(chin*1.22*up); y1=min(o.shape[0],side); x0=fx-side//2
    C=Image.new('RGBA',(side,side)); C.alpha_composite(Image.fromarray(o[:y1]).crop((x0,0,x0+side,y1))); return np.asarray(C).copy()
def pd(o):
    """무대 감독의 머리에 빨간 모자를 거꾸로 씌운다."""
    fx,chin,top,fw=face(o); h,w=o.shape[:2]; q=4; im=Image.new('RGBA',(w*q,h*q)); d=ImageDraw.Draw(im); u=chin/100*q; cx=fx*q
    K='#3a0c10'; by=46*u
    d.pieslice([cx-54*u,-6*u,cx+54*u,by*2+2*u],180,360,fill=K); d.pieslice([cx-51*u,-3*u,cx+51*u,by*2-1*u],180,360,fill='#d8323a'); d.pieslice([cx-40*u,0,cx+12*u,by*1.5],180,300,fill='#f2686a')
    d.rounded_rectangle([cx-56*u,by-9*u,cx+56*u,by+5*u],5*u,fill=K); d.rounded_rectangle([cx-53*u,by-6*u,cx+53*u,by+2*u],4*u,fill='#b02430')
    d.pieslice([cx-15*u,by-17*u,cx+15*u,by+11*u],180,360,fill=K); d.pieslice([cx-11*u,by-13*u,cx+11*u,by+9*u],180,360,fill='#4a3228')
    b=Image.fromarray(o); b.alpha_composite(im.resize((w,h),Image.BOX)); return np.asarray(b).copy()
def coach(o):
    """매니저의 머리에 머리띠를 두르고 겉옷을 보라색으로 물들인다."""
    h,s,v=hsv(o); m=(o[...,3]>0)&(h>190)&(h<235)&(s>.3)&(yy(o)>.3); o=dye(o,m,'#4a2c8c','#8a5cd8','#c8a8ff')
    fx,chin,top,fw=face(o); H,w=o.shape[:2]; q=4; im=Image.new('RGBA',(w*q,H*q)); d=ImageDraw.Draw(im); u=chin/100*q; cx=fx*q
    d.arc([cx-47*u,14*u,cx+47*u,90*u],200,340,fill='#4a4458',width=int(11*u)); d.arc([cx-45.5*u,15.5*u,cx+45.5*u,88*u],200,340,fill='#f4f0ff',width=int(7.5*u))
    a=np.asarray(im.resize((w,H),Image.BOX)).copy(); a[...,3]=np.where(o[...,3]>0,a[...,3],0); b=Image.fromarray(o); b.alpha_composite(Image.fromarray(a)); return np.asarray(b).copy()
def ceo(o,N=200):
    """곰 인형 탈을 뒤집어쓴 사람: 얼굴 둘레에 곰 모자와 귀를 두르고 땀방울을 그린다. 특정인을 닮게 그리지 않는다."""
    fx,chin,top,fw=face(o); k=92/fw; q=4; im=Image.new('RGBA',(N*q,N*q)); d=ImageDraw.Draw(im); cx,cy=N/2,N*.50
    K,D,M,L='#2c180c','#5c3a1e','#9a6434','#c08a50'
    def el(x,y,rx,ry,c): d.ellipse([(cx+x-rx)*q,(cy+y-ry)*q,(cx+x+rx)*q,(cy+y+ry)*q],fill=c)
    for sx in (-1,1): el(sx*58,-62,25,25,K); el(sx*58,-62,21,21,M); el(sx*58,-60,12,12,'#e0b080')
    el(0,104,88,42,K); el(0,104,84,38,M)
    el(0,0,84,78,K); el(0,0,80,74,M); el(-20,-44,44,22,L); el(0,-22,0,0,M); el(0,6,62,60,K); el(0,6,59,57,D)
    d.line([(cx*q,(cy+74)*q),(cx*q,N*q)],fill='#ffd24c',width=5*q); d.rectangle([(cx-5)*q,(cy+80)*q,(cx+5)*q,(cy+92)*q],fill='#ffe79a')
    b=im.resize((N,N),Image.BOX); f=Image.fromarray(o).resize((round(o.shape[1]*k),round(o.shape[0]*k)),Image.LANCZOS); C=Image.new('RGBA',(N,N)); C.alpha_composite(f.crop((int(fx*k-cx),int(chin*k-cy-50),int(fx*k-cx)+N,int(chin*k-cy-50)+N)))
    Y,X=np.mgrid[:N,:N]; oval=((X-cx)/55)**2+((Y-cy-6)/53)**2<1; c=np.asarray(C).copy(); c[...,3]=np.where(oval,c[...,3],0); b.alpha_composite(Image.fromarray(c)); im=Image.new('RGBA',(N*q,N*q)); d=ImageDraw.Draw(im)
    for x,y,r in ((-50,-8,7),(50,12,6)): d.polygon([((cx+x)*q,(cy+y-r*2.2)*q),((cx+x-r*.9)*q,(cy+y)*q),((cx+x+r*.9)*q,(cy+y)*q)],fill='#8fd8ff'); d.ellipse([(cx+x-r)*q,(cy+y-r*.7)*q,(cx+x+r)*q,(cy+y+r*1.2)*q],fill='#8fd8ff')
    b.alpha_composite(im.resize((N,N),Image.BOX)); return np.asarray(b).copy()
# 안경이나 수염 때문에 턱을 잘못 재는 얼굴은 배율로 바로잡는다
UP={53:1.72,25:1.1,61:1.06}
WHO={18:'bear:0',19:'bear:1',25:'gyaru:0',26:'gyaru:1',32:'saturi:0',33:'saturi:1',39:'geoje:0',40:'geoje:1',46:'duo:0',47:'duo:1',76:'japan:0',84:'japan:1',77:'boxer',53:'silla:0',79:'silla:1',60:'stage:0',61:'stage:1'}
def faces():
    F={w:head(rd(f'{n}_face'),UP.get(n,1)) for n,w in WHO.items()}
    F['debut:0']=head(pd(rd('60_face'))); F['debut:1']=head(coach(rd('46_face'))); F['ceo']=ceo(rd('60_face'))
    F['mom']=head(rd('g81_front')); F['seonmin']=head(rd('g80_seonmin')); F['yeongwoo']=head(rd('g80_yeongwoo'))
    b=rd('g82_front'); F['byeol']=b[:,(b.shape[1]-118)//2:][:118,:118].copy(); return F
