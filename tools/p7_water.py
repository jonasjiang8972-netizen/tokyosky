import json,numpy as np,pickle
from p1_load import *
N=pickle.load(open('net2.pkl','rb'))
r=[];
for q,l in N['WL']:
    q=q.simplify(1.2)
    if q.geom_type!='Polygon' or q.area<60: continue
    f=lambda c:np.round((np.asarray(c)[:-1,:2])*10).astype(int).ravel().tolist()
    r.append([round(l*100),[f(q.exterior.coords)]+[f(h.coords) for h in q.interiors if len(h.coords)>4]])
json.dump(r,open(SITE+'/map/water.json','w'),separators=(',',':'));print(len(r),sorted([(x[0]) for x in r])[::60])
