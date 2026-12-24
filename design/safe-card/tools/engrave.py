import numpy as np,sys
from PIL import Image,ImageDraw,ImageFont,ImageFilter,ImageOps
from scipy.ndimage import gaussian_filter as G
import os
S=int(os.environ.get('SC','3'));W,H=353*S,212*S
FD='./sources/'
A={ # file, crop(l,t,r,b) in px, width of the art on the card (css), bg colours, line colour, colour mix, gamma, contrast
'mona':('mona.jpg',(90,55,900,860),215,('#1d1a10','#0c0b07'),'#ecd9a6',.0,.95),
'pearl':('pearl.jpg',(5,60,865,914),215,('#0f1a33','#070c1b'),'#e9e2cf',.75,.9),
'gogh':('gogh.jpg',(0,60,860,908),215,('#0c2a30','#06151a'),'#ffd9a0',.8,.9),
'rhino':('rhino.png',(385,100,935,597),235,('#e9e3d4','#cfc6b1'),'#2a2418',0,1),
'wave':('wave.jpg',(200,0,960,645),250,('#0c1f45','#071129'),'#dbe8ff',.35,1.0)}
hx=lambda h:np.array([int(h[i:i+2],16) for i in(1,3,5)],float)/255
def prep(k):
    f,c,w,bg,lc,mix,gm=A[k]
    i=Image.open(FD+f).convert('RGB').crop(c); w3=w*S; h3=round(w3*i.height/i.width); i=i.resize((w3,h3),Image.LANCZOS)
    can=np.zeros((H,W,3)); m=np.zeros((H,W)); y0=0
    a=np.asarray(i,float)/255; ys=max(0,-y0); hh=min(H-max(0,y0),h3-ys); can[max(0,y0):max(0,y0)+hh,W-w3:]=a[ys:ys+hh]
    m[max(0,y0):max(0,y0)+hh,W-w3:]=1
    x=np.arange(W)-(W-w3); fade=np.clip(x/(w3*(.42 if w<230 else (.95 if k in('wave','rhino') else .62))),0,1); fade=fade*fade*(3-2*fade); m*=fade[None]
    L=can@np.array([.3,.59,.11])
    v=L[:, W-w3:]; lo,hi=np.percentile(v,2),np.percentile(v,98.5); L=np.clip((L-lo)/(hi-lo),0,1)
    L=np.clip(L+.55*(L-G(L,14)),0,1)**gm
    return can,L,m
def render(k,t=1.,sweep=None,turn=0):
    can,L,m=prep(k) if k not in C else C[k]; C[k]=(can,L,m)
    if turn:
        from scipy.ndimage import map_coordinates as M
        yy,xx=np.mgrid[0:H,0:W].astype(float); cx,cy=FC[k]; dp=np.exp(-(((xx/S-cx)/42)**2+((yy/S-cy)/62)**2)); X=xx-turn*S*(5.2*dp-1.3); Y=yy-turn*S*.8*dp*np.sin((xx/S-cx)/42)
        L=M(L,[Y,X],order=1,mode='nearest'); can=np.stack([M(can[...,c],[Y,X],order=1,mode='nearest') for c in range(3)],2)
    f,c,w,bg,lc,mix,gm=A[k]
    yy,xx=np.mgrid[0:H,0:W].astype(float)
    b0,b1=hx(bg[0]),hx(bg[1]); g=((xx/W+yy/H)/2)[...,None]; out=b0*(1-g)+b1*g
    if k=='rhino': # already an engraving: ink its own lines
        ink=np.clip((1-L)*1.25-.12,0,1)*m
        return out*(1-ink[...,None])+hx(lc)*ink[...,None]
    sp=2.35*S; amp=(1-t)*26*S
    ph=yy+ .055*(xx-W*.72)**2/W*2.2 + 5.5*S*(G(L,5)) + amp*np.sin(xx/(46*S)+3*t)
    d=np.abs((ph/sp)%1-.5)*2 # 0 on the line
    tn=L if k!='wave' else L
    th=np.clip(.05+.92*tn,0,1)*(.25+.75*t)
    ink=np.clip((th-d)*sp/2/ .9+.5,0,1)*m
    ink*=.30+.70*np.clip(tn*1.35,0,1)
    col=hx(lc)[None,None]; 
    if mix:
        cs=can/np.maximum(can.max(2,keepdims=True),.12); cs=np.clip(cs*.92+.08,0,1); col=col*(1-mix)+cs*mix
    if sweep is not None:
        s=np.exp(-(((xx+yy*.5)-sweep)/(46*S))**2)[...,None]; ink=np.clip(ink*(1+.18*s[...,0]),0,1); col=np.clip(col+.16*s,0,1)
    return out*(1-ink[...,None])+col*ink[...,None]
C={}
FC={'mona':(243,72),'pearl':(258,95),'gogh':(258,92)}
fp='/home/user/ecrin/app/fonts/'
def font(sz,w=400):
    import os
    p=FD+f'p{w}.ttf'
    if not os.path.exists(p):
        from fontTools.ttLib import TTFont
        t=TTFont(fp+f'ibm-plex-sans-latin-{w}-normal.woff2'); t.flavor=None; t.save(p)
    return ImageFont.truetype(p,int(sz*S))
def card(k,**a):
    r=np.clip(render(k,**a),0,1)
    i=Image.fromarray((r*255).astype('uint8')); d=ImageDraw.Draw(i); dark=k!='rhino'
    c1='#ffffff' if dark else '#1b170e'; c2='#d5dbea' if dark else '#4a4130'
    x=22*S
    for ch in 'IN YOUR SAFE': d.text((x,28*S),ch,font=font(12,500),fill=c2); x+=d.textlength(ch,font=font(12,500))+1.5*S
    d.text((21*S,66*S),'$3,059',font=font(47),fill=c1); d.text((21*S+d.textlength('$3,059',font=font(47))+1*S,66*S+20*S),'.93',font=font(26),fill=c2)
    d.text((22*S,140*S),'Protected · 72 h delay',font=font(14.5),fill=c2)
    m=Image.new('L',(W,H),0); ImageDraw.Draw(m).rounded_rectangle((0,0,W-1,H-1),18*S,fill=255)
    e=Image.new('L',(W,H),0); ImageDraw.Draw(e).rounded_rectangle((1,1,W-2,H-2),18*S,outline=60,width=3); i.paste(Image.new('RGB',(W,H),'white'),(0,0),e)
    return i,m
if __name__=='__main__':
    N=[('mona','Mona Lisa','Leonardo da Vinci, about 1503'),('pearl','The Pearl Earring','Johannes Vermeer, about 1665'),('gogh','Van Gogh','Self-portrait, 1887'),('wave','The Great Wave','Hokusai, about 1831'),('rhino','The Rhinoceros','Albrecht Dürer, 1515')]
    pw=40*S; o=Image.new('RGB',(3*W+4*pw,2*(H+74*S)+2*pw-30*S),'#060d2b'); d=ImageDraw.Draw(o)
    for n,(k,t,s) in enumerate(N):
        i,m=card(k); X=pw+(n%3)*(W+pw); Y=pw+(n//3)*(H+84*S); o.paste(i,(X,Y),m); d.text((X+4*S,Y+H+10*S),t,font=font(17,500),fill='#fff'); d.text((X+4*S,Y+H+33*S),s,font=font(14.5),fill='#a9b8e0')
    o.save(FD+'art-cards.png'); o.resize((1800,int(o.height*1800/o.width)),Image.LANCZOS).save(FD+'v.png')
