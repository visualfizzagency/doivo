#!/usr/bin/env python3
import re, math, os, json
from PIL import Image, ImageDraw, ImageFont, ImageFilter
from fontTools.ttLib import TTFont
from fontTools.pens.recordingPen import RecordingPen

SRC='/home/hatch/workspace/user/files/network.svg'
OUT='/home/hatch/workspace/doivo/brand'
os.makedirs(OUT,exist_ok=True)
FONT_B='/home/hatch/.fonts/Poppins-Bold.ttf'
FONT_SB='/home/hatch/.fonts/Poppins-SemiBold.ttf'
FONT_M='/home/hatch/.fonts/Poppins-Medium.ttf'
GRAD=[(0.0,(124,58,237)),(0.34,(217,70,239)),(0.60,(236,72,153)),(0.86,(6,182,212)),(1.0,(34,211,238))]
def hexc(c): return '#%02X%02X%02X'%c

# ---------- path parsing ----------
TOKEN=re.compile(r'([MLCSQVHZmlcsqvhz])|(-?\d*\.?\d+(?:e-?\d+)?)')
def parse_path(d):
    toks=[]
    for m in TOKEN.finditer(d):
        toks.append(m.group(1) if m.group(1) else float(m.group(2)))
    segs=[]; i=0; cmd=None; cur=(0,0); start=(0,0); prev_c=None
    def nums(n):
        nonlocal i
        v=toks[i:i+n]; i+=n; return v
    while i<len(toks):
        if isinstance(toks[i],str):
            cmd=toks[i]; i+=1
            if cmd in 'Zz':
                segs.append(('Z',)); cur=start; continue
        rel=cmd.islower(); C=cmd.upper()
        if C=='M':
            x,y=nums(2)
            if rel: x+=cur[0]; y+=cur[1]
            cur=(x,y); start=cur; segs.append(('M',cur)); cmd='l' if rel else 'L'; prev_c=None
        elif C=='L':
            x,y=nums(2)
            if rel: x+=cur[0]; y+=cur[1]
            cur=(x,y); segs.append(('L',cur)); prev_c=None
        elif C=='H':
            x,=nums(1); x=x+cur[0] if rel else x; cur=(x,cur[1]); segs.append(('L',cur))
        elif C=='V':
            y,=nums(1); y=y+cur[1] if rel else y; cur=(cur[0],y); segs.append(('L',cur))
        elif C=='C':
            x1,y1,x2,y2,x,y=nums(6)
            if rel:
                x1+=cur[0];y1+=cur[1];x2+=cur[0];y2+=cur[1];x+=cur[0];y+=cur[1]
            segs.append(('C',(x1,y1),(x2,y2),(x,y))); prev_c=(x2,y2); cur=(x,y)
        elif C=='S':
            x2,y2,x,y=nums(4)
            if rel: x2+=cur[0];y2+=cur[1];x+=cur[0];y+=cur[1]
            x1,y1=(2*cur[0]-prev_c[0],2*cur[1]-prev_c[1]) if prev_c else cur
            segs.append(('C',(x1,y1),(x2,y2),(x,y))); prev_c=(x2,y2); cur=(x,y)
        elif C=='Q':
            x1,y1,x,y=nums(4)
            if rel: x1+=cur[0];y1+=cur[1];x+=cur[0];y+=cur[1]
            c1=(cur[0]+2/3*(x1-cur[0]),cur[1]+2/3*(y1-cur[1]))
            c2=(x+2/3*(x1-x),y+2/3*(y1-y))
            segs.append(('C',c1,c2,(x,y))); cur=(x,y); prev_c=None
        else:
            raise ValueError(cmd)
    return segs

def transform(segs,sx,sy,tx,ty):
    out=[]
    for s in segs:
        if s[0]=='Z': out.append(s)
        else: out.append((s[0],)+tuple((x*sx+tx,y*sy+ty) for x,y in s[1:]))
    return out

def segs_to_svg(segs):
    p=[]
    for s in segs:
        if s[0]=='Z': p.append('Z')
        elif s[0] in 'ML': p.append(f"{s[0]}{s[1][0]:.2f} {s[1][1]:.2f}")
        else: p.append('C'+' '.join(f"{x:.2f} {y:.2f}" for x,y in s[1:]))
    return ' '.join(p)

src=open(SRC).read()
icon_d=re.search(r'\sd="([^"]+)"',src).group(1)
icon=parse_path(icon_d)  # 0..100

