"""Render the original Muspelheim landing illustration using NumPy and Pillow."""
import math
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

W,H=1200,675
def noise(x,z):
    ix=np.floor(x); iz=np.floor(z)
    u=x-ix; v=z-iz
    u=u*u*(3-2*u); v=v*v*(3-2*v)
    def h(a,b):
        n=np.sin(a*127.1+b*311.7+17.3)*43758.5453
        return n-np.floor(n)
    return ((h(ix,iz)*(1-u)+h(ix+1,iz)*u)*(1-v)+
            (h(ix,iz+1)*(1-u)+h(ix+1,iz+1)*u)*v)*2-1
def fbm(x,z):
    return noise(x,z)*.53+noise(x*2.07+14,z*2.07-9)*.27+noise(x*4.19-5,z*4.19+21)*.14+noise(x*8.31,z*8.31)*.06
def terrain(x,z):
    n=fbm(x*.035,z*.035)
    ridge=1-np.abs(n)
    def cone(cx,cz,rx,rz,h):
        xx=(x-cx)/rx; zz=(z-cz)/rz
        r=np.sqrt(xx*xx+zz*zz); a=np.arctan2(zz,xx)
        gullies=(np.sin(a*19+r*8)*.035+np.sin(a*37-r*11)*.018)
        r=np.maximum(0,r+n*.10+gullies*np.minimum(1,r*5))
        return h*np.maximum(0,1-r)**1.35
    mountains=(cone(62,-65,38,44,43)+cone(26,-123,53,53,36)+
               cone(112,-106,54,62,48)+cone(-48,-98,54,60,38)+cone(-95,-170,70,64,45))
    channel=np.abs(x-(18+8*np.sin(z*.047)+3*np.sin(z*.12)))
    erosion=fbm(x*.19+8,z*.19-6)
    grit=noise(x*.72,z*.72)*.35+noise(x*1.8,z*1.8)*.12
    return 1+ridge**5*4+n*3+mountains+erosion*1.8+grit-np.maximum(0,1-channel/4)*3
def sky(u,v):
    glow=np.exp(-((u-.78)**2/.10+(v-.31)**2/.09))
    cloud=fbm(u*6+v*2,v*13+3)
    wisps=fbm(u*24-v*4+cloud*2,v*36+cloud*3)
    light=np.clip(.62+cloud*.7+wisps*.28,0,1)
    base=np.stack([.13+.62*glow,.095+.27*glow,.11+.12*glow],axis=-1)
    base+=light[...,None]*np.array([.22,.13,.09])
    base+=np.maximum(0,cloud+wisps*.28-.02)[...,None]*glow[...,None]*np.array([.70,.32,.12])
    base-=np.maximum(0,-cloud+wisps*.2-.1)[...,None]*np.array([.17,.12,.09])
    return base
u,v=np.meshgrid(np.arange(W,dtype=np.float32)/W,np.arange(H,dtype=np.float32)/H)
rgb=sky(u,v)
dx=(u-.5)*1.8; dy=(.42-v)*1.02
flatx=dx.ravel(); flaty=dy.ravel()
out=rgb.reshape(-1,3)
active=np.arange(W*H); previous=2.
for depth in np.geomspace(3,440,145):
    if not len(active): break
    x=flatx[active]*depth; z=55-depth; y=13+flaty[active]*depth
    hit=y<=terrain(x,z)
    ids=active[hit]
    if len(ids):
        lo=np.full(len(ids),previous); hi=np.full(len(ids),depth)
        for _ in range(5):
            mid=(lo+hi)*.5
            below=13+flaty[ids]*mid<=terrain(flatx[ids]*mid,55-mid)
            hi=np.where(below,mid,hi); lo=np.where(below,lo,mid)
        d=hi; x=flatx[ids]*d; z=55-d; y=terrain(x,z)
        nx=terrain(x-.22,z)-terrain(x+.22,z)
        nz=terrain(x,z-.22)-terrain(x,z+.22)
        norm=np.sqrt(nx*nx+nz*nz+.44**2)
        light=np.clip((nx*.45+.44*.56-nz*.63)/norm,0,1)
        grain=fbm(x*1.1,z*1.1)
        strata=np.sin(y*4+noise(x*.32,z*.32)*3)*.018
        shade=np.clip(.62+grain*.65+strata,0,1)
        rock=np.stack([.19*shade,.145*shade,.14*shade],axis=-1)
        rock+=light[:,None]*np.array([.30,.17,.095])
        rock*=np.clip(.88+noise(x*2.7,z*2.7)*.22,.55,1.1)[:,None]
        river=np.abs(x-(18+8*np.sin(z*.047)+3*np.sin(z*.12)))
        cracks=np.abs(fbm(x*.24+3,z*.24)-.02)
        molten=np.maximum(np.clip((3.8-river)*1.2,0,1),
                          np.clip((.045-cracks)*18,0,.8)*np.clip((32-river)/27,0,1))
        flow=fbm(x*.85,z*.85)
        hot=np.stack([1.04+flow*.12,.30+light*.22+flow*.19,.035+light*.035+np.maximum(0,flow)*.11],axis=-1)
        rock=rock*(1-molten[:,None])+hot*molten[:,None]
        haze=np.clip(1-np.exp(-d/140),0,.88)
        fog=np.stack([.39+np.zeros_like(d)*.08,.23+np.zeros_like(d)*.035,.19+np.zeros_like(d)*.035],axis=-1)
        out[ids]=rock*(1-haze[:,None])+fog*haze[:,None]
    active=active[~hit]; previous=depth
image=Image.fromarray(np.uint8(np.clip(rgb,0,1)*255),'RGB')
# Subtle atmospheric embers and branching lightning in the upper sky.
overlay=Image.new('RGBA',(W,H)); draw=ImageDraw.Draw(overlay)
rng=np.random.default_rng(42)
for start in [(850,20),(1010,51)]:
    px,py=start
    for i in range(14):
        qx=px+int(rng.integers(-15,15)); qy=py+int(rng.integers(4,11))
        draw.line((px,py,qx,qy),fill=(255,174,115,115),width=1)
        if i in (4,9): draw.line((qx,qy,qx-13,qy+13),fill=(255,160,100,75),width=1)
        px,py=qx,qy
for _ in range(420):
    x=int(rng.integers(W)); y=int(rng.integers(H//3,H))
    draw.point((x,y),fill=(255,147,69,int(rng.integers(45,150))))
image=Image.alpha_composite(image.convert('RGBA'),overlay).convert('RGB')
target=Path(__file__).resolve().parents[1]/'public'/'art'/'muspelheim-landing.webp'
target.parent.mkdir(parents=True,exist_ok=True)
image.save(target,'WEBP',quality=90,method=6)
print(target)
