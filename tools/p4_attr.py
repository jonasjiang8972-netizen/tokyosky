# step 4: building attributes (kind, trade sign, name, street frontage per edge), trees, expressway levels, Yamanote track
import pickle,collections,math,json,os,csv,numpy as np,cv2,shapely
from shapely import STRtree
from shapely.geometry import Point,LineString,Polygon,MultiLineString
from shapely.ops import linemerge
from scipy.spatial import cKDTree
from p1_load import *
R=pickle.load(open('b.pkl','rb'));NET=pickle.load(open('net.pkl','rb'));O=pickle.load(open('osm.pkl','rb'))
bm=np.load('bm.npy');wm=np.load('wm.npy');dt=np.load('dt.npy',mmap_mode='r');H=np.load('H.npy');N=bm.shape[0];S=T/32
def hat(x,y):
    n=801;fx=np.clip((np.asarray(x)-WB[0])/S,0,n-1.01);fy=np.clip((np.asarray(y)-WB[1])/S,0,n-1.01);i=fx.astype(int);j=fy.astype(int);u=fx-i;v=fy-j
    return (H[j,i]*(1-u)+H[j,i+1]*u)*(1-v)+(H[j+1,i]*(1-u)+H[j+1,i+1]*u)*v
def px(c): c=np.asarray(c)[:,:2]; return np.stack([np.round((c[:,0]-WB[0])*16),np.round((WB[3]-c[:,1])*16)],1).astype(np.int32)
def samp(a,x,y): return a[np.clip((WB[3]-np.asarray(y)).astype(int),0,N-1),np.clip((np.asarray(x)-WB[0]).astype(int),0,N-1)]
# class raster 1..6 (+sidewalk), and a pure carriageway raster
rc=np.zeros((N,N),np.uint8);cw=np.zeros((N,N),np.uint8)
for r in NET['PED']: cv2.polylines(rc,[px(r['g'].coords)],False,3 if r['w']>3 else 1,max(1,int(round(r['w']))),cv2.LINE_8,4)
for c in range(0,6):
    for r in NET['ROAD']:
        if r['c']==c:
            p=[px(r['g'].coords)]; cv2.polylines(rc,p,False,c+1,max(1,int(round(r['w']+2*r['sw']))),cv2.LINE_8,4)
            if c>=2: cv2.polylines(cw,p,False,2,max(1,int(round(r['w']))),cv2.LINE_8,4)
            else: cv2.polylines(cw,p,False,1,max(1,int(round(r['w']))),cv2.LINE_8,4)
np.save('rc.npy',rc);np.save('cw.npy',cw)
# OSM buildings of the detailed box: kind, trade, name
C=[];CP=[];w=json.load(open(DATA+'/cads/data/build/world.json'));cx,cy=w['px_origin'];mpp=w['mpp'];nn=2**14*256
def fromc(x,z): return ((x/mpp+cx)/nn*65536-OX)*T,(OY-(z/mpp+cy)/nn*65536)*T
SG=[]
for f in sorted(os.listdir(DATA+'/cads/data/build/t')):
    d=json.load(open(DATA+'/cads/data/build/t/'+f))
    for b in d['b']:
        p=np.array(b['p']).reshape(-1,2)
        if len(p)<3: continue
        x,y=fromc(p[:,0],p[:,1]); q=Polygon(np.stack([x,y],1))
        if q.is_valid: C.append(q);CP.append((b['k'],b.get('s',0),b.get('n','')))
    for s in d['s']:
        x,y=fromc(s['x'],s['z']); SG.append((x,y,s['k'],s.get('n','')))
print('osm buildings',len(C),'signs',len(SG)); ct=STRtree(C)
keys=[];polys=[];zs=[]
for k in sorted(R):
    for q,z in R[k]: keys.append(k);polys.append(q);zs.append(z)
polys=np.array(polys,object);zs=np.array(zs);rp=shapely.point_on_surface(polys);ar=shapely.area(polys)
kind=np.full(len(polys),255,np.uint8);trade=np.zeros(len(polys),np.uint8);nid=np.full(len(polys),-1)
a,b=ct.query(rp,predicate='within')
for i,j in zip(a,b): kind[i]=CP[j][0];trade[i]=CP[j][1];nid[i]=j
print('kinds',collections.Counter(kind.tolist()),'trades',collections.Counter(trade.tolist()))
# temples elsewhere: use the POI layer
for g,p in O['poi']:
    if p.get('class')=='place_of_worship' or p.get('subclass') in('buddhist','shinto'): pass
