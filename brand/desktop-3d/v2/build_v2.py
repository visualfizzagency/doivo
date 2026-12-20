import re, math, os
from PIL import Image, ImageDraw, ImageFilter, ImageFont, ImageOps

OUT=os.path.expanduser('~/workspace/doivo/brand/desktop-3d/v2'); os.makedirs(OUT,exist_ok=True)
SVG=open(os.path.expanduser('~/workspace/brand-logos/doivo/doivo-icon.svg')).read()
d=re.search(r'<path[^>]*d="([^"]+)"',SVG).group(1)

def parse_path(d):
    toks=re.findall(r'[MLCZSVmlczsv]|-?\d*\.?\d+(?:e-?\d+)?',d); i=0; pts=[]; cur=(0,0); start=None; cmd=None; prev_c2=None
    def num():
        nonlocal i; v=float(toks[i]); i+=1; return v
    def cubic(p0,x1,y1,x2,y2,x3,y3):
        for t in [j/24 for j in range(1,25)]:
            mt=1-t
            pts.append((mt**3*p0[0]+3*mt*mt*t*x1+3*mt*t*t*x2+t**3*x3,
                        mt**3*p0[1]+3*mt*mt*t*y1+3*mt*t*t*y2+t**3*y3))
        return (x3,y3),(x2,y2)
    while i<len(toks):
        if re.match(r'[MLCZSVmlczsv]',toks[i]): cmd=toks[i]; i+=1
        if cmd in 'Zz':
            if start: pts.append(start); cur=start
            prev_c2=None; continue
        if cmd in 'Mm':
            x,y=num(),num()
            if cmd=='m': x,y=x+cur[0],y+cur[1]
            cur=(x,y); start=cur; pts.append(cur); cmd='L' if cmd=='M' else 'l'; prev_c2=None
        elif cmd in 'Ll':
            x,y=num(),num()
            if cmd=='l': x,y=x+cur[0],y+cur[1]
            cur=(x,y); pts.append(cur); prev_c2=None
        elif cmd in 'Vv':
            y=num(); cur=(cur[0], y if cmd=='V' else cur[1]+y); pts.append(cur); prev_c2=None
        elif cmd in 'Cc':
            x1,y1,x2,y2,x3,y3=[num() for _ in range(6)]; p0=cur
            if cmd=='c': x1,y1,x2,y2,x3,y3=x1+p0[0],y1+p0[1],x2+p0[0],y2+p0[1],x3+p0[0],y3+p0[1]
            cur,prev_c2=cubic(p0,x1,y1,x2,y2,x3,y3)
        elif cmd in 'Ss':
            x2,y2,x3,y3=[num() for _ in range(4)]; p0=cur
            if cmd=='s': x2,y2,x3,y3=x2+p0[0],y2+p0[1],x3+p0[0],y3+p0[1]
            x1,y1=(2*p0[0]-prev_c2[0],2*p0[1]-prev_c2[1]) if prev_c2 else p0
            cur,prev_c2=cubic(p0,x1,y1,x2,y2,x3,y3)
    return pts

PTS=parse_path(d)  # viewBox 450 x 460.5
def icon_mask(size, scale=0.62):
    m=Image.new('L',(size,size),0); dr=ImageDraw.Draw(m)
    w=450*scale/0.62*0.62; # icon width fraction
    iw=size*scale; ih=iw*460.5/450; ox=(size-iw)/2; oy=(size-ih)/2
    poly=[(ox+x/450*iw, oy+y/460.5*ih) for x,y in PTS]
    dr.polygon(poly,fill=255); return m

def lerp(a,b,t): return tuple(int(a[i]+(b[i]-a[i])*t) for i in range(3))
def grad(size, stops, diag=True):
    small=256; im=Image.new('RGB',(small,small)); px=im.load()
    for y in range(small):
        for x in range(small):
            t=(x+y)/(2*small) if diag else y/small
            for s in range(len(stops)-1):
                if stops[s][0]<=t<=stops[s+1][0]:
                    tt=(t-stops[s][0])/max(1e-6,stops[s+1][0]-stops[s][0]); px[x,y]=lerp(stops[s][1],stops[s+1][1],tt); break
            else: px[x,y]=stops[-1][1]
    return im.resize((size,size),Image.BILINEAR)

