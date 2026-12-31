# step 5: write the page's data files
import pickle,collections,math,json,os,base64,numpy as np,cv2,shapely,sys
from shapely import STRtree
from shapely.geometry import box,Polygon,LineString,Point,MultiLineString
from multiprocessing import Pool
from PIL import Image
from p1_load import *
NET=pickle.load(open('net2.pkl','rb'));AT=pickle.load(open('attr.pkl','rb'));O=pickle.load(open('osm.pkl','rb'));H=np.load('H.npy');OUT=SITE+'/map';os.makedirs(OUT,exist_ok=True);S=T/32
bm=np.load('bm.npy',mmap_mode='r');cw=np.load('cw.npy',mmap_mode='r');wood=np.load('wood.npy',mmap_mode='r');wm=np.load('wm.npy',mmap_mode='r');N=bm.shape[0]
def samp(a,x,y): return a[np.clip((WB[3]-np.asarray(y)).astype(int),0,N-1),np.clip((np.asarray(x)-WB[0]).astype(int),0,N-1)]
b64=lambda a:base64.b64encode(a.tobytes()).decode()
ROAD=NET['ROAD'];big=[r for r in ROAD if r['c']>=2];sml=[r for r in ROAD if r['c']<2]
gb=[r['g'].buffer(r['w']/2,cap_style='round',quad_segs=3) for r in big];gw=[r['g'].buffer(r['w']/2+r['sw'],cap_style='round',quad_segs=3) for r in big]+[r['g'].buffer(r['w']/2,cap_style='round',quad_segs=2) for r in NET['PED']];gs=[r['g'].buffer(r['w']/2,cap_style='square',quad_segs=2) for r in sml]
tb,tw,ts=STRtree(gb),STRtree(gw),STRtree(gs)
P=[(q.g if 0 else r['g']) for r in NET['PATH'] for q in [0]];tp=STRtree(P)
LN=NET['LINE'];tl=STRtree([q for _,q in LN]);WLv=NET['WL'];twl=STRtree([q for q,_ in WLv])
LC=[];
for g,p in O['landcover']+O['landuse']:
    c,sb=p.get('class'),p.get('subclass')
    t='w' if c=='wood' else 'g' if sb in('grass','park','garden','grassland','golf_course','recreation_ground','village_green','meadow') or c in('playground',) else 's' if c in('sand','pitch') else None
    if t:
        for q in (g.geoms if hasattr(g,'geoms') else [g]):
            if q.geom_type=='Polygon' and q.area>12: LC.append((t,sb or c,q))
tc=STRtree([q for _,_,q in LC])
RL=[r for r in NET['RAIL']];tr=STRtree([r['g'] for r in RL]);tj=STRtree([Point(x,y).buffer(r+3) for x,y,r,_,_ in NET['JN']])
# city wards without overhead wires: Chiyoda, Chuo
WD=json.load(open(DATA+'/cads/data/build/world.json'));cx,cy=WD['px_origin'];mpp=WD['mpp'];nn=2**14*256
fromc=lambda x,z:(((x/mpp+cx)/nn*65536-OX)*T,(OY-(z/mpp+cy)/nn*65536)*T)
WARD=[]
for w in WD['wards']:
    p=np.array(w['p']).reshape(-1,2);x,y=fromc(p[:,0],p[:,1]);q=Polygon(np.stack([x,y],1)).buffer(0);WARD.append((w['n'],q))
