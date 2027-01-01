'use strict';
/* ===== shared builders and surface shaders: facades, timber halls, instanced props ===== */
class Bin{constructor(){this.p=[];this.n=[];this.f=[];this.g=[]}
 v(x,y,z,nx,ny,nz,f0,f1,f2,f3,g0,g1,g2,g3){this.p.push(x,y,z);this.n.push(nx,ny,nz);this.f.push(f0,f1,f2,f3);this.g.push(g0,g1,g2,g3)}
 geo(){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(this.p,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(this.n,3));g.setAttribute('aF',new THREE.Float32BufferAttribute(this.f,4));g.setAttribute('aG',new THREE.Float32BufferAttribute(this.g,4));g.computeBoundingSphere();return g}}

/* wall: styles 0 curtain glass,1 stone punched,2 ribbon,3 brick,4 tiled shophouse,5 apartment,6 metal/concrete modern ; 20+ roofs/plain */
function wallQ(B,ax,az,bx,bz,y0a,y0b,y1,yref,st,fl,H,cf,seed,u0=0,L){const dx=bx-ax,dz=bz-az,l=Math.hypot(dx,dz);if(l<.05)return;const nx=-dz/l,nz=dx/l;L=L||l;
 const q=(x,y,z,u)=>B.v(x,y,z,nx,0,nz,u0+u,y-yref,L,seed,st,fl,H,cf);
 q(ax,y0a,az,0);q(bx,y0b,bz,l);q(bx,y1,bz,l);q(ax,y0a,az,0);q(bx,y1,bz,l);q(ax,y1,az,0)}
function boxQ(B,x,y,z,w,h,d,rot,st,seed,col=0){const c=Math.cos(rot),s=Math.sin(rot);const P=[[-w/2,-d/2],[w/2,-d/2],[w/2,d/2],[-w/2,d/2]].map(([a,b])=>[x+a*c-b*s,z-(a*s+b*c)]);
 for(let i=0;i<4;i++){const a=P[i],b=P[(i+1)%4];wallQ(B,a[0],a[1],b[0],b[1],y,y,y+h,y,st,1,h,col,seed)}
 const t=k=>B.v(P[k][0],y+h,P[k][1],0,1,0,P[k][0],P[k][1],0,seed,st,1,h,col);t(0);t(1);t(2);t(0);t(2);t(3)}