def squircle_mask(size, inset=0, exp=4.2):
    m=Image.new('L',(size,size),0); px=m.load(); c=size/2; r=c-inset
    for y in range(size):
        for x in range(size):
            dx=abs(x-c+0.5)/r; dy=abs(y-c+0.5)/r
            v=(dx**exp+dy**exp)
            px[x,y]=255 if v<=1 else max(0,int(255*(1-(v-1)*8)))
    return m.filter(ImageFilter.GaussianBlur(1.2))

def circle_mask(size,inset=0):
    m=Image.new('L',(size,size),0); ImageDraw.Draw(m).ellipse([inset,inset,size-inset,size-inset],fill=255)
    return m.filter(ImageFilter.GaussianBlur(1.2))

def glow(size,cx,cy,rad,color,alpha):
    g=Image.new('RGBA',(size,size),(0,0,0,0)); ImageDraw.Draw(g).ellipse([cx-rad,cy-rad,cx+rad,cy+rad],fill=color+(alpha,))
    return g.filter(ImageFilter.GaussianBlur(rad*0.55))

def clip(layer,mask):
    a=layer.split()[3]; ma=mask
    from PIL import ImageChops
    layer=layer.copy(); layer.putalpha(ImageChops.multiply(a,ma)); return layer

def make_dark(S=2048):
    base=grad(S,[(0,(38,32,72)),(0.35,(17,24,39)),(0.72,(43,22,92)),(1,(76,29,149))]).convert('RGBA')
    mask=squircle_mask(S,S*0.045)
    img=Image.new('RGBA',(S,S),(0,0,0,0)); img.paste(base,(0,0),mask)
    # top glass light + violet bloom bottom-right, clipped
    for layer in [glow(S,S*0.34,S*0.16,S*0.42,(196,181,253),42), glow(S,S*0.86,S*0.92,S*0.5,(124,58,237),62),
                  glow(S,S*0.5,S*0.02,S*0.30,(255,255,255),34)]:
        img=Image.alpha_composite(img,clip(layer,mask))
    # specular streak
    sp=Image.new('RGBA',(S,S),(0,0,0,0)); ImageDraw.Draw(sp).ellipse([S*0.14,S*0.05,S*0.72,S*0.34],fill=(255,255,255,30))
    sp=sp.filter(ImageFilter.GaussianBlur(S*0.045)); img=Image.alpha_composite(img,clip(sp,mask))
    # icon with gradient + soft shadow + top highlight copy
    im=icon_mask(S,0.60)
    sh=Image.new('RGBA',(S,S),(0,0,0,0)); sh.paste((5,2,18,190),(0,int(S*0.014)),im); sh=sh.filter(ImageFilter.GaussianBlur(S*0.012)); img=Image.alpha_composite(img,sh)
    ic=grad(S,[(0,(237,233,255)),(0.45,(196,181,253)),(1,(167,139,250))],diag=False).convert('RGBA')
    layer=Image.new('RGBA',(S,S),(0,0,0,0)); layer.paste(ic,(0,0),im); img=Image.alpha_composite(img,layer)
    hi=Image.new('RGBA',(S,S),(0,0,0,0)); hi.paste((255,255,255,90),(0,-int(S*0.004)),im)
    hi=hi.filter(ImageFilter.GaussianBlur(S*0.004)); img=Image.alpha_composite(img,hi)
    # rim light: mask edge
    edge=mask.filter(ImageFilter.MaxFilter(9)); inner=mask.filter(ImageFilter.MinFilter(9))
    rim=Image.new('RGBA',(S,S),(0,0,0,0)); rim.paste(grad(S,[(0,(255,255,255)),(0.5,(167,139,250)),(1,(76,29,149))]).convert('RGBA'),(0,0),__import__('PIL.ImageChops',fromlist=['subtract']).subtract(edge,inner))
    # fade rim alpha
    a=rim.split()[3].point(lambda v:int(v*0.75)); rim.putalpha(a); img=Image.alpha_composite(img,rim)
    return img