nowire=shapely.union_all([q for n,q in WARD if n in('千代田区','中央区')])
by=collections.defaultdict(list)
for i,k in enumerate(AT['keys']): by[k].append(i)
polys=AT['polys'];code=AT['code'];off=AT['off']
import re
KONB=re.compile(r'ローソン|lawson|ファミリー|family|セブン|seven|7-|ミニストップ|ministop|デイリー|daily|new ?days|ニューデイズ|サンクス|サークル|ポプラ|生活彩家|セイコーマート|コンビニ|まいばすけっと|ヤマザキ|キヨスク|kiosk|スリーエフ|ベルマート',re.I)
IZK=re.compile(r'居酒屋|酒場|酒蔵|酒処|酒亭|焼[鳥き]|やきとり|炉端|串|もつ|鳥|海鮮|魚|おでん|立ち?飲み|庄や|白木屋|魚民|笑笑|和民|つぼ八|月の雫|養老|世界の山ちゃん|てけてけ|磯丸|塚田|北の家族|さくら水産|土間土間|金の蔵|屋$|家$|亭$')
poi=[]
for g,p in O['poi']:
    c,s,n=p.get('class'),p.get('subclass'),p.get('name:latin') or ''
    if g.geom_type!='Point': continue
    k={'convenience':1,'pub':3,'restaurant':4,'fast_food':4,'cafe':5}.get(s or c,0)
    if k==1 and n and not KONB.search(n): k=8                      # tagged as a convenience store but trading as something else
    if k==3 and n and (not IZK.search(n) or re.search('製麺所|五右衛門|うどん|パスタ|カフェ',n)): k=8                        # bars, clubs and pubs do not get the ramen-izakaya room
    if s=='subway_entrance' or (s=='station' and 0): k=6
    if c=='bus_stop' or s=='bus_stop': k=7
    if n and ('ラーメン' in n or 'らーめん' in n or 'らぁめん' in n or '拉麺' in n or '麺' in n): k=2
    if n and any(t in n for t in ('居酒屋','酒場')) and 'ガールズ' not in n: k=3
    if k==0 and (not n or c in('parking','bus_stop','atm','entrance','dentist','doctors','laundry')): continue
    if k in(4,5,3) and not n: continue
    poi.append((g.x,g.y,k,n[:18]))
tpo=STRtree([Point(p[0],p[1]) for p in poi])
def ring(c,bx,by): 
    a=np.round((np.asarray(c)[:-1,:2]-[bx,by])*10).astype(int); return a.ravel().tolist()
def pls(g,bx,by,mi=1.):
    r=[]
    for q in (g.geoms if hasattr(g,'geoms') else [g]):
        if q.geom_type=='Polygon' and q.area>mi: r.append([ring(q.exterior.coords,bx,by)]+[ring(h.coords,bx,by) for h in q.interiors if Polygon(h).area>2.5])
    return r
def lns(g,bx,by,mi=1.):
    return [np.round((np.asarray(q.coords)[:,:2]-[bx,by])*10).astype(int).ravel().tolist() for q in (g.geoms if hasattr(g,'geoms') else [g]) if q.geom_type=='LineString' and q.length>mi]
Lcut=[]
for c,q in NET['LANES']:
    L=q.length;n=max(1,math.ceil(L/260))
    for i in range(n): Lcut.append((c,shapely.ops.substring(q,L*i/n,L*(i+1)/n) if n>1 else q))