# landmarks rebuilt by hand: drop the surveyed pieces that would wrap around them
def rrect(x,y,a_,b_,deg): return shapely.affinity.rotate(shapely.box(x-a_,y-b_,x+a_,y+b_),deg)
_t=STRtree(polys);drop=np.zeros(len(polys),bool)
_R=rrect(1805.5,688.5,118,18.5,73.05);_sn,_cs=math.sin(math.radians(73.05)),math.cos(math.radians(73.05))
for i in _t.query(_R,predicate='intersects'):
    f=polys[i].intersection(_R).area/ar[i];c=polys[i].centroid;o_=-(c.x-1805.5)*_sn+(c.y-688.5)*_cs
    if f>.3 or f>.08 and o_>6: drop[i]=True
for i in _t.query(rrect(1805.5,688.5,150,60,73.05)): # canopies and stair towers left standing in front of the domes
    c=polys[i].centroid;s_=(c.x-1805.5)*_cs+(c.y-688.5)*_sn;o_=-(c.x-1805.5)*_sn+(c.y-688.5)*_cs
    if -136<s_<146 and 14<o_<72 and ar[i]<1200: drop[i]=True
for x_,y_,r_ in((757,506,20),): drop|=(np.hypot(shapely.get_x(rp)-x_,shapely.get_y(rp)-y_)<r_)
print('dropped at landmarks',drop.sum())
k_=~drop;keys=[q for q,z_ in zip(keys,k_) if z_];polys=polys[k_];zs=zs[k_];ar=ar[k_];rp=rp[k_];kind=kind[k_];trade=trade[k_];nid=nid[k_]
base=np.zeros(len(polys))
_t=STRtree(polys)
for p,h,b in pickle.load(open('base.pkl','rb')):
    for i in _t.query(p,predicate='intersects'):
        if abs(zs[i]-h)<.06: base[i]=b
print('bridging parts',(base>0).sum())
# temple, shrine and palace grounds: small surveyed buildings are timber halls, never offices or shops
for q in (rrect(4575,4375,92,95,-5),rrect(230,1985,75,60,-7),Polygon([(-4420,-40),(-4090,-40),(-4090,240),(-4420,240)]),Polygon([(515,390),(735,390),(735,700),(515,700)])):
    m=shapely.contains(q,rp)&(ar<2600);kind[m]=5;trade[m]=0;zs[m]=np.minimum(zs[m],16.5)
# recent towers: 11 glass office, 12 flats; Metropolitan Government complex 9 (two-tone granite); Nihonkan of the science museum 10
_t=STRtree(rp)
for g,k in pickle.load(open('newk.pkl','rb')):
    for i in _t.query(g,predicate='contains'): kind[i]=k;trade[i]=0
for q,k in ((rrect(-4918,1598,62,31,-79),9),(rrect(-4955,1752,52,48,11),9),(rrect(-4806,1621,72,92,11),9),(rrect(2754,4584,44,44,0),10)):
    m=shapely.contains(q,rp);print('kind',k,m.sum());kind[m]=k;trade[m]=0
    if k==10: zs[m]=np.minimum(zs[m],16.2)
# frontage
E0=[];own=[];off=[0]
for i,q in enumerate(polys):
    c=np.asarray(q.exterior.coords); E0.append(np.concatenate([c[:-1],c[1:]],1)); off.append(off[-1]+len(c)-1)
E0=np.concatenate(E0); dx=E0[:,2]-E0[:,0];dy=E0[:,3]-E0[:,1];L=np.hypot(dx,dy)+1e-9;nx,ny=dy/L,-dx/L;mx,my=(E0[:,0]+E0[:,2])/2,(E0[:,1]+E0[:,3])/2
code=np.zeros(len(E0),np.uint8);blocked=np.zeros(len(E0),bool)
for d_ in(1.4,2.6,4,5.5,7.5,10):
    b_=samp(bm,mx+nx*d_,my+ny*d_)>0; c=samp(rc,mx+nx*d_,my+ny*d_); blocked|=b_&(code==0)
    new=np.where(c>=4,3,np.where(c==3,2,np.where((c>=1)&(d_<5),1,0))); code=np.where((code==0)&~blocked,new,code)