def make_light(S=2048):
    base=grad(S,[(0,(255,255,255)),(0.45,(246,244,255)),(0.8,(233,228,255)),(1,(216,205,252))]).convert('RGBA')
    mask=circle_mask(S,S*0.045)
    img=Image.new('RGBA',(S,S),(0,0,0,0)); img.paste(base,(0,0),mask)
    for layer in [glow(S,S*0.32,S*0.14,S*0.40,(255,255,255),150), glow(S,S*0.88,S*0.95,S*0.48,(167,139,250),52)]:
        img=Image.alpha_composite(img,clip(layer,mask))
    sp=Image.new('RGBA',(S,S),(0,0,0,0)); ImageDraw.Draw(sp).ellipse([S*0.16,S*0.06,S*0.68,S*0.32],fill=(255,255,255,70))
    sp=sp.filter(ImageFilter.GaussianBlur(S*0.04)); img=Image.alpha_composite(img,clip(sp,mask))
    im=icon_mask(S,0.58)
    sh=Image.new('RGBA',(S,S),(0,0,0,0)); sh.paste((76,29,149,120),(0,int(S*0.012)),im); sh=sh.filter(ImageFilter.GaussianBlur(S*0.011)); img=Image.alpha_composite(img,sh)
    ic=grad(S,[(0,(139,92,246)),(0.5,(109,40,217)),(1,(76,29,149))],diag=False).convert('RGBA')
    layer=Image.new('RGBA',(S,S),(0,0,0,0)); layer.paste(ic,(0,0),im); img=Image.alpha_composite(img,layer)
    hi=Image.new('RGBA',(S,S),(0,0,0,0)); hi.paste((255,255,255,80),(0,-int(S*0.004)),im); hi=hi.filter(ImageFilter.GaussianBlur(S*0.004)); img=Image.alpha_composite(img,hi)
    edge=mask.filter(ImageFilter.MaxFilter(9)); inner=mask.filter(ImageFilter.MinFilter(9))
    rim=Image.new('RGBA',(S,S),(0,0,0,0)); rim.paste(grad(S,[(0,(255,255,255)),(0.55,(167,139,250)),(1,(109,40,217))]).convert('RGBA'),(0,0),__import__('PIL.ImageChops',fromlist=['subtract']).subtract(edge,inner))
    rim.putalpha(rim.split()[3].point(lambda v:int(v*0.85))); img=Image.alpha_composite(img,rim)
    return img

dark=make_dark(); light=make_light()
for name,im in [('doivo-desktop-tile-v2',dark),('doivo-desktop-glass-v2',light)]:
    im.resize((1024,1024),Image.LANCZOS).save(f'{OUT}/{name}-1024.png')
    im.resize((512,512),Image.LANCZOS).save(f'{OUT}/{name}-512.png')
    im.resize((256,256),Image.LANCZOS).save(f'{OUT}/{name}.ico',sizes=[(16,16),(24,24),(32,32),(48,48),(64,64),(128,128),(256,256)])

# ---------- presentation ----------
W,H=2400,1900
sheet=grad(1024,[(0,(24,16,48)),(0.55,(13,10,32)),(1,(32,18,66))]).resize((W,H)).convert('RGBA')
# ambient blooms
for layer in [glow(1024,220,140,300,(124,58,237),70),glow(1024,900,880,340,(76,29,149),80)]:
    sheet=Image.alpha_composite(sheet,layer.resize((W,H)))
dr=ImageDraw.Draw(sheet,'RGBA')
FB=lambda s: ImageFont.truetype(os.path.expanduser('~/.fonts/Poppins-Bold.ttf'),s)
FM=lambda s: ImageFont.truetype(os.path.expanduser('~/.fonts/Poppins-Medium.ttf'),s)
def paste_icon(base,im,x,y,size,shadow=True):
    ic=im.resize((size,size),Image.LANCZOS)
    if shadow:
        pad=int(size*0.18); sh=Image.new('RGBA',(size+2*pad,size+2*pad),(0,0,0,0)); sh.paste((0,0,0,140),(pad,pad),ic.split()[3]); sh=sh.filter(ImageFilter.GaussianBlur(size*0.045))
        base.alpha_composite(sh,(x-pad,y-pad+int(size*0.045)))
    base.alpha_composite(ic,(x,y))
def card(x,y,w,h,fill=(255,255,255,14),rad=36):
    ov=Image.new('RGBA',(W,H),(0,0,0,0)); ImageDraw.Draw(ov).rounded_rectangle([x,y,x+w,y+h],rad,fill=fill,outline=(255,255,255,40),width=2)
    sheet.alpha_composite(ov)

dr.text((110,84),'Doivo Desktop',font=FB(92),fill=(255,255,255))
dr.text((112,196),'3D icon — refined',font=FM(44),fill=(196,181,253))
dr.text((1660,104),'V2',font=FB(64),fill=(167,139,250))
dr.text((1662,182),'Dark Tile · Light Glass',font=FM(32),fill=(221,214,254))

