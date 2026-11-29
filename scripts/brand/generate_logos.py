import math
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
FD='node_modules/@fontsource/inter/files/inter-latin-%s-normal.woff'
NAVY='#071A33'; NB='#102B4C'; EB='#1685E8'; CY='#20C5E8'; LB='#F5F8FC'; GD='#E5B94C'; DEEP='#0E5CB5'
OUT='brand/'
def tp(s,w,size,x,y,track=0.0):
    f=TTFont(FD%w); gs=f.getGlyphSet(); cm=f.getBestCmap(); k=size/f['head'].unitsPerEm; cx=x; d=[]
    for ch in s:
        if ch==' ': cx+=0.28*size+track*size; continue
        gn=cm[ord(ch)]; pen=SVGPathPen(gs,ntos=lambda v:('%.1f'%v).rstrip('0').rstrip('.'))
        gs[gn].draw(TransformPen(pen,(k,0,0,-k,cx,y))); d.append(pen.getCommands()); cx+=gs[gn].width*k+track*size
    return ''.join(d),cx
def P(r,t): a=math.radians(t); return 150+r*math.cos(a),150-r*math.sin(a)
def arc(r,t0,t1):
    x0,y0=P(r,t0); x1,y1=P(r,t1); large=1 if (t1-t0)%360>180 else 0
    return f'M{x0:.1f} {y0:.1f}A{r} {r} 0 {large} 0 {x1:.1f} {y1:.1f}'
def star(cx,cy,R):
    pts=[]
    for i in range(10):
        r=R if i%2==0 else R*0.382; a=math.radians(-90+36*i); pts.append(f'{cx+r*math.cos(a):.1f},{cy+r*math.sin(a):.1f}')
    return ' '.join(pts)
def mark(uid, rings, stars=True):
    s=f'<defs><linearGradient id="rg{uid}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="{EB}"/><stop offset="1" stop-color="{DEEP}"/></linearGradient><linearGradient id="sw{uid}" gradientUnits="userSpaceOnUse" x1="150" y1="150" x2="222" y2="78"><stop offset="0" stop-color="{CY}"/><stop offset="1" stop-color="{CY}" stop-opacity=".3"/></linearGradient></defs>'
    for r,w in rings:
        s+=f'<path d="{arc(r,62,212)}" fill="none" stroke="url(#rg{uid})" stroke-width="{w}" stroke-linecap="round"/><path d="{arc(r,248,383)}" fill="none" stroke="url(#rg{uid})" stroke-width="{w}" stroke-linecap="round"/>'
    R0=rings[0][0]; x0,y0=P(R0,24); x1,y1=P(R0,58)
    s+=f'<path d="M150 150L{x0:.1f} {y0:.1f}A{R0} {R0} 0 0 0 {x1:.1f} {y1:.1f}Z" fill="url(#sw{uid})"/><circle cx="150" cy="150" r="10" fill="{CY}"/>'
    if stars:
        for i in range(7):
            t=72+i*(235-72)/6; x,y=P(132,t); s+=f'<polygon points="{star(x,y,9.5)}" fill="{GD}"/>'
    return s
FULL=[(100,13),(76,11),(54,9),(34,8)]
def svg(name,w,h,body,label):
    open(OUT+name,'w').write(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" width="{w}" height="{h}" role="img" aria-label="{label}"><title>{label}</title>{body}</svg>')
def horizontal(name,text,desc,tag,div,uid):
    d1,xe=tp('BidRadar',700,118,360,132,-0.015); d2,_=tp('EUROPE',600,40,362,196,0.36); d3,xt=tp('Discover opportunities. Win contracts.',500,34,360,262,0)
    W=int(max(xe,xt))+20
    svg(name,W,300,f'{mark(uid,FULL)}<rect x="326" y="52" width="2" height="212" fill="{div}"/><path d="{d1}" fill="{text}"/><path d="{d2}" fill="{desc}"/><path d="{d3}" fill="{tag}"/>','BidRadar Europe')
def compact(name,text,desc,uid):
    k=0.4; size=56; base=60+size*0.365
    d1,xe=tp('BidRadar',700,size,134,base,-0.015); d2,xe2=tp('Europe',400,size,xe+10,base,-0.01)
    W=int(xe2)+10
    svg(name,W,120,f'<g transform="scale({k})">{mark(uid,FULL)}</g><path d="{d1}" fill="{text}"/><path d="{d2}" fill="{desc}"/>','BidRadar Europe')
horizontal('bidradar-europe-logo-horizontal-dark.svg','#FFFFFF',EB,'#FFFFFF','#5B6F96','a')
horizontal('bidradar-europe-logo-horizontal-light.svg',NAVY,EB,NAVY,'#B9C4DA','b')
compact('bidradar-europe-logo-compact-dark.svg','#FFFFFF',CY,'c')
compact('bidradar-europe-logo-compact-light.svg',NAVY,'#0E66BA','d')
# standalone icon (transparent, mark only, trimmed viewBox)
svg('bidradar-europe-icon.svg',300,300,mark('e',FULL),'BidRadar Europe icon')
# app icon: full-bleed navy 1024, mark within safe zone
k=676/280; tx=512-150*k; ty=512-150*k
svg('bidradar-europe-app-icon.svg',1024,1024,f'<rect width="1024" height="1024" fill="{NAVY}"/><g transform="translate({tx:.1f} {ty:.1f}) scale({k:.4f})">{mark("f",FULL)}</g>','BidRadar Europe app icon')
# favicon: simplified, no stars, bolder rings
k2=0.265; t2=32-150*k2
svg('bidradar-europe-favicon.svg',64,64,f'<rect width="64" height="64" rx="14" fill="{NAVY}"/><g transform="translate({t2:.2f} {t2:.2f}) scale({k2})">{mark("g",[(100,17),(72,15),(46,13)],stars=False)}</g>','BidRadar Europe favicon')