const FP=`
varying vec4 vF;flat varying vec4 vG;flat varying vec2 vS;uniform sampler2D tBr,tBrN;
float gRg=.85,gMt=0.;vec3 gWn=vec3(0.);
float fpu(float x,float w,float a,float b){w=max(w,1e-4);float x0=x-w*.5,x1=x+w*.5;float i0=floor(x0)*(b-a)+clamp(fract(x0)-a,0.,b-a),i1=floor(x1)*(b-a)+clamp(fract(x1)-a,0.,b-a);return clamp((i1-i0)/w,0.,1.);}
vec3 pal(float s,vec3 a,vec3 b,vec3 c,vec3 d){return s<.25?a:s<.5?b:s<.75?c:d;}
/* what stands against the walls of a shop: shelves of goods, a dining room, clothes rails, or an agency's notices */
vec3 fit(vec2 p,float r,vec3 wl){float k=fract(r*7.31);vec2 w=fwidth(p);float fd=1.-smoothstep(.05,.16,max(w.x,w.y));
 if(k<.46){float ry=p.y/.40,ro=floor(ry),f=fract(ry);float cw=.11+.09*hash1(ro*3.1+r*40.),q=p.x/cw+hash1(ro+r*9.)*7.,co=floor(q),x=fract(q);float a=hash2(vec2(floor(co/3.),ro)+r*91.),b=hash2(vec2(co,ro)+r*17.);vec3 g=(.42+.30*cos(6.28*(vec3(0.,.13,.30)+a*2.7)))*(.75+.35*b);float h=.48+.34*hash2(vec2(floor(co/3.),ro)*1.7+r*5.);float it=step(f,h)*step(.06,x)*step(x,.94)*step(.07,b);g*=1.-.35*step(.34*h,f)*step(f,.62*h)*step(.25,x)*step(x,.75);vec3 c=mix(vec3(.10,.10,.105),g,it);c=mix(c,vec3(.72,.71,.68),step(.94,f));c=mix(c,vec3(.55,.53,.50)*.55,step(p.y,.16));return mix(mix(vec3(.34,.33,.32),g,.35),c,fd)*step(p.y,2.15)+wl*step(2.15,p.y);}
 if(k<.70){vec3 c=p.y<.95?vec3(.26,.16,.09)*(.85+.3*step(.5,fract(p.x*3.))):wl*vec3(1.,.90,.74);vec2 q=vec2(fract(p.x/1.7)-.5,p.y-1.65);float fr=step(abs(q.x),.24)*step(abs(q.y),.30),inn_=step(abs(q.x),.20)*step(abs(q.y),.26);c=mix(c,vec3(.13,.09,.06),fr);c=mix(c,.45+.3*cos(6.28*(vec3(0.,.1,.25)+hash1(floor(p.x/1.7)+r*33.)*2.)),inn_);/* chair backs and tables */float t=fract(p.x/.9);c=mix(c,vec3(.09,.06,.045),step(p.y,.74)*step(.70,p.y)+step(p.y,.95)*step(.28,t)*step(t,.50)*step(.42,p.y));return c;}
 if(k<.86){float co=floor(p.x/.065),a=hash1(floor(co/4.)*1.7+r*51.),b=hash1(co+r*13.);vec3 g=mix(vec3(.20,.21,.24),vec3(.62,.56,.48),a)*(.7+.45*b);g=mix(g,vec3(.42,.16,.16),step(.86,a));float bt=.78+.16*hash1(floor(co/4.)+r*3.);float on=step(bt,p.y)*step(p.y,1.55);vec3 c=mix(wl,g,on*mix(.7,1.,fd));c=mix(c,vec3(.55),step(1.57,p.y)*step(p.y,1.60));float st_=step(1.85,p.y)*step(p.y,2.2)*step(.15,fract(p.x/.42));c=mix(c,.5+.22*cos(6.28*(vec3(.1,.2,.3)+hash1(floor(p.x/.42)+floor(p.y/.055)*3.+r)*2.)),st_);return c;}
 vec2 q=p/vec2(.34,.44),g_=fract(q);float on=step(.10,g_.x)*step(g_.x,.90)*step(.08,g_.y)*step(g_.y,.92)*step(1.,q.y)*step(q.y,5.);float a=hash2(floor(q)+r*7.);vec3 c=mix(wl,mix(vec3(.86,.85,.80),.55+.25*cos(6.28*(vec3(0.,.2,.4)+a*3.)),step(.6,g_.y)),on);return p.y<.80?vec3(.42,.38,.33):c;}
/* view ray into a box-shaped room behind the pane */
vec3 room(vec2 q,vec2 sz,float dp,vec3 V,float r,float shop){vec3 v=V;v.z=max(v.z,.05);vec2 ps=q*sz;
 float tx=((v.x>0.?sz.x:0.)-ps.x)/(abs(v.x)<1e-3?1e-3:v.x),ty=((v.y>0.?sz.y:0.)-ps.y)/(abs(v.y)<1e-3?1e-3:v.y),tz=dp/v.z;float t=min(tx,min(ty,tz));vec3 h=vec3(ps,0.)+v*t;vec3 c;
 if(t==tz){vec2 g=vec2(floor(h.x*2.1),floor(h.y*2.4));float k=hash2(g+r*91.);vec3 wl=mix(vec3(.62,.58,.52),vec3(.44,.47,.5),fract(r*7.));c=shop>.5?fit(h.xy,r,wl):h.y<sz.y*.42?mix(wl,(.34+.09*cos(6.28*(vec3(0.,.12,.28)+k*3.)))*(.6+.7*k),.35*step(.25,k)):wl;}
 else if(t==ty){c=v.y>0.?vec3(.82)*(1.+2.2*step(.72,fract(h.z*.55))*step(.3,fract(h.x*.6))):mix(vec3(.30,.24,.18),vec3(.4),fract(r*3.));}
 else{c=mix(vec3(.6,.57,.52),vec3(.5,.52,.55),fract(r*5.));if(shop>.5)c=fit(vec2(h.z,h.y),r+.37,c);}
 return c*mix(1.,.35,clamp(h.z/dp,0.,1.));}
`;
const FMAIN=`
{float st=floor(vG.x+.5),sd=vS.y;vec3 V=normalize(vWPos-cameraPosition),N=normalize(vWN);float ds=length(vWPos-cameraPosition);vec3 Tn=normalize(cross(vec3(0.,1.,0.),N)+vec3(1e-5,0.,0.));
 float u=vF.x,y=vF.y;vec3 dt=texture2D(uDet,vec2(u,y)*.07+sd*7.).rgb,dt2=texture2D(uDet,vec2(u*.9,y)*.32+sd*3.).rgb;
 gWn=N;vec3 c;float s1=hash1(sd*17.3),s2=hash1(sd*31.7+2.),s3=hash1(sd*53.1+4.);
 if(st>19.5){ /* roofs & simple parts */
  vec2 p=vWPos.xz;vec3 d=texture2D(uDet,p*.05+sd).rgb,d2=texture2D(uDet,p*.23).rgb;float b=(d.g-.5)*1.1+(d2.g-.5)*.6;
  if(vG.w>5.5){vec3 q=vG.w<6.5?vec3(.085,.09,.10):vG.w<7.5?vec3(.13,.085,.065):vec3(.12,.14,.15);float ro=fpu(vWPos.y*3.2,fwidth(vWPos.y)*3.2,0.,.14);c=q*(1.+b*.7)*(1.-.45*ro);gRg=.55;}
  else if(st<20.5){c=vG.w<.5?vec3(.27,.27,.26):vG.w<1.5?vec3(.085,.24,.15):vG.w<2.5?vec3(.27,.28,.29):vG.w<3.5?vec3(.33,.16,.11):vec3(.36,.355,.34);c*=1.+b*.8;gRg=vG.w>.5&&vG.w<1.5?.6:.9;
   float sm=smoothstep(.56,.7,d.r*.5+d2.b*.5);c*=1.-.3*sm;}
  else if(st<21.5){c=vG.w<.5?vec3(.62,.63,.62):vG.w<1.5?vec3(.75,.60,.10):vG.w<2.5?vec3(.10,.25,.45):vG.w<3.5?vec3(.42,.42,.41):vec3(.55,.52,.47);c*=1.+b*.35;gRg=.6;if(abs(N.y)<.5){float lv=fract(y*7.);c*=vG.w<.5?.62+.38*smoothstep(.1,.5,lv):1.;}}
  else{c=vec3(.42,.41,.39)*(1.+b*.4);}
  gAO=.9;diffuseColor.rgb=c;
 }else{
 float H=vG.z,fl=max(vG.y,1.),par=st<.5?.4:1.0;float hw=max(H-par,2.);float fh=hw/fl;
 float bw=st<.5?1.5:st<1.5?3.1:st<2.5?4.2:st<3.5?3.0:st<4.5?3.4:st<5.5?5.6:st>6.5?3.2:2.4;bw=st>8.5?3.4:st>7.5?3.2:bw*(.85+.4*s1);float nb=max(1.,floor(vS.x/bw+.5));float bay=vS.x/nb;
 vec2 p=vec2(u/bay,y/fh);vec2 w=fwidth(p);vec2 id=floor(p),q=fract(p);float far=smoothstep(.35,1.1,max(w.x,w.y));
 float top=smoothstep(hw-.02,hw+.02,y);float gf=vG.w>.5&&st>.5&&st<7.5?1.:0.;float g0=min(fh*1.05,4.2);if(st<.5&&vG.w>.5){gf=1.;g0=min(fh*1.2,5.);}
 float shopM=gf*(1.-smoothstep(g0-.02,g0+.02,y))*step(-.6,y);
 vec4 wr; /* window l,r,b,t in cell units */ vec3 wc;float rough=.85;vec3 frame=vec3(.10,.105,.11);vec3 gt=vec3(.05,.065,.075);float gMe=.0;
 if(st<.5){wr=vec4(.02,.98,.20,.985);wc=pal(s2,vec3(.10,.13,.155),vec3(.16,.17,.175),vec3(.07,.10,.11),vec3(.20,.22,.23));rough=.22;gMe=.55;gt=pal(s3,vec3(.10,.17,.21),vec3(.09,.16,.155),vec3(.15,.17,.185),vec3(.055,.10,.16));frame=s1<.5?vec3(.30,.31,.32):vec3(.07);}
 else if(st<1.5){wr=vec4(.17,.83,.26,.86);wc=pal(s2,vec3(.52,.48,.42),vec3(.40,.385,.37),vec3(.58,.55,.50),vec3(.44,.36,.30));rough=.55;}
 else if(st<2.5){wr=vec4(.012,.988,.32,.86);wc=pal(s2,vec3(.60,.59,.56),vec3(.46,.45,.43),vec3(.50,.40,.31),vec3(.66,.65,.62));rough=.7;}
 else if(st<3.5){wr=vec4(.26,.76,.34,.84);wc=vec3(.34,.17,.12);rough=.92;}
 else if(st<4.5){wr=vec4(.07,.93,.27,.84);wc=pal(s2,vec3(.64,.62,.57),vec3(.55,.55,.54),vec3(.70,.69,.66),vec3(.44,.37,.31));rough=.6;}
 else if(st<5.5){wr=vec4(.06,.94,.38,.93);wc=pal(s2,vec3(.72,.71,.68),vec3(.52,.44,.37),vec3(.62,.62,.62),vec3(.70,.65,.56));rough=.88;}
 else if(st>8.5){wr=vec4(.30,.70,.20,.86);wc=vec3(.40,.285,.20);rough=.8;frame=vec3(.12,.10,.08);}
 else if(st>7.5){wr=vec4(.19,.81,.33,.77);wc=vec3(.74,.70,.665);rough=.5;frame=vec3(.16,.17,.18);gt=vec3(.045,.06,.075);}
 else if(st>6.5){float r_=hash2(id+sd*9.);wr=vec4(.28-.1*r_,.72+.12*r_,.34+.12*step(.7,r_),.80);if(r_<.34)wr=vec4(2.,3.,.3,.8);wc=pal(s2,vec3(.70,.68,.62),vec3(.56,.51,.43),vec3(.64,.65,.66),vec3(.43,.37,.31));rough=.9;frame=vec3(.62);}
 else{float r_=step(.5,hash2(id+sd*9.));wr=vec4(.10+.3*r_,.90,.10,.90);wc=pal(s2,vec3(.18,.18,.19),vec3(.50,.49,.47),vec3(.30,.25,.21),vec3(.62,.61,.60));rough=.6;}
 /* walls */
 vec3 wal=wc*.80*(1.+(dt.r-.5)*.25+(dt2.r-.5)*.22+(dt.g-.5)*.22);
 if(st>2.5&&st<3.5){vec3 bk=tc(tBr,vec2(u,y)/2.1);float bl=dot(bk,vec3(.33));vec3 tnt=pal(s2,vec3(1.,.82,.78),vec3(.78,.60,.55),vec3(1.05,1.,.92),vec3(.62,.55,.52));wal=mix(bk*tnt*.80,vec3(bl)*tnt*vec3(1.18,.92,.80)*.85,.55)*(1.+(dt.g-.5)*.35);
  vec3 bn=texture2D(tBrN,vec2(u,y)/2.1).xyz*2.-1.;gWn=normalize(N+(Tn*bn.x+vec3(0.,1.,0.)*bn.y)*.6*(1.-smoothstep(10.,45.,ds)));}
 else if(st>.5&&st<4.6){float px=st<1.5?1.2:st<2.5?bay*.5:.45,py=st<1.5?fh*.5:st<2.5?fh:.225;vec2 jp=vec2(u/px,y/py),jw=fwidth(jp);float jo=max(fpu(jp.x,jw.x+.02,0.,.014/px*.45),fpu(jp.y,jw.y+.02,0.,.014/py*.45));wal*=1.-jo*.5;wal*=1.+(hash2(floor(jp)+sd)-.5)*.10*(1.-smoothstep(.4,1.,jw.x));}
 if(st>8.5){vec2 bp=vec2(u*4.6+.5*mod(floor(y*14.),2.),y*14.),bw_=fwidth(bp);float j_=max(fpu(bp.x,bw_.x,0.,.06),fpu(bp.y,bw_.y,0.,.13));wal*=mix(.80+.4*hash2(floor(bp)),1.,smoothstep(.4,1.2,bw_.y));wal*=1.-j_*.35;float stn=max(1.-smoothstep(1.45,1.5+w.y,y),smoothstep(hw-1.0,hw-.96,y));vec3 sc_=vec3(.56,.53,.47)*(.9+.25*(dt.r-.5));float sj=max(fpu(y/.5,fwidth(y/.5),0.,.05),fpu(u/1.1+.5*mod(floor(y/.5),2.),fwidth(u/1.1),0.,.03));wal=mix(wal,sc_*(1.-.35*sj),stn);float sur=fpu(p.x,w.x,.25,.75)*fpu(p.y,w.y,.12,.91);wal=mix(wal,sc_*.92,sur*(1.-stn)*.85);}
 else if(st>7.5){float g3=mod(id.x,3.),f4=mod(id.y,6.);vec3 dk=vec3(.25,.25,.255);float pier=1.-fpu(p.x,w.x,.19,.81);float dv=step(g3,.5)*pier;float bandy=step(4.5,f4)*(1.-fpu(p.y,w.y,.33,.77));float cr_=step(1.5,g3)*fpu(p.y,w.y,.86,1.);wal=mix(wal,dk*(.9+.3*(dt.r-.5)),clamp(dv*.92+bandy*.9+cr_*.85,0.,1.));vec2 jp=vec2(u/1.6,y/(fh*.5)),jw=fwidth(jp);wal*=1.-.4*max(fpu(jp.x,jw.x+.02,0.,.012),fpu(jp.y,jw.y+.02,0.,.012));}
 float grime=smoothstep(.45,.85,dt.b)*.22+.16*exp(-max(y,0.)*.9)+.18*smoothstep(1.6,0.,hw-y)*dt.b;wal*=1.-grime*(st<.5?.2:1.);
 float W=fpu(p.x,w.x,wr.x,wr.y)*fpu(p.y,w.y,wr.z,wr.w)*(1.-top)*step(0.,y)*step(id.y,fl-.5);
 /* sills / slab edges */
 float slab=fpu(p.y,w.y,0.,.05);if(st>4.5&&st<5.5){float rl=fpu(p.y,w.y,.02,.36);wal=mix(wal,wal*mix(1.12,.96,step(.5,s3)),rl);wal=mix(wal,wal*.45,fpu(p.y,w.y,.36,.40)+fpu(p.y,w.y,.955,1.));frame=vec3(.75);W*=1.;}
 float edge=1.;{vec2 a=(q-wr.xz)*vec2(bay,fh),b=(wr.yw-q)*vec2(bay,fh);float dl=min(a.x,b.x);float ao=smoothstep(0.,.10,dl)*.35+.65;float tsh=smoothstep(0.,st<.5?.05:.34,b.y)*.62+.38;edge=mix(ao*tsh,.9,far);}
 /* mullions */
 float mu;if(st<.5)mu=max(fpu(p.x,w.x,0.,.05)+fpu(p.x,w.x,.96,1.),fpu(p.y,w.y,.19,.215)+fpu(p.y,w.y,.975,1.));
 else{float pn=st<2.5&&st>1.5?3.:2.;float px=(p.x-wr.x)/(wr.y-wr.x)*pn;float pw=w.x/(wr.y-wr.x)*pn;mu=fpu(px,pw,0.,.045)+fpu(px,pw,.955,1.);float vy=(q.y-wr.z)/(wr.w-wr.z);mu=max(mu,(1.-smoothstep(.03,.05+w.y,vy)+smoothstep(.95-w.y,.97,vy))*(1.-far)+far*.08);}
 mu=clamp(mu,0.,1.);
 vec2 cid=id+vec2(floor(sd*977.),floor(N.x*7.)*13.);float rA=hash2(cid),rB=hash2(cid+71.3);
 vec3 tv=vec3(dot(V,Tn),V.y,-dot(V,N));
 float dep=st<.5||st>.5&&st<2.5?7.:4.2;
 float lit=step(1.-mix(.30,.62,st>4.5&&st<5.5||st>2.5&&st<3.5?.75:hash2(vec2(id.y,sd*313.)))*uLit,rB);
 vec3 lc=st<2.5||st>7.5&&st<8.5?mix(vec3(1.,.93,.80),vec3(.86,.95,1.),step(.6,s1)):mix(vec3(1.,.72,.42),vec3(1.,.90,.74),step(.55,rA));
 vec3 inn=vec3(.06,.065,.07);
 if(ds<130.){vec3 rm=room(vec2(st<.5?q.x:(q.x),q.y),vec2(bay,fh),dep,tv,rA,0.);float cur=step(.55,rA)*(st>.5?1.:.35);float cw=.18+.55*fract(rA*13.);vec3 cu=mix(vec3(.62,.60,.55),vec3(.45,.48,.52),fract(rA*5.));float cv_=cur*(step(q.x,wr.x+cw*(wr.y-wr.x)*.55)+step(wr.y-cw*(wr.y-wr.x)*.55,q.x));
  float bld=st<2.5||st>7.5&&st<8.5?step(.35,rB)*step(1.-(.1+.6*fract(rB*9.))*(1.-wr.z),q.y+.08):0.;vec3 day=rm*.16;day=mix(day,cu*.30*(.8+.3*sin(q.x*90.)),clamp(cv_,0.,1.));day=mix(day,vec3(.36)*(.85+.15*sin(q.y*fh*150.)),clamp(bld,0.,1.));inn=mix(day,inn,smoothstep(70.,130.,ds));
  vec3 ngt=mix(rm*1.15,cu*.85,clamp(cv_+bld,0.,1.)*.8);gEm+=W*(1.-mu)*lit*lc*mix(ngt,vec3(.42),smoothstep(70.,130.,ds))*uNight*(.30+.50*fract(rA*7.7));}
 else gEm+=W*(1.-mu)*lc*mix(lit*(.4+1.1*fract(rA*7.7)),.36*uLit,far)*.32*uNight;
 vec3 gls=st<.5?gt:mix(gt,inn,.75);gls=mix(gls,inn+gt*.35,st<.5?.35:.0);
 c=mix(wal,mix(gls*mix(1.,edge,.8),frame,mu),W);
 gRg=mix(rough,mix(.045,.5,mu),W);gMt=mix(st<.5?.35:0.,gMe*(1.-mu),W);
 gAO=mix(.92,mix(1.,edge,.6),W);
 {vec2 wb=vec2(rA-.5,rB-.5)*.022+(vec2(vnoise(vec2(u*.35,y*.3)+sd*9.),vnoise(vec2(u*.3,y*.35)+sd*5.+40.))-.5)*(st<.5?.030:.02);float gk=W*(1.-mu)*(1.-far*.6);gWn=normalize(gWn+(Tn*wb.x+vec3(0.,1.,0.)*wb.y)*gk);}
 /* street level: shopfronts */
 if(shopM>.001){float sb=max(1.,floor(vS.x/4.3+.5)),sw=vS.x/sb;vec2 sp=vec2(u/sw,y/g0);vec2 sq=fract(sp),sf=fwidth(sp);float si=floor(sp.x);float sr=hash1(si*3.7+sd*71.),sr2=hash1(si*9.1+sd*23.+3.);
  float pier=1.-fpu(sp.x,sf.x,.05,.95);float kick=1.-smoothstep(.06,.075+sf.y,sq.y);float hd=smoothstep(.70,.705+sf.y,sq.y);float G=(1.-pier)*(1.-kick)*(1.-hd);
  float door=step(.60,sq.x)*step(sq.x,.86);float fr=max(fpu(sp.x*3.,sf.x*3.,0.,.03),0.);fr=max(fr,door*(smoothstep(.02,.0,abs(sq.x-.61))+smoothstep(.02,.0,abs(sq.x-.85))));
  vec3 rm=ds<110.?room(vec2(sq.x,sq.y/.72),vec2(sw,g0*.72),6.5,tv,sr,1.):vec3(.35);
  vec3 wm=mix(vec3(1.,.84,.62),vec3(.95,.98,1.),step(.5,sr2));float open=mix(1.,step(.18,sr),uNight);
  vec3 shw=st<.5?vec3(.25,.26,.27):mix(vec3(.16,.16,.165),wc*.8,step(.6,sr2));
  vec3 post=vec3(.5)+.45*cos(6.28*(vec3(0.,.35,.6)+sr*4.));float ps=step(sr2,.45)*step(.08,sq.x)*step(sq.x,.30)*step(.12,sq.y)*step(sq.y,.42);
  vec3 sc=mix(shw,rm*.30,G);{vec2 pq=vec2((sq.x-.08)/.22,(sq.y-.12)/.30);float hd_=step(.74,pq.y),ln=step(.5,fract(pq.y*13.))*step(pq.y,.30)*step(.1,pq.x)*step(pq.x,.55+.35*hash1(floor(pq.y*13.)+sr*9.)),ob=1.-smoothstep(.20,.24,length((pq-vec2(.5,.52))*vec2(1.,.8)));vec3 pc_=mix(vec3(.80,.78,.72),post,hd_);pc_=mix(pc_,post.zxy*.8,ob);pc_=mix(pc_,vec3(.12),ln);pc_=mix(pc_,vec3(.95),hd_*step(.2,pq.x)*step(pq.x,.8)*step(.82,pq.y)*step(pq.y,.92));sc=mix(sc,pc_*.55,ps*G*.92);}sc=mix(sc,vec3(.13),clamp(fr,0.,1.)*G);
  sc=mix(sc,vec3(.42,.43,.44)*(.7+.3*smoothstep(.2,.6,fract(y*9.))),(1.-open)*G);
  gEm+=shopM*G*open*(1.-clamp(fr,0.,1.)*.8)*rm*wm*(.16+uNight*.62)*(1.-ps*.5);
  c=mix(c,sc,shopM);gRg=mix(gRg,mix(.55,.06,G*open),shopM);gMt*=1.-shopM;gWn=normalize(mix(gWn,N,shopM));gAO=mix(gAO,mix(.9,.75+.25*smoothstep(.72,.5,sq.y),G),shopM);}
 if(st>2.5&&st<3.5)gWn=normalize(mix(gWn,N,W*.94));
 gAO*=mix(.62,1.,smoothstep(0.,3.5,y));
 /* warm spill from streetlights */
 gEm+=c*uNight*(vec3(1.,.70,.42)*.22*exp(-max(y,0.)*.13)+vec3(.55,.50,.55)*.045);
 diffuseColor.rgb=c;}
}
`;
let bldMat;
/* opens the shaft of a tower around the observation floor you are standing on */
const CUT={uCut:{value:new THREE.Vector4(0,0,0,0)}};
function initBldMat(){bldMat=std('bld',{},{uniforms:{uCut:CUT.uCut,tBr:{value:TX.brick},tBrN:{value:TX.brickN}},vp:'attribute vec4 aF;attribute vec4 aG;varying vec4 vF;flat varying vec4 vG;flat varying vec2 vS;',v:'vF=aF;vG=aG;vS=aF.zw;',fp:'uniform vec4 uCut;\n'+FP,f:'if(uCut.z>0.&&vWPos.y>uCut.w&&length(vWPos.xz-uCut.xy)<uCut.z)discard;\n'+FMAIN,r:'roughnessFactor=gRg;metalnessFactor=gMt;',n:'normal=normalize((viewMatrix*vec4(gWn,0.)).xyz);'})}
/* styles: 30 roof tile  31 hanok wall  32 palace wall  33 dressed stone  34 timber  35 ridge/plaster dark  36 soffit/dancheong  37 lime plaster  38 red column  39 plain grey(aG.w) */
let LOWD=false,tradMat;
function initTrad(){tradMat=std('trad',{side:THREE.DoubleSide},{uniforms:{tGi:{value:TX.giwa},tGiN:{value:TX.giwaN},tSt:{value:TX.stone},tStN:{value:TX.stoneN}},vp:'attribute vec4 aF;attribute vec4 aG;varying vec4 vF;flat varying vec4 vG;flat varying vec2 vS;',v:'vF=aF;vG=aG;vS=aF.zw;',
 fp:`varying vec4 vF;flat varying vec4 vG;flat varying vec2 vS;uniform sampler2D tGi,tGiN,tSt,tStN;float gRg=.85;vec3 gWn;
 float fpu(float x,float w,float a,float b){w=max(w,1e-4);float x0=x-w*.5,x1=x+w*.5;return clamp((floor(x1)*(b-a)+clamp(fract(x1)-a,0.,b-a)-floor(x0)*(b-a)-clamp(fract(x0)-a,0.,b-a))/w,0.,1.);}`,
 f:`{float st=floor(vG.x+.5);vec2 q=vF.xy;vec3 N=normalize(vWN);if(!gl_FrontFacing)N=-N;gWn=N;vec3 c;float sd=vS.y;float ds=length(vWPos-cameraPosition);
 vec3 dt=texture2D(uDet,q*.23+sd).rgb,db=texture2D(uDet,vWPos.xz*.05).rgb;vec2 fw=fwidth(q);
 if(st<30.5){vec2 t=q/1.2;c=tc(tGi,t)*(1.+(db.g-.5)*.9)*mix(1.,1.25,vG.w);c=mix(c,vec3(.09,.10,.07),smoothstep(.62,.8,db.r*.6+dt.g*.4)*.35);vec3 n=texture2D(tGiN,t).xyz*2.-1.;vec3 T=normalize(cross(N,vec3(0.,1.,0.))+1e-5);vec3 Bt=cross(T,N);float k=1.-smoothstep(25.,90.,ds);gWn=normalize(N+(T*n.x-Bt*n.y)*(.25+.75*k));gRg=.62;if(vG.w>1.5&&vG.w<2.5){float l=dot(c,vec3(.34));c=mix(vec3(.17,.33,.27),vec3(.26,.44,.36),dt.g)*(.45+l*4.);gRg=.7;}else if(vG.w>2.5)c*=vec3(1.05,.98,.92);}
 else if(st<31.5){float bay=2.3;vec2 p=vec2(q.x/bay,q.y);vec2 w=vec2(fw.x/bay,fw.y);float H=vG.z;float id=floor(p.x)+sd*77.;float r=hash1(floor(p.x)*3.1+floor(sd*911.));
  vec3 pl=vec3(.70,.665,.59)*(1.+(dt.g-.5)*.3),wd=vec3(.165,.085,.045)*(1.+(dt.b-.5)*.8);float lw=smoothstep(.95-w.y,.95+w.y,q.y);
  vec3 low=sd<.5?mix(vec3(.30,.29,.28),vec3(.46,.44,.41),step(.12,fract(q.y*4.5))*step(.05,fract(q.x*2.+floor(q.y*4.5)*.5))):pl*.92;
  c=mix(low,pl,lw);float win=step(r,.62);float a=fpu(p.x,w.x,.20,.80)*smoothstep(1.05-w.y,1.05+w.y,q.y)*(1.-smoothstep(H-.62-w.y,H-.62+w.y,q.y));float door=step(r,.2);a=mix(a,fpu(p.x,w.x,.16,.84)*step(.12,q.y)*(1.-smoothstep(H-.5-w.y,H-.5+w.y,q.y)),door);a*=win;
  float la=max(fpu(q.x*7.,fw.x*7.,0.,.17),fpu(q.y*4.,fw.y*4.,0.,.10));vec3 pn=mix(vec3(.60,.55,.44),wd*1.2,la);pn=mix(pn,wd*1.1,door*step(q.y,.75));gEm+=a*(1.-la)*step(.35,hash1(id*7.))*vec3(1.,.62,.30)*uNight*.75;
  c=mix(c,pn,a);float fr=fpu(p.x,w.x,0.,.055)+fpu(p.x,w.x,.945,1.)+smoothstep(H-.24-w.y,H-.24+w.y,q.y)+fpu(p.x,w.x,.16,.20)*win*step(1.,q.y)+fpu(p.x,w.x,.80,.84)*win*step(1.,q.y);c=mix(c,wd,clamp(fr,0.,1.));gAO=mix(.55,1.,smoothstep(H,H-1.4,q.y))*mix(.7,1.,smoothstep(0.,.8,q.y));gRg=.85;}
 else if(st<32.5){float bay=2.7,H=vG.z;vec2 p=vec2(q.x/bay,q.y);vec2 w=vec2(fw.x/bay,fw.y);vec3 rd=vec3(.50,.052,.018),wh=vec3(.70,.67,.60),gn=vec3(.05,.17,.10);float pick_=hash1(floor(p.x)*3.3+floor(sd*91.));
  float win=step(pick_,.45)*fpu(p.x,w.x,.18,.82)*smoothstep(H*.34-w.y,H*.34+w.y,q.y)*(1.-smoothstep(H*.78-w.y,H*.78+w.y,q.y));c=mix(wh,mix(vec3(.02,.03,.02),gn,fpu(q.x*8.,fw.x*8.,.0,.55)),win);gEm+=win*vec3(1.,.62,.30)*uNight*.30;
  float fr=max(max(fpu(p.x,w.x,0.,.075),fpu(p.x,w.x,.925,1.)),max(1.-smoothstep(.22-w.y,.22+w.y,q.y),max(fpu(q.y,w.y,H*.30,H*.34),smoothstep(H-.42-w.y,H-.42+w.y,q.y))));if(q.y>=1.)fr=max(fr,0.);c=mix(c,rd,clamp(fr,0.,1.));float gd=fpu(p.x,w.x,.46,.54)*smoothstep(H-.36,H-.34,q.y)*(1.-smoothstep(H-.12,H-.10,q.y));c=mix(c,vec3(.62,.42,.10),gd);
  gAO=mix(.55,1.,smoothstep(H,H-1.8,q.y))*mix(.75,1.,smoothstep(0.,1.,q.y));gRg=.55;c*=1.+(dt.g-.5)*.3;}
 else if(st<33.5){vec2 t=q/3.+sd;c=mix(tc(tSt,t),vec3(.33,.30,.26),.38)*1.12*(1.+(db.g-.5)*.5)*mix(vec3(1.),vec3(.80,.78,.75),dt.b*.6);vec3 n=texture2D(tStN,t).xyz*2.-1.;if(abs(N.y)<.6){vec3 T=normalize(cross(vec3(0.,1.,0.),N));gWn=normalize(N+(T*n.x+vec3(0.,1.,0.)*n.y)*.8*(1.-smoothstep(20.,80.,ds)));}gRg=.88;}
 else if(st<34.5){c=vec3(.17,.09,.05)*(1.+(dt.b-.5)*.9);gRg=.75;}
 else if(st<35.5){c=vec3(.115,.12,.125)*(1.+(dt.g-.5)*.5);float ln=fpu(q.y*9.,fw.y*9.,0.,.25);c=mix(c,vec3(.45,.44,.42),ln*.5*vG.w);gRg=.7;}
 else if(st<36.5){float r=fpu(q.x*3.2,fw.x*3.2,.0,.45);c=vG.w<.5?mix(vec3(.10,.055,.03),vec3(.26,.15,.085),r):mix(vec3(.62,.58,.50),mix(vec3(.50,.05,.018),vec3(.66,.46,.12),smoothstep(.88,.92,q.y)),r);gAO=.55;gRg=.8;}
 else if(st<37.5){c=vec3(.68,.65,.58)*(1.+(dt.g-.5)*.3);}
 else if(st<38.5){c=mix(vec3(.50,.052,.018),vec3(.20,.115,.065),vG.w)*(1.+(dt.b-.5)*.5);gRg=.5;gAO=.8;}
 else if(st<39.5){c=vec3(vG.w)*(1.+(dt.g-.5)*.35+(db.g-.5)*.3);gRg=.8;}
 else if(st<40.5){float sl=fpu(q.x/.62,fw.x/.62,0.,.36)*step(abs(q.y),1.15);float g1=hash2(floor(q*22.));c=mix(vec3(.17,.15,.13)*(.55+.9*g1),vec3(.26,.25,.24),sl);float rl=max(fpu(q.y+.5335,fw.y,-.0,.075)*step(abs(q.y+.5),.2),fpu(q.y-.5335+.075,fw.y,.0,.075)*step(abs(q.y-.5),.2));c=mix(c,vec3(.40,.36,.33),rl);gRg=mix(.95,.35,rl);}
 else if(st>46.5){/* arcade under the tracks: q.x along the line, q.y above ground */float H=vG.z,br=1.-vG.w,m=mix(12.,8.6,br),p=fract(q.x/m)-.5,x=p*m,hw=mix(4.4,3.05,br),sp=min(H*.34,2.5),ry=min(H-1.05-sp,hw*.72);float bk=mix(.72,1.12,hash2(floor(vec2(q.x*4.4+.5*mod(floor(q.y*13.),2.),q.y*13.))));float jn=max(fpu(q.y*13.,fw.y*13.,0.,.16),fpu(q.x*4.4+.5*mod(floor(q.y*13.),2.),fw.x*4.4,0.,.07));vec3 b=mix(vec3(.36,.135,.085)*bk*(.8+.5*db.g),vec3(.40,.36,.32),jn*.55);vec3 cn=vec3(.40,.395,.38)*(1.+(dt.g-.5)*.4+(db.g-.5)*.5);c=mix(cn,b,br);
  float e=q.y<sp?hw-abs(x):hw*sqrt(max(0.,1.-pow((q.y-sp)/max(ry,.1),2.)))-abs(x);float open=H>3.6?smoothstep(-fw.x,fw.x,e):0.;float ring=H>3.6?smoothstep(.62+fw.x,.62-fw.x,-e)*(1.-open)*step(sp*.02,q.y):0.;c=mix(c,mix(vec3(.46,.45,.42),vec3(.46,.42,.36)*(.8+.3*bk),br),ring*.75);float id=floor(q.x/m),r=hash1(id*7.3+floor(sd*911.));float px=abs(fract(x/1.5+.5)-.5)*1.5,pst=smoothstep(.10+fw.x,.10-fw.x,px);float hq=hash2(floor(vec2(x*2.2,q.y*3.))+id);vec3 tim=vec3(.13,.085,.055),inn=mix(vec3(.30,.20,.11),vec3(.42,.32,.2),hq)*smoothstep(.1,1.3,q.y);vec3 nor=r<.3?vec3(.34,.05,.04):r<.55?vec3(.05,.09,.2):vec3(.45,.4,.32);inn=mix(inn,nor*(.8+.2*cos(x*14.)),step(1.72,q.y)*step(q.y,2.3)*step(.05,abs(fract(x/.75)-.5)));vec3 shp=mix(vec3(.05,.048,.045),mix(inn,tim,max(pst,step(q.y,.35)+step(2.36,q.y))),br*step(r,.72)*step(q.y,2.7));c=mix(c,shp*mix(.55,1.,smoothstep(0.,.7,e)),open);gEm+=open*br*step(r,.72)*(shp+.06)*vec3(1.,.74,.42)*(uNight*.9+.05)*step(q.y,2.9);c=mix(c,vec3(.50,.47,.42),smoothstep(H-.42,H-.38,q.y)*.8);gRg=.88;gAO=mix(1.,.7,open);}
 else{float k=vG.w;c=k<.5?vec3(.52,.055,.018):k<1.5?vec3(.62,.42,.11):k<2.5?vec3(.040,.030,.025):k<3.5?vec3(.05,.17,.10):k<4.5?vec3(.66,.64,.58):k<5.5?vec3(.31,.105,.065):k<6.5?vec3(.52,.49,.43):vec3(.10,.13,.16);c*=1.+(dt.g-.5)*.35+(db.g-.5)*.2;gRg=k>.5&&k<1.5?.35:.6;}
 diffuseColor.rgb=c;gEm+=c*vec3(1.,.62,.32)*uNight*vG.y*.42;}`,
 r:'roughnessFactor=gRg;',n:'normal=normalize((viewMatrix*vec4(gWn,0.)).xyz);'})}
