import bpy, math, random, os
from mathutils import Vector
from math import sin,cos,pi,sqrt
random.seed(1002)
bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
# Coordinates: Blender Z up, world scale in meters. Geometry is authored explicitly.
materials={}
def linear(x): return x/12.92 if x<=.04045 else ((x+.055)/1.055)**2.4
def mat(n,hex,metal=0,rough=.8,emission=0):
    c=tuple(linear(int(hex[i:i+2],16)/255) for i in (0,2,4))
    m=bpy.data.materials.new(n);m.diffuse_color=(*c,1);m.use_nodes=True
    p=m.node_tree.nodes.get('Principled BSDF');p.inputs['Base Color'].default_value=(*c,1);p.inputs['Metallic'].default_value=metal;p.inputs['Roughness'].default_value=rough
    if emission: p.inputs['Emission Color'].default_value=(*c,1);p.inputs['Emission Strength'].default_value=emission
    materials[n]=m
for n,c in [('Snow','f1f8ff'),('SnowBlue','c1d9e8'),('Path','a6c4d5'),('Ice','6fb9d8'),('IceDark','3f789d'),('Pine','1b514e'),('PineLight','347371'),('PineDark','143b43'),('Wood','94634b'),('WoodLight','b98560'),('WoodDark','5d3c36'),('Roof','563539'),('Trim','714746'),('Cream','f4e3ba'),('Coal','262c3b'),('Carrot','e88538'),('Red','b34747'),('Green','346f68'),('Gold','d0aa60'),('Rock','607f9d'),('RockLight','859db8'),('Mountain','4a647e'),('MountainLight','738da7'),('Base','233e48'),('BaseDark','152c36')]:mat(n,c, .55 if n=='Gold' else .08 if n=='Ice' else 0,.3 if n=='Ice' else .68)
mat('Glow','ffbf64',emission=1.5);mat('GlowRed','fc8269',emission=.8);mat('GlowMint','9cead7',emission=.9)
# grouped meshes are split by semantic object and material where sensible
groups={}
def mesh(name,material,verts,faces,smooth=False):
    key=(name,material); V,F,S=groups.setdefault(key,([],[],[])); off=len(V);V.extend(verts);F.extend(tuple(off+i for i in f) for f in faces);S.extend([smooth]*len(faces))
def box(name,m,x,y,z,w,d,h,rz=0):
    v=[]
    for a,b,c in [(-1,-1,-1),(1,-1,-1),(1,1,-1),(-1,1,-1),(-1,-1,1),(1,-1,1),(1,1,1),(-1,1,1)]:
        u=a*w/2;vv=b*d/2;v.append((x+u*cos(rz)-vv*sin(rz),y+u*sin(rz)+vv*cos(rz),z+c*h/2))
    mesh(name,m,v,[(0,3,2,1),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)])
def cylinder(name,m,a,b,r1,r2=None,n=12,smooth=True):
    r2=r1 if r2 is None else r2
    a,b=Vector(a),Vector(b); axis=(b-a).normalized(); u=axis.cross(Vector((0,0,1)))
    if u.length<.01:u=axis.cross(Vector((0,1,0)))
    u.normalize(); v=axis.cross(u).normalized()
    vs=[tuple(p+r*(cos(i*2*pi/n)*u+sin(i*2*pi/n)*v)) for p,r in [(a,r1),(b,r2)] for i in range(n)]
    faces=[tuple(range(n-1,-1,-1)),tuple(range(n,2*n))]+[(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)]
    mesh(name,m,vs,faces,smooth)
