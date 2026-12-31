# step 2c: bring the 2020 survey up to the end of 2026 - buildings finished since, and plots the survey left empty
import pickle,json,math,collections,numpy as np,shapely
from shapely import STRtree,affinity
from shapely.geometry import box,Point,Polygon
from scipy.spatial import cKDTree
from p1_load import *
R=pickle.load(open('b_base.pkl','rb'));OB=pickle.load(open('osmb.pkl','rb'));COV=np.load('osmcov.npy');N=pickle.load(open('net_before.pkl','rb'))
rect=lambda x,y,a,b,d:affinity.rotate(box(x-a,y-b,x+a,y+b),d)
K=[];P=[];Z=[]
for k in sorted(R):
    for q,z in R[k]: K.append(k);P.append(q);Z.append(z)
Z=np.array(Z,float);A=np.array(P,object);rp=shapely.point_on_surface(A);ar=shapely.area(A);drop=np.zeros(len(P),bool);tr=STRtree(P)
G=np.array([o[0] for o in OB],object);H=np.array([o[1] for o in OB]);ga=shapely.area(G);gc=shapely.centroid(G);gx,gy=shapely.get_x(gc),shapely.get_y(gc);gt=STRtree(G)
def osm(x,y,amin=300):  # current outline under a point
    i=[j for j in gt.query(Point(x,y),predicate='within') if ga[j]>amin] or sorted(gt.query(Point(x,y),predicate='dwithin',distance=25),key=lambda j:-ga[j])[:1]
    return G[i[0]]
def clear(g,keep=()):
    for i in tr.query(g,predicate='intersects'):
        if (g.contains(rp[i]) or P[i].intersection(g).area>.5*ar[i]) and not any(Point(a,b).distance(rp[i])<r for a,b,r in keep): drop[i]=True
new=[] # polygon,height,kind (11 glass office, 12 flats),trade
HAND={} # modelled in landmarks.js: outline only
used=[]
def hand(n,g,h): HAND[n]=dict(h=h,p=[[round(a,1),round(b,1)] for a,b in shapely.geometry.polygon.orient(g.simplify(.8)).exterior.coords[:-1]]);clear(g);used.append(g)
def add(g,h,k=11): clear(g);new.append((g.simplify(.3),h,k));used.append(g)
hand('jp',osm(-496,-1581),325.5);hand('resB',osm(-640,-1398),262.8);hand('resA',osm(-525,-1442),237.2);hand('station',osm(72,-844),265.8);hand('toraR',osm(220,-1015),221.6);hand('kabuki',osm(-4108,2307),225);hand('tokiwa',osm(2218,1011),212)
from sites2 import S
def rot_rect(g,a,b): # an a x b plan on the outline's own axis
    m=np.asarray(g.minimum_rotated_rectangle.exterior.coords);e=(m[1]-m[0],m[2]-m[1]);l=e[0] if np.hypot(*e[0])>np.hypot(*e[1]) else e[1];return rect(g.centroid.x,g.centroid.y,a,b,math.degrees(math.atan2(l[1],l[0])))
