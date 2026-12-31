'use strict';
/* ===== ground: terrain, streamed street layers, painted ground windows ===== */
/* world metres: x east, y north from the corner of z16 tile 58208/25808 ; three: x, z=-y */
const TS=496.74074506175623,TX0=58197,TY0=25796,TNX=25,OX=58208,OY=25808;
const WB=[(TX0-OX)*TS,(OY-TY0-TNX)*TS,(TX0+TNX-OX)*TS,(OY-TY0)*TS],WCX=(WB[0]+WB[2])/2,WCY=(WB[1]+WB[3])/2,WSZ=TNX*TS;
const LLX=(lon,lat)=>[((lon+180)/360*65536-OX)*TS,(OY-(1-Math.asinh(Math.tan(lat*PI/180))/PI)/2*65536)*TS];
const TG={x0:0,y0:0,s:1,nx:801,ny:801,h:null};
const FLATP=[];                                                      /* levelled plots under big landmarks {x,y,r,h} */
let hAt=function(x,z){let fx=(x-TG.x0)/TG.s,fy=(-z-TG.y0)/TG.s;fx=clamp(fx,0,TG.nx-1.001);fy=clamp(fy,0,TG.ny-1.001);
 const i=fx|0,j=fy|0,a=fx-i,b=fy-j,k=j*TG.nx+i,H=TG.h,h00=H[k],h10=H[k+1],h01=H[k+TG.nx],h11=H[k+TG.nx+1];
 return a+b<=1?h00+(h10-h00)*a+(h01-h00)*b:h11+(h01-h11)*(1-a)+(h10-h11)*(1-b)};

/* ---------- one street tile: vector layers and a walkable raster ---------- */
const tkey=(i,j)=>i*100+j,TILES=new Map();
const tileOf=(x,y)=>[Math.floor((x-WB[0])/TS),Math.floor((WB[3]-y)/TS)];
const pathOf=(rs,close=true)=>{const p=new Path2D();rs.forEach(a=>{p.moveTo(a[0],a[1]);for(let i=2;i<a.length;i+=2)p.lineTo(a[i],a[i+1]);if(close)p.closePath()});return p};
const EXTRA=[];                                                      /* hand-drawn precincts {t:'sand'|'pave'|'grass'|'road', p:[x,y,...]} */
function mkLayers(t){const D=t.D,flat=l=>pathOf(l.flat());const Y={};
 Y.g=flat(D.g.concat(D.w));Y.s=flat(D.s);Y.walk=flat(D.walk);Y.road=flat(D.road);Y.lane=flat(D.lane);Y.water=flat(D.water.map(w=>w[1]));Y.path=pathOf(D.path,false);
 Y.ls=pathOf(D.ls.concat(D.ly),false);Y.ld=pathOf(D.ld,false);Y.stop=pathOf(D.stop,false);
 const b=new Path2D();t.B.forEach(q=>{if(q.base)return;const p=q.p;b.moveTo(p[0],p[1]);for(let i=2;i<p.length;i+=2)b.lineTo(p[i],p[i+1]);b.closePath()});Y.bld=b;
 Y.ex=EXTRA.filter(e=>{for(let i=0;i<e.p.length;i+=2){const x=e.p[i],y=e.p[i+1];if(x>t.bx-60&&x<t.bx+TS+60&&y>t.by-60&&y<t.by+TS+60)return true}return false}).map(e=>({t:e.t,p:pathOf([e.p.map((v,i)=>(v-(i%2?t.by:t.bx))*10)])}));
 t.L=Y}
