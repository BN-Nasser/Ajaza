import math
def arc(cx,cy,r,a0,a1):
    x0=cx+r*math.cos(a0); y0=cy+r*math.sin(a0); x1=cx+r*math.cos(a1); y1=cy+r*math.sin(a1)
    large=1 if (a1-a0)%(2*math.pi)>math.pi else 0
    return f"M{x0:.1f} {y0:.1f} A{r} {r} 0 {large} 1 {x1:.1f} {y1:.1f}"
S=1024
def glyph(cx,cy,u,fill):
    w=u*1.5; h=u*1.4; x=cx-w/2; y=cy-h/2+u*0.04
    parts=f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{u*0.26}" fill="none" stroke="{fill}" stroke-width="{u*0.15}"/>'
    parts+=f'<rect x="{x}" y="{y+h*0.30}" width="{w}" height="{u*0.13}" fill="{fill}"/>'
    for dx in (-0.27,0.27):
        parts+=f'<rect x="{cx+w*dx-u*0.065}" y="{y-u*0.2}" width="{u*0.13}" height="{u*0.36}" rx="{u*0.065}" fill="{fill}"/>'
    parts+=f'<rect x="{cx-u*0.2}" y="{y+h*0.52}" width="{u*0.4}" height="{u*0.4}" rx="{u*0.1}" fill="#F5B84B"/>' if fill!='#fff' else f'<rect x="{cx-u*0.2}" y="{y+h*0.52}" width="{u*0.4}" height="{u*0.4}" rx="{u*0.1}" fill="#fff"/>'
    return parts
def core(scale=1.0, mono=False):
    cx=cy=512
    r=300*scale
    sw=62*scale
    a0=math.radians(-90+8); a1=math.radians(-90+8+250)
    track='#FFFFFF' if mono else '#1E2A38'
    ta = 0.25 if mono else 1
    arcs=''
    if mono:
        arcs=f'<path d="{arc(cx,cy,r,a0,a1)}" stroke="#fff" stroke-width="{sw}" stroke-linecap="round" fill="none"/>'
        dot=f'<circle cx="{cx+r*math.cos(a1):.1f}" cy="{cy+r*math.sin(a1):.1f}" r="{sw*0.55}" fill="#fff"/>'
        g=glyph(cx,cy,135*scale,'#fff')
    else:
        arcs=f'<path d="{arc(cx,cy,r,a0,a1)}" stroke="url(#arcg)" stroke-width="{sw}" stroke-linecap="round" fill="none" filter="url(#glow)"/>'
        dot=f'<circle cx="{cx+r*math.cos(a1):.1f}" cy="{cy+r*math.sin(a1):.1f}" r="{sw*0.42}" fill="#FFF3D6"/>'
        g=glyph(cx,cy,135*scale,'#E8EEF5')
    return (f'<circle cx="{cx}" cy="{cy}" r="{r}" stroke="{track}" stroke-opacity="{ta}" stroke-width="{sw}" fill="none"/>'+arcs+dot+g)
defs='''<defs>
<radialGradient id="bg" cx="50%" cy="38%" r="75%"><stop offset="0" stop-color="#16222F"/><stop offset="0.6" stop-color="#0C131B"/><stop offset="1" stop-color="#070B10"/></radialGradient>
<linearGradient id="arcg" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="#F5B84B"/><stop offset="0.55" stop-color="#7FE0C2"/><stop offset="1" stop-color="#2DD4BF"/></linearGradient>
<linearGradient id="gl" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFFFFF"/><stop offset="1" stop-color="#BFEFE6"/></linearGradient>
<filter id="glow" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="9" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
</defs>'''
def svg(body): return f'<svg xmlns="http://www.w3.org/2000/svg" width="{S}" height="{S}" viewBox="0 0 {S} {S}">{defs}{body}</svg>'
open('icon.svg','w').write(svg(f'<rect width="{S}" height="{S}" fill="url(#bg)"/><rect x="2" y="2" width="1020" height="1020" fill="none" stroke="#fff" stroke-opacity=".04" stroke-width="4"/>'+core(1.0)))
open('bg.svg','w').write(svg(f'<rect width="{S}" height="{S}" fill="url(#bg)"/>'))
open('fg.svg','w').write(svg(core(0.72)))
open('mono.svg','w').write(svg(core(0.72,True)))