band=lambda g,la0,la1: g.intersection(box(-9999,LL(139.74,la0)[1],9999,LL(139.74,la1)[1]))
g=S['tofrom'];clear(g.buffer(3));t_=rot_rect(g,47,23).intersection(g.buffer(-1.5));hand('tofrom',t_,249.7);new.append((g,48,11));used.append(g)
g=S['nihonC'];clear(g.buffer(4));t_=rot_rect(g,40,33).intersection(g.buffer(-6));hand('nihon',t_,284);new.append((g.buffer(-3,join_style='mitre'),40,11));used.append(g)
g=S['toda'];clear(g.buffer(3));add(g,32);new.append((g.buffer(-6,join_style='mitre'),165.2,11))
add(S['alcea'],184.9)
g=S['lp1'];clear(g.buffer(3));add(g,24);new+=[(band(g,35.6358,35.6371).buffer(-5,join_style='mitre'),161.4,11),(band(g,35.6338,35.63535).buffer(-5,join_style='mitre'),158.7,11)]
g=S['lp2'];clear(g.buffer(3));add(g,26);new.append((band(g,35.63765,35.6387).buffer(-6,join_style='mitre'),166.9,11))
g=S['res'];clear(g.buffer(3));add(g,14,12);new.append((band(g,35.64085,35.64172).buffer(-3,join_style='mitre'),172,12))
g=osm(1016,-2694);clear(g);add(g,24);add(rect(1016,-2690,33,27,-22),229)
clear(rect(947,-2115,34,34,-5));add(rect(947,-2115,29,31,-5),233.5)
g=S['gct'];clear(g.buffer(2));add(g.buffer(-7,join_style='mitre'),13,12);new.append((rect(3015,-1360,25,22,42),199,12))
g=S['tama'];clear(g.buffer(3));add(g.buffer(-4,join_style='mitre'),16);new.append((rot_rect(g,37,19),156,11))
add(S['sunT'],179.6,12);add(S['parkT'],179.6,12)
g=S['sakuraT'];clear(g.buffer(2));add(g,20);new.append((rot_rect(g,30,17).intersection(g.buffer(-3)),127.4,12))
hand('torch',S['torch'].buffer(-4),385)
for x,y,h,k in((-4011,-2018,179.9,11),(-519,-602,209.1,11),(-274,-3342,215,11),(920,-2271,197.3,11),(842,-2242,185.5,12),(2723,-2114,194.5,12),(2838,-2042,164.6,12),(-1002,-3236,156.1,12),(-4981,1984,151.4,11)): add(osm(x,y),h,k)
U=STRtree(used)
# hand-built places and precincts stay as they are
zone=[(4547,4200,140),(1805,688,150),(757,506,60),(5830,3893,190),(-4221,60,190),(2746,4868,80),(199,-1968,60),(-125,85,130),(4286,2426,80),(340,2030,70),(525,3385,120),(-4445,1831,40),(1958,-644,50),(-59,-1843,70),(2071,462,70)]
RT=STRtree([r['g'].buffer(r['w']/2) for r in N['ROAD'] if r['c']>=1]);RL=STRtree([r['g'].buffer(2.4) for r in N['RAIL'] if r['c']!='platform'])
px,py=shapely.get_x(rp),shapely.get_y(rp);kt=cKDTree(np.c_[px,py]);seen=set();st=collections.Counter();lat=[]
ok=(gx>WB[0]+12)&(gx<WB[2]-12)&(gy>WB[1]+12)&(gy<WB[3]-12)&(COV[:,0]<.08)&(ga>=40)
tall=(gx>WB[0]+12)&(gx<WB[2]-12)&(gy>WB[1]+12)&(gy<WB[3]-12)&(H>60)&(COV[:,1]<.62*H)&(ga>400)
for i in np.flatnonzero(ok|tall):
    g=G[i];key=(round(gx[i]),round(gy[i]),round(ga[i]/5))
    if key in seen or not g.is_valid: continue
    seen.add(key)
    if any(math.hypot(gx[i]-a,gy[i]-b)<r for a,b,r in zone): st['zone']+=1;continue
    if any(used[j].intersection(g).area>.15*ga[i] for j in U.query(g,predicate='intersects')): st['site']+=1;continue
    w=RT.query(g,predicate='intersects');w=[RT.geometries[j] for j in w]
    if w and shapely.union_all(w).intersection(g).area>.3*ga[i]: st['road']+=1;continue
    w=RL.query(g,predicate='intersects')
    if len(w) and shapely.union_all([RL.geometries[j] for j in w]).intersection(g).area>.06*ga[i]: st['rail']+=1;continue
    h=H[i]
    if tall[i] and not ok[i]: clear(g);st['replaced']+=1
    if h<5:
        d,j=kt.query((gx[i],gy[i]),k=30);j=j[(d<90)];j=j[(ar[j]>.4*ga[i])&(ar[j]<2.5*ga[i])]
        h=float(np.median(Z[j])) if len(j)>2 else (7.5 if ga[i]<110 else 13 if ga[i]<500 else 18);h=min(h,30 if ga[i]>1500 else 45);st['height from neighbours']+=1
    new.append((g.simplify(.25),round(h,1),255 if h<70 else 12 if ga[i]<1500 else 11));st['filled']+=1
C=[(P[i],float(Z[i]),255,K[i]) for i in np.flatnonzero(~drop)]+[(Polygon(g.exterior),h,k,None) for g,h,k in new if g.geom_type=='Polygon']
N2=pickle.load(open('net2_ref.pkl','rb'));Hh=np.load('H.npy');S_=T/32
def hat(x,y):
    fx=min(max((x-WB[0])/S_,0),799.99);fy=min(max((y-WB[1])/S_,0),799.99);i=int(fx);j=int(fy);u=fx-i;v=fy-j
    return (Hh[j,i]*(1-u)+Hh[j,i+1]*u)*(1-v)+(Hh[j+1,i]*(1-u)+Hh[j+1,i+1]*u)*v
COR=[]
for r in N2['RAIL']:
    if 'z' in r and r['c']!='platform': COR.append((r['g'],2.35,5.3,1.4,r['z'],'rail'))