/* 0 lot 1 pavement 2 carriageway 3 building 4 gravel 5 green 6 shared lane 7 water */
const ON=497;let occC=null;
function mkOcc(t){if(!occC){occC=document.createElement('canvas');occC.width=occC.height=ON}const x=occC.getContext('2d',{willReadFrequently:true}),k=ON/TS/10,L=t.L;x.setTransform(1,0,0,1,0,0);x.fillStyle='#000';x.fillRect(0,0,ON,ON);x.setTransform(k,0,0,-k,0,ON);
 const f=(p,c)=>{x.fillStyle=c;x.fill(p,'evenodd')};f(L.g,'#030');f(L.s,'#060');f(L.water,'#033');x.strokeStyle='#0f0';x.lineWidth=26;x.stroke(L.path);f(L.walk,'#0f0');f(L.lane,'#f0f');f(L.road,'#f00');L.ex.forEach(e=>f(e.p,{sand:'#060',pave:'#0f0',grass:'#030',road:'#f00',water:'#033'}[e.t]));
 x.fillStyle='#00f';x.fill(L.bld);x.strokeStyle='#00f';x.lineWidth=11;x.stroke(L.bld);
 const d=x.getImageData(0,0,ON,ON).data,o=new Uint8Array(ON*ON);for(let i=0;i<ON*ON;i++){const r=d[4*i],g=d[4*i+1],b=d[4*i+2];o[i]=r>120?(b>120?6:2):b>120?3:g>160?1:g>70?4:g>25?(b>25?7:5):0}t.occ=o;
 /* small street map for the HUD */const c=document.createElement('canvas');c.width=c.height=248;const m=c.getContext('2d');m.fillStyle='#3a4047';m.fillRect(0,0,248,248);const q=248/TS/10;m.setTransform(q,0,0,-q,0,248);const h=(p,s)=>{m.fillStyle=s;m.fill(p,'evenodd')};h(L.g,'#3a563e');h(L.s,'#5c5646');h(L.water,'#2c5c7c');h(L.walk,'#4a5159');h(L.lane,'#59616a');h(L.road,'#8a929a');L.ex.forEach(e=>h(e.p,{sand:'#6a6450',pave:'#4a5159',grass:'#3a563e',road:'#8a929a',water:'#2c5c7c'}[e.t]));m.fillStyle='#6f6d6a';m.fill(L.bld);t.map=c}
function occ(x,z){const i=Math.floor((x-WB[0])/TS),j=Math.floor((WB[3]+z)/TS),t=TILES.get(tkey(i,j));if(!t||!t.occ)return 0;const a=Math.min(ON-1,(x-t.bx)/TS*ON|0),b=Math.min(ON-1,(t.by+TS+z)/TS*ON|0);return t.occ[b*ON+a]||0}