# ---------- outlined text ----------
def text_outlines(text,font_path,size,x,baseline,tracking=0):
    f=TTFont(font_path); upm=f['head'].unitsPerEm; scale=size/upm
    cmap=f.getBestCmap(); gs=f.getGlyphSet(); hmtx=f['hmtx']
    segs=[]; cx=x
    for ch in text:
        if ch==' ':
            cx+=hmtx[cmap[32]][0]*scale+tracking; continue
        name=cmap[ord(ch)]; pen=RecordingPen(); gs[name].draw(pen)
        cur=None; start=None
        for op,pts in pen.value:
            pts=[(cx+px*scale,baseline-py*scale) for px,py in pts]
            if op=='moveTo': segs.append(('M',pts[0])); cur=start=pts[0]
            elif op=='lineTo': segs.append(('L',pts[0])); cur=pts[0]
            elif op=='curveTo': segs.append(('C',pts[0],pts[1],pts[2])); cur=pts[2]
            elif op=='qCurveTo':
                # pts may contain None for implied on-curve; Poppins usually explicit pairs
                pts2=[p for p in pts if p is not None]
                # treat as sequence of quadratics ending at last
                prev=cur; j=0
                while j<len(pts2)-1:
                    ctrl=pts2[j]; end=pts2[j+1] if j+1==len(pts2)-1 else ((pts2[j][0]+pts2[j+1][0])/2,(pts2[j][1]+pts2[j+1][1])/2)
                    c1=(prev[0]+2/3*(ctrl[0]-prev[0]),prev[1]+2/3*(ctrl[1]-prev[1]))
                    c2=(end[0]+2/3*(ctrl[0]-end[0]),end[1]+2/3*(ctrl[1]-end[1]))
                    segs.append(('C',c1,c2,end)); prev=end; j+=1
                cur=prev
            elif op=='closePath': segs.append(('Z',)); cur=start
        cx+=hmtx[name][0]*scale+tracking
    return segs,cx-x-tracking

def text_width(text,font_path,size,tracking=0):
    f=TTFont(font_path); upm=f['head'].unitsPerEm; cmap=f.getBestCmap(); hmtx=f['hmtx']
    return sum(hmtx[cmap[ord(c)]][0] for c in text)*size/upm+tracking*(len(text)-1)

# layout 1240x360
W,H=1240,360
icon_segs=transform(icon,3.0,3.0,25,30)
TX=365; BASE=198; SIZE=148
doivo,w1=text_outlines('doivo',FONT_SB,SIZE,TX,BASE,-2)
ai,w2=text_outlines('AI',FONT_B,SIZE,TX+w1+6,BASE,-2)
tag,wt=text_outlines('FREE AI AGENT',FONT_M,34,TX+6,272,10)

def svg_logo(text_color,tag_color,bg=None,path='doivo-main-logo.svg'):
    stops=''.join(f'<stop offset="{o}" stop-color="{hexc(c)}"/>' for o,c in GRAD)
    bgrect=f'<rect width="{W}" height="{H}" fill="{bg}"/>' if bg else ''
    svg=f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="{W}" height="{H}">
