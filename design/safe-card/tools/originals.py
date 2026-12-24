import numpy as np,sys,os
from scipy.ndimage import gaussian_filter as G
from PIL import Image
S=int(os.environ.get('SC','2')); W,H=353*S,212*S
N=np.linalg.norm; cl=np.clip
def sm(a,b,x): t=cl((x-a)/(b-a),0,1); return t*t*(3-2*t)
def smin(a,b,k): h=cl(.5+.5*(b-a)/k,0,1); return b*(1-h)+a*h-k*h*(1-h)
def rot(p,ax,a):
    c,s=np.cos(a),np.sin(a); q=p.copy(); i,j=[(1,2),(2,0),(0,1)][ax]; q[...,i]=c*p[...,i]-s*p[...,j]; q[...,j]=s*p[...,i]+c*p[...,j]; return q
sph=lambda p,c,r:N(p-np.array(c),axis=-1)-r
def ell(p,c,r): r=np.array(r); q=(p-np.array(c)); a=N(q/r,axis=-1); b=N(q/(r*r),axis=-1); return a*(a-1)/np.maximum(b,1e-6)
def tor(p,c,R,r,ax=2): q=p-np.array(c); o=[i for i in range(3) if i!=ax]; return np.hypot(np.hypot(q[...,o[0]],q[...,o[1]])-R,q[...,ax])-r
def cap(p,a,b,r): a,b=np.array(a),np.array(b); pa=p-a; ba=b-a; h=cl((pa@ba)/(ba@ba),0,1); return N(pa-h[...,None]*ba,axis=-1)-r
def cyl(p,R,h): d=np.stack([np.hypot(p[...,0],p[...,1])-R,np.abs(p[...,2])-h],-1); return np.minimum(d.max(-1),0)+N(np.maximum(d,0),axis=-1)
# ---- scenes: return distance, material
def astro(p):
    q=rot(p,1,.38); he=sph(q,(0,.25,0),1.0); vi=ell(q,(0,.22,.2),(.86,.76,.9)); cut=ell(q,(0,.22,.75),(.86,.76,.6))
    shell=np.maximum(he,-cut); rim=N(np.stack([np.maximum(np.abs(he),0),np.abs(cut)],-1),axis=-1)-.055
    ear=np.minimum(cap(q,(-.98,.2,0),(-1.03,.2,0),.22),cap(q,(.98,.2,0),(1.03,.2,0),.22)); ring=tor(q,(0,-.78,0),.74,.13,1)
    body=smin(ell(q,(0,-2.0,-.05),(1.5,1.05,.85)),ell(q,(-1.3,-1.85,0),(.62,.75,.6)),.3); body=smin(body,ell(q,(1.3,-1.85,0),(.62,.75,.6)),.3)+.022*np.sin(q[...,1]*15+2.2*np.sin(q[...,0]*2.4))+.012*np.sin(q[...,0]*9+q[...,1]*5)
    pack=np.abs(q-np.array([0,-1.0,-1.0]))-np.array([.95,1.0,.3]); pk=np.minimum(pack.max(-1),0)+N(np.maximum(pack,0),axis=-1)-.12
    o=np.stack([np.minimum.reduce([shell,rim,ear,ring]),body,pk,vi+.02],0); k=o.argmin(0); return o.min(0),k
def jelly(p):
    q=rot(rot(p,2,-.32),0,.25); y=q[...,1]; a=np.arctan2(q[...,2],q[...,0]); r=np.hypot(q[...,0],q[...,2])
    rib=.035*np.cos(a*16)*sm(1.2,.0,y); d=ell(q,(0,.35,0),(1.22+0*0,1.0,1.22))+rib
    d=np.maximum(d,-ell(q,(0,.05,0),(1.08,.9,1.08))); d=np.maximum(d,-(y-(.02+.07*np.cos(a*8)))); m=np.zeros(d.shape,int)
    for i in range(12):
        t=i*2*np.pi/12+.2; w=np.sin(y*2.3+i*1.7)*.16*cl(-y+.2,0,3); cx=np.cos(t)*(1.0-.1*cl(-y,0,3))+w; cz=np.sin(t)*(1.0-.1*cl(-y,0,3))+w*.5
        c=np.hypot(q[...,0]-cx,q[...,2]-cz)-.028*cl(1+y*.18,.25,1); c=np.maximum(c,y-.12); c=np.maximum(c,-(y+2.5+(i%4)*.35))*.7; m=np.where(c<d,1,m); d=np.minimum(d,c)
    for i in range(4):
        t=i*np.pi/2+.4; w=np.sin(y*3+i)*.14; c=np.hypot(q[...,0]-np.cos(t)*.3-w,q[...,2]-np.sin(t)*.3)-(.13+.05*np.sin(y*13+i))*cl(1+y*.33,.1,1); c=np.maximum(np.maximum(c,y-.5),-(y+2.0))*.55; m=np.where(c<d,1,m); d=np.minimum(d,c)
    return d,m
