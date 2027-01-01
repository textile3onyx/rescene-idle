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
# 안경이나 수염 때문에 턱을 잘못 재는 얼굴은 배율로 바로잡는다
UP={53:1.72,25:1.1,61:1.06}
WHO={18:'bear:0',19:'bear:1',25:'gyaru:0',26:'gyaru:1',32:'saturi:0',33:'saturi:1',39:'geoje:0',40:'geoje:1',46:'duo:0',47:'duo:1',53:'silla:0',54:'silla:1',60:'stage:0',61:'stage:1'}
def faces():
    F={w:head(rd(f'{n}_face'),UP.get(n,1)) for n,w in WHO.items()}
    F['debut:0']=head(pd(rd('60_face'))); F['debut:1']=head(coach(rd('46_face'))); return F