def sphere(name,m,x,y,z,sx,sy,sz,seg=16,rings=9,smooth=True):
    v=[(x,y,z+sz)]
    for j in range(1,rings):
        t=pi*j/rings
        v.extend((x+sx*sin(t)*cos(2*pi*i/seg),y+sy*sin(t)*sin(2*pi*i/seg),z+sz*cos(t)) for i in range(seg))
    v.append((x,y,z-sz));f=[]
    for i in range(seg):f.append((0,1+i,1+(i+1)%seg))
    for j in range(rings-2):
        a=1+j*seg;b=a+seg
        for i in range(seg):f.append((a+i,b+i,b+(i+1)%seg,a+(i+1)%seg))
    a=1+(rings-2)*seg
    for i in range(seg):f.append((a+i,len(v)-1,a+(i+1)%seg))
    mesh(name,m,v,f,smooth)
def height(x,y):
    # central plaza mildly rolling, outer rim slightly higher
    return .025+.04*sin(x*1.1)*cos(y*.8)+.065*max(0,(sqrt(x*x+y*y)-5)/3)
def radial(name,m,r,zfunc,na=100,nr=18):
    v=[(0,0,zfunc(0,0))]
    for j in range(1,nr+1):
        for i in range(na):
            a=i*2*pi/na;rj=r*j/nr;x=rj*cos(a);y=rj*sin(a);v.append((x,y,zfunc(x,y)))
    f=[(0,1+i,1+(i+1)%na) for i in range(na)]
    for j in range(nr-1):
        a=1+na*j;b=a+na
        for i in range(na):f.append((a+i,b+i,b+(i+1)%na,a+(i+1)%na))
    mesh(name,m,v,f,True)
def ring(name,m,r1,r2,z,n=120):
    v=[(r*cos(2*pi*i/n),r*sin(2*pi*i/n),z) for r in (r1,r2) for i in range(n)]
    mesh(name,m,v,[(i,i+n,(i+1)%n+n,(i+1)%n) for i in range(n)],True)
radial('01_snow_ground','Snow',8.55,height)
cylinder('02_wooden_pedestal','BaseDark',(0,0,-1.23),(0,0,-1.0),7.9,8.35,96)
cylinder('02_wooden_pedestal','Base',(0,0,-1.0),(0,0,-.18),8.35,8.57,96)
cylinder('02_wooden_pedestal','BaseDark',(0,0,-.18),(0,0,.005),8.57,8.55,96)
for z in (-.88,-.22):
    cylinder('03_brass_rings','Gold',(0,0,z-.045),(0,0,z+.045),8.43 if z<-.5 else 8.59,n=96)
# inset golden plaque in pedestal, oriented towards entrance
box('04_plaque','Gold',0,-8.49,-.62,2.7,.12,.43)
box('04_plaque','BaseDark',0,-8.56,-.62,2.52,.04,.32)
# Glass mounting rim, invisible interior.
ring('03_brass_rings','Gold',8.42,8.57,.013)
# walking path: wide curved strip over surface; scattered packed footprints.
def pathx(y):return -.65+ .55*sin((y+5)*.49)
v=[]
for i in range(61):
    y=-7.65+i*10.25/60;x=pathx(y);w=.61+.12*cos(y*.6)
    for dx in [-w,w]:v.append((x+dx,y,height(x+dx,y)+.017))
mesh('05_snow_path','Path',v,[(2*i,2*i+1,2*i+3,2*i+2) for i in range(60)],True)
for i in range(27):
    y=-7+i*.36;x=pathx(y)+(.20 if i%2 else -.20)
    sphere('05_footprints','SnowBlue',x,y,height(x,y)+.018,.105,.18,.012,10,5)
# Chalet. Front faces -Y.
cx,cy=-1.05,2.60
def B(n,m,x,y,z,w,d,h,rz=0):box('10_chalet_'+n,m,cx+x,cy+y,z,w,d,h,rz)
def C(n,m,a,b,r1,r2=None,N=12):cylinder('10_chalet_'+n,m,(cx+a[0],cy+a[1],a[2]),(cx+b[0],cy+b[1],b[2]),r1,r2,N)
B('foundation','Rock',0,0,.15,3.55,2.65,.3)
B('wall','WoodDark',0,0,1.26,3.35,2.4,2.15)
# rounded log rows, using physical logs on all four sides
for i in range(10):
    z=.35+i*.216;m=['Wood','WoodLight','Wood','Wood'][i%4]
    for yy in (-1.18,1.18):C('logs',m,(-1.78,yy,z),(1.78,yy,z),.135,.135,10)
    for xx in (-1.62,1.62):C('logs',m,(xx,-1.35,z),(xx,1.35,z),.135,.135,10)