print('edges',len(E0),'frontage',np.bincount(code))
pickle.dump(dict(keys=keys,polys=polys,zs=zs,ar=ar,kind=kind,trade=trade,base=base,nid=nid,names=[c[2] for c in CP],code=code,off=off,SG=SG),open('attr.pkl','wb'))
# expressway levels
hw=NET['HW']
for r in hw:
    g=r['g'];k=max(2,int(g.length/14)+1);s=np.linspace(0,g.length,k);P=np.array([g.interpolate(t).coords[0] for t in s]);r['P']=P;r['gd']=hat(P[:,0],P[:,1]);r['z']=r['gd']+(13.5 if r['br'] else .3)
bp=np.concatenate([r['P'] for r in hw if r['br']]);bz=np.concatenate([r['z'] for r in hw if r['br']]);kt=cKDTree(bp)
for r in hw:
    d_,i_=kt.query(r['P'],k=10,distance_upper_bound=300);ok=np.isfinite(d_);z=np.where(ok,bz[np.minimum(i_,len(bz)-1)]-np.maximum(0,d_-15)*.05,-99).max(1);z=np.maximum(r['z'],z)
    if len(z)>4: z=np.convolve(np.pad(z,2,'edge'),np.ones(5)/5,'valid')
    z=np.maximum(z,r['gd']+.3)
    ax,ay=1167,-4245.5;bx,by_=2053,-4523.7;L=math.hypot(bx-ax,by_-ay);ux,uy=(bx-ax)/L,(by_-ay)/L
    s_=(r['P'][:,0]-1610)*ux+(r['P'][:,1]+4384.6)*uy;o_=np.abs(-(r['P'][:,0]-1610)*uy+(r['P'][:,1]+4384.6)*ux);k=np.where(o_<260,np.clip((1050-np.abs(s_))/600,0,1),0);r['z']=z+(52-z)*k*k*(3-2*k)
for r in NET['RAIL']:
    if 'z' in r and len(r['z'])>4: r['z']=np.maximum(np.convolve(np.pad(r['z'],2,'edge'),np.ones(5)/5,'valid'),r['gd']+.2)
pickle.dump(NET,open('net2.pkl','wb'))
# Yamanote
ya=[g for g,p in O['transportation_name'] if '山手線' in p.get('name:latin','')]; print('yamanote pieces',len(ya),[p.get('name:latin') for g,p in O['transportation_name'] if '山手線' in p.get('name:latin','')][:3])
m=linemerge(MultiLineString([l for g in ya for l in (g.geoms if hasattr(g,'geoms') else [g])])); print('merged',m.geom_type,[(round(l.length),[round(v) for v in l.coords[0]],[round(v) for v in l.coords[-1]]) for l in sorted(m.geoms if hasattr(m,'geoms') else [m],key=lambda l:-l.length)[:12]])
pickle.dump(m,open('yama.pkl','wb'))
# trees
TR=[];cnt=collections.Counter();skip=0
for r in csv.DictReader(open(DATA+'/gairoju/data/tokyo_gairoju.csv',encoding='utf-8-sig')):
    try: x,y=LL(float(r['longitude']),float(r['latitude']))
    except Exception: continue
    if not(WB[0]<x<WB[2] and WB[1]<y<WB[3]): continue
    if r['区分']!='高木': continue
    try: h=float(r['樹高(m)'])
    except Exception: h=6
    if h<2.5: continue
    s=r['樹種'];cnt[s]+=1
    sp=4 if any(k in s for k in('クスノキ','マテバシイ','シラカシ','アラカシ','ウバメガシ','ヤマモモ','タブノキ','スダジイ','クロガネモチ','モチノキ','オリーブ','ユズリハ','サンゴジュ','モッコク','ツバキ','キンモクセイ','シマトネリコ')) else 2 if 'イチョウ' in s else 1 if 'サクラ' in s or 'ザクラ' in s else 3 if any(k in s for k in('マツ','スギ','ヒノキ','ヒマラヤ','メタセコイア')) else 0
    TR.append([x,y,sp,min(1.5,max(.38,h/10))])
