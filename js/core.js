'use strict';
/* ===== core: renderer, shared uniforms, shader patching, sky, post ===== */
const PI=Math.PI,$=s=>document.querySelector(s);
const isTouch=navigator.maxTouchPoints>0&&(matchMedia('(pointer:coarse)').matches||innerWidth<820);if(isTouch)document.body.classList.add('touch');document.body.classList.add('pre');
const TEST=!!window.__TEST;
let seed_=20261230;const rnd=()=>(seed_=(seed_*16807)%2147483647)/2147483647,R=(a,b)=>a+rnd()*(b-a),pick=a=>a[Math.floor(rnd()*a.length)];
const h1=n=>{const s=Math.sin(n*127.1+311.7)*43758.5453;return s-Math.floor(s)};
const lerp=(a,b,t)=>a+(b-a)*t,clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v)),sst=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t)};
const C=c=>new THREE.Color(c).convertSRGBToLinear();
let quality=isTouch?0:1;try{const q=localStorage.getItem('tokyo3dq');if(q==='0'||q==='1')quality=+q}catch(e){}
const renderer=new THREE.WebGLRenderer({antialias:false,powerPreference:'high-performance'});
const gl2=renderer.capabilities.isWebGL2;
renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.shadowMap.autoUpdate=false;
renderer.info.autoReset=false;
document.querySelector('#app').appendChild(renderer.domElement);
const cv=renderer.domElement;cv.tabIndex=0;
const ANI=Math.min(8,renderer.capabilities.getMaxAnisotropy());
const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(62,innerWidth/innerHeight,.22,22000);camera.rotation.order='YXZ';
const BASE=window.__BASE||'';
async function getBuf(n){const r=await fetch(BASE+n+'.json');if(!r.ok)throw new Error(n+' '+r.status);const s=atob((await r.json()).b64),u=new Uint8Array(s.length);for(let i=0;i<s.length;i++)u[i]=s.charCodeAt(i);return u.buffer}
const TL=new THREE.TextureLoader();
function T(n,o={}){const t=TL.load(BASE+'tex/'+n+'.webp',()=>{Tn--});Tn++;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=ANI;Object.assign(t,o);return t}
let Tn=0;
const TX={asphalt:T('asphalt'),asphaltN:T('asphalt_n'),pave:T('pave'),paveN:T('pave_n'),plaza:T('plaza'),plazaN:T('plaza_n'),grass:T('grass'),soil:T('soil'),detail:T('detail'),brick:T('brick'),brickN:T('brick_n'),stone:T('stone'),stoneN:T('stone_n'),giwa:T('giwa'),giwaN:T('giwa_n'),waterN:T('water_n')};
const skyO={wrapT:THREE.ClampToEdgeWrapping,generateMipmaps:false,minFilter:THREE.LinearFilter,anisotropy:1};
TX.skyDay=T('sky_day',skyO);TX.skyDusk=T('sky_dusk',skyO);

const U={uTime:{value:0},uSunDir:{value:new THREE.Vector3(.4,.7,.3)},uSunC:{value:new THREE.Color()},uFogC:{value:new THREE.Color()},uFogS:{value:new THREE.Color()},uFogD:{value:.00012},
 uNight:{value:0},uWet:{value:0},uSnow:{value:0},uLit:{value:0},uDet:{value:TX.detail},uFarMap:{value:null},uFarM:{value:new THREE.Matrix4()},uFarOn:{value:0},uNearC:{value:new THREE.Vector4(0,0,120,0)}};