/* ---------- ground windows ---------- */
/* A: R asphalt  G paving  B grass  white = gravel  cyan = water   ·   B: R white paint  G occlusion  B lamp glow */
function paint(L,cx,cy){const S=L.size,N=L.res,k=N/S,x0=cx-S/2,y0=cy-S/2,x1=cx+S/2,y1=cy+S/2,K1=k/10;const a=L.ca.getContext('2d'),b=L.cb.getContext('2d');
 a.setTransform(1,0,0,1,0,0);a.fillStyle='#000';a.fillRect(0,0,N,N);b.setTransform(1,0,0,1,0,0);b.globalCompositeOperation='source-over';b.fillStyle='#000';b.fillRect(0,0,N,N);
 const T_=[];TILES.forEach(t=>{if(t.L&&t.bx<x1+20&&t.bx+TS>x0-20&&t.by<y1+20&&t.by+TS>y0-20)T_.push(t)});
 const tf=(c,t)=>c.setTransform(K1,0,0,-K1,(t.bx-x0)*k,(y1-t.by)*k);
 for(const t of T_){tf(a,t);const Y=t.L,f=(p,c)=>{a.fillStyle=c;a.fill(p,'evenodd')};f(Y.s,'#fff');f(Y.g,'#00f');f(Y.water,'#0ff');a.strokeStyle='#0f0';a.lineWidth=24;a.stroke(Y.path);f(Y.walk,'#0f0');f(Y.lane,'#f00');f(Y.road,'#f00');Y.ex.forEach(e=>f(e.p,{sand:'#fff',pave:'#0f0',grass:'#00f',road:'#f00',water:'#0ff'}[e.t]))}
 b.globalCompositeOperation='lighter';b.lineJoin='round';
 for(const t of T_){tf(b,t);const Y=t.L;b.lineCap='butt';const v=Math.round(255*Math.min(1,.15*k/.9+.15));b.strokeStyle=`rgb(${v},0,0)`;b.lineWidth=Math.max(1.5,9/k);b.stroke(Y.ls);b.setLineDash([50,50]);b.stroke(Y.ld);b.setLineDash([]);b.lineWidth=Math.max(4.5,10/k);b.stroke(Y.stop);
  b.fillStyle='#f00';for(const z of t.D.zeb){const ax=z[0],ay=z[1],bx=z[2],by=z[3],l=Math.hypot(bx-ax,by-ay);if(l<20)continue;const dx=(bx-ax)/l,dy=(by-ay)/l,hw=z[4]*10;
   if(k<1.2){b.globalAlpha=.5;b.beginPath();b.moveTo(ax-dy*hw,ay+dx*hw);b.lineTo(bx-dy*hw,by+dx*hw);b.lineTo(bx+dy*hw,by-dx*hw);b.lineTo(ax+dy*hw,ay-dx*hw);b.fill();b.globalAlpha=1;continue}
   for(let s=3;s<l-4;s+=9){const e=Math.min(l,s+4.5);b.beginPath();b.moveTo(ax+dx*s-dy*hw,ay+dy*s+dx*hw);b.lineTo(ax+dx*e-dy*hw,ay+dy*e+dx*hw);b.lineTo(ax+dx*e+dy*hw,ay+dy*e-dx*hw);b.lineTo(ax+dx*s+dy*hw,ay+dy*s-dx*hw);b.fill()}}
  for(const[w,q]of[[7,60],[20,45],[45,32],[90,20]]){b.strokeStyle=`rgb(0,${q},0)`;b.lineWidth=Math.max(w,10/k);b.stroke(Y.bld)}
  for(const l of t.D.lamp){const an=l[2]*PI/180,px=l[0]+Math.cos(an)*16,py=l[1]+Math.sin(an)*16,X=t.bx+px/10,Y_=t.by+py/10;if(X<x0-12||X>x1+12||Y_<y0-12||Y_>y1+12)continue;const g=b.createRadialGradient(px,py,0,px,py,110);g.addColorStop(0,'rgb(0,0,150)');g.addColorStop(.35,'rgb(0,0,70)');g.addColorStop(1,'rgb(0,0,0)');b.fillStyle=g;b.fillRect(px-110,py-110,220,220)}}
 PAINTX.forEach(f=>{b.setTransform(k,0,0,-k,-x0*k,y1*k);f(b,x0,y0,x1,y1)});
 b.globalCompositeOperation='source-over';L.ta.needsUpdate=L.tb.needsUpdate=true;L.u.value.set(cx,-cy,S,1);L.c=[cx,cy];L.dirty=false}
const PAINTX=[],LV=[];
function mkLevel(size,res){const L={size,res,ca:document.createElement('canvas'),cb:document.createElement('canvas'),u:{value:new THREE.Vector4(0,0,size,0)},c:[1e9,1e9]};L.ca.width=L.ca.height=L.cb.width=L.cb.height=res;
 for(const[k,c]of[['ta','ca'],['tb','cb']]){const t=L[k]=new THREE.CanvasTexture(L[c]);t.anisotropy=ANI;t.generateMipmaps=true;t.minFilter=THREE.LinearMipmapLinearFilter}LV.push(L);return L}
