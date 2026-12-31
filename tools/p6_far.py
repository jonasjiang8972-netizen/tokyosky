# step 6: skyline boxes, trees, terrain, city-wide ground and map images, Yamanote track, landmark footprints
import pickle,json,math,base64,collections,numpy as np,cv2,shapely
from PIL import Image,ImageDraw
from shapely.geometry import Point,Polygon,LineString
from shapely.ops import linemerge
from scipy.spatial import cKDTree
from p1_load import *
from p5_out import NET,AT,ROAD,LC,WLv,gb,gw,gs,H,S,WARD
b64=lambda a:base64.b64encode(a.tobytes()).decode()
OUT=SITE+'/map/'
# skyline: one oriented box per building part
P=AT['polys'];z=AT['zs'];ar=AT['ar'];k=((ar>70)|(z>16)&(ar>22));q=shapely.oriented_envelope(P[k]);zz=z[k];kk=AT['kind'][k];aa=ar[k]
c=np.array([np.asarray(g.exterior.coords)[:4] for g in q]);e1=c[:,1]-c[:,0];e2=c[:,2]-c[:,1];w=np.hypot(*e1.T);d=np.hypot(*e2.T);cen=c.mean(1);rot=np.arctan2(e1[:,1],e1[:,0])%math.pi;f=np.sqrt(np.clip(aa/(w*d),.3,1));w*=f;d*=f
print('boxes',k.sum());A=np.zeros((k.sum(),7),'<u2');A[:,0]=np.round((cen[:,0]-WB[0])*5);A[:,1]=np.round((cen[:,1]-WB[1])*5);A[:,2]=np.round(np.minimum(w,600)*10);A[:,3]=np.round(np.minimum(d,600)*10);A[:,4]=np.round(rot/math.pi*65535);A[:,5]=np.round(zz*10);A[:,6]=kk
o=np.argsort(-A[:,5].astype(int)*1.0*np.sqrt(A[:,2].astype(float)*A[:,3]));A=A[o]
json.dump({'n':len(A),'b64':b64(A)},open(OUT+'far.json','w'))
t=np.load('trees.npy');B=np.zeros((len(t),4),'<u2');B[:,0]=np.round((t[:,0]-WB[0])*5);B[:,1]=np.round((t[:,1]-WB[1])*5);B[:,2]=t[:,2];B[:,3]=np.round(t[:,3]*1000);json.dump({'n':len(B),'b64':b64(B)},open(OUT+'trees.json','w'))
json.dump({'x0':WB[0],'y0':WB[1],'s':S,'n':801,'b64':b64(np.round(H*100).astype('<u2'))},open(OUT+'terrain.json','w'))
# images at 4 m: A mask (R road, G paving, B grass; cyan = water), and a drawn map
M=3104;sc=M/(WB[2]-WB[0]);px=lambda c:np.stack([np.round((np.asarray(c)[:,0]-WB[0])*sc*16),np.round((WB[3]-np.asarray(c)[:,1])*sc*16)],1).astype(np.int32)
def fill(im,g,col):
    for q in (g.geoms if hasattr(g,'geoms') else [g]):
        if q.geom_type=='Polygon' and q.area>8: cv2.fillPoly(im,[px(q.exterior.coords)]+[px(h.coords) for h in q.interiors],col,cv2.LINE_AA,4)
a=np.zeros((M,M,3),np.uint8);m=np.full((M,M,3),(58,64,71),np.uint8)
for t_,s,g in LC: fill(a,g,(0,0,255)); fill(m,g,(58,86,62) if t_!='s' else (92,86,70))
for g in gw: fill(a,g,(0,255,0))
for q in P[ar>30]: cv2.fillPoly(m,[px(q.exterior.coords)],(104,103,101),cv2.LINE_AA,4)
for q,l in WLv: fill(a,q,(0,255,255)); fill(m,q,(44,92,124))
for g in gs: fill(a,g,(255,0,0)); fill(m,g,(84,91,99))
for g in gb: fill(a,g,(255,0,0)); fill(m,g,(138,145,152))
for r in NET['RAIL']:
    if r['c']!='platform': cv2.polylines(m,[px(r['g'].coords)],False,(170,130,90),1,cv2.LINE_AA,4)
