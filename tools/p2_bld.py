# step 2: join the LOD2 roof fragments into clean extrudable parts, one worker per tile column
import pickle,collections,numpy as np,shapely
from shapely import STRtree
from shapely.geometry import Polygon
from multiprocessing import Pool
B=pickle.load(open('b_raw.pkl','rb')); by=collections.defaultdict(list)
for i,(p,z,x,y) in enumerate(B): by[(x,y)].append(i)
def work(k):
    ids=by[k]; P=[B[i][0] for i in ids]; Z=np.array([B[i][1] for i in ids]); A=shapely.area(np.array(P,object)); n=len(P)
    Z=np.where(Z<2,np.where(A>40,3.2,2.4),Z)
    t=STRtree(P); a,b=t.query(P,predicate='dwithin',distance=.12); m=a<b; a,b=a[m],b[m]
    par=list(range(n))
    def f(i):
        while par[i]!=i: par[i]=par[par[i]]; i=par[i]
        return i
    # adjacent parts at (almost) the same height
    tall=np.maximum(Z[a],Z[b]); same=np.abs(Z[a]-Z[b])<np.clip(tall*.03,.7,2.2)
    # share an edge, not only a corner
    ln=np.array([shapely.length(shapely.intersection(shapely.buffer(P[i],.12,quad_segs=1),P[j].exterior)) if s else 0 for i,j,s in zip(a,b,same)])
    for i,j,s,l in zip(a,b,same,ln):
        if s and l>.8:
            i,j=f(i),f(j)
            if i!=j: par[i]=j
    nb=collections.defaultdict(list)
    for i,j in zip(a,b): nb[i].append(j); nb[j].append(i)
    # slivers go to the neighbour closest in height
    for i in np.argsort(A):
        if A[i]>7: break
        c=[j for j in nb[i] if A[j]>A[i]]
        if c:
            j=min(c,key=lambda j:abs(Z[j]-Z[i])); r,s=f(i),f(j)
            if r!=s and sum(1 for q in [0])==1:
                par[r]=s if A[s]>=A[r] else par[r]
                if A[s]<A[r]: par[s]=r
    G=collections.defaultdict(list)
    for i in range(n): G[f(i)].append(i)
    out=[]
    for g in G.values():
        w=A[g]; z=float((Z[g]*w).sum()/w.sum())
        u=shapely.union_all([shapely.buffer(P[i],.1,join_style='mitre',mitre_limit=2) for i in g]) if len(g)>1 else P[g[0]]
        if len(g)>1: u=shapely.buffer(u,-.1,join_style='mitre',mitre_limit=2)
        for q in (u.geoms if hasattr(u,'geoms') else [u]):
            if q.geom_type!='Polygon' or q.area<5: continue
            q=Polygon(q.exterior).simplify(.28 if q.area>60 else .2)
            if q.geom_type=='Polygon' and q.is_valid and q.area>=5 and len(q.exterior.coords)>=4:
                q=shapely.geometry.polygon.orient(q); out.append((q,round(z,1)))
    return k,out
if __name__=='__main__':
    with Pool(2) as p: R=dict(p.imap_unordered(work,list(by),chunksize=4))
    n=sum(map(len,R.values())); v=sum(len(q.exterior.coords)-1 for r in R.values() for q,_ in r)
    print('parts',n,'verts',v,'max tile',max((len(r),k) for k,r in R.items())); pickle.dump(R,open('b.pkl','wb'))