def vault(p):
    q=rot(rot(p,1,-.42),0,.18); r=np.hypot(q[...,0],q[...,1]); a=np.arctan2(q[...,1],q[...,0]); z=q[...,2]
    d=cyl(q,1.75,.28)-.05; d=np.maximum(d,-tor(q,(0,0,.34),1.42,.05)); d=np.maximum(d,-tor(q,(0,0,.34),1.0,.035)); m=np.zeros(d.shape,int)
    b=(a+np.pi)%(np.pi/8)-np.pi/16; bo=np.sqrt((r*np.cos(b)-1.58)**2+(r*np.sin(b))**2+(z-.33)**2)-.085; m=np.where(bo<d,1,m); d=np.minimum(d,bo)
    ri=cyl(q-np.array([0,0,.36]),.9,.06)-.02; m=np.where(ri<d,2,m); d=np.minimum(d,ri)
    w=tor(q,(0,0,.86),.66,.075); 
    b=(a+np.pi+.25)%(2*np.pi/5)-np.pi/5; s=np.stack([r*np.cos(b),r*np.sin(b),z],-1); w=np.minimum(w,cap(s,(.12,0,.74),(.92,0,.86),.05)); w=np.minimum(w,sph(s,(.96,0,.86),.1)); w=smin(w,cyl(q-np.array([0,0,.6]),.19,.24)-.03,.06)
    m=np.where(w<d,3,m); return np.minimum(d,w),m
def snake(p):
    q=rot(p,0,.62); a=np.arctan2(q[...,2],q[...,0]); r=np.hypot(q[...,0],q[...,2]); y=q[...,1]; d=np.full(r.shape,9.); u=np.zeros(r.shape)
    for k in range(-1,4):
        t=k+a/(2*np.pi); on=(t>=0)&(t<=2.75); tc=cl(t,0,2.75); R=1.55-.36*tc; Y=-.85+.42*tc; rr=.10+.24*sm(0,.9,tc); e=np.hypot(r-R,y-Y)-rr; e=np.where(on,e,9); th=np.arctan2(y-Y,r-R); L=tc*2*np.pi*R
        sc=.018*np.cos(L*11+th*0)*np.cos(th*7+0*L)*sm(.1,.6,tc); e=e-sc; u=np.where(e<d,1,u); d=np.minimum(d,e)
    # neck and head, rising toward the viewer
    A=2.75*2*np.pi; Re=1.55-.36*2.75; s0=np.array([np.cos(A)*Re,.305,np.sin(A)*Re]); n1=s0+np.array([.35,.5,.25]); n2=n1+np.array([-.05,.55,.35]); 
    nk=smin(cap(q,s0,n1,.31),cap(q,n1,n2,.25),.2); d=smin(d,nk,.12); hc=n2+np.array([-.1,.14,.3]); h=rot(q-hc,1,.35); hd=ell(h,(0,0,0),(.34,.2,.46)); hd=smin(hd,ell(h,(0,-.02,.33),(.2,.13,.25)),.1); d=smin(d,hd,.1)
    ey=np.minimum(sph(h,(.2,.1,.2),.065),sph(h,(-.2,.1,.2),.065)); m=np.where(ey<d,1,0); return np.minimum(d,ey)*.75,m
def lathe(p,prof):
    r=np.hypot(p[...,0],p[...,2]); y=p[...,1]; Y,R=np.array([a[0] for a in prof]),np.array([a[1] for a in prof]); rr=np.interp(y,Y,R); return np.maximum(r-rr,np.maximum(Y[0]-y,y-Y[-1]))*.6