# triangular gables
for yy in [-1.21,1.21]:
    xx=1.72;verts=[(cx-xx,cy+yy,2.29),(cx+xx,cy+yy,2.29),(cx,cy+yy,3.76)]
    mesh('11_gables','Wood',verts,[(0,1,2)])
    for i in range(7):
        z=2.37+i*.18;u=1.69*(3.76-z)/1.47
        if u>0:C('gable_log','WoodLight' if i%2 else 'Wood',(-u,yy,z),(u,yy,z),.10,.10,8)
# roof actual sloped surfaces with thickness, heavy snow and shingle edges
def roofplane(name,m,side,zoff,over,zthick):
    a=0;b=2.02+over;y=1.60+over
    def Z(x):return 3.88-.77*x+zoff
    v=[(cx+side*x,cy+yy,Z(x)+zz) for zz in [-zthick,0] for x,yy in [(a,-y),(b,-y),(b,y),(a,y)]]
    mesh(name,m,v,[(0,3,2,1),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)])
for s in [-1,1]:
    roofplane('12_roof','Roof',s,0,0,.16)
    roofplane('12_snow_roof','Snow',s,.14,.07,.17)
    for i in range(15):
        y=-1.6+i*.23
        C('roof_eaves','WoodDark',(s*1.92,y,2.36),(s*2.15,y,2.19),.065,.065,8)
        sphere('12_snow_roof','Snow',cx+s*(2.03+random.uniform(-.06,.05)),cy+y,2.33,.16,.18,.12+random.random()*.045,10,6)
    for y in [-1.66,1.66]:C('roof_trim','Trim',(0,y,3.77),(s*2.08,y,2.17),.09,.09,8)
C('ridge','Snow', (0,-1.68,4.01),(0,1.68,4.01),.11,.11)
# icicles with variable length
for i in range(16):
    x=(-1 if i%2 else 1)*2.09;y=random.uniform(-1.57,1.57);zz=2.28
    C('icicles','SnowBlue',(x,y,zz),(x,y,zz-random.uniform(.13,.31)),.035,.001,8)
# chimney from roof
B('chimney','WoodDark',.88,.62,3.62,.49,.5,1.35)
for i in range(6):
    zz=3.12+i*.19;B('chimney_stone','RockLight' if i%2 else 'Rock',.88,.62,zz,.52,.52,.175)
B('chimney_cap','Snow',.88,.62,4.28,.65,.65,.15)
B('chimney_open','Coal',.88,.62,4.36,.32,.32,.03)
# windows glowing panels, frame and crossbars physically inset
def win_front(x,y,z,w=.73,h=.85):
    B('frames','Trim',x,y,z,w+.15,.14,h+.15);B('window_light','Glow',x,y-.087,z,w,.03,h)
    B('frames','Cream',x,y-.115,z,.065,.045,h);B('frames','Cream',x,y-.115,z,w,.045,.065)
    B('sills','WoodDark',x,y-.15,z-h/2-.06,w+.25,.32,.11)
    B('sills_snow','Snow',x,y-.15,z-h/2+.006,w+.26,.33,.06)
for x in [-1.1,1.1]:win_front(x,-1.33,1.43)
win_front(0,-1.27,3.01,.5,.5)
for s in [-1,1]:
    x=1.76*s
    for y in [-.48,.55]:
        B('frames','Trim',x,y,1.42,.15,.65,.91)
        B('window_light','Glow',x+s*.09,y,1.42,.025,.51,.76)
        B('frames','Cream',x+s*.12,y,1.42,.045,.055,.76)
        B('frames','Cream',x+s*.12,y,1.42,.045,.51,.055)