for r in NET['HW']: cv2.polylines(m,[px(r['g'].coords)],False,(196,160,92),2,cv2.LINE_AA,4)
Image.fromarray(a).save(OUT+'../tex/ground.webp',quality=82,method=6);Image.fromarray(m).save(OUT+'../tex/map.webp',quality=80,method=6)
# Yamanote ride: Ueno -> Shimbashi, one clean polyline with viaduct levels
Y=pickle.load(open('yama.pkl','rb'));L=sorted(Y.geoms,key=lambda l:-l.length);l=[g for g in L if 6000<g.length<12000][:2]
for g in L[:14]: print('yama',round(g.length),[round(v) for v in g.coords[0]],[round(v) for v in g.coords[-1]])
RR=[r for r in NET['RAIL'] if 'z' in r];pt=np.concatenate([r['P'] for r in RR]);pz=np.concatenate([r['z'] for r in RR]);kt=cKDTree(pt)
g=max(Y.geoms,key=lambda l:l.length)
pre=min(Y.geoms,key=lambda l:np.hypot(*(np.asarray(l.coords)[0,:2]-[-755,-5961]))+np.hypot(*(np.asarray(l.coords)[-1,:2]-[-345,-3974])));g=LineString(list(np.asarray(pre.coords)[:,:2])+list(np.asarray(g.coords)[1:,:2]))  # Shinagawa side first
s=np.arange(0,g.length,15);q=np.array([g.interpolate(v).coords[0] for v in s]);d_,i_=kt.query(q);zz=pz[i_];zz=np.convolve(np.pad(zz,6,'edge'),np.ones(13)/13,'valid');EAST=[[round(float(u),1),round(float(v),1),round(float(h),2)] for (u,v),h in zip(q,zz)]
# western half: Osaki -> Shibuya -> Shinjuku -> Mejiro, chained from the clipped pieces
def chain(st,goal_y):
    left=[l for l in Y.geoms if l.length>25 and max(c[0] for c in l.coords)<-1500];P=[];cur=np.array(st,float);d0=None
    while left:
        b=None
        for l in left:
            for rev in(0,1):
                c=np.asarray(l.coords)[:,:2];c=c[::-1] if rev else c;d=np.hypot(*(c[0]-cur));
                if d0 is not None and d>1:
                    v=(c[0]-cur)/d
                    if v@d0<.2: d+=60
                u=c[min(3,len(c)-1)]-c[0];u=u/(np.hypot(*u)+1e-9)
                if d0 is not None and u@d0<.3: d+=400
                sc=d-min(l.length,3000)*.004
                if b is None or sc<b[0]: b=(sc,d,l,c)
        if b[1]>140: break
        c=b[3];P+=c.tolist();left=[l for l in left if l is not b[2] and np.hypot(*(np.asarray(l.coords)[0,:2]-np.asarray(b[2].coords)[0,:2]))+np.hypot(*(np.asarray(l.coords)[-1,:2]-np.asarray(b[2].coords)[-1,:2]))>60 and np.hypot(*(np.asarray(l.coords)[-1,:2]-np.asarray(b[2].coords)[0,:2]))+np.hypot(*(np.asarray(l.coords)[0,:2]-np.asarray(b[2].coords)[-1,:2]))>60]
        d0=(c[-1]-c[max(0,len(c)-4)]);d0=d0/(np.hypot(*d0)+1e-9);cur=c[-1];print('  piece',round(b[2].length),[round(v) for v in c[0]],[round(v) for v in c[-1]],'gap',round(b[1]))
        if cur[1]>goal_y: break
    return LineString(P)
gW=chain((-1726,-5950),5700);s=np.arange(0,gW.length,15);qW=np.array([gW.interpolate(v).coords[0] for v in s]);d_,i_=kt.query(qW);zW=pz[i_];zW=np.convolve(np.pad(zW,6,'edge'),np.ones(13)/13,'valid');for_w=[[round(float(u),1),round(float(v),1),round(float(h),2)] for (u,v),h in zip(qW,zW)]
print('west',len(qW),qW[0],qW[-1],zW.min(),zW.max(),'max step',np.hypot(*np.diff(qW,axis=0).T).max(),'off track',np.percentile(d_,[50,95,100]))
json.dump({'p':EAST,'w':for_w},open(OUT+'yamanote.json','w'))
# footprints near landmarks
from shapely import STRtree
tr=STRtree(P)
def near(n,lon,lat,r=60,top=5):
    x,y=LL(lon,lat);i=tr.query(Point(x,y),predicate='dwithin',distance=r);i=sorted(i,key=lambda j:-ar[j])[:top];print('##',n,round(x,1),round(y,1))
    for j in i: 
        e=shapely.oriented_envelope(P[j]);c=np.asarray(e.exterior.coords);u=c[1]-c[0];v=c[2]-c[1];print('   area',round(ar[j]),'h',z[j],'cen',[round(t,1) for t in P[j].centroid.coords[0]],'box',round(np.hypot(*u),1),round(np.hypot(*v),1),'rot',round(math.degrees(math.atan2(u[1],u[0])),1))
for a_ in [('sensoji hondo',139.79665,35.71475),('hozomon',139.79655,35.71375),('kaminarimon',139.79635,35.71108,25),('pagoda',139.79545,35.71405,30),('skytree',139.81070,35.71006,60),('tokyotower',139.74543,35.65858,60),('tokyo st',139.76615,35.68120,110,8),('kabukiza',139.76795,35.66960,40),('kabukiza2',139.7680,35.6696,60),('tnm',139.77645,35.71885,70),('kahaku',139.77635,35.71637,80),('zojoji',139.74830,35.65735,40),('meiji',139.69935,35.67640,60,8),('diet',139.7449,35.67590,90),('kokugikan',139.79335,35.69695,70),('tocho',139.69175,35.68955,70),('scramble sq',139.70225,35.65835,60),('hachiko',139.70058,35.65906,30),('nijubashi',139.75420,35.67965,40),('cocoon',139.69695,35.69165,40),('budokan',139.74995,35.69330,60),('radiokaikan',139.7711,35.69800,30),('mori tower',139.72920,35.66045,50),('azabudai',139.74040,35.66080,60),('tokyo dome',139.75190,35.70560,80)]: near(*a_)
