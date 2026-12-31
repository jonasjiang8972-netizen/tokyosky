# step 1: read every source into world metres (x east, y north; origin = z16 tile corner 58208,25808)
import os
DATA=os.environ.get('TOKYO_DATA','data')   # 原始数据目录，见 fetch_sources.sh
SITE=os.environ.get('TOKYO_SITE','..')     # 网页根目录
REF=os.path.join(os.path.dirname(os.path.abspath(__file__)),'ref')
import math,glob,os,pickle,gzip,sys,collections,json
import numpy as np, mapbox_vector_tile as mvt, shapely
from shapely.geometry import shape,box,Polygon,LineString,MultiPolygon
from shapely import affinity,STRtree
X0,X1,Y0,Y1=58197,58221,25796,25820           # z16 tiles, inclusive
OX,OY=58208,25808
LAT0=math.degrees(math.atan(math.sinh(math.pi*(1-2*OY/65536)))); T=40075016.686/65536*math.cos(math.radians(LAT0))
def LL(lon,lat):
    n=65536;x=(lon+180)/360*n;y=(1-math.asinh(math.tan(math.radians(lat)))/math.pi)/2*n
    return (x-OX)*T,(OY-y)*T
WB=((X0-OX)*T,(OY-Y1-1)*T,(X1+1-OX)*T,(OY-Y0)*T)
if __name__=='__main__':
    print('T',T,'LAT0',LAT0,'WB',WB)
    B=[]  # (poly,z)
    for x in range(X0,X1+1):
        for y in range(Y0,Y1+1):
            f=f'{DATA}/plateau-lod2-mvt/16/{x}/{y}.pbf'
            if not os.path.exists(f): continue
            b=open(f,'rb').read()
            if b[:2]==b'\x1f\x8b': b=gzip.decompress(b)
            L=mvt.decode(b)['bldg']; s=T/L['extent']; bx,by=(x-OX)*T,(OY-y-1)*T; tb=box(bx,by,bx+T,by+T)
            for q in L['features']:
                z=q['properties'].get('z',0) or 0
                g=affinity.affine_transform(shape(q['geometry']),[s,0,0,s,bx,by])
                if not g.is_valid: g=g.buffer(0)
                g=shapely.intersection(g,tb)
                for p in (g.geoms if hasattr(g,'geoms') else [g]):
                    if p.geom_type=='Polygon' and p.area>.3: B.append((p,float(z),x,y))
    print('roof polygons',len(B)); pickle.dump(B,open('b_raw.pkl','wb'))
    L=collections.defaultdict(list); s4=T*4
    for x in range(14546,14557):
        for y in range(6449,6456):
            b=open(f'{DATA}/aj/tokyo/14/{x}/{y}.pbf','rb').read()
            if b[:2]==b'\x1f\x8b': b=gzip.decompress(b)
            d=mvt.decode(b); bx,by=(x*4-OX)*T,(OY-(y+1)*4)*T; tb=box(bx,by,bx+s4,by+s4)
            for k in ('transportation','transportation_name','water','landcover','landuse','poi','water_name'):
                if k not in d: continue
                s=s4/d[k]['extent']
                for q in d[k]['features']:
                    g=affinity.affine_transform(shape(q['geometry']),[s,0,0,s,bx,by])
                    if g.geom_type.endswith('Polygon') and not g.is_valid: g=g.buffer(0)
                    g=shapely.intersection(g,tb)
                    if g.is_empty: continue
                    L[k].append((g,q['properties']))
    for k in L: print(k,len(L[k]))
    pickle.dump(dict(L),open('osm.pkl','wb'))