def hour(p):
    q=rot(rot(p,2,.16),0,.16); y=q[...,1]; r=np.hypot(q[...,0],q[...,2]); ay=np.abs(y); gr=.09+.95*sm(.02,1.0,ay)*np.sqrt(cl(1-(cl(ay-.75,0,1)/1.02)**2,0,1)); g=(r-gr)*.55; g=np.maximum(g,ay-1.52)
    c=cyl(rot(q-np.array([0,1.68,0]),0,np.pi/2),1.28,.09)-.05; c2=cyl(rot(q+np.array([0,1.68,0]),0,np.pi/2),1.28,.09)-.05; f=np.minimum(c,c2); a=np.arctan2(q[...,2],q[...,0])
    for i in range(4):
        t=i*np.pi/2+.62; px,pz=np.cos(t)*1.1,np.sin(t)*1.1; po=np.hypot(q[...,0]-px,q[...,2]-pz)-(.065+.03*np.exp(-(y/.12)**2)+.02*np.exp(-((ay-.9)/.1)**2)); f=np.minimum(f,np.maximum(po,ay-1.6))
    s1=np.maximum((r-(gr-.05))*.55,np.maximum(y-.78+.12*r,-y+.0)); hp=-1.12+.72*cl(1-r/1.02,0,1); s2=np.maximum((r-(gr-.05))*.55,(y-hp)*.7); s2=np.maximum(s2,-1.5-y); st=np.maximum(r-.028,np.maximum(y-.1,-y-1.2)); sa=np.minimum(np.minimum(s1,s2),st)
    o=np.stack([f,np.where(sa<.02,9,g) if False else np.maximum(g,-(np.abs(g)+1)*0+g),sa],0); o[1]=np.where(o[2]<.055,9.,o[1]); k=o.argmin(0); return o.min(0),k
def king(p):
    q=rot(rot(p,2,-.1),0,.2); P=[(-2.0,1.12),(-1.82,1.12),(-1.72,1.02),(-1.62,1.05),(-1.5,.98),(-1.35,.78),(-1.2,.66),(-.9,.52),(-.4,.40),(.1,.35),(.42,.36),(.5,.60),(.58,.63),(.66,.5),(.72,.52),(.8,.54),(.88,.42),(1.0,.44),(1.35,.60),(1.55,.68),(1.62,.64),(1.72,.45),(1.82,.2),(1.9,.13)]
    d=lathe(q,P); a=np.arctan2(q[...,2],q[...,0]); y=q[...,1]; d=d+.035*(.5+.5*np.cos(a*10))*sm(.95,1.3,y)*sm(1.66,1.5,y)
    c=np.minimum(np.abs(q-np.array([0,2.13,0]))@np.zeros(3)+9,9); bx=lambda c,b:(lambda w:np.minimum(w.max(-1),0)+N(np.maximum(w,0),axis=-1))(np.abs(q-np.array(c))-np.array(b))-.02
    dm=(np.abs(q[...,0])/.25+np.abs(y-2.16)/.32-1)*.19; dm=np.maximum(dm,np.abs(q[...,2])-.09); hl=(np.abs(q[...,0])/.13+np.abs(y-2.16)/.17-1)*.1; dm=np.maximum(dm,-hl); m=np.where(dm<d,1,0); return np.minimum(d,dm),m
def trace(f,cx,cy,sc,Z=6):
    yy,xx=np.mgrid[0:H,0:W].astype(float); x=(xx/S-cx)/sc; y=-(yy/S-cy)/sc; o=np.stack([x,y,np.full_like(x,Z)],-1); rd=np.stack([x*.05,y*.05,-np.ones_like(x)],-1); rd/=N(rd,axis=-1,keepdims=True)
    t=np.zeros_like(x); act=np.ones(x.shape,bool)
    for _ in range(110):
        i=np.where(act)
        if not len(i[0]): break
        d,_m=f(o[i]+rd[i]*t[i][:,None]); t[i]+=d*.85; act[i]=(np.abs(d)>.0015)&(t[i]<Z*2)
    hit=t<Z*2-.5; P=o+rd*t[...,None]; nn=np.zeros(P.shape); e=.004; ph=P[hit]; g=np.stack([f(ph+np.eye(3)[k]*e)[0]-f(ph-np.eye(3)[k]*e)[0] for k in range(3)],-1); nn[hit]=g/np.maximum(N(g,axis=-1,keepdims=True),1e-9); mt=np.zeros(x.shape,int); mt[hit]=f(ph)[1]
    ao=np.ones(x.shape); s=0
    for k in (.08,.2,.42): s=s+cl(k-f(ph+nn[hit]*k)[0],0,1)/k*.33
    ao[hit]=cl(1-s,0,1); return hit,P,nn,mt,ao