/* local frame helper */
class Fr{constructor(x,y,z,rot){this.x=x;this.y=y;this.z=z;this.c=Math.cos(rot);this.s=Math.sin(rot);this.r=rot} // a along long axis, b across (left), data-CCW
 pt(a,b,h){return[this.x+a*this.c-b*this.s,this.y+h,this.z-(a*this.s+b*this.c)]}
 dir(a,b,h){return[a*this.c-b*this.s,h,-(a*this.s+b*this.c)]}}
function tri3(B,A,D,E,ua,ud,ue,st,sd,lit=0,H=1,w=0){const ux=D[0]-A[0],uy=D[1]-A[1],uz=D[2]-A[2],vx=E[0]-A[0],vy=E[1]-A[1],vz=E[2]-A[2];let nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx;const l=Math.hypot(nx,ny,nz)||1;nx/=l;ny/=l;nz/=l;[[A,ua],[D,ud],[E,ue]].forEach(([p,u])=>B.v(p[0],p[1],p[2],nx,ny,nz,u[0],u[1],0,sd,st,lit,H,w))}
function quad3(B,a,b,c,d,ua,ub,uc,ud,st,sd,lit,H,w){tri3(B,a,b,c,ua,ub,uc,st,sd,lit,H,w);tri3(B,a,c,d,ua,uc,ud,st,sd,lit,H,w)}
/* smooth grid surface */
function gridS(B,nu,nv,f,uvf,st,sd,lit=0,H=1,w=0){const P=[],N=[];for(let j=0;j<=nv;j++)for(let i=0;i<=nu;i++)P.push(f(i/nu,j/nv));const at=(i,j)=>P[j*(nu+1)+i];
 for(let j=0;j<=nv;j++)for(let i=0;i<=nu;i++){const a=at(Math.min(nu,i+1),j),b=at(Math.max(0,i-1),j),c=at(i,Math.min(nv,j+1)),d=at(i,Math.max(0,j-1));const ux=a[0]-b[0],uy=a[1]-b[1],uz=a[2]-b[2],vx=c[0]-d[0],vy=c[1]-d[1],vz=c[2]-d[2];let nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx;const l=Math.hypot(nx,ny,nz);N.push(l>1e-7?[nx/l,ny/l,nz/l]:(j?N[N.length-nu-1]:[0,1,0]))}
 const e=(i,j)=>{const k=j*(nu+1)+i,p=P[k],n=N[k],u=uvf(i/nu,j/nv);B.v(p[0],p[1],p[2],n[0],n[1],n[2],u[0],u[1],0,sd,st,lit,H,w)};
 for(let j=0;j<nv;j++)for(let i=0;i<nu;i++){e(i,j);e(i+1,j);e(i+1,j+1);e(i,j);e(i+1,j+1);e(i,j+1)}}