# hero wallpaper mock
hx,hy,hw,hh=110,300,2180,760
wall=grad(1024,[(0,(59,28,120)),(0.5,(17,24,64)),(1,(88,40,170))]).resize((hw,hh)).convert('RGBA')
wall=Image.alpha_composite(wall,glow(512,120,90,190,(167,139,250),90).resize((hw,hh)))
wall=Image.alpha_composite(wall,glow(512,450,470,220,(56,189,248),55).resize((hw,hh)))
wd=ImageDraw.Draw(wall,'RGBA')
# window mock
wd.rounded_rectangle([150,90,1250,560],28,fill=(28,24,58,235),outline=(196,181,253,120),width=2)
wd.rounded_rectangle([150,90,1250,158],28,fill=(42,34,84,255))
for i,c in enumerate([(248,113,113),(251,191,36),(52,211,153)]): wd.ellipse([185+i*46,112,211+i*46,138],fill=c+(255,))
wd.text((350,108),'Doivo — ask anything',font=FM(30),fill=(237,233,255))
for i,wline in enumerate([820,640,730]):
    wd.rounded_rectangle([210,220+i*84,210+wline,262+i*84],21,fill=(74,68,118,255))
wd.rounded_rectangle([210,482,1010,536],27,fill=(58,52,102,255),outline=(196,181,253,255),width=2)
wd.text((245,494),'Type or speak…',font=FM(28),fill=(221,214,254))
# floating icons hero
paste_icon(wall,dark,1400,105,410); paste_icon(wall,light,1830,300,280)
wd.text((1445,540),'Dark Tile',font=FB(38),fill=(255,255,255)); wd.text((1845,600),'Light Glass',font=FB(34),fill=(237,233,255))
# taskbar
wd.rounded_rectangle([330,hh-104,hw-330,hh-24],40,fill=(10,8,28,165),outline=(255,255,255,50),width=2)
for i in range(5):
    x=hw//2-300+i*128; wd.rounded_rectangle([x,hh-92,x+76,hh-36],20,fill=(56,50,92,255))
paste_icon(wall,dark,hw//2-300+2*128-6,hh-100,88,shadow=False)
paste_icon(wall,light,hw//2-300+3*128-6,hh-100,88,shadow=False)
# clip hero rounded
hm=Image.new('L',(hw,hh),0); ImageDraw.Draw(hm).rounded_rectangle([0,0,hw,hh],40,fill=255)
sheet.paste(wall,(hx,hy),hm); dr.rounded_rectangle([hx,hy,hx+hw,hy+hh],40,outline=(255,255,255,46),width=2)

# bottom panels: dark / light / sizes
py=1140
card(110,py,680,640,(10,8,28,120)); card(850,py,680,640,(245,243,255,255)); card(1590,py,700,640)
paste_icon(sheet,dark,285,py+60,330); paste_icon(sheet,light,1025,py+60,330)
dr.text((300,py+430),'2 · Dark Tile',font=FB(46),fill=(255,255,255))
dr.text((302,py+496),'Installer · taskbar · dark desktop',font=FM(29),fill=(196,181,253))
dr.text((1010,py+430),'3 · Light Glass',font=FB(46),fill=(17,24,39))
dr.text((1012,py+496),'Floating orb · light desktop',font=FM(29),fill=(109,40,217))
dr.text((1660,py+52),'Sizes',font=FB(46),fill=(255,255,255))
# dark row
paste_icon(sheet,dark,1660,py+140,190,shadow=False)
x=1890
for s_ in [96,64,48,32,24,16]:
    paste_icon(sheet,dark,x,py+140+(96-s_)//2,s_,shadow=False)
    dr.text((x,py+262),str(s_),font=FM(24),fill=(196,181,253)); x+=s_+20
dr.text((1660,py+345),'256',font=FM(24),fill=(196,181,253))
# light row
paste_icon(sheet,light,1660,py+430,150,shadow=False)
x=1860
for s_ in [96,64,48,32,24,16]:
    paste_icon(sheet,light,x,py+430+(96-s_)//2,s_,shadow=False)
    dr.text((x,py+550),str(s_),font=FM(24),fill=(196,181,253)); x+=s_+20
dr.text((110,1832),'Transparent PNG 1024 · ICO 16–256 · violet #6D28D9 · your network icon, unchanged',font=FM(30),fill=(221,214,254))
sheet.convert('RGB').save(f'{OUT}/doivo-desktop-3d-v2-preview.png')
print('done',os.listdir(OUT))
