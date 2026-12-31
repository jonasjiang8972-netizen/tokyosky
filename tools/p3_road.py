# step 3: rasters, street widths measured from the building fronts, lane graph, junctions, crossings, rail & expressway levels
import pickle,collections,math,json,numpy as np,cv2,shapely,sys
from shapely.geometry import LineString,Point,Polygon,box,MultiLineString
from shapely import STRtree
from shapely.ops import linemerge
from scipy.ndimage import gaussian_filter,distance_transform_edt
from p1_load import *
N=int(math.ceil(WB[2]-WB[0]))
def px(c): return np.round((np.asarray(c)-[WB[0],0])*[1,1]*16+[0,0]).astype(np.int32) if 0 else np.stack([np.round((np.asarray(c)[:,0]-WB[0])*16),np.round((WB[3]-np.asarray(c)[:,1])*16)],1).astype(np.int32)
R=pickle.load(open('b.pkl','rb')); O=pickle.load(open('osm.pkl','rb'))
bm=np.zeros((N,N),np.uint8)
for r in R.values():
    for q,z in r: cv2.fillPoly(bm,[px(q.exterior.coords)],1,cv2.LINE_8,4)
wm=np.zeros((N,N),np.uint8); W=[]
for g,p in O['water']:
    if p.get('brunnel')=='tunnel': continue
    for q in (g.geoms if hasattr(g,'geoms') else [g]):
        if q.geom_type=='Polygon' and q.area>25: W.append((q,p.get('class')))
W=[(q,c) for q,c in W]
wu=shapely.union_all([shapely.buffer(q,.4,join_style='mitre') for q,_ in W])
WP=[q for q in (wu.geoms if hasattr(wu,'geoms') else [wu]) if q.area>40]
for q in WP:
    m=[px(q.exterior.coords)]+[px(h.coords) for h in q.interiors]; cv2.fillPoly(wm,m,1,cv2.LINE_8,4)
print('water',len(WP),wm.mean())
dt=cv2.distanceTransform(1-bm,cv2.DIST_L2,5)
def samp(a,x,y):
    i=np.clip(((WB[3]-y)).astype(int),0,N-1);j=np.clip((x-WB[0]).astype(int),0,N-1);return a[i,j]
# ---------------- terrain (GSI, water filled, 1/32 tile grid)
w=json.load(open(DATA+'/cads/data/build/world.json')); d=w['dem']; raw=np.fromfile(DATA+'/cads/data/build/terrain.bin','<i2').reshape(d['h'],d['w'])
G=d['base']+d['step']*np.cumsum(raw.astype(np.int64),1); cx,cy=w['px_origin']; mpp=w['mpp']
nn=2**14*256
def cad(xw,yw): # world -> cads metres
    tx=xw/T+OX; ty=OY-yw/T; return (tx/65536*nn-cx)*mpp,(ty/65536*nn-cy)*mpp
print('cads px origin',cx,cy,'dem',G.min(),G.max())
S=T/32; n=25*32+1; gx=WB[0]+np.arange(n)*S; gy=WB[1]+np.arange(n)*S
# land mask on the DEM grid: drop carved water
jj,ii=np.meshgrid(np.arange(d['w']),np.arange(d['h'])); lx=((jj+cx)/nn*65536-OX)*T; ly=(OY-(ii+cy)/nn*65536)*T
wet=cv2.dilate(wm,np.ones((19,19),np.uint8)); bad=(samp(wet,lx.ravel(),ly.ravel()).reshape(G.shape)>0)|(G<-1.2)
idx=distance_transform_edt(bad,return_distances=False,return_indices=True); Gf=G[idx[0],idx[1]]; Gf=gaussian_filter(Gf,1.1)
gxx,gyy=np.meshgrid(gx,gy); a,b=cad(gxx,gyy); a/=mpp;b/=mpp; ac=np.clip(a,0,d['w']-1.01);bc=np.clip(b,0,d['h']-1.01)
i,j=bc.astype(int),ac.astype(int); fa,fb=ac-j,bc-i
H=(Gf[i,j]*(1-fa)+Gf[i,j+1]*fa)*(1-fb)+(Gf[i+1,j]*(1-fa)+Gf[i+1,j+1]*fa)*fb
out=np.hypot(a-ac,b-bc)*mpp; k=np.clip(out/500,0,1); low=np.where(gxx>1500,2.4,np.where(gyy<-3500,4.,H)); H=H*(1-k)+low*k; H=gaussian_filter(H,.7); H=np.maximum(H,1.6)
print('terrain',H.shape,H.min(),H.max()); np.save('H.npy',H.astype(np.float32))
def hat(x,y):
    fx=(np.asarray(x)-WB[0])/S;fy=(np.asarray(y)-WB[1])/S;fx=np.clip(fx,0,n-1.01);fy=np.clip(fy,0,n-1.01);i=fx.astype(int);j=fy.astype(int);u=fx-i;v=fy-j
    return (H[j,i]*(1-u)+H[j,i+1]*u)*(1-v)+(H[j+1,i]*(1-u)+H[j+1,i+1]*u)*v