function boxF(B,F,a0,a1,b0,b1,h0,h1_,st,sd,lit=0,w=0,top=true){const H=h1_-h0,p=F.pt.bind(F);const f=(A,D,l)=>quad3(B,p(...A,h0),p(...D,h0),p(...D,h1_),p(...A,h1_),[0,0],[l,0],[l,H],[0,H],st,sd,lit,H,w);
 f([a0,b0],[a1,b0],a1-a0);f([a1,b0],[a1,b1],b1-b0);f([a1,b1],[a0,b1],a1-a0);f([a0,b1],[a0,b0],b1-b0);if(top)quad3(B,p(a0,b0,h1_),p(a1,b0,h1_),p(a1,b1,h1_),p(a0,b1,h1_),[a0,b0],[a1,b0],[a1,b1],[a0,b1],st,sd,lit,H,w)}
function cylF(B,F,a,b,r,h0,h1_,st,sd,w=0,n=8,lit=0,r1=r){const p=F.pt.bind(F);for(let i=0;i<n;i++){const t0=i/n*2*PI,t1=(i+1)/n*2*PI;const q=(t,R,h)=>p(a+Math.cos(t)*R,b+Math.sin(t)*R,h),nn=t=>F.dir(Math.cos(t),Math.sin(t),0);const V=[[t0,r,h0],[t1,r,h0],[t1,r1,h1_],[t0,r,h0],[t1,r1,h1_],[t0,r1,h1_]];V.forEach(([t,R,h])=>{const c=q(t,R,h),m=nn(t);B.v(c[0],c[1],c[2],m[0],m[1],m[2],t*r,h,0,sd,st,lit,h1_-h0,w)})}}
/* hip-and-gable giwa roof. hw/hd = half plan at the eaves, rise = eave→ridge, kind 'paljak' | 'matbae' | 'ujin' */
function giwa(B,F,h,hw,hd,rise,o={}){const sd=o.sd||.3,lit=o.lit||0,lift=(o.lift??hd*.13)*.36,det=o.det??1,kind=o.kind||'paljak',pal=o.pal?1:0;const gv=kind==='paljak'?(o.gv??.52):kind==='ujin'?1:0;
 const nu=LOWD?4:det?12:6,nv=LOWD?2:det?7:3;const prof=v=>rise*(.74*v+.26*v*v);                                   // concave slope
 const rl=kind==='matbae'?hw:kind==='ujin'?Math.max(.3,hw-hd):hw-hd*gv*.92;                           // half ridge/gable length
 const edge=v=>kind==='matbae'?hw:v<gv?hw-hd*v*.92*(kind==='ujin'?(hw-rl)/(hd*.92):1):rl;
 const lf=(t,v)=>lift*Math.pow(Math.abs(t),4.)*Math.pow(1-v,1.5)+(kind==='matbae'?lift*.35*Math.pow(Math.abs(t),3)*v:rise*.012*Math.pow(Math.abs(t),3)*(v>=gv?1:0));
 const vs=[];for(let j=0;j<=nv;j++)vs.push(j/nv);const slopeL=Math.hypot(hd,rise);
 const flare=(t,v)=>1+.008*Math.pow(Math.abs(t),3)*(1-v);
 for(const s of[1,-1]){ // front/back
  const seg=(v0,v1,n)=>gridS(B,nu,n,(u,k)=>{const v=lerp(v0,v1,k),t=(u*2-1),e=v0>=gv&&kind!=='matbae'?(v0===gv?rl:edge(v)):edge(v);return F.pt(s*t*e*(kind==='matbae'?1:flare(t,v)),-s*hd*(1-v)*flare(t,v),h+prof(v)+lf(t,v))},(u,k)=>{const v=lerp(v0,v1,k),e=v0>=gv?rl:edge(v);return[(u*2-1)*e,v*slopeL]},30,sd,lit,1,o.new?1:0);
  if(gv>0&&gv<1){seg(0,gv,Math.max(2,Math.round(nv*gv)));seg(gv,1,Math.max(2,nv-Math.round(nv*gv)))}else seg(0,1,nv);
  if(LOWD){if(kind!=='matbae'){const v1=gv;gridS(B,2,1,(u,k)=>{const v=v1*k,t=u*2-1,e=edge(v);return F.pt(s*e,s*t*hd*(1-v),h+prof(v)+lf(t,v))},(u,k)=>[(u*2-1)*hd*(1-v1*k),k*v1*slopeL],30,sd,lit,1,o.new?1:0);if(gv<1){const b=hd*(1-gv);tri3(B,F.pt(s*rl,s*-b,h+prof(gv)),F.pt(s*rl,s*b,h+prof(gv)),F.pt(s*rl,0,h+rise),[0,0],[2*b,0],[b,rise],pal?34:37,sd,lit)}}continue}/* soffit */const sof=o.sof??Math.min(1.6,hd*.42);gridS(B,nu,1,(u,k)=>{const t=u*2-1,b=hd-sof*k;return F.pt(s*t*(hw-sof*k*(kind==='matbae'?.3:1))*flare(t,k*.2),-s*b*flare(t,k*.2),h-.16+lf(t,k*.25)+k*sof*.12)},(u,k)=>[(u*2-1)*hw,k],36,sd,lit*.5,1,pal);
  /* eave edge */gridS(B,nu,1,(u,k)=>{const t=u*2-1;return F.pt(s*t*hw*flare(t,0),-s*hd*flare(t,0),h-.17+k*.18+lf(t,0))},(u,k)=>[(u*2-1)*hw,k*.2],35,sd,lit,1,0);
  /* gable ends */
  if(kind!=='matbae'){const v1=gv;gridS(B,Math.max(4,Math.round(nu*.6)),Math.max(2,Math.round(nv*v1)),(u,k)=>{const v=v1*k,t=u*2-1;const e=edge(v);return F.pt(s*e*flare(t,v),s*t*hd*(1-v)*flare(t,v),h+prof(v)+lf(t,v))},(u,k)=>[(u*2-1)*hd*(1-v1*k),k*v1*slopeL],30,sd,lit,1,o.new?1:0);
   const sof2=o.sof??Math.min(1.6,hd*.42);gridS(B,6,1,(u,k)=>{const t=u*2-1;return F.pt(s*(hw-sof2*k)*flare(t,k*.2),s*t*(hd-sof2*k)*flare(t,k*.2),h-.16+lf(t,k*.25)+k*sof2*.12)},(u,k)=>[(u*2-1)*hd,k],36,sd,lit*.5,1,pal);
   gridS(B,6,1,(u,k)=>{const t=u*2-1;return F.pt(s*hw*flare(t,0),s*t*hd*flare(t,0),h-.17+k*.18+lf(t,0))},(u,k)=>[(u*2-1)*hd,k*.2],35,sd,lit,1,0);
   if(gv<1){const x=rl-.28*Math.min(1,hd/3);const b=hd*(1-gv),a0=F.pt(s*x,s*-b,h+prof(gv)),a1=F.pt(s*x,s*b,h+prof(gv)),a2=F.pt(s*x,0,h+rise-.1);tri3(B,a0,a1,a2,[0,0],[2*b,0],[b,rise],pal?34:37,sd,lit)}}
  else{const x=hw-.35;const a0=F.pt(s*x,s*-hd*.86,h-.05),a1=F.pt(s*x,s*hd*.86,h-.05),a2=F.pt(s*x,0,h+rise-.15);tri3(B,a0,a1,a2,[0,0],[2*hd,0],[hd,rise],37,sd,lit)}
 }
 if(LOWD)return h+rise;
 /* ridges */const rw=o.rw||Math.min(.34,.16+hd*.03),rh=o.rh||Math.min(.95,.26+hd*.055);
 const strip=(pf,n,w,hh,cap)=>{let prev=null;for(let i=0;i<=n;i++){const q=pf(i/n);if(prev){const dx=q[0]-prev[0],dy=q[1]-prev[1],l=Math.hypot(dx,dy)||1,nx=-dy/l*w/2,ny=dx/l*w/2;const a=[prev[0]+nx,prev[1]+ny],b=[q[0]+nx,q[1]+ny],c=[q[0]-nx,q[1]-ny],d=[prev[0]-nx,prev[1]-ny];const P=(p,h_)=>F.pt(p[0],p[1],h_);const L=l;
    quad3(B,P(d,prev[2]-.1),P(c,q[2]-.1),P(c,q[2]+hh),P(d,prev[2]+hh),[0,0],[L,0],[L,hh],[0,hh],35,sd,lit,1,1);quad3(B,P(b,q[2]-.1),P(a,prev[2]-.1),P(a,prev[2]+hh),P(b,q[2]+hh),[0,0],[L,0],[L,hh],[0,hh],35,sd,lit,1,1);quad3(B,P(d,prev[2]+hh),P(c,q[2]+hh),P(b,q[2]+hh),P(a,prev[2]+hh),[0,0],[L,0],[L,w],[0,w],35,sd,lit,1,0);
    if(i===n){quad3(B,P(c,q[2]-.1),P(b,q[2]-.1),P(b,q[2]+hh*1.25),P(c,q[2]+hh*1.25),[0,0],[w,0],[w,hh],[0,hh],35,sd,lit,1,0)}}prev=q}};
 const rr=kind==='ujin'?rl:rl;const rh_=t=>h+rise+rise*.012*Math.pow(Math.abs(t),3);
 strip(k=>{const t=k*2-1;return[t*rr,0,rh_(t)]},det?8:3,rw,rh);strip(k=>{const t=1-k*2;return[t*rr,0,rh_(t)]},1,.01,.01);
 for(const s of[1,-1])for(const q of[1,-1]){if(gv<1)strip(k=>{const v=lerp(1,kind==='matbae'?0:gv,k);return[s*(rl-rw*.5),q*hd*(1-v),h+prof(v)+lf(1,v)]},det?4:2,rw*.8,rh*.62);
  if(gv>0)strip(k=>{const v=lerp(gv,0,k);return[s*edge(v)*flare(1,v),q*hd*(1-v)*flare(1,v),h+prof(v)+lf(1,v)]},det?5:2,rw*.72,rh*.5)}
 return h+rise}