<title>Doivo AI — main logo</title>
<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">{stops}</linearGradient></defs>
{bgrect}
<path d="{segs_to_svg(icon_segs)}" fill="url(#g)"/>
<path d="{segs_to_svg(doivo)}" fill="{text_color}"/>
<path d="{segs_to_svg(ai)}" fill="url(#g)"/>
<path d="{segs_to_svg(tag)}" fill="{tag_color}"/>
</svg>'''
    open(os.path.join(OUT,path),'w').write(svg)
    return svg

svg_logo('#0F172A','#64748B',None,'doivo-main-logo.svg')
svg_logo('#FFFFFF','#94A3B8',None,'doivo-main-logo-white.svg')
svg_logo('#FFFFFF','#94A3B8','#070B1A','doivo-main-logo-dark.svg')
svg_logo('#0F172A','#64748B','#FFFFFF','doivo-main-logo-light.svg')

# icon only svg
stops=''.join(f'<stop offset="{o}" stop-color="{hexc(c)}"/>' for o,c in GRAD)
open(os.path.join(OUT,'doivo-icon-color.svg'),'w').write(
 f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">{stops}</linearGradient></defs><path d="{icon_d}" fill="url(#g)"/></svg>')

# ---------- raster ----------
def flatten(segs,steps=24):
    polys=[]; curpoly=None; cur=None; start=None
    for s in segs:
        if s[0]=='M': curpoly=[s[1]]; polys.append(curpoly); cur=start=s[1]
        elif s[0]=='L': curpoly.append(s[1]); cur=s[1]
        elif s[0]=='C':
            p0=cur; p1,p2,p3=s[1],s[2],s[3]
            for i in range(1,steps+1):
                t=i/steps; mt=1-t
                x=mt**3*p0[0]+3*mt*mt*t*p1[0]+3*mt*t*t*p2[0]+t**3*p3[0]
                y=mt**3*p0[1]+3*mt*mt*t*p1[1]+3*mt*t*t*p2[1]+t**3*p3[1]
                curpoly.append((x,y))
            cur=p3
        elif s[0]=='Z':
            if curpoly and start: curpoly.append(start)
    return polys

def gradient_img(w,h):
    img=Image.new('RGB',(w,h)); px=img.load()
    # diagonal gradient, compute per row/col quickly via small then resize
    small=Image.new('RGB',(256,256)); sp=small.load()
    for y in range(256):
        for x in range(256):
            t=(x+y)/510
            for i in range(len(GRAD)-1):
                if GRAD[i][0]<=t<=GRAD[i+1][0]:
                    o1,c1=GRAD[i]; o2,c2=GRAD[i+1]; f=(t-o1)/(o2-o1)
                    sp[x,y]=tuple(int(c1[k]+(c2[k]-c1[k])*f) for k in range(3)); break
    return small.resize((w,h),Image.BILINEAR)

def draw_segs_mask(size,segs_list,scale=4):
    w,h=size; mask=Image.new('L',(w*scale,h*scale),0); d=ImageDraw.Draw(mask)
    for segs in segs_list:
        for poly in flatten(segs):
            d.polygon([(x*scale,y*scale) for x,y in poly],fill=255)
    return mask.resize((w,h),Image.LANCZOS)

def render_logo(scale_out=2,text=(15,23,42),tagc=(100,116,139),bg=None):
    w,h=W*scale_out,H*scale_out
    img=Image.new('RGBA',(w,h),bg+(255,) if bg else (0,0,0,0))
    # scale segs
    def sc(segs): return transform(segs,scale_out,scale_out,0,0)
    for el in (icon_segs,ai):
        m=draw_segs_mask((w,h),[sc(el)]); bb=m.getbbox()
        g=gradient_img(bb[2]-bb[0],bb[3]-bb[1]).convert('RGBA')
        layer=Image.new('RGBA',(w,h),(0,0,0,0)); layer.paste(g,(bb[0],bb[1]))
        img.paste(layer,(0,0),m)
    solid=Image.new('RGBA',(w,h),text+(255,))
    img.paste(solid,(0,0),draw_segs_mask((w,h),[sc(doivo)]))
    solid2=Image.new('RGBA',(w,h),tagc+(255,))
    img.paste(solid2,(0,0),draw_segs_mask((w,h),[sc(tag)]))
    return img

render_logo(2).save(f'{OUT}/doivo-main-logo-transparent.png')                    # 2480x720 light text
render_logo(2,text=(255,255,255),tagc=(148,163,184)).save(f'{OUT}/doivo-main-logo-white-transparent.png')
render_logo(2,text=(255,255,255),tagc=(148,163,184),bg=(7,11,26)).save(f'{OUT}/doivo-main-logo-dark.png')
render_logo(2,bg=(255,255,255)).save(f'{OUT}/doivo-main-logo-light.png')
render_logo(3).save(f'{OUT}/doivo-main-logo-transparent-3720.png')

def render_icon(size,bg=None,pad_ratio=0.08,radius_ratio=0.22):
    img=Image.new('RGBA',(size,size),(0,0,0,0)); d=ImageDraw.Draw(img)
    if bg: d.rounded_rectangle([0,0,size-1,size-1],radius=int(size*radius_ratio),fill=bg+(255,))
    pad=size*pad_ratio; s=(size-2*pad)/100
    segs=transform(icon,s,s,pad,pad)
    grad=gradient_img(size,size).convert('RGBA')
    img.paste(grad,(0,0),draw_segs_mask((size,size),[segs]))
    return img

render_icon(1024,bg=(7,11,26)).save(f'{OUT}/doivo-app-icon-1024.png')
render_icon(512,bg=(7,11,26)).save(f'{OUT}/doivo-app-icon-512.png')
render_icon(1024,bg=None,pad_ratio=0.02).save(f'{OUT}/doivo-icon-color-1024.png')
for s in [16,32,48,64,180,192,512]:
    render_icon(s,bg=(7,11,26)).save(f'{OUT}/favicon-{s}.png')
# ico
render_icon(256,bg=(7,11,26)).save(f'{OUT}/favicon.ico',sizes=[(16,16),(32,32),(48,48),(64,64)])

# social avatar + cover
render_icon(1080,bg=(7,11,26),pad_ratio=0.14).save(f'{OUT}/doivo-social-avatar-1080.png')
cover=Image.new('RGBA',(1640,924),(7,11,26,255))
logo=render_logo(1,text=(255,255,255),tagc=(148,163,184))
cover.alpha_composite(logo,((1640-W)//2,(924-H)//2))
cover.save(f'{OUT}/doivo-social-cover-1640x924.png')

# ---------- EPS ----------
def ps_path(segs,flip_h):
    out=[]
    for s in segs:
        if s[0]=='M': out.append(f"{s[1][0]:.2f} {flip_h-s[1][1]:.2f} moveto")
        elif s[0]=='L': out.append(f"{s[1][0]:.2f} {flip_h-s[1][1]:.2f} lineto")
        elif s[0]=='C': out.append(' '.join(f"{x:.2f} {flip_h-y:.2f}" for x,y in s[1:])+' curveto')
        elif s[0]=='Z': out.append('closepath')
    return '\n'.join(out)

def write_eps(path,text_rgb,tag_rgb):
    tr=' '.join(f"{c/255:.3f}" for c in text_rgb); tg=' '.join(f"{c/255:.3f}" for c in tag_rgb)
    # axial shading approximated with clipped gradient strips (EPS-safe)
    strips=[]
    N=120
    for i in range(N):
        t=i/(N-1)
        for j in range(len(GRAD)-1):
            if GRAD[j][0]<=t<=GRAD[j+1][0]:
                o1,c1=GRAD[j];o2,c2=GRAD[j+1];f=(t-o1)/(o2-o1)
                col=tuple((c1[k]+(c2[k]-c1[k])*f)/255 for k in range(3)); break
        x0=-H+i*(W+H)/N; x1=-H+(i+1)*(W+H)/N+2
        strips.append(f"{col[0]:.3f} {col[1]:.3f} {col[2]:.3f} setrgbcolor newpath {x0:.1f} 0 moveto {x1:.1f} 0 lineto {x1+H:.1f} {H} lineto {x0+H:.1f} {H} lineto closepath fill")
    eps=f"""%!PS-Adobe-3.0 EPSF-3.0
%%Creator: Doivo AI brand
%%Title: Doivo AI main logo
%%BoundingBox: 0 0 {W} {H}
%%EndComments
gsave
newpath
{ps_path(icon_segs,H)}
{ps_path(ai,H)}
clip
{chr(10).join(strips)}
grestore
{tr} setrgbcolor
newpath
{ps_path(doivo,H)}
fill
{tg} setrgbcolor
newpath
{ps_path(tag,H)}
fill
showpage
%%EOF
"""
    open(path,'w').write(eps)

write_eps(f'{OUT}/doivo-main-logo.eps',(15,23,42),(100,116,139))
write_eps(f'{OUT}/doivo-main-logo-white.eps',(255,255,255),(148,163,184))

# ---------- PDF-based .ai ----------
def pdf_path(segs):
    out=[]
    for s in segs:
        if s[0]=='M': out.append(f"{s[1][0]:.2f} {H-s[1][1]:.2f} m")
        elif s[0]=='L': out.append(f"{s[1][0]:.2f} {H-s[1][1]:.2f} l")
        elif s[0]=='C': out.append(' '.join(f"{x:.2f} {H-y:.2f}" for x,y in s[1:])+' c')
        elif s[0]=='Z': out.append('h')
    return '\n'.join(out)

def write_ai(path,text_rgb,tag_rgb):
    tr=' '.join(f"{c/255:.3f}" for c in text_rgb); tg=' '.join(f"{c/255:.3f}" for c in tag_rgb)
    content=f"""q
{pdf_path(icon_segs)}
{pdf_path(ai)}
W n
/Sh1 sh
Q
{tr} rg
{pdf_path(doivo)}
f
{tg} rg
{pdf_path(tag)}
f
"""
    # objects: 1 catalog 2 pages 3 page 4 content 5 shading 6 func stitch 7,8,9 funcs
    def func(c1,c2):
        return f"<< /FunctionType 2 /Domain [0 1] /C0 [{c1[0]/255:.3f} {c1[1]/255:.3f} {c1[2]/255:.3f}] /C1 [{c2[0]/255:.3f} {c2[1]/255:.3f} {c2[2]/255:.3f}] /N 1 >>"
    objs=[
     "<< /Type /Catalog /Pages 2 0 R >>",
     "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
     f"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 {W} {H}] /Resources << /Shading << /Sh1 5 0 R >> >> /Contents 4 0 R >>",
     f"<< /Length {len(content)} >>\nstream\n{content}endstream",
     f"<< /ShadingType 2 /ColorSpace /DeviceRGB /Coords [0 {H} {W} 0] /Function 6 0 R /Extend [true true] >>",
     "<< /FunctionType 3 /Domain [0 1] /Functions [7 0 R 8 0 R 9 0 R 10 0 R] /Bounds [0.34 0.60 0.86] /Encode [0 1 0 1 0 1 0 1] >>",
     func(GRAD[0][1],GRAD[1][1]), func(GRAD[1][1],GRAD[2][1]), func(GRAD[2][1],GRAD[3][1]), func(GRAD[3][1],GRAD[4][1]),
    ]
    out=b"%PDF-1.6\n%\xe2\xe3\xcf\xd3\n"; offsets=[]
    for i,o in enumerate(objs,1):
        offsets.append(len(out)); out+=f"{i} 0 obj\n{o}\nendobj\n".encode()
    xref=len(out)
    out+=f"xref\n0 {len(objs)+1}\n0000000000 65535 f \n".encode()
    for off in offsets: out+=f"{off:010d} 00000 n \n".encode()
    out+=f"trailer\n<< /Size {len(objs)+1} /Root 1 0 R >>\nstartxref\n{xref}\n%%EOF\n".encode()
    open(path,'wb').write(out)

write_ai(f'{OUT}/doivo-main-logo.ai',(15,23,42),(100,116,139))
write_ai(f'{OUT}/doivo-main-logo-white.ai',(255,255,255),(148,163,184))
write_ai(f'{OUT}/doivo-main-logo.pdf',(15,23,42),(100,116,139))

# ---------- preview sheet ----------
PW,PH=2400,1700
sheet=Image.new('RGB',(PW,PH),(248,250,252)); d=ImageDraw.Draw(sheet)
def F(p,s): return ImageFont.truetype(p,s)
d.text((80,60),'Doivo AI — Main Logo',font=F(FONT_B,64),fill=(15,23,42))
d.text((80,145),'Network icon  •  violet to magenta to cyan  •  doivoai.com',font=F(FONT_M,34),fill=(100,116,139))
# dark panel
d.rounded_rectangle([80,230,2320,760],40,fill=(7,11,26))
lg=render_logo(1,text=(255,255,255),tagc=(148,163,184)).resize((1500,int(1500*H/W)))
sheet.paste(lg,(450,330),lg)
# light panel
d.rounded_rectangle([80,810,1500,1240],40,fill=(255,255,255),outline=(226,232,240),width=3)
lg2=render_logo(1).resize((1240,int(1240*H/W)))
sheet.paste(lg2,(170,890),lg2)
# app icon + avatar
ai1024=render_icon(380,bg=(7,11,26)); sheet.paste(ai1024,(1600,810),ai1024)
av=render_icon(380,bg=(7,11,26),pad_ratio=0.14)
mask=Image.new('L',(380,380),0); ImageDraw.Draw(mask).ellipse([0,0,380,380],fill=255)
sheet.paste(av,(1980,810),mask)
d.text((1600,1220),'App icon',font=F(FONT_SB,32),fill=(15,23,42))
d.text((1980,1220),'Social avatar',font=F(FONT_SB,32),fill=(15,23,42))
# swatches
cols=[('Violet','#7C3AED'),('Magenta','#D946EF'),('Pink','#EC4899'),('Cyan','#06B6D4'),('Ink','#0F172A'),('Night','#070B1A')]
x=80
for name,hx in cols:
    c=tuple(int(hx[i:i+2],16) for i in (1,3,5))
    d.rounded_rectangle([x,1330,x+300,1460],24,fill=c)
    d.text((x,1480),name,font=F(FONT_SB,30),fill=(15,23,42))
    d.text((x,1520),hx,font=F(FONT_M,28),fill=(100,116,139))
    x+=340
sheet.save(f'{OUT}/doivo-logo-preview.png')
print('done',os.listdir(OUT))