for r in N2['HW']:
    if 'z' in r: COR.append((r['g'],4.4 if r['ramp'] else 6.2,6.0,2.6,r['z'],'hw'))
from shapely.geometry import LineString
for k_ in('p','w'): # the two directions of the Yamanote ride, covered stretches included
    V=np.asarray(json.load(open('yama_ref.json'))[k_],float).reshape(-1,3)
    for i in range(0,len(V)-1,6):
        w=V[i:i+7]
        if len(w)>1: COR.append((LineString(w[:,:2]),4.1,5.3,1.4,w[:,2],'yamanote'))
for r in N['ROAD']:
    if r['c']>=2: COR.append((r['g'],r['w']/2-.3,5.6,0,None,'road'))
CB=[c[0].buffer(c[1],cap_style='flat') for c in COR];ct=STRtree(CB);out2=[];BASE=[];cut=collections.Counter()
polys_=lambda g:[p for p in (g.geoms if hasattr(g,'geoms') else [g]) if p.geom_type=='Polygon' and p.area>9 and p.buffer(-.9).area>1.5]
for q,h,k,kk in C:
    ix=[int(i) for i in ct.query(q,predicate='intersects')];c0=q.centroid
    if ix and not any(math.hypot(c0.x-a,c0.y-b)<(100 if a==1805 else r) for a,b,r in zone):
        low=0;hit=[];top=[];kindc=set()
        for i in ix:
            o=q.intersection(CB[i]);
            if o.area<2.5: continue
            c=o.representative_point();gz=hat(c.x,c.y);g_,w_,up,dn,zl,nm=COR[i];zt=0 if zl is None else float(np.interp(g_.project(c),np.linspace(0,g_.length,len(zl)),zl))-gz
            if h<zt+.25 or zt+up<.7: continue
            hit.append((CB[i],zt,up,dn,nm))
        if hit:
            cu=shapely.union_all([b for b,*_ in hit]);rest=q.difference(cu);O=q.intersection(cu);zt=max(z for _,z,*_ in hit);up=max(u for _,_,u,_,_ in hit);dn=max(d for *_,d,_ in hit);zl=min(z for _,z,*_ in hit);road=all(n=='road' for *_,n in hit)
            cut[hit[0][4]]+=1
            tr_=[z for _,z,*_,n in hit if n in('rail','yamanote')]
            if len(tr_)>1 and O.area>.22*q.area and h<max(tr_)+14: # platform roofs and station halls: a roof on posts, open to the trains
                h=max(h,max(tr_)+5.7);b=min(h-.7,max(tr_)+4.9)
                if b>2.6: out2.append((q,h,k,kk));BASE.append((q.representative_point(),h,round(b,1)));cut['station roof']+=1;continue
            for p in polys_(rest): out2.append((p,h,k,kk))
            span=h>zt+up+(3 if not road else 4) and not(road and O.area<.4*q.area)
            for p in polys_(O):
                if zl-dn>3.2: out2.append((p,zl-dn,k,kk))
                if span: out2.append((p,h,k,kk));BASE.append((p.representative_point(),h,round(zt+up,1)))
            continue
    out2.append((q,h,k,kk))
print('cut along',dict(cut),'pieces',len(C),'->',len(out2),'bridging',len(BASE))
print(dict(st),'dropped',drop.sum(),'new',len(new));out=collections.defaultdict(list);NK=[]
for g,h,k,kk in out2:
    if kk is not None:
        g=Polygon(g.exterior) if len(g.interiors) else g;out[kk].append((shapely.geometry.polygon.orient(g),h));continue
    x0,y0,x1,y1=g.bounds
    if k!=255: NK.append((g,k))
    for tx in range(math.floor(x0/T),math.floor(x1/T)+1):
        for ty in range(math.floor(y0/T),math.floor(y1/T)+1):
            q=shapely.intersection(g,box(tx*T,ty*T,(tx+1)*T,(ty+1)*T))
            for p in (q.geoms if hasattr(q,'geoms') else [q]):
                if p.geom_type=='Polygon' and p.area>6: out[(OX+tx,OY-ty-1)].append((shapely.geometry.polygon.orient(p),h))
print('tiles',len(out),len(R),'new keys',[k for k in out if k not in R][:4]);pickle.dump(dict(out),open('b.pkl','wb'));pickle.dump(NK,open('newk.pkl','wb'));pickle.dump(BASE,open('base.pkl','wb'));json.dump(HAND,open('hand.json','w'));print({k:len(v['p']) for k,v in HAND.items()})