# door and porch
B('door_frame','Trim',0,-1.34,.99,.87,.15,1.61)
B('door','Green',0,-1.45,.99,.71,.12,1.49)
for x in [-.24,0,.24]:B('door_planks','Pine',x,-1.52,.99,.017,.025,1.4)
B('door_window','Glow',0,-1.53,1.35,.35,.025,.44)
B('door_frame','Cream',0,-1.55,1.35,.035,.02,.44);B('door_frame','Cream',0,-1.55,1.35,.35,.02,.035)
sphere('door_knob','Gold',cx+.26,cy-1.54,.9,.05,.052,.05,12,8)
for i in range(3):B('stairs','WoodDark',0,-1.52-.26*i,.25-.07*i,1.24,.47,.12)
B('stairs_snow','Snow',0,-2.04,.17,1.28,.36,.045)
for x in [-.65,.65]:
    C('porch','WoodDark',(x,-1.96,.29),(x,-1.96,2.17),.075)
B('porch','WoodDark',0,-1.81,2.18,1.62,.68,.14)
B('porch_snow','Snow',0,-1.81,2.28,1.73,.79,.11)
# wreath on door, red berries and ribbon
for i in range(16):
    a=2*pi*i/16;sphere('wreath','PineLight',cx+.19*cos(a),cy-1.59,1.86+.19*sin(a),.082,.041,.08,9,6)
    if i%4==0:sphere('wreath','GlowRed',cx+.19*cos(a),cy-1.635,1.86+.19*sin(a),.039,.028,.039,8,6)
# cottage string lights following front gable
for s in [-1,1]:
    for i in range(9):
        x=s*(.11+i*.224);z=3.69-.77*abs(x)
        sphere('festive_lights',['Glow','GlowRed','GlowMint'][i%3],cx+x,cy-1.72,z,.045,.05,.055,10,6)
# Pine tree sculpted as staggered irregular rings, geometric snow layers.
def tier(name,x,y,z,r,h,rot,k):
    n=14;angles=[rot+i*2*pi/n for i in range(n)];jitter=[random.uniform(.91,1.10)*(1.08 if i%2==0 else .87) for i in range(n)]
    def shape(material, radii, heights):
        v=[]
        for j,(rad,hz) in enumerate(zip(radii,heights)):
            for i,a in enumerate(angles):
                rr=rad*r*jitter[i];zz=z+hz*h+(0.055*h*cos(i*2.6+k) if j==0 else .012*h*sin(i))
                v.append((x+rr*cos(a),y+rr*sin(a),zz))
        f=[]
        for j in range(len(radii)-1):
            for i in range(n):
                a=j*n+i;b=j*n+(i+1)%n;f.append((a,b,b+n,a+n))
        f.append(tuple(range(n-1,-1,-1)));f.append(tuple((len(radii)-1)*n+i for i in range(n)))
        mesh(name,material,v,f,False)
    shape(['Pine','PineDark','PineLight'][k%3],[.99,1.02,.66,.28,.05],[0,.12,.36,.72,1.0])
    shape('Snow',[.93,.84,.59,.22,.025],[.18,.27,.46,.79,1.025])
def tree(x,y,h,rot):
    z=height(x,y);name='20_pines'
    cylinder(name,'WoodDark',(x,y,z),(x,y,z+h*.88),h*.055,h*.018,10)
    sphere('21_drift','Snow',x,y,z+.055,h*.23,h*.21,.13,11,6)
    for k in range(5):
        bottom=z+h*(.14+.15*k);r=h*(.26-.043*k);tier(name,x,y,bottom,r,h*(.42-.028*k),rot+k*.39,k)
    tier(name,x,y,z+h*.78,h*.09,h*.24,rot,2)