def engrave(L,depth,mask,bg,ink,ink2=None,sel=None,sp=2.0,lift=5,hatch=True):
    yy,xx=np.mgrid[0:H,0:W].astype(float); g=((xx/W+yy/H)/2)[...,None]; h=lambda c:np.array([int(c[i:i+2],16) for i in (1,3,5)],float)/255; out=h(bg[0])*(1-g)+h(bg[1])*g
    ps=sp*S; D=np.where(mask>0,depth,0); ph=yy+lift*S*D; d=np.abs((ph/ps)%1-.5)*2; aa=ps/2/.95
    a=cl((cl(.04+.95*L,0,1)-d)*aa+.5,0,1)
    if hatch: ph2=(yy*.5+xx*.866)+lift*S*D*.6; d2=np.abs((ph2/ps)%1-.5)*2; a=np.maximum(a,cl((cl((L-.58)*1.9,0,.8)-d2)*aa+.5,0,1)*.9)
    a=a*mask*(.36+.64*cl(L*1.3,0,1)); col=np.broadcast_to(h(ink),out.shape).copy()
    if ink2 is not None: col=col*(1-sel[...,None])+h(ink2)*sel[...,None]
    return cl(out*(1-a[...,None])+col*a[...,None],0,1)
def light(n,l=(-.55,.62,.56),sp=26):
    l=np.array(l)/N(l); df=cl(n@l,0,1); hv=l+np.array([0,0,1.]); hv/=N(hv); return df,cl(n@hv,0,1)**sp