/* one timber hall on a stone base */
function hallT(B,F,L,D,o={}){const base=o.base??.45,wh=o.wh||3,sd=o.sd||.5,ov=o.ov||1.3,lit=o.lit||0,pal=o.pal;const h0=base;
 boxF(B,F,-L/2-(o.bo??.6),L/2+(o.bo??.6),-D/2-(o.bo??.6),D/2+(o.bo??.6),-1.2,base,33,sd,lit*.6);
 const top=h0+wh;const st=pal?32:31;
 if(!o.open){const p=F.pt.bind(F);const f=(A,E,l)=>quad3(B,p(...A,h0),p(...E,h0),p(...E,top),p(...A,top),[0,0],[l,0],[l,wh],[0,wh],st,sd,lit*.7,wh,0);const i=pal?.55:0;const a=L/2-i,b=D/2-i;f([-a,-b],[a,-b],2*a);f([a,-b],[a,b],2*b);f([a,b],[-a,b],2*a);f([-a,b],[-a,-b],2*b)}
 if(!LOWD&&(pal||o.open)){const bay=o.bay||3.1,nx=Math.max(1,Math.round((L-.6)/bay)),nz=Math.max(1,Math.round((D-.6)/bay));const r=o.cr||.21;for(let i=0;i<=nx;i++)for(const s of[-1,1])cylF(B,F,-L/2+.3+(L-.6)*i/nx,s*(D/2-.3),r,h0,top,38,sd,0,o.det===0?5:8,lit);for(let i=1;i<nz;i++)for(const s of[-1,1])cylF(B,F,s*(L/2-.3),-D/2+.3+(D-.6)*i/nz,r,h0,top,38,sd,0,o.det===0?5:8,lit);
  if(o.open)for(const s of[-1,1]){boxF(B,F,-L/2+.2,L/2-.2,s*(D/2-.3)-.12,s*(D/2-.3)+.12,top-.55,top,32,sd,lit)}
  /* bracket blocks under the eaves */
  if(o.brk){const n=Math.round(L/o.brk),m=Math.round(D/o.brk);const bl=(a,b)=>{for(let k=0;k<3;k++){const w=.16+.13*k;boxF(B,F,a-w,a+w,b-w,b+w,top-.02+k*.2,top+.17+k*.2,36,sd,lit,1)}};for(let i=0;i<=n;i++)for(const s of[-1,1])bl(-L/2+L*i/n,s*(D/2-.1));for(let i=1;i<m;i++)for(const s of[-1,1])bl(s*(L/2-.1),-D/2+D*i/m)}}
 const eh=top+(o.brk?.5:.05);const hw=L/2+ov,hd=D/2+ov;const rise=o.rise||hd*.66;
 if(o.two){const u=o.uw||.68,ud=o.ud||.62,uh=o.uh||wh*.5;const hd1=hd,r1=(hd-D/2*ud)*.62+.2;
  /* skirt roof: a hipped roof cut by the upper storey */
  giwa(B,F,eh,hw,hd,hd*.62,{sd,lit,kind:'ujin',lift:o.lift||hd*.10,pal:1,sof:Math.min(1.9,ov)});
  const uy=eh+r1*.55;const G=new Fr(F.x,F.y,F.z,F.r);const a=L/2*u,b=D/2*ud;const p=G.pt.bind(G);const t2=eh+hd*.62*.62+uh;const f=(A,E,l)=>quad3(B,p(...A,uy),p(...E,uy),p(...E,t2),p(...A,t2),[0,0],[l,0],[l,t2-uy],[0,t2-uy],32,sd,lit*.8,t2-uy,0);f([-a,-b],[a,-b],2*a);f([a,-b],[a,b],2*b);f([a,b],[-a,b],2*a);f([-a,b],[-a,-b],2*b);
  if(o.brk&&!LOWD){const n=Math.round(2*a/o.brk);const bl=(x,y)=>{for(let k=0;k<3;k++){const w=.15+.12*k;boxF(B,F,x-w,x+w,y-w,y+w,t2-.02+k*.19,t2+.16+k*.19,36,sd,lit,1)}};for(let i=0;i<=n;i++)for(const s of[-1,1])bl(-a+2*a*i/n,s*(b-.08))}
  return giwa(B,F,t2+(o.brk?.45:.05),a+ov*.98,b+ov*.98,(b+ov)*.74,{sd,lit,kind:o.kind||'paljak',lift:(o.lift||hd*.10)*.95,pal:1,sof:Math.min(1.9,ov)})}
 return giwa(B,F,eh,hw,hd,rise,{sd,lit,kind:o.kind,lift:o.lift,pal:pal?1:0,det:o.det,sof:ov,new:o.new,gv:o.gv})}