LT=collections.defaultdict(list)
for c,q in Lcut:
    if q.geom_type!='LineString': continue
    p=q.coords[len(q.coords)//2];LT[(OX+math.floor(p[0]/T),OY-1-math.floor(p[1]/T))].append((c,q))
def onlyp(g):
    if g.is_valid and g.geom_type in('Polygon','MultiPolygon'): return g
    r=[];st=[shapely.make_valid(g)]
    while st:
        q=st.pop()
        if q.geom_type=='Polygon': r.append(q)
        elif hasattr(q,'geoms'): st+=list(q.geoms)
    return shapely.union_all(r) if r else Polygon()
def tile(k):
    x,y=k;bx,by_=(x-OX)*T,(OY-y-1)*T;tbx=box(bx,by_,bx+T,by_+T);tm=box(bx-9,by_-9,bx+T+9,by_+T+9);D={}
    ids=by.get(k,[]);hd=[];co=[];cd=[]
    for i in ids:
        c=np.asarray(polys[i].exterior.coords)[:-1];h=AT['zs'][i];n=len(c)
        if n>250: continue
        kd=AT['kind'][i];cen=c.mean(0);hd.append((n,min(65535,int(round(h*10))),(15 if kd==255 else int(kd)),int(AT['trade'][i])|min(255,int(round(AT['base'][i]*2)))<<8));co.append(np.clip(np.round((c-[bx,by_])*10),0,6000));cd.append(code[off[i]:off[i]+n])
    if ids: D['b']=b64(np.concatenate([np.array([len(hd)],'<u4').view('<u2'),np.array(hd,'<u2').ravel(),np.concatenate(co).astype('<u2').ravel()]));D['e']=b64(np.concatenate(cd).astype(np.uint8))
    def un(t,G,mg):
        i=t.query(tm);
        if not len(i): return Polygon()
        return shapely.intersection(shapely.union_all([G[j] for j in i]),tm)
    a=un(tb,gb,1);a=shapely.buffer(shapely.buffer(a,2.4,quad_segs=3),-2.4,quad_segs=3).simplify(.12);D['road']=pls(shapely.intersection(a,tbx),bx,by_)
    s=un(ts,gs,1).simplify(.15);D['lane']=pls(shapely.intersection(shapely.difference(s,a),tbx),bx,by_)
    w=un(tw,gw,1).simplify(.2);D['walk']=pls(shapely.intersection(w,tbx),bx,by_)
    i=tp.query(tbx,predicate='intersects');D['path']=lns(shapely.intersection(shapely.MultiLineString([P[j] for j in i]),tbx),bx,by_) if len(i) else []
    g=collections.defaultdict(list)
    for j in tc.query(tbx,predicate='intersects'): g[LC[j][0]].append(LC[j][2])
    Z={t:onlyp(shapely.intersection(onlyp(shapely.union_all([onlyp(q) for q in g[t]]).simplify(.3)),tbx)) if g[t] else Polygon() for t in 'gws'};Z['w']=onlyp(shapely.difference(Z['w'],shapely.buffer(Z['g'],.02))) # no overlaps: the page fills with the even-odd rule
    for t in 'gws': D[t]=pls(Z[t],bx,by_,4)
    D['water']=[]
    for j in twl.query(tbx,predicate='intersects'):
        q,l=WLv[j]
        for r in pls(shapely.intersection(q.simplify(.3),tbx),bx,by_,3): D['water'].append([int(round(l*100)),r])
    for t in 'dsy':
        i=[j for j in tl.query(tbx,predicate='intersects') if LN[j][0]==t];D['l'+t]=lns(shapely.intersection(shapely.MultiLineString([LN[j][1] for j in i]),tbx),bx,by_) if i else []
    f=lambda L,n:[[int(round((v-(bx if m%2==0 else by_))*10)) if m<n else v for m,v in enumerate(e)] for e in L if bx<=e[0]<bx+T and by_<=e[1]<by_+T]
    D['zeb']=f(NET['ZEB'],4);D['stop']=f(NET['STOP'],4);D['sig']=[[a_,b_,int(round(math.degrees(c_)))] for a_,b_,c_ in f(NET['SIG'],2)]
    D['cars']=[[c]+np.round((np.asarray(q.coords)-[bx,by_])*10).astype(int).ravel().tolist() for c,q in LT.get(k,[])]
    lam=[];pole=[]
    for j in tb.query(tm):
        r=big[j];q=r['g'];L=q.length
        for sd in ((-1,1)if r['w']>7 else (1,)):
            for s in np.arange(9 if sd>0 else 25,L-4,33 if r['c']>=3 else 30):
                p=q.interpolate(s);p2=q.interpolate(min(L,s+1));p0=q.interpolate(max(0,s-1));a_=math.atan2(p2.y-p0.y,p2.x-p0.x);o=sd*(r['w']/2+.55);X,Y=p.x-math.sin(a_)*o,p.y+math.cos(a_)*o
                if bx<=X<bx+T and by_<=Y<by_+T and samp(cw,X,Y)<2 and not samp(bm,X,Y): lam.append([int((X-bx)*10),int((Y-by_)*10),int(round(math.degrees(a_-sd*math.pi/2)))%360])
    for j in ts.query(tm):
        r=sml[j];q=r['g'];L=q.length
        if r['c']!=1 or r['half']<1.9 or r['half']>7 or L<24: continue
        if nowire.contains(q.interpolate(.5,normalized=True)): continue
        if (hash((round(q.coords[0][0]),round(q.coords[0][1])))%100)>74: continue
        c_=[]
        for s in np.arange(3,L,28):
            p=q.interpolate(s);p2=q.interpolate(min(L,s+1));p0=q.interpolate(max(0,s-1));a_=math.atan2(p2.y-p0.y,p2.x-p0.x);o=r['w']/2-.12;c_.append((p.x-math.sin(a_)*o,p.y+math.cos(a_)*o,a_))
        for X,Y,a_ in c_:
            if samp(bm,X,Y) or samp(cw,X,Y)>=2: continue
            n_=0
            if bx<=X<bx+T and by_<=Y<by_+T: pole.append([int((X-bx)*10),int((Y-by_)*10),int(round(math.degrees(a_)))%360,int(j)])
    D['lamp']=lam;D['pole']=pole
    rr=[]
    for j in tr.query(tbx,predicate='intersects'):
        r=RL[j];G=shapely.intersection(r['g'],tbx)
        for q in (G.geoms if hasattr(G,'geoms') else [G]):
            if q.geom_type!='LineString' or q.length<1.5: continue
            c=np.asarray(q.coords)[:,:2]
            if r['c']=='platform': rr.append(['p',int(r['br'])]+np.round((c-[bx,by_])*10).astype(int).ravel().tolist());continue
            n=max(2,int(q.length/12)+1);c=np.array([q.interpolate(t_,normalized=True).coords[0] for t_ in np.linspace(0,1,n)]);s=np.linspace(0,r['g'].length,len(r['z']));z=np.interp([r['g'].project(Point(p)) for p in c],s,r['z'])
            rr.append([{'light_rail':'m','monorail':'m'}.get(r['c'],'r'),int(r['br'])]+np.round(np.column_stack([(c-[bx,by_])*10,z*100])).astype(int).ravel().tolist())
    D['rail']=rr
    hh=[]
    for r in NET['HW']:
        if not r['g'].intersects(tbx): continue
        G=shapely.intersection(r['g'],tbx)
        for q in (G.geoms if hasattr(G,'geoms') else [G]):
            if q.geom_type!='LineString' or q.length<1.5: continue
            n=max(2,int(q.length/14)+1);c=np.array([q.interpolate(t_,normalized=True).coords[0] for t_ in np.linspace(0,1,n)]);s=np.linspace(0,r['g'].length,len(r['z']));z=np.interp([r['g'].project(Point(p)) for p in c],s,r['z'])
            hh.append([6 if r['ramp'] else 9 if r['one'] else 17,int(r['br'])]+np.round(np.column_stack([(c-[bx,by_])*10,z*100])).astype(int).ravel().tolist())
    D['hw']=hh
    D['poi']=[[int((poi[j][0]-bx)*10),int((poi[j][1]-by_)*10),poi[j][2],poi[j][3]] for j in tpo.query(tbx,predicate='contains')]
    nm=[]
    for i in ids:
        j=AT['nid'][i]
        if j>=0 and AT['names'][j] and AT['ar'][i]>60: p=polys[i].centroid;nm.append([int((p.x-bx)*10),int((p.y-by_)*10),AT['names'][j][:20]])
    D['nm']=list({q[2]:q for q in nm}.values())
    return k,D
if __name__=='__main__':
    ks=[(x,y) for x in range(X0,X1+1) for y in range(Y0,Y1+1)]
    with Pool(2) as p: TD=dict(p.imap_unordered(tile,ks,chunksize=6))
    tot=0;os.system('rm -f '+SITE+'/map/t_*.json')
    for X in range(X0,X1+1,3):
        for Y in range(Y0,Y1+1,3):
            d={f'{x},{y}':TD[(x,y)] for x in(X,X+1,X+2) for y in(Y,Y+1,Y+2) if (x,y) in TD};s=json.dumps(d,ensure_ascii=False,separators=(',',':'));open(f'{OUT}/t_{(X-X0)//3}_{(Y-Y0)//3}.json','w').write(s);tot+=len(s.encode())
    print('tiles MB',tot/1e6,len(os.listdir(OUT)));z=collections.Counter()
    for d in TD.values():
        for k,v in d.items(): z[k]+=len(json.dumps(v))
    print(z)