print('street trees',len(TR),cnt.most_common(12))
road_=lambda X,Y:np.max([samp(cw,X+dx_,Y+dy_)>=2 for dx_,dy_ in((0,0),(.9,0),(-.9,0),(0,.9),(0,-.9))],0)
A=np.array(TR);bad=road_(A[:,0],A[:,1])|(samp(bm,A[:,0],A[:,1])>0)|(samp(wm,A[:,0],A[:,1])>0)
for r_ in(1,2,3,4,5):
    for k in range(12):
        if not bad.any(): break
        X=A[:,0]+math.cos(k*math.pi/6)*r_;Y=A[:,1]+math.sin(k*math.pi/6)*r_;ok=bad&~road_(X,Y)&(samp(bm,X,Y)==0)&(samp(wm,X,Y)==0);A[ok,0]=X[ok];A[ok,1]=Y[ok];bad&=~ok
A=A[~bad];print('kept',len(A))
pm=np.zeros((N,N),np.uint8)
for r in NET['PATH']: cv2.polylines(pm,[px(r['g'].coords)],False,1,4,cv2.LINE_8,4)
wood=np.zeros((N,N),np.uint8)
for g,p in O['landcover']:
    v=2 if p.get('class')=='wood' else 1 if p.get('subclass') in('park','grass','garden','recreation_ground','village_green') else 0
    if not v: continue
    for q in (g.geoms if hasattr(g,'geoms') else [g]):
        if q.geom_type!='Polygon' or q.area<30: continue
        if p.get('subclass')=='grass' and v==1: continue
        m1=np.zeros((1,1),np.uint8)
        x0,y0,x1,y1=q.bounds;ox,oy=int(x0-WB[0]),int(WB[3]-y1);ww,hh=int(x1-x0)+3,int(y1-y0)+3;mm=np.zeros((hh,ww),np.uint8);sh=lambda c:px(c)-np.array([ox*16,oy*16],np.int32)
        cv2.fillPoly(mm,[sh(q.exterior.coords)]+[sh(h.coords) for h in q.interiors],1,cv2.LINE_8,4)
        v0=wood[oy:oy+hh,ox:ox+ww];mm=mm[:v0.shape[0],:v0.shape[1]];np.maximum(v0,mm*v,out=v0)
np.save('wood.npy',wood)
rng=np.random.default_rng(7);ex=[]
for v,st in((2,8.6),(1,15.5)):
    gx,gy=np.meshgrid(np.arange(WB[0],WB[2],st),np.arange(WB[1],WB[3],st));gx=gx.ravel()+rng.uniform(-.42,.42,gx.size)*st;gy=gy.ravel()+rng.uniform(-.42,.42,gy.size)*st
    k=(samp(wood,gx,gy)==v)&(samp(cw,gx,gy)==0)&(samp(pm,gx,gy)==0)&(samp(wm,gx,gy)==0)&(samp(dt,gx,gy)>2.2);gx,gy=gx[k],gy[k];u=rng.random(len(gx))
    ueno=(np.hypot(gx-2500,gy-4300)<700);sp=np.where(u<.34,0,np.where(u<.62,1 if v==1 else 0,np.where(u<.74,2,3)));sp=np.where(ueno&(u<.6),1,sp)
    # evergreen broadleaf (camphor, chinquapin, evergreen oak): most of Meiji Jingu's planted forest, half of the palace, a third of other woods
    w_=rng.random(len(gx));meiji=(gx>-4750)&(gx<-3860)&(gy>-520)&(gy<680);pal=(gx>-700)&(gx<900)&(gy>-150)&(gy<1700);sp=np.where((sp<3)&(w_<np.where(meiji,.86,np.where(pal,.5,.34 if v==2 else .2)))&~ueno,4,sp);sp=np.where(meiji&(sp==1),0,sp)
    ex.append(np.stack([gx,gy,sp,rng.uniform(.75,1.45,len(gx))],1));print('wood' if v==2 else 'park',len(gx))
A=np.concatenate([A]+ex);np.save('trees.npy',A.astype(np.float32));print('all trees',len(A))