let gUni,MAPIMG=null;
function initLevels(){const q=quality;mkLevel(170,q?2048:1024);mkLevel(760,q?2048:1024);const blk=new THREE.DataTexture(new Uint8Array([0,0,0,255]),1,1,THREE.RGBAFormat);blk.needsUpdate=true;const far=T('ground',{wrapS:THREE.ClampToEdgeWrapping,wrapT:THREE.ClampToEdgeWrapping});
 gUni={mA0:{value:LV[0].ta},mB0:{value:LV[0].tb},mA1:{value:LV[1].ta},mB1:{value:LV[1].tb},mA2:{value:far},mB2:{value:blk},win0:LV[0].u,win1:LV[1].u,win2:{value:new THREE.Vector4(WCX,-WCY,WSZ,1)},tAs:{value:TX.asphalt},tAsN:{value:TX.asphaltN},tPv:{value:TX.pave},tPvN:{value:TX.paveN},tPl:{value:TX.plaza},tPlN:{value:TX.plazaN},tGr:{value:TX.grass},tSo:{value:TX.soil},uGlow:GLOW,uGr:{value:new THREE.Vector4(1,1,1,0)},uFor:{value:new THREE.Color()}}}
function updLevels(x,y,force){for(let i=0;i<2;i++){const L=LV[i];if(force||L.dirty||Math.max(Math.abs(L.c[0]-x),Math.abs(L.c[1]-y))>L.size*.17){paint(L,x,y);if(!force)return}}}
const GF=`
uniform sampler2D mA0,mB0,mA1,mB1,mA2,mB2,tAs,tAsN,tPv,tPvN,tPl,tPlN,tGr,tSo;
uniform vec4 win0,win1,win2,uGr;uniform vec3 uFor;uniform float uGlow;
vec3 gNt=vec3(0.,0.,1.);float gR=.9;
vec2 muv(vec4 r){return vec2((vWPos.x-r.x)/r.z+.5,.5-(vWPos.z-r.y)/r.z);}
vec3 nmx(vec4 t){return t.xyz*2.-1.;}
`;
const GMAIN=`
{vec2 p=vWPos.xz;vec2 u0=muv(win0),u1=muv(win1),u2=muv(win2);vec3 A,B;
 float e2=max(abs(u2.x-.5),abs(u2.y-.5));A=texture2D(mA2,u2).rgb;B=texture2D(mB2,u2).rgb;float inC=1.-smoothstep(.496,.5,e2);
 float e1=max(abs(u1.x-.5),abs(u1.y-.5)),k1=(1.-smoothstep(.44,.49,e1))*win1.w;A=mix(A,texture2D(mA1,u1).rgb,k1);B=mix(B,texture2D(mB1,u1).rgb,k1);
 float e0=max(abs(u0.x-.5),abs(u0.y-.5)),k0=(1.-smoothstep(.42,.49,e0))*win0.w;A=mix(A,texture2D(mA0,u0).rgb,k0);B=mix(B,texture2D(mB0,u0).rgb,k0);
 if(min(A.g,A.b)-A.r>.72)discard;
 
 float sand=min(A.r,min(A.g,A.b));A-=sand;float sh=mix(1.,3.,k1);vec4 w=vec4(A,sand);w=clamp((w-.5)*sh+.5,0.,1.);
 float hh=vWPos.y,slope=1.-vWN.y;float forest=(1.-inC);
 w*=1.-forest*vec4(.0,.0,1.,1.);float alley=clamp(1.-w.r-w.g-w.b-w.a-forest,0.,1.);
 float ds=length(vWPos-cameraPosition);float nearK=1.-smoothstep(25.,90.,ds);
 vec3 big=texture2D(uDet,p*.013).rgb,mid=texture2D(uDet,p*.11).rgb;float blot=(big.g-.5)*.9+(mid.g-.5)*.5;
 vec3 as=tc(tAs,p*.25)*.92*(1.+blot*.55);
 vec3 pv=tc(tPv,p/2.4)*(1.+blot*.5);vec3 pl=tc(tPl,p/4.8)*(1.+blot*.4);
 float plz=smoothstep(.45,.6,vnoise(p*.008+7.));pv=mix(pv,pl,step(.5,plz)*.0);
 vec3 gr=mix(tc(tGr,p*.21),tc(tGr,p*.057+.3),.4);float gl=dot(gr,vec3(.35,.5,.15));gr=mix(gr*uGr.rgb,vec3(gl)*uGr.rgb*1.5,uGr.a)*(1.+blot*.9);
 vec3 so=tc(tSo,p*.2);vec3 sd=vec3(.46,.395,.305)*(.80+.24*vnoise(p*.045)+.16*vnoise(p*.21+9.))*(.90+.20*vnoise(p*1.3))*(.72+.9*so.g/.16*.33);
 vec3 al=mix(as*1.35,pv*.78,smoothstep(.45,.55,vnoise(p*.02)))*(1.+blot*.35);
 float lf=vnoise(p*1.7)*.5+vnoise(p*5.3)*.5;vec3 fo=mix(so*.35,uFor*(.45+.8*mid.g)*(.7+.6*big.r),.6)*(.35+.55*lf)*mix(1.,.52,smoothstep(40.,160.,ds));
 vec3 c=as*w.r+pv*w.g+gr*w.b+sd*w.a+al*alley+fo*forest;c/=max(w.r+w.g+w.b+w.a+alley+forest,.001);
 float mk=clamp(B.r*mix(1.,1.5,k1),0.,1.)*w.r*(.72+.5*(mid.r-.3));mk*=.55+.45*smoothstep(.38,.55,texture2D(uDet,p*.33).g+.12);
 c=mix(c,vec3(.74,.74,.71),clamp(mk,0.,.95));
 c*=1.-w.r*.12*smoothstep(.55,.75,texture2D(uDet,p*.05+.4).g);
 vec3 n=nmx(texture2D(tAsN,p*.25))*(w.r+alley*.6)+nmx(texture2D(tPvN,p/2.4))*(w.g+alley*.4)+vec3(0.,0.,1.)*(w.b+w.a+forest);
 if(w.b+forest>.05){n.xy+=(gr.rg-gr.gb)*1.2*w.b;}
 gNt=normalize(mix(vec3(0.,0.,1.),n,nearK*.8+.1));
 gR=.88*w.r+.78*w.g+.98*(w.b+w.a+forest)+.86*alley;gR-=mk*.15;
 float pud=uWet*(w.r+w.g*.6+alley*.7)*smoothstep(.52,.60,texture2D(uDet,p*.045).g);gR=mix(gR,.05,pud);c*=1.-.45*pud;gNt=normalize(mix(gNt,vec3(0.,0.,1.),pud));
 gAO=1.-clamp(B.g*.95,0.,.62);gSnowK=1.-w.r*.55*(1.-smoothstep(.8,1.,uSnow));
 vec3 cg=mix(c,vec3(dot(c,vec3(.4,.5,.1))),.55*w.b);gEm+=cg*(vec3(1.,.70,.40)*B.b*3.2+vec3(1.,.80,.60)*B.g*1.7*(1.-forest)*(1.-w.b)+vec3(.55,.50,.52)*.085+(vec3(1.,.82,.68)*(.10+B.g*1.5)+.02*cos(6.28*(vnoise(p*.05)+vec3(0.,.33,.67))))*uGlow)*uNight;
 diffuseColor.rgb=c;}
`;
let groundMat,coarse;
function mkGroundMat(){groundMat=std('ground',{},{uniforms:gUni,fp:GF,f:GMAIN,r:'roughnessFactor=gR;',n:'{vec3 wn=normalize(vWN);vec3 t=normalize(cross(vec3(0.,0.,1.),wn)*-1.);vec3 bt=cross(wn,t);wn=normalize(t*gNt.x-bt*gNt.y*-1.+wn*gNt.z);normal=normalize((viewMatrix*vec4(wn,0.)).xyz);}'})}
const gN=(I,J)=>{const H=TG.h,n=TG.nx,l=H[J*n+Math.max(0,I-1)],r=H[J*n+Math.min(n-1,I+1)],d=H[Math.max(0,J-1)*n+I],u=H[Math.min(n-1,J+1)*n+I],a=(l-r)/(2*TG.s),b=(u-d)/(2*TG.s),q=1/Math.hypot(a,1,b);return[a*q,q,b*q]};
/* whole-city sheet, 62 m cells, with loaded tiles cut out; each loaded tile brings its own 15.5 m sheet */
function buildCoarse(){const st=4,n=(TG.nx-1)/st+1,p=[],N=[];for(let j=0;j<n;j++)for(let i=0;i<n;i++){const I=i*st,J=j*st;p.push(TG.x0+I*TG.s,TG.h[J*TG.nx+I],-(TG.y0+J*TG.s));N.push(...gN(I,J))}const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(N,3));g.setIndex(new THREE.BufferAttribute(new Uint32Array((n-1)*(n-1)*6),1));coarse=new THREE.Mesh(g,groundMat);coarse.frustumCulled=false;coarse.receiveShadow=true;scene.add(coarse);
 const f=new THREE.Mesh(g);f.frustumCulled=false;farScene.add(f);cutCoarse();
 /* bay and suburbs beyond the mapped square */const r=new THREE.RingGeometry(1,1,4);const o=[];const R0=[WB[0],WB[1],WB[2],WB[3]],E=15000;const quad=(x0,y0,x1,y1)=>{for(const[a,b]of[[x0,y0],[x1,y0],[x1,y1],[x0,y0],[x1,y1],[x0,y1]])o.push(a,1.5,-b)};quad(-E,R0[3],E,E);quad(-E,-E,E,R0[1]);quad(-E,R0[1],R0[0],R0[3]);quad(R0[2],R0[1],E,R0[3]);const og=new THREE.BufferGeometry();og.setAttribute('position',new THREE.Float32BufferAttribute(o,3));og.computeVertexNormals();const om=new THREE.Mesh(og,std('outer',{color:'#8b8f8e',roughness:1},{f:'{vec2 p=vWPos.xz;float a=hash2(floor(p/58.)),b=hash2(floor(p/17.)),n=vnoise(p*.0013);float far=smoothstep(3000.,9000.,length(vWPos-cameraPosition));diffuseColor.rgb*=mix(.5+.7*a*b+.25*b,.72,far)*(.85+.3*n);vec3 g=vec3(.12,.17,.09);diffuseColor.rgb=mix(diffuseColor.rgb,g,smoothstep(.62,.72,vnoise(p*.0021+9.))*.8);if(p.y>1500.&&p.x>-1200.+.35*(p.y-6500.)&&p.y>6400.)diffuseColor.rgb=vec3(.035,.06,.07);gEm+=step(.86,b)*vec3(1.,.8,.5)*uNight*.22*(1.-far*.4);}'}));om.receiveShadow=false;scene.add(om)}