function rects(P){const n=P.length/2;let best=null;for(let i=0;i<n;i++){const j=(i+1)%n,dx=P[2*j]-P[2*i],dy=-(P[2*j+1]-P[2*i+1]),l=Math.hypot(dx,dy);if(l<1)continue;const c=dx/l,s=dy/l;let a0=1e9,a1=-1e9,b0=1e9,b1=-1e9;for(let k=0;k<n;k++){const x=P[2*k],y=-P[2*k+1],a=x*c+y*s,b=-x*s+y*c;a0=Math.min(a0,a);a1=Math.max(a1,a);b0=Math.min(b0,b);b1=Math.max(b1,b)}const A=(a1-a0)*(b1-b0);if(!best||A<best.A)best={A,c,s,a0,a1,b0,b1}}
 if(!best)return null;const{c,s}=best;const Q=[];for(let k=0;k<n;k++){const x=P[2*k],y=-P[2*k+1];Q.push([x*c+y*s,-x*s+y*c])}
 const ins=(a,b)=>{let r=false;for(let i=0,j=n-1;i<n;j=i++){const p=Q[i],q=Q[j];if((p[1]>b)!==(q[1]>b)&&a<(q[0]-p[0])*(b-p[1])/(q[1]-p[1])+p[0])r=!r}return r};
 let area=0;for(let i=0;i<n;i++){const p=Q[i],q=Q[(i+1)%n];area+=p[0]*q[1]-q[0]*p[1]}area=Math.abs(area)/2;
 const out=[];if(area/best.A>.80||n<=4)out.push([best.a0,best.a1,best.b0,best.b1]);else{
  const N=Math.min(26,Math.ceil((best.a1-best.a0)/.9)),K=Math.min(26,Math.ceil((best.b1-best.b0)/.9)),da=(best.a1-best.a0)/N,db=(best.b1-best.b0)/K;const G=[];for(let j=0;j<K;j++){G.push([]);for(let i=0;i<N;i++)G[j].push(ins(best.a0+(i+.5)*da,best.b0+(j+.5)*db)?1:0)}
  for(let it=0;it<5;it++){let b=null;for(let j0=0;j0<K;j0++){const ok=new Array(N).fill(true);for(let j1=j0;j1<K;j1++){for(let i=0;i<N;i++)if(!G[j1][i])ok[i]=false;let i=0;while(i<N){if(!ok[i]){i++;continue}let e=i;while(e<N&&ok[e])e++;let fresh=0;for(let y=j0;y<=j1;y++)for(let x=i;x<e;x++)if(G[y][x]===1)fresh++;const w=(e-i)*da,h=(j1-j0+1)*db;const sc=fresh*da*db*(Math.min(w,h)>2.2?1:.3);if(!b||sc>b.sc)b={sc,i0:i,i1:e,j0,j1:j1+1};i=e}}}
   if(!b||b.sc<4)break;for(let y=b.j0;y<b.j1;y++)for(let x=b.i0;x<b.i1;x++)G[y][x]=2;out.push([best.a0+b.i0*da,best.a0+b.i1*da,best.b0+b.j0*db,best.b0+b.j1*db])}}
 const rot=Math.atan2(s,c);return out.map(([a0,a1,b0,b1])=>{let L=a1-a0,D=b1-b0,ca=(a0+a1)/2,cb=(b0+b1)/2,r=rot;if(D>L){[L,D]=[D,L];r+=PI/2}const x=ca*c-cb*s,y=ca*s+cb*c;return{x,z:-y,L,D,r}})}