def edge(hit,n): return np.where(hit,cl(1-n[...,2],0,1)**2.2,0)
def make(k):
    yy,xx=np.mgrid[0:H,0:W].astype(float)
    if k=='astro':
        hit,P,n,m,ao=trace(astro,287,114,78); df,s=light(n); L=(.08+.62*df)*ao+.3*s+.35*edge(hit,n); L=np.where(m==1,L*.78,L)
        v=hit&(m==3); r=np.stack([2*n[...,2]*n[...,0],2*n[...,2]*n[...,1],2*n[...,2]**2-1],-1); env=.05+.35*sm(-.1,.75,r[...,1])+.55*np.exp(-((r[...,0]+.55)**2+(r[...,1]-.5)**2)/.02)
        q=np.abs(r[...,0]-.06)/.40+np.abs(r[...,1]+.02)/.50; dia=np.exp(-((q-1)/.09)**2)+(q<.42); hz=sm(.06,-.02,r[...,1]+.42)*.22; stars=0; L=np.where(v,cl(env+hz+dia*(r[...,2]>0),0,1),L); sel=np.where(v,1.,0); return engrave(cl(L,0,1),P[...,2],G(hit*1.,.6*S/2),('#161a24','#07090f'),'#eef2fb','#f3c878',sel)
    if k=='jelly':
        hit,P,n,m,ao=trace(jelly,270,72,55); df,s=light(n,(-.3,.75,.5)); L=(.1+.6*df)*(.5+.5*ao)+.75*edge(hit,n)+.4*s; L=np.where(m==1,L*.85+.12,L); fd=sm(H*1.0,H*.72,yy); return engrave(cl(L,0,1),P[...,2],G(hit*1.,.6*S/2)*(.25+.75*fd),('#081a33','#030a18'),'#bfe6ff','#ffb3d1',np.where(hit&(m==1),.75,0.),lift=6)
    if k=='vault':
        hit,P,n,m,ao=trace(vault,290,106,58); df,s=light(n,(-.6,.6,.5),40); rr=np.hypot(P[...,0],P[...,1]); br=.5+.5*np.sin(np.arctan2(P[...,1],P[...,0])*2+.9); L=(.08+.55*df)*ao+.7*s+.22*br*(n[...,2]>.75)+.18*edge(hit,n); return engrave(cl(L,0,1),P[...,2],G(hit*1.,.6*S/2),('#101c1c','#060c0d'),'#dfe9e6','#efcf8e',np.where(hit&((m==3)|(m==1)),1.,0.),lift=7)
    if k=='hour':
        hit,P,n,m,ao=trace(hour,264,106,49); df,s=light(n,(-.6,.6,.5),30); L=(.1+.75*df)*ao+.5*s+.2*edge(hit,n); g=hit&(m==1); sand=hit&(m==2); L=np.where(g,.10+.85*edge(hit,n)+.8*s,L); L=np.where(sand,(.35+.6*df)+.25*edge(hit,n),L)
        return engrave(cl(L,0,1),P[...,2],G(hit*1.,.6*S/2),('#1a1330','#090614'),'#e4dcff','#f4c477',np.where(sand,1.,0.),lift=7)
    if k=='king':
        hit,P,n,m,ao=trace(king,262,132,58); df,s=light(n,(-.6,.6,.5),34); L=(.07+.72*df)*ao+.6*s+.4*edge(hit,n); return engrave(cl(L,0,1),P[...,2],G(hit*1.,.6*S/2),('#2a0f16','#0e0407'),'#f0dcc0','#f4c477',np.where(hit&(m==1),1.,0.),lift=8)
    if k=='moon': # no photograph: seas from layered noise, some 900 craters with rims, floors and rays, lit from the left
        cx,cy,R=304*S,112*S,112*S; rx,ry=(xx-cx)/R,(cy-yy)/R; rr=np.hypot(rx,ry); hit=rr<.992; z=np.sqrt(cl(1-rr**2,0,1)); P=np.stack([rx,ry,z],-1)[hit]; g=np.random.default_rng(11)
        def noise(p,f,o=5):
            v=0;a=1;t=0
            for _ in range(o):
                k3=g.normal(size=(26,3)); k3/=N(k3,axis=1,keepdims=True); ph=g.uniform(0,6.283,26); v=v+a*np.sin(p@(k3*f).T+ph).sum(1)/5.1; t+=a; a*=.55; f*=2.05
            return v/t
        sea=0
        for c,r,w in [((-.36,.52,.77),.36,1),((.12,.42,.9),.24,.9),((.30,.12,.94),.27,1),((.46,-.02,.88),.2,.8),((-.62,.18,.76),.34,1),((-.55,-.12,.82),.28,.85),((-.38,-.38,.84),.2,.85),((-.12,-.30,.94),.16,.6),((.02,.72,.69),.13,.6),((.74,.28,.6),.15,1),((.5,-.26,.82),.15,.7)]:
            c=np.array(c)/N(c); sea=np.maximum(sea,w*sm(1.12,.72,N(P-c,axis=1)/r+.62*noise(P,5,5)))
        al=.70-.42*sea+.17*noise(P,8,6)*(1-.35*sea); hgt=.012*noise(P,11,5)*(1-.75*sea)
        for i in range(900):
            c=g.normal(size=3); c[2]=abs(c[2]); c/=N(c); r=.011*(1-g.uniform())**(-.52); r=min(r,.085); d=N(P-c,axis=1)/r; near=d<2.6
            if not near.any() or (r>.05 and sea[np.argmin(d)]>.5): continue
            e=d[near]; prof=np.where(e<1,(e**2-1)*.9+.28*np.exp(-((e-1)/.16)**2),.28*np.exp(-(e-1)/.42)); hgt[near]+=prof*r*.26*(.45 if sea[near].mean()>.5 else 1)
        for c,r in [((-.13,-.70,.70),.05),((-.34,.16,.93),.045),((-.62,.13,.78),.03)]: # young craters with rays
            c=np.array(c)/N(c); v=P-c; d=N(v,axis=1); u=np.cross(c,[0,1,0]); u/=N(u); w=np.cross(c,u); a=np.arctan2(v@w,v@u); ray=(.5+.5*np.sin(a*7+2*np.sin(a*3)))**3+.4*(.5+.5*np.sin(a*17+1))**4
            al+=.17*ray*np.exp(-d/(r*7))+.20*np.exp(-(d/(r*1.7))**2); e=d/r; q=e<2.6; hgt[q]+=np.where(e[q]<1,(e[q]**2-1)*.9+.3*np.exp(-((e[q]-1)/.16)**2),.3*np.exp(-(e[q]-1)/.42))*r*.3
        F=np.zeros((H,W)); F[hit]=hgt; A_=np.zeros((H,W)); A_[hit]=al; gy,gx=np.gradient(G(F,.5*S/2)*R); n=np.stack([rx-gx*1.25,ry+gy*1.25,z],-1); n/=np.maximum(N(n,axis=-1,keepdims=True),1e-6); l=np.array([-.62,.42,.66]); l/=N(l)
        df=cl(n@l,0,1)**.62; L=cl(A_*(.10+1.12*df),0,1); L=cl(L+.7*(L-G(L,5*S/2)),0,1); L=np.where(hit,cl((L-.08)*1.08,0,1),0)*(.62+.38*sm(1.,.75,rr))
        return engrave(L,z*1.6+L*.25,G(hit*1.,.6*S/2),('#12141c','#050609'),'#f3ecdc',lift=7,sp=1.85)
if __name__=='__main__':
    for k in sys.argv[1:]: Image.fromarray((make(k)*255).astype('uint8')).save(k+'.png'); print(k)