# place forest with clear paths and depth
trees=[(-4.2,-2.9,3.9),(-5.4,-.7,4.6),(-3.55,.65,3.0),(-5.2,2.9,4.7),(-3.9,4.6,3.9),(-1.6,5.75,4.8),(.65,5.6,3.7),(3.1,5.6,4.9),(5.5,3.7,4.0),(5.65,1.2,3.55),(6.1,-1.55,4.2),(4.9,-4.5,3.55),(2.9,-6.15,2.9),(-3.1,-6.35,3.2),(-6.3,-3.3,3.4),(-6.6,1.15,2.9),(6.75,1.0,2.7),(0.1,7,3.2),(3.65,6.7,2.7),(-6.7,3.4,2.6)]
for x,y,h in trees:tree(x,y,h,random.random()*pi)
# Decorative Christmas tree center left with physically attached bulbs
x,y=-3.0,-1.1;h=2.7;tree(x,y,h,.6)
for k in range(4):
    Z=.45+h*(.14+.15*k);r=h*(.245-.042*k)
    for i in range(10):
        a=i*2*pi/10+k*.6
        sphere('22_tree_ornaments',['Glow','GlowRed','GlowMint','Red','Gold'][(i+k)%5],x+r*cos(a),y+r*sin(a),Z,.065,.065,.066,10,6)
sphere('22_tree_ornaments','Glow',x,y,h*1.04,.12,.12,.12,12,8)
# decorative gifts
for i,(x,y,w,d,h,rz) in enumerate([(-2.5,-1.6,.59,.45,.43,.27),(-3.5,-1.6,.41,.42,.6,-.24),(-2.55,-.67,.43,.42,.27,-.2),(-3.55,-.9,.45,.37,.31,.4)]):
    z=height(x,y);m=['Red','Green','Cream','Red'][i];box('23_gifts',m,x,y,z+h/2,w,d,h,rz)
    box('23_gifts','Gold',x,y,z+h+.014,w*.19,d+.02,.029,rz);box('23_gifts','Gold',x,y,z+h+.016,w+.02,d*.17,.03,rz)
    for j in [-1,1]:sphere('23_gifts','Gold',x+j*.1,y,z+h+.07,.11,.055,.055,9,6)
# pond on right, irregular ice disk and snow bank
px,py=3.28,-.45
def pond_ring(m,r,z):
    n=56;v=[(px,py,z)]
    for i in range(n):
        a=i*2*pi/n;rr=r*(1+.08*sin(3*a)+.035*cos(7*a));v.append((px+rr*cos(a)*1.13,py+rr*sin(a)*.76,z))
    mesh('30_frozen_pond',m,v,[(0,i+1,(i+1)%n+1) for i in range(n)],True)
pond_ring('SnowBlue',2.08,.099);pond_ring('IceDark',1.87,.111);pond_ring('Ice',1.74,.117)
for i in range(16):
    a=i*2*pi/16;rr=1.78*(1+.08*sin(3*a));sphere('30_pond_snow','Snow',px+rr*cos(a)*1.13,py+rr*sin(a)*.76,.12,.28,.19,.12,10,6)
# Ice cracks are strips of geometry, fine branching
for i in range(8):
    a=random.random()*2*pi;rx=px+random.uniform(-.9,.9);ry=py+random.uniform(-.55,.55)
    for j in range(3):
        length=random.uniform(.12,.32);a+=random.uniform(-.7,.7);ex=rx+cos(a)*length;ey=ry+sin(a)*length
        cylinder('31_ice_cracks','SnowBlue',(rx,ry,.122),(ex,ey,.122),.013,.009,5);rx,ry=ex,ey
# friendly snowman near the path
x,y=1.95,-3.4;z=height(x,y)
for zz,r in [(.48,.49),(1.19,.385),(1.72,.29)]:
    sphere('32_snowman','Snow',x,y,z+zz,r,r,r,24,14)