function cutCoarse(){const n=(TG.nx-1)/4,ix=coarse.geometry.index,a=ix.array;let k=0;for(let j=0;j<n;j++)for(let i=0;i<n;i++){const t=TILES.get(tkey(i>>3,TNX-1-(j>>3)));if(t&&t.on)continue;const q=j*(n+1)+i;a[k++]=q;a[k++]=q+1;a[k++]=q+n+1;a[k++]=q+1;a[k++]=q+n+2;a[k++]=q+n+1}coarse.geometry.setDrawRange(0,k);ix.needsUpdate=true}
function tileTerrain(t){const n=32,I0=t.i*n,J0=(TNX-1-t.j)*n,p=[],N=[],ix=[];for(let j=0;j<=n;j++)for(let i=0;i<=n;i++){const I=I0+i,J=J0+j;p.push(TG.x0+I*TG.s,TG.h[J*TG.nx+I],-(TG.y0+J*TG.s));N.push(...gN(I,J))}for(let j=0;j<n;j++)for(let i=0;i<n;i++){const k=j*(n+1)+i;ix.push(k,k+1,k+n+1,k+1,k+n+2,k+n+1)}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(N,3));g.setIndex(ix);g.computeBoundingSphere();const m=new THREE.Mesh(g,groundMat);m.receiveShadow=true;m.matrixAutoUpdate=false;return m}
