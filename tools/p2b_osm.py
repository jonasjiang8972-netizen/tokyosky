# step 2b: current OpenStreetMap outlines, and how much of each the 2020 survey already covers
import pickle,gzip,numpy as np,shapely,mapbox_vector_tile as mvt
from shapely import STRtree,affinity
from shapely.geometry import shape,Point
from p1_load import *
s4=T*4;OB=[]
for x in range(14546,14557):
    for y in range(6449,6456):
        b=open(f'{DATA}/aj/tokyo/14/{x}/{y}.pbf','rb').read()
        if b[:2]==b'\x1f\x8b': b=gzip.decompress(b)
        d=mvt.decode(b)
        if 'building' not in d: continue
        bx,by=(x*4-OX)*T,(OY-(y+1)*4)*T;s=s4/d['building']['extent'];tb=shapely.box(bx,by,bx+s4,by+s4)
        for q in d['building']['features']:
            p=q['properties'];g=affinity.affine_transform(shape(q['geometry']),[s,0,0,s,bx,by])
            if not g.is_valid: g=g.buffer(0)
            g=shapely.intersection(g,tb)
            for r in (g.geoms if hasattr(g,'geoms') else [g]):
                if r.geom_type=='Polygon' and r.area>4: OB.append((r,p.get('render_height',0),p.get('render_min_height',0),q.get('id',0)))
print('osm buildings',len(OB));pickle.dump(OB,open('osmb.pkl','wb'))
R=pickle.load(open('b.pkl','rb'));P=[q for r in R.values() for q,z in r];Z=np.array([z for r in R.values() for q,z in r]);t=STRtree(P)
G=[o[0] for o in OB];to=STRtree(G)
# coverage of each osm building by the survey
i,j=to.query(P,predicate='intersects');cov=np.zeros(len(G));hh=np.zeros(len(G))
a=shapely.area(shapely.intersection(np.array(P,object)[i],np.array(G,object)[j]));np.add.at(cov,j,a);np.maximum.at(hh,j,np.where(a>.1*shapely.area(np.array(G,object)[j]),Z[i],0));cov/=shapely.area(np.array(G,object));np.save('osmcov.npy',np.c_[cov,hh])