const PARS=`
uniform float uTime,uFogD,uNight,uWet,uSnow,uLit,uFarOn;uniform vec3 uSunDir,uSunC,uFogC,uFogS;uniform sampler2D uDet,uFarMap;uniform mat4 uFarM;uniform vec4 uNearC;
varying vec3 vWPos;varying vec3 vWN;
vec3 tc(sampler2D t,vec2 u){vec3 c=texture2D(t,u).rgb;return c*c*(.18+.82*c);}
float hash1(float n){return fract(sin(n*12.9898)*43758.5453);}
float hash2(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float vnoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash2(i),hash2(i+vec2(1.,0.)),f.x),mix(hash2(i+vec2(0.,1.)),hash2(i+vec2(1.,1.)),f.x),f.y);}
float gAO=1.;vec3 gEm=vec3(0.);float gSnowK=1.;
`;
/* far shadow: a second, city-wide sun depth map that takes over where the near one ends */
const FARF=`
float farUnpack(vec4 v){return dot(v,vec4(255./256./(256.*256.*256.),255./256./(256.*256.),255./256./256.,255./256.));}
float farShadow(){
 if(uFarOn<.5)return 1.;
 float nd=max(abs(vWPos.x-uNearC.x),abs(vWPos.z-uNearC.y));float k=smoothstep(uNearC.z*.82,uNearC.z*.95,nd);
 if(k<=0.)return 1.;
 vec4 c=uFarM*vec4(vWPos+vWN*1.6,1.);vec3 p=c.xyz*.5+.5;
 if(p.x<.002||p.x>.998||p.y<.002||p.y>.998||p.z>1.)return 1.;
 float s=0.;vec2 px=vec2(1./4096.);vec2 f=fract(p.xy*4096.-.5);vec2 b=(floor(p.xy*4096.-.5)+.5)*px;
 float a00=step(p.z-.0009,farUnpack(texture2D(uFarMap,b)));float a10=step(p.z-.0009,farUnpack(texture2D(uFarMap,b+vec2(px.x,0.))));
 float a01=step(p.z-.0009,farUnpack(texture2D(uFarMap,b+vec2(0.,px.y))));float a11=step(p.z-.0009,farUnpack(texture2D(uFarMap,b+px)));
 s=mix(mix(a00,a10,f.x),mix(a01,a11,f.x),f.y);return mix(1.,s,k);}
`;
THREE.ShaderChunk.lights_fragment_begin=THREE.ShaderChunk.lights_fragment_begin.replace(/(directLight\.color \*= all\( bvec2\( directLight\.visible, receiveShadow \) \) \? getShadow\( directionalShadowMap[^;]*;)/,'$1\n#ifdef USE_FARS\n directLight.color*=farShadow();\n#endif\n');
const FOG=`
{vec3 vd=vWPos-cameraPosition;float ds=length(vd);vd/=max(ds,.001);
 float hf=exp(-max(0.,min(vWPos.y,cameraPosition.y)-30.)*.0022);
 float f=1.-exp(-ds*uFogD*hf);float sg=pow(max(dot(vd,uSunDir),0.),6.);
 gl_FragColor.rgb=mix(gl_FragColor.rgb,mix(uFogC,uFogS,sg*.7),clamp(f,0.,1.));}
`;
function patch(m,key,o={}){m.defines=Object.assign(m.defines||{},{USE_FARS:1});
 m.onBeforeCompile=s=>{Object.assign(s.uniforms,U,o.uniforms||{});
  s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vWPos;varying vec3 vWN;\n'+(o.vp||''))
   .replace('#include <beginnormal_vertex>','#include <beginnormal_vertex>\n'+(o.vn||''))
   .replace('#include <begin_vertex>','#include <begin_vertex>\n'+(o.v||''))
   .replace('#include <fog_vertex>',`{vec4 wq=vec4(transformed,1.);vec3 wn=objectNormal;
#ifdef USE_INSTANCING
 wq=instanceMatrix*wq;wn=mat3(instanceMatrix)*wn;
#endif
 vWPos=(modelMatrix*wq).xyz;vWN=normalize(mat3(modelMatrix)*wn);}`);
  let f=s.fragmentShader.replace('#include <common>','#include <common>\n'+PARS+FARF+(o.fp||''))
   .replace('#include <map_fragment>',(o.nomap?'':'#include <map_fragment>\n')+(o.f||''))
   .replace('#include <metalnessmap_fragment>','#include <metalnessmap_fragment>\n'+(o.r||''))
   .replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\n'+(o.n||'')+(o.nosnow?'':`
{float up=vWN.y;float sn=uSnow*smoothstep(.45,.85,up)*gSnowK;sn*=smoothstep(.12,.5,sn+vnoise(vWPos.xz*.7)*.5+vnoise(vWPos.xz*3.1)*.25-.1);
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.80,.83,.88),clamp(sn,0.,.96));roughnessFactor=mix(roughnessFactor,.75,sn);metalnessFactor*=1.-sn;
 float wt=uWet*smoothstep(.3,.9,up);diffuseColor.rgb*=1.-.38*wt;roughnessFactor=mix(roughnessFactor,min(roughnessFactor,.32),wt);}`))
   .replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\ntotalEmissiveRadiance+=gEm;\n'+(o.e||''))
   .replace('#include <aomap_fragment>','#include <aomap_fragment>\nreflectedLight.indirectDiffuse*=gAO;reflectedLight.indirectSpecular*=gAO;'+(o.p||''))
   .replace('#include <fog_fragment>',FOG+(m.transparent?'':'gl_FragColor.a=length(vWPos-cameraPosition);if(!(dot(gl_FragColor.rgb,vec3(1.))<1e4))gl_FragColor.rgb=min(uFogC,vec3(1.));'));
  s.fragmentShader=f};
 m.customProgramCacheKey=()=>key;return m}
function std(key,p={},o={}){const c=p.color;const m=new THREE.MeshStandardMaterial(Object.assign({roughness:.85,metalness:0},p,{color:0xffffff}));if(c!==undefined)m.color.copy(c.isColor?c:C(c));return patch(m,key,o)}
const matC={};function M(c,o={}){const k=c+JSON.stringify(o);return matC[k]||(matC[k]=std('plain',Object.assign({color:c},o)))}

/* ---------- sky ---------- */
const SKU={dayT:{value:TX.skyDay},duskT:{value:TX.skyDusk},mode:{value:0},gray:{value:0},grayC:{value:new THREE.Color()},rot:{value:0},sunD:U.uSunDir,time:U.uTime,gain:{value:1},hor:{value:new THREE.Color()},sunVis:{value:1},env:{value:0},elK:{value:1}};
const skyMat=new THREE.ShaderMaterial({uniforms:SKU,side:THREE.BackSide,depthWrite:false,fog:false,
 vertexShader:'varying vec3 vP;void main(){vP=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
 fragmentShader:`uniform sampler2D dayT,duskT;uniform float mode,gray,rot,time,gain,sunVis,env,elK;uniform vec3 grayC,sunD,hor;varying vec3 vP;
 float h2(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
 float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1.,0.)),f.x),mix(h2(i+vec2(0.,1.)),h2(i+vec2(1.,1.)),f.x),f.y);}
 float fbm(vec2 p){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*ns(p);p=p*2.03+vec2(1.7,9.2);a*=.5;}return s;}
 vec3 samp(sampler2D t,vec3 d,float r){float u=fract(atan(d.z,d.x)/6.2831853+.5+r);float v=acos(clamp(d.y,0.,1.))/1.5707963;
  vec2 q=vec2(u,1.-clamp(v,.003,.994));vec2 sz=vec2(1024.,256.);vec2 p=q*sz-.5;vec2 f=fract(p);p=(floor(p)+.5)/sz;f=f*f*(3.-2.*f);vec2 e=1./sz;
  vec3 a=mix(mix(texture2D(t,p).rgb,texture2D(t,p+vec2(e.x,0.)).rgb,f.x),mix(texture2D(t,p+vec2(0.,e.y)).rgb,texture2D(t,p+e).rgb,f.x),f.y);return a*a*8.;}
 void main(){vec3 d=normalize(vP);vec3 e=vec3(d.x,max(d.y,0.),d.z);vec3 c;
  if(mode<.5){vec3 e3=e;if(abs(elK-1.)>.01){float t=asin(clamp(e.y,0.,1.))/1.5707963;t=pow(max(t,1e-4),elK)*1.5707963;float hl=max(length(e.xz),1e-4);e3=vec3(e.x/hl*cos(t),sin(t),e.z/hl*cos(t));}c=samp(dayT,e3,rot);if(env<.5){float q=max(c.r,max(c.g,c.b)),s0=clamp((c.b-c.r)/max(q,.001)*1.5,0.,1.);c=mix(c,c*vec3(1.55,1.38,1.12)+vec3(.030,.062,.105),s0);}float l=dot(c,vec3(.33));float w=fbm(e.xz/(e.y+.12)*9.);c*=mix(1.,.86+.28*w,smoothstep(.35,.9,l));}
  else if(mode<1.5){vec3 e2=normalize(vec3(e.x,e.y*.88+.13,e.z));c=samp(duskT,e2,rot);float s=max(dot(e,sunD),0.);c=c*vec3(1.05,.86,.80)+vec3(1.,.42,.16)*(pow(s,5.)*.35+.22*exp(-e.y*7.)*(.35+.65*s));
   float cl=fbm(e.xz/(e.y+.10)*1.3+3.);float m=smoothstep(.52,.78,cl)*smoothstep(.02,.2,e.y);c=mix(c,vec3(.95,.42,.30)*(.35+.9*pow(s,2.))+vec3(.10,.10,.17),m*.6);}
  else{float h=pow(clamp(e.y*1.3,0.,1.),.55);c=mix(vec3(.060,.050,.058),vec3(.008,.010,.020),h);vec3 g=floor(d*420.);float s=h2(g.xy+g.z*7.3);if(env<.5)c+=vec3(.8,.9,1.)*step(.9994,s)*smoothstep(.1,.5,e.y)*(.05+.22*h2(g.yz));
   float md=dot(e,sunD);c+=vec3(.9,.95,1.)*(smoothstep(.99985,.9999,md)*2.2*(1.-env)+pow(max(md,0.),400.)*.10);
   float cl=fbm(e.xz/(e.y+.12)*1.5);c=mix(c,vec3(.022,.021,.026),smoothstep(.55,.8,cl)*.55);}
  if(gray>0.){float cl=fbm(e.xz/(e.y+.2)*1.1+time*.004);vec3 g=grayC*(.72+.5*cl)*(.85+.3*e.y);c=mix(c,g,gray);}
  {float hz=exp(-max(e.y,0.)*2.6);c=mix(c,vec3(dot(c,vec3(.3,.5,.2)))*vec3(.93,.99,1.10)*1.12,.30*(1.-gray)*step(mode,.5));}
  c*=gain;c=mix(hor,c,smoothstep(-.02,.11,d.y));
  if(d.y<0.)c=mix(hor,hor*vec3(.42,.42,.40),smoothstep(0.,-.25,d.y)*env);
  if(env>.5)c=min(c,vec3(3.));
  gl_FragColor=vec4(c,1.);
#include <encodings_fragment>
 if(env<.5)gl_FragColor.a=60000.;
}`});
const sky=new THREE.Mesh(new THREE.SphereGeometry(15000,48,24),skyMat);sky.renderOrder=-10;sky.frustumCulled=false;scene.add(sky);
const envS=new THREE.Scene();envS.add(new THREE.Mesh(new THREE.SphereGeometry(100,32,16),skyMat));
const pmrem=new THREE.PMREMGenerator(renderer);let envRT=null;
function buildEnv(){SKU.env.value=1;const rt=pmrem.fromScene(envS,0,.1,500);SKU.env.value=0;if(envRT)envRT.dispose();envRT=rt;scene.environment=rt.texture}

const sun=new THREE.DirectionalLight(0xffffff,2);sun.castShadow=true;sun.shadow.bias=-.00025;sun.shadow.normalBias=.03;scene.add(sun,sun.target);
let nearR=110;
function setShadow(){const s=quality?4096:2048;nearR=quality?120:80;sun.shadow.mapSize.set(s,s);if(sun.shadow.map){sun.shadow.map.dispose();sun.shadow.map=null}
 Object.assign(sun.shadow.camera,{left:-nearR,right:nearR,top:nearR,bottom:-nearR,near:1,far:1400});sun.shadow.camera.updateProjectionMatrix();U.uNearC.value.z=nearR}
/* far map */
const farCam=new THREE.OrthographicCamera(-1,1,1,-1,1,9000),FARR=1750;
Object.assign(farCam,{left:-FARR,right:FARR,top:FARR,bottom:-FARR});farCam.updateProjectionMatrix();
const farRT=new THREE.WebGLRenderTarget(4096,4096,{minFilter:THREE.NearestFilter,magFilter:THREE.NearestFilter});U.uFarMap.value=farRT.texture;
const farMat=new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking,side:THREE.DoubleSide});
const farScene=new THREE.Scene();farScene.overrideMaterial=farMat;farScene.autoUpdate=false;
const farLast=new THREE.Vector3(1e9,0,0);
function updFar(x,z,force){if(!force&&Math.hypot(x-farLast.x,z-farLast.z)<350)return;farLast.set(x,0,z);
 farCam.position.set(x,60,z).addScaledVector(U.uSunDir.value,4500);farCam.lookAt(x,60,z);farCam.updateMatrixWorld();
 const o=renderer.getRenderTarget(),cc=new THREE.Color();renderer.getClearColor(cc);const ca=renderer.getClearAlpha();renderer.setClearColor(0xffffff,1);renderer.setRenderTarget(farRT);renderer.clear();renderer.render(farScene,farCam);renderer.setRenderTarget(o);renderer.setClearColor(cc,ca);
 U.uFarM.value.multiplyMatrices(farCam.projectionMatrix,farCam.matrixWorldInverse);U.uFarOn.value=1}

/* ---------- post ---------- */
const POST={exp:1,bloom:.12,sat:1.06,rt:null,b:[]};
const fsq=new THREE.Mesh(new THREE.PlaneGeometry(2,2),null);fsq.frustumCulled=false;const fsS=new THREE.Scene();fsS.add(fsq);const fsC=new THREE.OrthographicCamera(-1,1,1,-1,0,1);
const VQ='varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}';
const smat=(u,f)=>new THREE.ShaderMaterial({uniforms:u,vertexShader:VQ,fragmentShader:f,depthTest:false,depthWrite:false});
const downM=smat({t:{value:null},px:{value:new THREE.Vector2()},th:{value:0}},`uniform sampler2D t;uniform vec2 px;uniform float th;varying vec2 vUv;
 vec3 s(vec2 o){return min(texture2D(t,vUv+o*px).rgb,vec3(12.));}void main(){vec3 c=s(vec2(0.))*.25+(s(vec2(-1.,-1.))+s(vec2(1.,-1.))+s(vec2(-1.,1.))+s(vec2(1.,1.)))*.125+(s(vec2(-2.,0.))+s(vec2(2.,0.))+s(vec2(0.,2.))+s(vec2(0.,-2.)))*.0625;
 if(th>0.){float l=max(c.r,max(c.g,c.b));c*=smoothstep(th*.6,th*1.6,l);}gl_FragColor=vec4(c,1.);}`);
const upM=smat({t:{value:null},t2:{value:null},px:{value:new THREE.Vector2()}},`uniform sampler2D t,t2;uniform vec2 px;varying vec2 vUv;void main(){vec3 c=vec3(0.);for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){float w=(i==0?2.:1.)*(j==0?2.:1.);c+=texture2D(t,vUv+vec2(float(i),float(j))*px*1.4).rgb*w;}gl_FragColor=vec4(c/16.*.62+texture2D(t2,vUv).rgb*.5,1.);}`);
const aoM=smat({t:{value:null},tn:{value:new THREE.Vector2()},fd:{value:0}},`uniform sampler2D t;uniform vec2 tn;uniform float fd;varying vec2 vUv;
 vec3 P(vec2 u){return normalize(vec3((u*2.-1.)*tn,-1.))*min(texture2D(t,u).a,30000.);}
 void main(){float d=texture2D(t,vUv).a;if(d>3800.){gl_FragColor=vec4(1.,d,0.,1.);return;}vec3 p=P(vUv);vec2 e=fwidth(vUv);vec3 a=P(vUv+vec2(e.x,0.))-p,b=p-P(vUv-vec2(e.x,0.)),c=P(vUv+vec2(0.,e.y))-p,f=p-P(vUv-vec2(0.,e.y));
  vec3 n=normalize(cross(abs(a.z)<abs(b.z)?a:b,abs(c.z)<abs(f.z)?c:f));float Rr=clamp(d*.02,.75,26.);float s=min(Rr/d/tn.y*.5,.13);float rot=6.2832*fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));float o=0.;
  for(int i=0;i<13;i++){float k=(float(i)+.5)/13.;float w=float(i)*2.39996+rot;vec2 q=vUv+vec2(cos(w)*tn.y/tn.x,sin(w))*s*sqrt(k);vec3 v=P(q)-p;float vv=dot(v,v),vn=dot(v,n)-.004*d*.35-.02*Rr;float g=max(0.,1.-vv/(Rr*Rr));o+=max(vn,0.)*g*g/sqrt(vv+.02*Rr*Rr);}
  float ao=clamp(1.-o/13.*2.6,0.,1.);ao=mix(1.,ao,exp(-d*fd*2.)*(1.-smoothstep(1500.,3800.,d)));gl_FragColor=vec4(ao,d,0.,1.);}`);
const aoB=smat({t:{value:null},px:{value:new THREE.Vector2()}},`uniform sampler2D t;uniform vec2 px;varying vec2 vUv;void main(){vec2 c=texture2D(t,vUv).rg;float s=0.,w=0.;for(int i=-2;i<2;i++)for(int j=-2;j<2;j++){vec2 q=texture2D(t,vUv+(vec2(float(i),float(j))+.5)*px).rg;float k=1./(.02+abs(q.g-c.g)/max(c.g,.1)*14.);s+=q.r*k;w+=k;}gl_FragColor=vec4(s/w,c.g,0.,1.);}`);
const wetM=smat({t:{value:null},tn:{value:new THREE.Vector2()},up:{value:new THREE.Vector3()},k:{value:1},cw:{value:new THREE.Matrix4()},ng:{value:0}},`uniform sampler2D t;uniform vec2 tn;uniform vec3 up;uniform float k,ng;uniform mat4 cw;varying vec2 vUv;
 vec3 P(vec2 u){return normalize(vec3((u*2.-1.)*tn,-1.))*min(texture2D(t,u).a,3000.);}float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1.,0.)),f.x),mix(h(i+vec2(0.,1.)),h(i+vec2(1.,1.)),f.x),f.y);}
 void main(){float d=texture2D(t,vUv).a;gl_FragColor=vec4(0.);if(d>220.)return;vec3 p=P(vUv);vec2 e=fwidth(vUv);vec3 a=P(vUv+vec2(e.x,0.))-p,b=p-P(vUv-vec2(e.x,0.)),c=P(vUv+vec2(0.,e.y))-p,f=p-P(vUv-vec2(0.,e.y));vec3 n=normalize(cross(abs(a.z)<abs(b.z)?a:b,abs(c.z)<abs(f.z)?c:f));if(dot(n,up)<0.)n=-n;float fl=smoothstep(.93,.985,dot(n,up));if(fl<=0.)return;
  vec3 w=(cw*vec4(p,1.)).xyz;float pd=smoothstep(.40,.62,ns(w.xz*.23)*.62+ns(w.xz*.9)*.38);vec3 v=normalize(p);vec3 rip=vec3(ns(w.xz*7.)-.5,0.,ns(w.xz*7.+31.)-.5)*mix(.075,.012,pd);vec3 m=normalize(up+(vec4(rip,0.)*cw).xyz);vec3 r=reflect(v,m);float j=h(gl_FragCoord.xy);float st=max(.35,d*.05),s=st*(.4+j);vec4 hit=vec4(0.);float pv=0.;
  for(int i=0;i<30;i++){vec3 q=p+r*s;if(q.z>-.1)break;vec2 u=q.xy/-q.z/tn*.5+.5;if(u.x<0.||u.x>1.||u.y<0.||u.y>1.)break;float D=texture2D(t,u).a,L=length(q);if(L>D+.02*D&&L-D<max(3.,s*.35)){vec2 g=smoothstep(vec2(0.),vec2(.10),u)*smoothstep(vec2(0.),vec2(.06),1.-u);hit=vec4(min(texture2D(t,u).rgb,vec3(6.)),g.x*g.y);break;}s+=st;st*=1.13;}
  float fr=.05+.95*pow(1.-max(dot(-v,m),0.),4.);float amt=fl*k*mix(.34,1.,pd)*clamp(fr*2.6,0.,.92)*smoothstep(220.,120.,d);gl_FragColor=vec4(hit.rgb*hit.a*amt,hit.a*amt);}`);
const wetB=smat({t:{value:null},px:{value:new THREE.Vector2()}},`uniform sampler2D t;uniform vec2 px;varying vec2 vUv;void main(){vec4 s=vec4(0.);float w=0.;for(int i=-1;i<=1;i++)for(int j=-4;j<=4;j++){float g=exp(-float(j*j)*.09-float(i*i)*.6);s+=texture2D(t,vUv+vec2(float(i),float(j)*1.3)*px)*g;w+=g;}gl_FragColor=s/w;}`);
const finM=smat({ao:{value:null},aoK:{value:0},t:{value:null},b:{value:null},ex:{value:1},bl:{value:.1},sat:{value:1},px:{value:new THREE.Vector2()},time:U.uTime,tint:{value:new THREE.Vector3(1,1,1)},wet:{value:0},rf:{value:null}},`uniform sampler2D t,b,ao,rf;uniform float wet;uniform float ex,bl,sat,time,aoK;uniform vec2 px;uniform vec3 tint;varying vec2 vUv;
 vec3 aces(vec3 x){const mat3 a=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777);const mat3 o=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602);x=a*x;x=(x*(x+.0245786)-.000090537)/(x*(.983729*x+.4329510)+.238081);return clamp(o*x,0.,1.);}
 float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
 void main(){vec3 c=texture2D(t,vUv).rgb;vec3 n=(texture2D(t,vUv+vec2(px.x,0.)).rgb+texture2D(t,vUv-vec2(px.x,0.)).rgb+texture2D(t,vUv+vec2(0.,px.y)).rgb+texture2D(t,vUv-vec2(0.,px.y)).rgb)*.25;
  vec3 sh=c+(c-n)*.35;c=mix(c,clamp(sh,min(c,n)*.6,max(c,n)*1.5),step(max(c.r,max(c.g,c.b)),4.));
  if(aoK>0.){float o=texture2D(ao,vUv).r;c*=mix(1.,mix(o,1.,smoothstep(.9,2.6,max(c.r,max(c.g,c.b)))),aoK);}
  if(wet>0.){vec4 r=texture2D(rf,vUv);c=c*(1.-r.a*.55)+r.rgb;}
  c+=texture2D(b,vUv).rgb*bl;c*=ex*tint;vec2 q=vUv-.5;c*=1.-dot(q,q)*.38;
  c=aces(c*1.35);c=mix(c,c*c*(3.-2.*c),.22);float l=dot(c,vec3(.2126,.7152,.0722));c=mix(vec3(l),c,sat);
  c=mix(c*12.92,1.055*pow(max(c,vec3(.0031308)),vec3(1./2.4))-.055,step(.0031308,c));c+=(h(vUv+fract(time))-.5)/255.*1.6;gl_FragColor=vec4(c,1.);}`);
function sizePost(){const pr=Math.min(devicePixelRatio||1,quality?1.75:1)*(window.__PR||1);renderer.setPixelRatio(pr);renderer.setSize(innerWidth,innerHeight);
 const w=Math.floor(innerWidth*pr),h=Math.floor(innerHeight*pr);if(POST.rt)POST.rt.dispose();POST.b.forEach(r=>{r[0].dispose();r[1].dispose()});POST.b=[];
 const o={type:THREE.HalfFloatType,format:THREE.RGBAFormat,minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter,stencilBuffer:true};
 POST.rt=gl2?new THREE.WebGLMultisampleRenderTarget(w,h,o):new THREE.WebGLRenderTarget(w,h,o);if(gl2)POST.rt.samples=quality?4:2;
 let bw=w,bh=h;const bo=Object.assign({},o,{stencilBuffer:false,depthBuffer:false});for(let i=0;i<5;i++){bw=Math.max(2,bw>>1);bh=Math.max(2,bh>>1);POST.b.push([new THREE.WebGLRenderTarget(bw,bh,bo),new THREE.WebGLRenderTarget(bw,bh,bo)])}
 if(POST.wt)POST.wt.forEach(r=>r.dispose());POST.wt=null;if(POST.ao)POST.ao.forEach(r=>r.dispose());POST.ao=quality&&gl2?[0,1].map(()=>new THREE.WebGLRenderTarget(w>>1,h>>1,bo)):null;
 camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix()}
const CUR={s:scene};
function pass(m,rt){fsq.material=m;renderer.setRenderTarget(rt);renderer.render(fsS,fsC)}
function draw(){if(window.__nd)return;renderer.info.reset();renderer.shadowMap.needsUpdate=true;renderer.setRenderTarget(POST.rt);renderer.render(CUR.s,camera);renderer.shadowMap.needsUpdate=false;
 let src=POST.rt;for(let i=0;i<POST.b.length;i++){downM.uniforms.t.value=src.texture;downM.uniforms.px.value.set(1/src.width,1/src.height);downM.uniforms.th.value=i?0:POST.th||1.1;pass(downM,POST.b[i][0]);src=POST.b[i][0]}
 let up=src;for(let i=POST.b.length-2;i>=0;i--){upM.uniforms.t.value=up.texture;upM.uniforms.t2.value=POST.b[i][0].texture;upM.uniforms.px.value.set(1/up.width,1/up.height);pass(upM,POST.b[i][1]);up=POST.b[i][1]}
 const f=finM.uniforms;if(POST.ao){const u=aoM.uniforms;u.t.value=POST.rt.texture;u.tn.value.set(Math.tan(camera.fov*PI/360)*camera.aspect,Math.tan(camera.fov*PI/360));u.fd.value=U.uFogD.value;pass(aoM,POST.ao[0]);aoB.uniforms.t.value=POST.ao[0].texture;aoB.uniforms.px.value.set(1/POST.ao[0].width,1/POST.ao[0].height);pass(aoB,POST.ao[1]);f.ao.value=POST.ao[1].texture;f.aoK.value=.9}else f.aoK.value=0;
 if(gl2&&U.uWet.value>.5&&CUR.s===scene){if(!POST.wt){const o={type:THREE.HalfFloatType,format:THREE.RGBAFormat,minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter,stencilBuffer:false,depthBuffer:false};POST.wt=[0,1].map(()=>new THREE.WebGLRenderTarget(POST.rt.width>>1,POST.rt.height>>1,o))}const u=wetM.uniforms;u.t.value=POST.rt.texture;u.tn.value.set(Math.tan(camera.fov*PI/360)*camera.aspect,Math.tan(camera.fov*PI/360));u.cw.value.copy(camera.matrixWorld);u.up.value.set(0,1,0).transformDirection(camera.matrixWorldInverse);pass(wetM,POST.wt[0]);wetB.uniforms.t.value=POST.wt[0].texture;wetB.uniforms.px.value.set(1/POST.wt[0].width,1/POST.wt[0].height);pass(wetB,POST.wt[1]);f.rf.value=POST.wt[1].texture;f.wet.value=1}else f.wet.value=0;
 f.t.value=POST.rt.texture;f.b.value=up.texture;f.ex.value=POST.exp;f.bl.value=POST.bloom;f.sat.value=POST.sat;f.px.value.set(1/POST.rt.width,1/POST.rt.height);pass(finM,null)}
function setQ(q){quality=q;setShadow();sizePost()}

const frameHooks=[];
/* ===== season / time / weather ===== */
const SEASON={
 spring:{gr:[1.0,1.02,.9,.25],fo:'#5f7a3e',tip:'上野公园、隅田公园赏樱（约3月下旬–4月上旬）'},
 summer:{gr:[.66,.75,.60,.22],fo:'#33562a',tip:'隅田川花火大会（7月最后一个周六）'},
 autumn:{gr:[1.25,1.0,.62,.45],fo:'#6e5530',tip:'明治神宫外苑银杏大道（约11月下旬）'},
 winter:{gr:[1.28,1.10,.76,.78],fo:'#5b4d3c',tip:'浅草寺、明治神宫新年参拜，丸之内灯饰'}};
const TIME={
 day:{el:47.99,az:null,sun:'#fff0dc',si:2.75,gain:1.22,env:.92,exp:.78,fog:'#a9bfd8',fogS:'#dfe3e4',fd:.000105,night:0,lit:.12,bloom:.05,hor:'#b9cbdd',tint:[1,1,1]},
 dusk:{el:5.5,az:248,sun:'#ff9a55',si:2.5,gain:.62,env:1,exp:.98,fog:'#8d7f95',fogS:'#ffab72',fd:.00016,night:.62,lit:.8,bloom:.12,hor:'#d99a78',tint:[1.03,1,.97]},
 night:{el:40,az:200,sun:'#93a9e8',si:.09,gain:1.9,env:1.7,exp:1.95,fog:'#1d1c26',fogS:'#24242e',fd:.00016,night:1,lit:.8,bloom:.16,hor:'#33303a',tint:[1,.99,1.02]}};
const WEATHER={clear:{g:0,sun:1},rain:{g:1,sun:.03,c:{day:'#7e868f',dusk:'#4d4a55',night:'#17171d'},fd:.0011,wet:1},snow:{g:.97,sun:.10,c:{day:'#a9b1ba',dusk:'#6a6672',night:'#25252d'},fd:.0014},fog:{g:.98,sun:.08,c:{day:'#b3b8bd',dusk:'#7e7678',night:'#2a2a31'},fd:.0052}};
/* first visit opens on today's season in Tokyo */
const TOK=()=>{const p=new Intl.DateTimeFormat('en-US',{timeZone:'Asia/Tokyo',month:'numeric',hour:'numeric',minute:'numeric',hourCycle:'h23'}).formatToParts(new Date()),g=k=>+p.find(q=>q.type===k).value;const m=g('month'),h=g('hour')+g('minute')/60;const set=[16.6,17.3,17.8,18.3,18.7,19,18.9,18.4,17.7,17,16.5,16.4][m-1],rise=[6.8,6.5,5.9,5.2,4.6,4.4,4.6,5,5.4,5.8,6.3,6.7][m-1];return{season:m<3||m===12?'winter':m<6?'spring':m<9?'summer':'autumn',time:h>set+.7||h<rise-.6?'night':h>set-1||h<rise+.3?'dusk':'day',h,m}};
const st={season:TOK().season,time:'day',weather:'clear'};
let envHooks=[];
/* noon and sunset in Tokyo: [day height, day bearing, dusk bearing] */
const SUNP={spring:[56,205,278],summer:[70,215,294],autumn:[44,205,254],winter:[31,200,240]};
function sunFrom(el,az){const e=el*PI/180,a=az*PI/180;return new THREE.Vector3(Math.sin(a)*Math.cos(e),Math.sin(e),-Math.cos(a)*Math.cos(e))}
const DAYAZ=203;                                                         // compass bearing given to the photographed sun
const GLOW={value:0};
function applyEnv(){const S=SEASON[st.season],T=TIME[st.time],W=WEATHER[st.weather];const g=W.g;
 const sp=SUNP[st.season],d=st.time==='day'?sunFrom(sp[0],sp[1]):st.time==='dusk'?sunFrom(T.el,sp[2]):sunFrom(T.el,T.az);SKU.elK.value=st.time==='day'?Math.log(47.99/90)/Math.log(sp[0]/90):1;U.uSunDir.value.copy(d);
 /* rotate the photo so its sun sits at our sun */
 const u=Math.atan2(d.z,d.x)/(2*PI)+.5;SKU.rot.value=(st.time==='day'?.59521:.6001)-u;
 SKU.mode.value=st.time==='day'?0:st.time==='dusk'?1:2;SKU.gray.value=g;SKU.gain.value=T.gain*(g?1/T.gain:1);
 const gc=g?C(W.c[st.time]):null;if(g)SKU.grayC.value.copy(gc);
 const hor=C(T.hor);if(g)hor.lerp(gc,g);SKU.hor.value.copy(hor).multiplyScalar(st.time==='night'?.55:.9);
 sun.color.copy(C(T.sun));sun.intensity=T.si*W.sun;U.uSunC.value.copy(sun.color).multiplyScalar(sun.intensity);
 const fo=C(T.fog),fs=C(T.fogS);if(g){fo.lerp(gc,g);fs.copy(fo)}U.uFogC.value.copy(fo).multiplyScalar(st.time==='night'?.6:.9);U.uFogS.value.copy(fs).multiplyScalar(st.time==='night'?.6:.95);U.uFogD.value=W.fd||T.fd;
 U.uNight.value=Math.max(T.night,g&&st.time==='day'?.16:0);U.uLit.value=Math.max(T.lit,g?.35:0);
 U.uWet.value=W.wet||0;U.uSnow.value=st.weather==='snow'?1:0;
 POST.exp=T.exp*(g&&st.time==='day'?1.12:1);POST.bloom=T.bloom;POST.th=st.time==='day'?2.2:.9;finM.uniforms.tint.value.set(...T.tint);
 if(gUni){gUni.uGr.value.set(...S.gr);gUni.uFor.value.copy(C(S.fo))}
 envHooks.forEach(f=>f(S,T,W));buildEnv();farLast.x=1e9}