# water level per polygon
def clevel(q):
    p=q.representative_point(); 
    c=np.array([(p.x,p.y)]+list(q.exterior.coords)[::max(1,len(q.exterior.coords)//40)]); h=hat(c[:,0],c[:,1])
    if q.area>150000 and not(-900<p.x<1400 and 200<p.y<3000): return .9
    if p.y<-2500 and p.x>0: return .9
    return float(max(.9,np.percentile(h[1:],15)-(2.4 if q.area>6000 else .7)))
WL=[(q,round(clevel(q),2)) for q in WP]
# ---------------- roads
CL={'motorway':6,'trunk':5,'primary':4,'secondary':3,'tertiary':2,'minor':1,'service':0,'path':-1,'pedestrian':-1}
nt=STRtree([g for g,_ in O['transportation_name']]); NG=O['transportation_name']
def nameof(g):
    c=g.interpolate(.5,normalized=True); r=nt.query(c,predicate='dwithin',distance=1.0)
    for i in r:
        q=NG[i][1].get('name:latin')
        if q: return q
    return ''
lines=collections.defaultdict(list)
# short "tunnels" that are really streets passing under a railway viaduct stay at ground level
_rl=[g for g,p in O['transportation'] if p.get('class') in('rail','light_rail','narrow_gauge','transit') and p.get('brunnel')!='tunnel']; _rt=STRtree(_rl); from scipy.spatial import cKDTree as _K; _lk=_K(np.load(REF+'/lifted.npy')) # lifted.npy: points of track more than 3.2 m above the street, from the level pass below
_tn=[q for g,p in O['transportation'] if p.get('brunnel')=='tunnel' and p.get('class') in('trunk','primary','secondary','tertiary','minor','service') for q in (g.geoms if hasattr(g,'geoms') else [g]) if q.geom_type=='LineString']
_mg=linemerge(MultiLineString(_tn)); _mg=[q for q in (_mg.geoms if hasattr(_mg,'geoms') else [_mg]) if q.length<80 and len(_rt.query(q,predicate='intersects')) and all(_lk.query(shapely.intersection(q,_rl[i]).centroid.coords[0])[0]<9 for i in _rt.query(q,predicate='intersects'))]
print('streets under viaducts',len(_mg),'of',len(_tn),'| m',round(sum(q.length for q in _mg))); _ms=STRtree([q.buffer(.3) for q in _mg])
under=lambda q: any(q.difference(_ms.geometries[i]).length<.5 for i in _ms.query(q,predicate='intersects'))
for g,p in O['transportation']:
    c=p.get('class')
    if g.geom_type.endswith('Polygon') or p.get('brunnel')=='tunnel' and (c in('rail','light_rail','motorway','transit','narrow_gauge') or not under(g)): continue
    for q in (g.geoms if hasattr(g,'geoms') else [g]):
        if q.geom_type=='LineString' and q.length>.5: lines[(c,bool(p.get('oneway')),bool(p.get('ramp')),p.get('brunnel')=='bridge',p.get('service') or '')].append(q)
ROAD=[];RAIL=[];HW=[];PATH=[]
for (c,one,ramp,br,sv),ls in lines.items():
    if c not in CL and c not in('rail','light_rail','monorail','narrow_gauge','platform','transit'): continue
    if sv in('parking_aisle','drive-through','driveway'): continue
    # keep direction for one-way streets
    m=linemerge(MultiLineString(ls),directed=one) if len(ls)>1 else ls[0]
    for q in (m.geoms if hasattr(m,'geoms') else [m]):
        q=q.simplify(.35)
        if q.length<2: continue
        if c in('rail','light_rail','monorail','narrow_gauge','transit','platform'): RAIL.append(dict(g=q,c=c,br=br,sv=sv))
        elif c=='motorway': HW.append(dict(g=q,ramp=ramp,one=one,br=br))
        elif CL[c]<0: PATH.append(dict(g=q,br=br))
        else: ROAD.append(dict(g=q,c=CL[c],one=one,ramp=ramp,br=br))
print('roads',len(ROAD),'paths',len(PATH),'rail',len(RAIL),'hw',len(HW))
DEF={5:(17,11.5),4:(15.5,10.5),3:(12.5,8.8),2:(9.4,6.4),1:(5.6,4.2),0:(3.6,3.4)}
for r in ROAD:
    g=r['g']; L=g.length; k=max(1,int(L/8)); s=(np.arange(k)+.5)/k; P=np.array([g.interpolate(t,normalized=True).coords[0] for t in s]); dd=samp(dt,P[:,0],P[:,1]); half=float(np.percentile(dd,40)); r['half']=half
    w=DEF[r['c']][1 if r['one'] else 0]
    if r['ramp']: w=min(w,6)
    cor=2*half
    if r['c']>=2:
        if not r['one']:
            sw=min(4.2,max(0,(cor-w)/2))
            if sw<1.6: w=max(5.4,min(w,cor-3.2)); sw=min(4.2,max(0,(cor-w)/2))
            elif cor-w>9: w=min(w*1.25,cor-7)
        else: sw=min(4.,max(1.2,half-w/2))
        r['sw']=round(float(sw),2)
    else: w=max(2.4,min(w,cor-.7)); w=min(7.5,max(w,min(cor*.72,7.))) if r['c']==1 and not r['one'] else w; r['sw']=0
    r['w']=round(float(w),2)
# ---------------- pedestrian shopping streets: OSM paths that run between two building fronts, away from the pavements of other streets
rbuf=STRtree([r['g'] for r in ROAD]);pk=[]
for g,p in O['landcover']:
    if p.get('class')=='wood' or p.get('subclass') in('park','garden','grass','recreation_ground','village_green'): pk+=[q for q in (g.geoms if hasattr(g,'geoms') else [g]) if q.geom_type=='Polygon']
pkt=STRtree(pk);PED=[];keep=[]
for r in PATH:
    g=r['g'];L=g.length;ok=False
    if not r['br'] and L>12:
        k=max(2,int(L/5));P=np.array([g.interpolate((t+.5)/k,normalized=True).coords[0] for t in range(k)]);dd=samp(dt,P[:,0],P[:,1]);half=float(np.percentile(dd,50))
        if 1.3<=half<=6.5 and (dd<.7).mean()<.2:
            pts_=shapely.points(P);par=0
            for q in pts_:
                n_=[j for j in rbuf.query(q,predicate='dwithin',distance=9) if ROAD[j]['g'].distance(q)<ROAD[j]['w']/2+ROAD[j]['sw']+1.4];par+=bool(n_)
            inp=np.mean([len(pkt.query(q,predicate='intersects'))>0 for q in pts_[::3]])
            ok=par/k<.45 and inp<.4
    if ok: PED.append(dict(g=g,w=round(min(15,2*half+3.6),2),half=half))
    keep.append(r)
PATH=keep;print('pedestrian streets',len(PED),'km',round(sum(r['g'].length for r in PED)/1000,1),np.percentile([r['w'] for r in PED],[10,50,90]))
for c in range(6): 
    ws=[r['w'] for r in ROAD if r['c']==c]; print('class',c,len(ws),np.percentile(ws,[10,50,90]) if ws else '', 'km',round(sum(r['g'].length for r in ROAD if r['c']==c)/1000))
# ---------------- junctions of streets that carry traffic
big=[r for r in ROAD if r['c']>=2]; tr=STRtree([r['g'] for r in big]); I,J=tr.query([r['g'] for r in big],predicate='intersects'); pts=[]
for i,j in zip(I,J):
    if i>=j: continue
    x=shapely.intersection(big[i]['g'],big[j]['g'])
    for q in (x.geoms if hasattr(x,'geoms') else [x]):
        if q.geom_type!='Point': continue
        a,b=big[i],big[j]
        def tang(r):
            s=r['g'].project(q); u=r['g'].interpolate(max(0,s-6));v=r['g'].interpolate(min(r['g'].length,s+6)); return math.atan2(v.y-u.y,v.x-u.x),s,r['g'].length
        ta,sa,la=tang(a);tb,sb,lb=tang(b); da=abs(math.sin(ta-tb)); thru=(6<sa<la-6)+(6<sb<lb-6)
        if da>.42 and max(a['c'],b['c'])>=2: pts.append((q.x,q.y,max(a['w'],b['w']),min(a['c'],b['c']),da))
# 3+ arm nodes at line ends as well
pts=np.array(pts); print('raw crossings',len(pts))
from scipy.cluster.hierarchy import fcluster,linkage
lab=np.full(len(pts),-1); t2=STRtree([Point(p[:2]) for p in pts]); cur=0
for i in range(len(pts)):
    if lab[i]>=0: continue
    st=[i];lab[i]=cur
    while st:
        k=st.pop()
        for m in t2.query(Point(pts[k][:2]),predicate='dwithin',distance=17):
            if lab[m]<0 and np.hypot(*(pts[m][:2]-pts[i][:2]))<30: lab[m]=cur;st.append(m)
    cur+=1
JN=[]
for c in range(cur):
    p=pts[lab==c]; x,y=p[:,0].mean(),p[:,1].mean(); r=np.hypot(p[:,0]-x,p[:,1]-y).max()+p[:,2].max()/2+1.5; JN.append((x,y,min(26,r),int(p[:,3].max()),int(len(p))))
print('junctions',len(JN))
disc=STRtree([Point(x,y).buffer(r) for x,y,r,_,_ in JN]); LANES=[];ZEB=[];STOP=[];LINE=[];SIG={}
def off(g,o): # positive = left of travel
    try: q=g.offset_curve(o,join_style='mitre',mitre_limit=2)
    except Exception: return None
    if q.is_empty: return None
    if q.geom_type!='LineString': q=max(q.geoms,key=lambda a:a.length)
    return q
seenz=[]
for r in ROAD:
    if r['c']<1: continue
    g=r['g']; js=disc.query(g,predicate='intersects') if r['c']>=2 else []; js=[j for j in js if JN[j][3]>=2]
    cut=g
    if len(js): cut=shapely.difference(g,shapely.union_all([disc.geometries[j] for j in js]))
    ps=[q for q in (cut.geoms if hasattr(cut,'geoms') else [cut]) if q.geom_type=='LineString' and q.length>7]
    w=r['w']
    for q in ps:
        nl=max(1,round((w/(1 if r['one'] else 2)-.4)/3.1)) if r['c']>=2 else 1; lw=3.05
        # driving on the left
        if r['c']>=2 or (r['c']==1 and w>=4.4 and q.length>60 and r['one'] is False and r['half']>4.5):
            if r['one']:
                for k in range(nl): LANES.append((r['c'],off(q,(k-(nl-1)/2)*lw)))
            elif r['c']>=2:
                for k in range(nl): o=(k+.5)*lw if w>=5.8 else w/4; LANES.append((r['c'],off(q,o))); z=off(q,-o); LANES.append((r['c'],z.reverse() if z is not None else None))
        if r['c']>=2:
            if r['one']:
                for k in range(1,nl): LINE.append(('d',off(q,(k-nl/2)*lw)))
                for s in(-1,1): LINE.append(('s',off(q,s*(w/2-.45))))
            else:
                if w>=5.4: LINE.append(('y' if r['c']>=3 else 'd',q))
                for k in range(1,nl):
                    for s in(-1,1): LINE.append(('d',off(q,s*k*lw)))
                if w>7:
                    for s in(-1,1): LINE.append(('s',off(q,s*(w/2-.4))))
        elif w>=3.9 and q.length>14:
            for s in(-1,1): LINE.append(('s',off(q,s*(w/2-.55))))
        if r['c']>=2:
            for e in(0,1): # crossing + stop line where this piece meets a junction
                E=Point(q.coords[-1] if e else q.coords[0]); 
                if not any(abs(E.distance(Point(JN[j][0],JN[j][1]))-JN[j][2])<2.5 for j in js): continue
                p=q.interpolate(q.length-2.6 if e else 2.6); p2=q.interpolate(q.length-4.6 if e else 4.6); a=math.atan2(p.y-p2.y,p.x-p2.x); hw=w/2+.1; nx,ny=-math.sin(a),math.cos(a)
                if any(abs(p.x-u)+abs(p.y-v)<5 for u,v in seenz[-400:]): continue
                seenz.append((p.x,p.y)); ZEB.append((p.x-nx*hw,p.y-ny*hw,p.x+nx*hw,p.y+ny*hw,2.0 if r['c']<4 else 2.6))
                sp=q.interpolate(q.length-7 if e else 7)
                inc=(not r['one']) or e==1
                if inc: 
                    l0,l1=(0.2,w/2-.4) if not r['one'] else (-w/2+.4,w/2-.4)
                    STOP.append((sp.x+nx*l0,sp.y+ny*l0,sp.x+nx*l1,sp.y+ny*l1))
                    SIG[(round(p.x),round(p.y))]=(p.x+nx*(w/2+.9)+math.cos(a)*1.,p.y+ny*(w/2+.9)+math.sin(a)*1.,a)
LANES=[(c,q.simplify(.15)) for c,q in LANES if q is not None and q.length>6]
LINE=[(k,q.simplify(.12)) for k,q in LINE if q is not None and q.length>2]
print('lanes',len(LANES),'zebra',len(ZEB),'signals',len(SIG),'lines',len(LINE))
# ---------------- rail level: lifted where OSM says bridge, eased back to grade at 2.4 %
rl=[r for r in RAIL if r['c']!='platform']; ends=collections.defaultdict(list)
for r in rl:
    g=r['g']; k=max(2,int(g.length/12)+1); s=np.linspace(0,g.length,k); P=np.array([g.interpolate(t).coords[0] for t in s]); r['P']=P; r['gd']=hat(P[:,0],P[:,1]); r['z']=r['gd']+(6.6 if r['br'] else .25)
allp=np.concatenate([r['P'] for r in rl]); allz=np.concatenate([r['z'] for r in rl]); lift=np.concatenate([np.full(len(r['P']),r['br']) for r in rl])
from scipy.spatial import cKDTree
bp=allp[lift]; bz=allz[lift]; kt=cKDTree(bp); 
for r in rl:
    if r['br']: continue
    d_,i_=kt.query(r['P'],k=12,distance_upper_bound=420); ok=np.isfinite(d_); z=np.where(ok,bz[np.minimum(i_,len(bz)-1)]-np.maximum(0,d_-25)*.022,-99).max(1); r['z']=np.maximum(r['z'],z)
print('rail km',sum(r['g'].length for r in rl)/1000)
pickle.dump(dict(WL=WL,PED=PED,ROAD=ROAD,PATH=PATH,RAIL=RAIL,HW=HW,JN=JN,LANES=LANES,ZEB=ZEB,STOP=STOP,LINE=LINE,SIG=list(SIG.values())),open('net.pkl','wb'))
np.save('dt.npy',np.minimum(dt,60).astype(np.float16)); np.save('bm.npy',bm); np.save('wm.npy',wm)