# face towards camera, coal eyes, carrots, smile
for dx in [-.095,.095]:sphere('32_snowman','Coal',x+dx,y-.274,z+1.79,.038,.032,.04,10,7)
cylinder('32_snowman','Carrot',(x,y-.27,z+1.69),(x+.025,y-.58,z+1.66),.058,.003,12)
for i in range(5):
    dx=(i-2)*.049;zz=z+1.61+.022*abs(i-2);sphere('32_snowman','Coal',x+dx,y-.268,zz,.021,.022,.021,9,5)
for zz in [1.01,1.18,1.34]:sphere('32_snowman','Coal',x,y-.382,z+zz,.045,.032,.044,10,6)
# scarf ring and hanging tassels
cylinder('32_snowman','Red',(x,y,z+1.44),(x,y,z+1.54),.31,.31,28)
box('32_snowman','Red',x+.19,y-.29,z+1.31,.14,.07,.37,.1)
for i in range(4):cylinder('32_snowman','Gold',(x+.135+i*.033,y-.33,z+1.15),(x+.135+i*.033,y-.33,z+1.08),.013,.013,6)
# hat
cylinder('32_snowman','Coal',(x,y,z+1.91),(x,y,z+1.98),.35,.35,24)
cylinder('32_snowman','Coal',(x,y,z+1.97),(x,y,z+2.25),.22,.19,24)
cylinder('32_snowman','Red',(x,y,z+1.99),(x,y,z+2.06),.225,.222,24)
sphere('32_snowman','Snow',x,y,z+2.26,.19,.19,.05,16,6)
for s in [-1,1]:
    a=(x+s*.31,y,z+1.24);b=(x+s*.72,y+.03,z+1.55)
    cylinder('32_snowman','WoodDark',a,b,.038,.022,8)
    for i in [-1,1]:cylinder('32_snowman','WoodDark',b,(x+s*.87,y+i*.10,z+1.66+i*.05),.021,.008,7)
# street lights, with brass cages and lit middle
lamp_positions=[(-1.67,-4.35),(1.25,-.78),(-2.39,3.75),(4.5,-2.8)]
for x,y in lamp_positions:
    z=height(x,y)
    cylinder('40_lantern','BaseDark',(x,y,z),(x,y,z+.16),.15,.12,16)
    cylinder('40_lantern','BaseDark',(x,y,z+.09),(x,y,z+1.81),.055,.042,12)
    cylinder('40_lantern','Gold',(x,y,z+1.62),(x,y,z+1.71),.12,.15,12)
    cylinder('40_lantern','Glow',(x,y,z+1.72),(x,y,z+2.0),.105,.105,8)
    for i in range(4):
        a=(i+.5)*pi/2;xx=x+.117*cos(a);yy=y+.117*sin(a);cylinder('40_lantern','BaseDark',(xx,yy,z+1.69),(xx,yy,z+2.02),.017,n=8)
    cylinder('40_lantern','BaseDark',(x,y,z+1.99),(x,y,z+2.14),.19,.02,8)
    sphere('40_lantern','Snow',x,y,z+2.09,.153,.153,.06,14,7)
# bench overlooking pond
x,y=4.97,-2.03
for zz in [.50,.56,.62]:box('41_bench','WoodLight',x,y+.21,zz,1.35,.08,.08)
for off in [-.47,.47]:
    box('41_bench','BaseDark',x+off,y,.27,.08,.33,.48)
    box('41_bench','BaseDark',x+off,y+.19,.59,.07,.07,.61)
for i in range(4):box('41_bench','Wood',x,y-.16+i*.095,.47,1.40,.08,.073)
box('41_bench','Snow',x,y-.02,.53,1.42,.38,.07)
# Rail fence in background
for j in range(13):
    x=-5.4+j*.83;y=4.55+0.28*cos(x);z=height(x,y)
    box('42_fence','WoodDark',x,y,z+.42,.12,.14,.84)
    box('42_fence','Snow',x,y,z+.87,.15,.17,.08)
    if j<12:
        for zz in [.29,.61]:
            box('42_fence','Wood',x+.415,y,z+zz,.86,.075,.09)