/* street furniture : instanced prop system, shown near the viewer */
const PROPS=[];
function propMesh(parts){ // parts: [geo, color/part id, y..] merged with vertex attr aG.x=part
 const p=[],n=[],g=[];parts.forEach(([geo,col,em=0,ro=.6,me=0])=>{const q=geo.index?geo.toNonIndexed():geo;const c=C(col);p.push(...q.attributes.position.array);n.push(...q.attributes.normal.array);for(let i=0;i<q.attributes.position.count;i++)g.push(c.r,c.g,c.b,em+ro*.001+(me?.5e-3*0:0))});
 const G=new THREE.BufferGeometry();G.setAttribute('position',new THREE.Float32BufferAttribute(p,3));G.setAttribute('normal',new THREE.Float32BufferAttribute(n,3));G.setAttribute('aC',new THREE.Float32BufferAttribute(g,4));return G}
const bxg=(w,h,d,x=0,y=0,z=0,ry=0,rz=0)=>{const g=new THREE.BoxGeometry(w,h,d);if(rz)g.rotateZ(rz);if(ry)g.rotateY(ry);g.translate(x,y,z);return g},cyg=(a,b,h,x=0,y=0,z=0,s=10,rx=0,rz=0)=>{const g=new THREE.CylinderGeometry(a,b,h,s);if(rx)g.rotateX(rx);if(rz)g.rotateZ(rz);g.translate(x,y,z);return g};
let propMat;const pMat=()=>propMat||(propMat=mkPMat('prop')),mkPMat=key=>(std(key,{side:THREE.DoubleSide},{vp:'attribute vec4 aC;varying vec4 vC;',v:'vC=aC;',fp:'varying vec4 vC;',f:'{float d=texture2D(uDet,vWPos.xz*.3+vWPos.y*.21).g;diffuseColor.rgb=vC.rgb*(.8+.4*d);float e=floor(vC.a+.01);gEm+=e>1.5?vC.rgb*3.:e>.5?vec3(1.,.74,.42)*uNight*4.5:vC.rgb*vec3(1.,.7,.4)*uNight*.10;}',r:'roughnessFactor=clamp(fract(vC.a+.0001)*1000.,.25,.95);'}));