# irregular snow mounds and rocks, scattered, outside trail
for i in range(75):
    a=random.uniform(0,2*pi);r=random.uniform(4.0,8.1);x=r*cos(a);y=r*sin(a)
    if abs(x-pathx(y))<.95 or (x-cx)**2+(y-cy)**2<6 or (x-px)**2+(y-py)**2<4:continue
    z=height(x,y);size=random.uniform(.17,.61)
    if i%4==0:
        sphere('50_boulders','Rock',x,y,z+.08,size,size*.8,size*.52,8,5,False)
        sphere('50_boulders','Snow',x,y,z+size*.35,size*.9,size*.72,size*.25,9,5)
    else:sphere('50_drift','Snow',x,y,z+.04,size,size*.78,size*.29,11,7)
# Mountain ridge set inside the rear and sides of the globe; hand-built facets.
def mountain(x,y,h,r,rot):
    n=9;v=[]
    jitter=[random.uniform(.78,1.15) for i in range(n)];peak=(x+random.uniform(-.35,.35),y+random.uniform(-.3,.3),h)
    for rr,zz in [(1,.09),(.53,h*.55),(.24,h*.80)]:
        for i in range(n):
            a=rot+i*2*pi/n;v.append((x+r*rr*jitter[i]*cos(a),y+r*rr*jitter[i]*sin(a),zz+random.uniform(-.12,.12)))
    v.append(peak)
    for j in range(2):
        for i in range(n):
            a=j*n+i;b=j*n+(i+1)%n;m=('Mountain' if i%3 else 'MountainLight') if j==0 else ('SnowBlue' if i%3 else 'Snow')
            mesh('51_alpine_ridge',m,[v[a],v[b],v[b+n],v[a+n]],[(0,1,2,3)])
    for i in range(n):mesh('51_alpine_ridge','Snow',[v[2*n+i],v[2*n+(i+1)%n],peak],[(0,1,2)])
for a,h,r in [(0.23,2.7,1.2),(.55,3.2,1.45),(.85,3.8,1.6),(1.16,4.5,1.5),(1.49,4.9,1.55),(1.80,4.0,1.7),(2.1,4.6,1.6),(2.37,3.5,1.5),(2.68,3.4,1.3),(2.98,2.9,1.3)]:
    mountain(6.7*cos(a),6.7*sin(a),h,r,a)
# Assemble Blender objects and clean normals using bmesh.
import bmesh
for (name,m),(verts,faces,smooths) in groups.items():
    me=bpy.data.meshes.new(name+'_'+m);me.from_pydata(verts,[],faces);me.update()
    ob=bpy.data.objects.new(name+'_'+m,me);bpy.context.collection.objects.link(ob);ob.data.materials.append(materials[m])
    for p,s in zip(me.polygons,smooths):p.use_smooth=s
    # Merge exact duplicate vertices, recalculate normals on connected components.
    bm=bmesh.new();bm.from_mesh(me);bmesh.ops.remove_doubles(bm,verts=bm.verts,dist=.00001);bmesh.ops.recalc_face_normals(bm,faces=bm.faces);bm.to_mesh(me);bm.free();me.update()
# Export clean static geometry; all transforms identity and origins centered on globe.
bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath('SnowGlobe.blend'))
bpy.ops.export_scene.gltf(filepath=os.path.abspath('snowglobe.glb'),export_format='GLB',export_apply=True,export_yup=True,export_materials='EXPORT',export_texcoords=False,export_normals=True,export_cameras=False,export_lights=False)
print('SCENE',len(bpy.data.objects),'objects',sum(len(o.data.polygons) for o in bpy.data.objects if o.type=='MESH'),'faces')
