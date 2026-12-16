// The tree, its root network and all of its light trails are generated in 3D.
(() => {
'use strict';
const T=THREE, V=T.Vector3,{sin,cos,PI,pow}=Math,tau=PI*2;
const $=s=>document.querySelector(s), all=s=>[...document.querySelectorAll(s)];
const view=$('#stage'), canvas=$('#tree'), layer=$('#branches'), tip=$('.branch-info');
const root=document.documentElement;
const small=matchMedia('(max-width:479px), (max-width:760px) and (min-height:521px), (max-aspect-ratio:9/10)');
const embedded=window.self!==window.top;
const compactViewer=matchMedia('(max-width:960px), (max-height:670px), (max-aspect-ratio:11/10)');
const coarse=matchMedia('(any-pointer:coarse)');
const chapters=all('main section'),links=all('#nav a, .actions a');
const titles=['About','Coding','Skills','Projects','Highlights','Education','Contact'];
const details=['AI/ML enthusiast','350+ LeetCode problems','C++','LabelIQ','SIH 2026 shortlist','NIT Warangal','Get in touch'];
const ids=chapters.slice(1).map(s=>s.id);
const scene=new T.Scene(),group=new T.Group(),crown=new T.Group(),camera=new T.OrthographicCamera(-5,5,5,-5,.1,80);
scene.add(group);group.add(crown);
const clamp=(x,lo=0,hi=1)=>Math.min(hi,Math.max(lo,x));
let seed=835490;
const rand=()=>((seed=(seed*1664525+1013904223)>>>0)/4294967296);
const signed=()=>(rand()*2-1);
const polar=(r,a,y)=>new V(r*cos(a),y,r*sin(a));
let renderer=null,ctx=null;
try{
 const context=canvas.getContext('webgl2',{antialias:true,alpha:true,powerPreference:'high-performance'})||canvas.getContext('webgl',{antialias:true,alpha:true});
 if(context) renderer=new T.WebGLRenderer({canvas,context,alpha:true,antialias:true});
}catch{}
if(!renderer)ctx=canvas.getContext('2d');
const U={entry:{value:1},focus:{value:new Float32Array(7)},flow:{value:-1},sprout:{value:new Float32Array(7)},time:{value:0}, selectedId:{value:-1}, strength:{value:0}, scale:{value:1}, travel:{value:0},gather:{value:0}, tint:{value:new T.Vector3(1.,.69,.26)}};


// Light presets are specified in display space, like the hand-graded tree.
// A change propagates along each cable from the water to the highest blossom.
const lightsByName={
 aurora:['#48e6ff','#14cbef','#53ffce','#9093ff','#ffce7b'],
 orchid:['#9980ff','#8b6dff','#ffc1fa','#fe7299','#ffd7a4'],
 solstice:['#ff905d','#ff713f','#ffdf76','#ff6662','#fff0b4']
};
const lightsUI=all('.light-picker');
const parseLight=hex=>new V(...hex.slice(1).match(/../g).map(s=>parseInt(s,16)/255));
const palette=Object.fromEntries(Object.entries(lightsByName).map(([id,colors])=>[id,colors.map(parseLight)]));
// Walnut changes the material of the tree. Keep the last light rig for
// the surrounding landscape, the koi, the controls and the seasonal crown.
let mode='aurora',finish='aurora',switchAt=-10;
try{
 const saved=localStorage.getItem('vv-light');
 const rig=saved==='walnut'?localStorage.getItem('vv-backlight'):saved;
 if(Object.prototype.hasOwnProperty.call(palette,rig))mode=rig;
 finish=saved==='walnut'?saved:mode;
}catch{}
const previous=palette[mode].map(c=>c.clone());
const current=palette[mode].map(c=>c.clone());
Object.assign(U,{
 lightA:{value:previous},lightB:{value:current},wash:{value:2},
 woodline:{value:finish==='walnut'?1:0},
 branchTime:{value:10},pointerLight:{value:new T.Vector3(0,0,0)},
 stageSize:{value:new T.Vector2(1,1)},orientation:{value:0}
});
function displayLight(){
 root.dataset.light=mode;root.dataset.finish=finish;
 for(const picker of lightsUI){
  for(const button of picker.querySelectorAll('button'))button.setAttribute('aria-pressed',String(button.dataset.mode===finish));
  picker.querySelector('.light-name').textContent=finish;
 }
}
function setLight(id){
 if(id===finish)return;
 if(id!=='walnut'&&id!==mode){
  const amount=hermite(clamp(U.wash.value-.21));
  for(let i=0;i<current.length;i++){
   previous[i].lerp(current[i],amount);
   current[i].copy(palette[id][i]);
  }
  mode=id;colorFlow();refreshLights();switchAt=freeze()?-10:time;
 }
 finish=id;
 displayLight();
 try{
  if(finish==='walnut')localStorage.setItem('vv-backlight',mode);
  localStorage.setItem('vv-light',finish)
 }catch{}
 window.arborTone?.(['aurora','orchid','solstice','walnut'].indexOf(finish)+2);
 request()
}
function updateWood(dt,paused){
 // A reversible front follows the height of the tree, even after quick taps.
 const target=finish==='walnut'?1:0;
 const step=dt*.9;
 const front=U.woodline;
 front.value=paused?target:front.value+clamp(target-front.value,-step,step)
}

for(const picker of lightsUI){
 for(const button of picker.querySelectorAll('button'))button.onclick=()=>setLight(button.dataset.mode);
}
displayLight();
U.year={value:new T.Vector4(1,0,0,0)};
U.gust={value:new T.Vector2()};
const lightGLSL=`
 uniform vec4 year;
 uniform vec2 gust;

 uniform vec3 lightA[5], lightB[5];
 uniform float wash,woodline;
 float walnutAt(float y){
  return smoothstep(0.,.22,woodline*1.22-clamp(y*.125,0.,1.));
 }
 vec3 lightAt(int n, float y){
  float f=smoothstep(0.,.74,wash-clamp(y*.103,0.,.82));
  return mix(lightA[n],lightB[n],f);
 }
 float gleam(float y){
  if(wash>1.61)return 0.;
  return 1.-smoothstep(.01,.23,abs(wash-.41-y*.103));
 }
 // Preserve neutral silver and warm highlights while recoloring the fibres.
 vec3 lightInk(vec3 ink,float y){
  float power=max(ink.r,max(ink.g,ink.b));
  float warmth=smoothstep(.012,.15,ink.r-ink.b);
  float white=min(ink.r,min(ink.b,ink.g))/max(.0001,power);
  vec3 tone=mix(lightAt(0,y),lightAt(2,y),smoothstep(2.2,6.6,y));
  tone=mix(tone,lightAt(4,y),warmth);
  return power*mix(tone,vec3(1.),white*.42);
 }
`;


// A drop is drawn only in its own small square. The same radius and intensity
// drive the optical shift of the strands, reflections and leaves beneath it.
const water=(()=>{
 const limit=5, life=920, size=112, half=size/2;
 const pool=[], waves=new Float32Array(limit*4);
 U.waveCount={value:0};
 U.waveData={value:waves};
 U.waveSize={value:new T.Vector2(1,1)};
 let lastDrop=-Infinity,prevX,prevY,pending=null,busy=false;
 const tile=()=>{
  const node=document.createElement('canvas');
  node.className='water-drop';
  node.setAttribute('aria-hidden','true');
  const pixelRatio=Math.min(2,window.devicePixelRatio||1);
  node.height=node.width=Math.round(pixelRatio*size);
  const pen=node.getContext('2d'),s=node.width/size;
  pen.setTransform(s,0,0,s,s*half,s*half);
  return {node,pen,live:false};
 };
 // A soft trough with two opposing glints, like light from the atrium above.
 function ring(c,r,alpha){
  if(r<1||alpha<.006)return;
  c.globalAlpha=alpha;
  const w=Math.min(r,4.25);
  const band=c.createRadialGradient(0,0,r-w,0,0,r+w);
  band.addColorStop(0,'rgba(75,202,233,0)');
  band.addColorStop(.21,'rgba(94,219,239,.18)');
  band.addColorStop(.36,'rgba(0,13,34,.77)');
  band.addColorStop(.48,'rgba(130,235,247,.26)');
  band.addColorStop(.56,'rgba(170,250,255,.61)');
  band.addColorStop(.66,'rgba(77,193,233,.24)');
  band.addColorStop(1,'rgba(41,168,213,0)');
  c.strokeStyle=band;
  c.lineWidth=w*2;
  c.beginPath();c.arc(0,0,r,0,tau);c.stroke();
  const light=c.createLinearGradient(-r*.56,-r*.83,r*.56,r*.83);
  light.addColorStop(0,'rgba(236,255,255,1)');
  light.addColorStop(.24,'rgba(185,251,255,.28)');
  light.addColorStop(.58,'rgba(120,222,250,0)');
  light.addColorStop(.86,'rgba(133,232,255,.3)');
  light.addColorStop(1,'rgba(206,255,255,.88)');
  c.strokeStyle=light;c.lineWidth=.88;
  c.beginPath();c.arc(0,0,r+.42,0,tau);c.stroke();
  if(r>2){
   c.globalAlpha=alpha*.37;c.lineWidth=.62;
   c.beginPath();c.arc(0,0,r-1.86,0,tau);c.stroke();
  }
 }
 function clear(){
  pending=null;busy=false;lastDrop=-Infinity;U.waveCount.value=0;
  for(const d of pool){d.live=false;d.node.remove()}
 }
 function start(ms){
  const {x,y,weight}=pending;
  let d=pool.find(drop=>!drop.live);
  if(!d){
   if(pool.length>=limit)return;
   d=tile();pool.push(d);
  }
  d.x=prevX=x;d.y=prevY=y;d.start=lastDrop=ms;
  d.live=true;d.weight=weight;
  d.node.style.transform='translate3d('+(x-half)+'px,'+(y-half)+'px,0)';
  (document.querySelector('dialog[open]')||document.body).append(d.node);
  busy=true;pending=null;
 }
 function move(e){
  if(e.pointerType==='touch'||!e.isPrimary||document.hidden||freeze()||harp.open)return;
  const x=e.clientX,y=e.clientY;
  // Events may also fire when a moving branch crosses a stationary pointer.
  if(x===move.x&&y===move.y)return;
  move.x=x;move.y=y;
  pending={x,y,weight:e.buttons ? .55 : e.target.closest?.('a,button,input') ? .7 : 1};
 }
 function update(ms,paused){
  if(!busy&&!pending)return;
  if(paused){clear();return}
  if(pending){
   const elapsed=ms-lastDrop;
   const distance=Math.hypot(pending.x-prevX,pending.y-prevY);
   if(elapsed===Infinity||elapsed>=186&&distance>=34||elapsed>=290&&distance>=11)start(ms);
   else if(distance<11)pending=null;
  }
  const rect=renderer&&busy?canvas.getBoundingClientRect():null;
  let count=0;busy=false;
  for(const d of pool){
   if(!d.live)continue;
   const age=(ms-d.start)/life;
   if(age>=1||d.node.parentElement?.open===false){
    d.live=false;d.node.remove();continue;
   }
   busy=true;
   const r=2+48*(1-pow(1-age,1.55));
   const amp=d.weight*clamp(age*18)*pow(1-age,1.22);
   const c=d.pen;
   c.clearRect(-half,-half,size,size);
   ring(c,r,.62*amp);
   ring(c,r-9.5,.32*amp*clamp((r-10)/6));
   ring(c,r-17,.13*amp*clamp((r-18)/6));
   if(!rect||!rect.width||!rect.height||amp<.035)continue;
   const x=d.x-rect.left,y=d.y-rect.top;
   if(x<-half||x>rect.width+half||y<-half||y>rect.height+half)continue;
   const j=4*count++;
   waves[j]=x;waves[j+1]=y;waves[j+2]=r;waves[j+3]=amp;
  }
  if(count)U.waveSize.value.set(rect.width,rect.height);
  U.waveCount.value=count;
 }
 window.addEventListener('pointermove',move,{capture:true,passive:true});
 for(const event of ['blur','pagehide','resize'])window.addEventListener(event,clear);
 document.addEventListener('visibilitychange',clear);
 return {update,limit};
})();
const waterGLSL=`
 uniform int waveCount;
 uniform vec4 waveData[${water.limit}];
 uniform vec2 waveSize;
 vec4 throughWater(vec4 clip){
  if(waveCount==0)return clip;
  vec2 p=(clip.xy/clip.w*vec2(.5,-.5)+.5)*waveSize;
  vec2 shift=vec2(0.);
  for(int i=0;i<${water.limit};i++){
   if(i>=waveCount)break;
   vec4 wave=waveData[i];
   vec2 delta=p-wave.xy;
   float d2=dot(delta,delta);
   if(d2>3136.)continue;
   float d=sqrt(d2+.001);
   float u=d-wave.z;
   float slope=smoothstep(0.,3.6,abs(u+2.))-smoothstep(0.,3.6,abs(u-2.));
   float echo=smoothstep(0.,3.,abs(u+11.5))-smoothstep(0.,3.,abs(u+7.5));
   shift+=delta/d*wave.w*(1.55*slope+.61*echo*smoothstep(10.,16.,wave.z));
  }
  clip.xy+=shift*vec2(2.,-2.)*clip.w/waveSize;
  return clip;
 }
`;

const lines={pos:[],color:[],meta:[]},dots={pos:[],color:[],meta:[]},haze={pos:[],color:[],meta:[]};
const anchor=[], angles=[],spines=[];
function add(set,p,rgb,k,at,size){
 set.pos.push(p.x,p.y,p.z);set.color.push(...rgb);set.meta.push(k,at,size);
}
const color=(r,g,b,t=1)=>[r*t,g*t,b*t];
function stroke(a,b,rgb,k=-2,at=0,end=at){
 add(lines,a,rgb,k,at,1);add(lines,b,rgb,k,end,1);
}
function path(curve,n,rgb,k,start,end,beads=0){
 let prev=curve.getPoint(0);
 for(let i=1;i<=n;i++){
  const p=curve.getPoint(i/n),at=start+(end-start)*i/n;
  stroke(prev,p,rgb,k,at-(end-start)/n,at);
  if(rand()<beads)add(dots,p,color(.42,1,.89,.45+rand()*.6),k,at,1.1+rand()*2.5);
  prev=p;
 }
}
const spline=points=>new T.CatmullRomCurve3(points,false,'catmullrom',.56);
const heart=y=>new V(.30*sin(y*1.42)-.07*y+.025*y*y,y,.18*sin(y*1.31+.5));
function whirl(y,phase,radius){
 return heart(y).add(polar(radius,phase-y*1.58+sin(y*.92)*.32,0));
}
function lum(p,size,brightness,k=-2,at=0,warm=false){
 if(!renderer)return;
 add(haze,p,warm?color(1,.54,.12,brightness):color(.045,.88,.69,brightness),k,at,size);
}
// Continuous tapered tubes. Parallel transport keeps the highlights steady as
// a cable twists from a root, around the heartwood and out to its branch.
const skins={section:[],pos:[],norm:[],paint:[],index:[],pivot:[]};
const glass={pos:[],norm:[],paint:[],index:[],pivot:[]};
const crossSections=new Map();
function cable(curve,width,divs,edges,branch,material,at=0,end=1){
 if(!renderer)return;
 if(!crossSections.has(edges)){
  crossSections.set(edges,Array.from({length:edges},(_,i)=>[cos(tau*i/edges),sin(tau*i/edges)]))
 }
 const section=crossSections.get(edges);
 const side=new V(1,0,0),bi=new V(),center=new V(),tangent=new V();
 for(let i=0;i<=divs;i++){
  const t=i/divs;
  curve.getPoint(t,center);curve.getTangent(t,tangent);
  if(Math.abs(tangent.dot(side))>.995)side.set(0,0,1);
  bi.crossVectors(tangent,side).normalize();
  side.crossVectors(bi,tangent).normalize();
  const radius=width(t);
  for(let j=0;j<edges;j++){
   const c=section[j][0],s=section[j][1];
   const nx=side.x*c+bi.x*s,ny=side.y*c+bi.y*s,nz=side.z*c+bi.z*s;
   const ix=skins.pos.length/3,step=j===edges-1?1-edges:1;
   skins.pos.push(center.x+nx*radius,center.y+ny*radius,center.z+nz*radius);
   skins.norm.push(nx,ny,nz);
   skins.paint.push(branch,at+(end-at)*t,material);
   skins.section.push(c,s);
   skins.pivot.push(center.x,center.y,center.z);
   if(i)skins.index.push(ix-edges,ix-edges+step,ix,ix,ix-edges+step,ix+step);
  }
 }
}
// A leaf is a pair of reflective folded triangles on each side of a keel.
const leafAxis=new V(.13,1,.07),leafFace=new V(),leafEdge=new V();
const leafPoints=Array.from({length:8},()=>new V());
function facet(a,b,c,base,k,at,shade){
 const face=leafFace.subVectors(b,a).cross(leafEdge.subVectors(c,a)).normalize();
 glass.pos.push(a.x,a.y,a.z,b.x,b.y,b.z,c.x,c.y,c.z);
 for(let i=0;i<3;i++){
  glass.norm.push(face.x,face.y,face.z);
  glass.paint.push(k,at,shade);
  glass.pivot.push(base.x,base.y,base.z)
 }
}
function leaf(base,axis,length,width,k,at,shade){
 const twist=signed()*1.65; // Keep the seeded layout identical for Canvas 2D.
 if(!renderer)return;
 const [n,side,normal,center,left,right,end,keel]=leafPoints;
 n.copy(axis).normalize();side.crossVectors(n,leafAxis).normalize().applyAxisAngle(n,twist);
 normal.crossVectors(side,n).normalize();
 center.copy(base).addScaledVector(n,length*.41);
 left.copy(center).addScaledVector(side,-width);right.copy(center).addScaledVector(side,width);
 end.copy(base).addScaledVector(n,length);keel.copy(center).addScaledVector(normal,width*.74);
 facet(left,base,keel,base,k,at,shade);facet(base,right,keel,base,k,at,shade);
 facet(keel,right,end,base,k,at,shade);facet(left,keel,end,base,k,at,shade);
}
function reflectiveSurface(data,leaves){
 if(!renderer)return;
 const geo=new T.BufferGeometry();
 for(const [a,b] of [['position',data.pos],['normal',data.norm],['paint',data.paint]])geo.setAttribute(a,new T.Float32BufferAttribute(b,3));
 geo.setAttribute('pivot',new T.Float32BufferAttribute(data.pivot,3));
 if(data.index.length)geo.setIndex(data.index);
 if(!leaves)geo.setAttribute('crossSection',new T.Float32BufferAttribute(data.section,2));
 const vertexShader=motionGLSL+`
 attribute vec3 paint;
 ${leaves?'':'attribute vec2 crossSection; varying vec2 section;'}
 attribute vec3 pivot;
 varying vec3 nrm,viewP,params;
 varying float localFlare,signalGlow,maturity,altitude;
 void main(){
   vec3 p=position;
   float id=paint.x;
   ${leaves?'':'section=crossSection;'}
   float mask=selected(id);
   float age=paint.y;
   // Thicken each wire from its centerline and grow each leaf from its hinge.
   float since=growthTime(pivot,id,age);
   maturity=smoothstep(-.23,.24,since);
   ${leaves?'if(maturity<.012){gl_Position=vec4(2.,2.,2.,1.);return;}':''}
   vec3 coord=pivot;
   p=mix(pivot,position,maturity);
   ${leaves?`
   float breeze=sin(time*1.61+dot(pivot,vec3(3.9,.8,1.7)));
   p.y+=length(p-pivot)*breeze*.3;
   p.x+=breeze*.14*(p.y-pivot.y);
   p.xy+=gust*vec2(.49,-.23)*length(p-pivot);
   p=mix(pivot,p,1.+year.y*.27-year.w*.34);
   p=unfold(p-idleOffset(coord),id,age)+idleOffset(coord);
   `:`p=unfold(p,id,age);`}
   vec4 mv=modelViewMatrix*vec4(p,1.);
   gl_Position=throughWater(projectionMatrix*mv);
   altitude=p.y;nrm=normalMatrix*normal;viewP=mv.xyz;params=paint;
   localFlare=mask;signalGlow=max(dataPulse(id,age),previewPulse(id,age))+.92*front(since);
 }`;
 const fragmentShader=lightGLSL+`
 uniform vec3 pointerLight;
 uniform vec2 stageSize;
 uniform float time,travel,strength;
 ${leaves?'':'varying vec2 section;'}
 varying vec3 nrm,viewP,params;
 varying float localFlare,signalGlow,maturity,altitude;
 void main(){
   if(maturity<.012)discard;
   vec3 N=normalize(nrm);
   if(!gl_FrontFacing)N=-N;
   vec3 V=normalize(-viewP),R=reflect(-V,N);
   float f=pow(max(0.,1.-abs(dot(V,N))),2.4);
   float key=clamp(dot(N,normalize(vec3(.55,.86,.41))),0.,1.);
   float side=clamp(dot(N,normalize(vec3(-.85,.36,.13))),0.,1.);
   float a=params.y,m=params.z;
   float pulse=exp(-abs(fract(travel*.72+time*.28-a*.9)-.5)*26.);
   float nearSide=smoothstep(-3.6,2.3,viewP.z+17.);
   float depth=.39+.68*nearSide;
   vec3 ice=lightAt(0,altitude),green=lightAt(2,altitude),warm=lightAt(4,altitude);
   vec3 hue=mix(ice,green,clamp(a*1.45-.2,0.,1.));
   vec3 jewel=lightAt(1,altitude),orchid=lightAt(3,altitude);
   float lens=1.-smoothstep(.0,1.,length(gl_FragCoord.xy-pointerLight.xy)/max(45.,stageSize.y*.18));
   float caustic=lens*lens*pointerLight.z;
   float wake=gleam(altitude);
   float run=cos(viewP.y*3.15+viewP.x*.89-time*2.7);
   float skim=pow(max(0.,run),14.);
   float amber=pow(max(0.,dot(R,normalize(vec3(-.81,.43,.42)))),24.);
   vec3 pigment=mix(hue,warm,localFlare*.95);
   vec3 col;
   ${leaves?`
   // Polished two-sided facets refract the overhead light into distinct hues.
   float upper=smoothstep(4.2,7.74,altitude+.5*sin(params.x*3.+a*8.));
   float rim=pow(f,.72);
   float hueShift=clamp(upper*.85+.5*(m-.5)+rim*.25,0.,1.);
   vec3 body=mix(jewel,green,hueShift);
   body=mix(body,orchid,clamp(.71*(1.-nearSide)+smoothstep(.60,1.,m)*.6,0.,1.));
   body=mix(body,warm,smoothstep(.93,.99,m)*.93);
   float b=clamp(.14+.48*m+.42*upper-.24*rim,.0,1.);
   vec3 seasonal=year.x*mix(vec3(.39,.085,.31),vec3(1.,.59,.74),b)
                +year.y*mix(vec3(.015,.24,.29),vec3(.49,1.,.39),b)
                +year.z*mix(vec3(.73,.025,.07),vec3(1.32,.65,.055),b)
                +year.w*mix(vec3(.10,.31,.68),vec3(.85,.99,1.15),b);
   body=mix(body,seasonal,.87*dot(year,vec4(1.)));
   pigment=mix(body,warm,localFlare*.94);
   float spec=pow(max(0.,dot(R,normalize(vec3(.24,.56,.74)))),14.);
   float streak=pow(max(0.,1.-abs(R.y-.26)),22.);
   col=pigment*(.25+.65*key+.29*side+.41*rim+.21*pulse+localFlare*.16)*(.64+.46*m);
   col+=mix(ice,vec3(1.),.75)*(spec*.84+streak*.39+skim*.19);
   col+=warm*amber*.31+caustic*(mix(body,vec3(1.),.53)*(.4+spec+rim*.45));
   col+=wake*(.24+rim*.52)*mix(orchid,vec3(1.),.64);
   `:`
   // Studio strip reflections on interleaved graphite, silver and amber wires.
   float strip=pow(max(0.,1.-abs(R.x-.42)),13.);
   float line=pow(max(0.,1.-abs(R.y+.25)),16.);
   float rim=pow(max(0.,1.-abs(R.x+.87)),22.);
   vec3 shine=mix(ice,vec3(1.),.72)*strip+jewel*.81*line+mix(orchid,vec3(1.),.68)*rim;
   vec3 metal=mix(vec3(.025,.032,.068),mix(jewel,vec3(.83,.89,1.),.50),m*.69);
   col=metal*(.10+key*.62+side*.19)+pigment*(f*.81+.032)*(.58+.38*m)+shine*(.48+.52*m);
   if(m>.85)col=vec3(.28,.08,.015)+warm*(.15+side*.51+key*.84)+shine*vec3(.92,.69,.41);
   if(m<.05)col=pigment*(.81+f+.47*pulse)+mix(ice,vec3(1.),.48)*.25;
   col+=pigment*(.24*pulse+localFlare*(.28+.52*pulse));
   col+=vec3(.84,.97,1.)*strip*skim*.5+amber*warm*.23;
   col+=jewel*.084*(1.-m)+(.36*caustic+.43*wake)*(pigment+shine);
   // Cylindrical coordinates follow the transported frame of each limb.
   // Grain and pores stay fixed to the wood when the visitor turns the tree.
   float wood=walnutAt(altitude);
   if(wood>0.){
    vec2 q=normalize(section);
    float path=a*24.+params.x*1.815;
    float curl=sin(path+q.x*3.)+.52*sin(2.6*path+q.y*2.);
    float grain=dot(q,vec2(13.,8.))+1.42*curl;
    float thread=.5+.5*sin(grain);
    float pores=.5+.5*cos(grain*2.4+sin(4.*path));
    float cut=.24+.27*thread+.18*pores+.13*sin(path*.72)+.21*(m-.3);
    vec3 bark=mix(vec3(.106,.041,.031),vec3(.61,.328,.172),clamp(cut,0.,1.));
    vec3 honey=vec3(1.,.67,.369);
    // Fine luminous seams separate the wood laminations.
    if(m>.85)bark=vec3(.63,.346,.171);
    if(m<.05)bark=mix(vec3(.35,.127,.057),vec3(.88,.508,.233),thread*.74);
    vec3 finished=bark*(.49+.81*key+.28*side+.19*thread);
    finished+=honey*(.14*f+.04*line+.19*rim+.16*strip+.09*amber);
    // Satin highlights pick up the sky as the trunk turns in the light.
    vec3 sky=year.x*vec3(1.,.76,.7)+year.y*vec3(.85,.99,.82)
            +year.z*vec3(1.,.81,.52)+year.w*vec3(.71,.85,1.);
    finished+=sky*(.22*strip+.4*amber)*(.61+caustic);
    float polish=.34+.24*thread+.32*strip;
    finished+=honey*(.075*pulse+.35*caustic*polish+.45*localFlare*(.56+pulse));
    if(m<.05||m>.85){
     float trace=1.-smoothstep(.01,.095,abs(fract(a-.22*time+.132*params.x)-.5));
     finished+=honey*(.12+.16*skim+.16*pulse+.52*trace+.42*caustic);
     finished+=sky*(.14*strip+.32*trace);
    }
    float edge=4.*wood*(1.-wood);
    col=mix(col,finished,wood)+edge*honey*(.49+.38*f);
    ice=mix(ice,vec3(.97,.45,.17),wood);
    warm=mix(warm,vec3(1.,.78,.48),wood);
    jewel=mix(jewel,vec3(.39,.17,.09),wood);
    orchid=mix(orchid,vec3(.85,.49,.21),wood);
   }


   `}
   vec3 charged=mix(ice,warm,smoothstep(.28,.72,a));
   float shade=strength*(1.-localFlare)*smoothstep(.33,.77,a)*step(-.1,params.x);
   col=(col+charged*signalGlow*(.46+.16*m))*depth;
   col=mix(col,jewel*.15+orchid*.055,(1.-nearSide)*.39);
   // Roll off bright reflections without clipping the coloured facets to white.
   col=col/(.89+.19*max(col.r,max(col.g,col.b)));
   gl_FragColor=vec4(col*(1.-.52*shade),1.);

 }`;
 const shader=new T.ShaderMaterial({vertexShader,fragmentShader,uniforms:U,side:T.DoubleSide});
 const mesh=new T.Mesh(geo,shader);mesh.frustumCulled=false;(leaves?crown:group).add(mesh);
}
const motionGLSL=lightGLSL+waterGLSL+`
 uniform float time,selectedId,strength,scale,travel,gather,flow;
 uniform float sprout[7],focus[7];
 uniform float entry,branchTime;
 float previewPulse(float k,float u){
  if(k<0.||abs(k-selectedId)>.3||branchTime>1.28||u>1.14)return 0.;
  return 1.-smoothstep(.012,.14,abs(u-(branchTime*1.08-.09)));
 }
 float selected(float id){
  if(id<0.||id>=7.)return 0.;
  return focus[int(id)];
 }
 // The first pulse takes the same route and time as the incoming data.
 // Positive values are seconds since the growing front passed this joint.
 float growthTime(vec3 p,float k,float u){
  if(entry>=1.)return 2.;
  float clock=entry*4.12;
  if(k< -5.5)return 2.;
  if(k< -4.5)return clock-(p.y*.43-.05);
  if(k< -3.5)return 2.;
  if(k< -2.5)return clock-(p.y*.43+.01);
  if(k< -1.5)return clock-(p.y*.435-.08);
  if(u>1.15)return 2.;
  float tip=.104*k;
  float due=.27+2.34*clamp((u-.024)/.73,0.,1.)+tip;
  due+=max(0.,u-.754)*1.93;
  if(p.y<.45)due=mix(-.10,due,smoothstep(.0,.45,p.y));
  return clock-due;
 }
 float front(float since){
  return 1.-smoothstep(.035,.31,abs(since-.025));
 }
 vec3 idleOffset(vec3 p){
  return vec3((.033*sin(time*.71+p.y*.79+length(p.xz)*.81)+.021*sin(time*1.36+p.x*1.8+p.z))*max(0.,p.y-3.)*.48,0.,0.);
 }
 vec3 unfold(vec3 p,float id,float progress){
  p+=idleOffset(p);
  float exposed=smoothstep(2.6,7.3,p.y)*(.18+.06*sin(p.x*3.3+time*4.+p.y*1.9));
  p.xy+=exposed*vec2(gust.x,-gust.y*.58);
  if(entry<.89&&p.y>.26){
   float h=smoothstep(.02,.82,entry);
   float top=smoothstep(.16,4.8,p.y);
   float unfoldAmount=(1.-h)*top;
   p.xz*=1.-.179*unfoldAmount;
   p.y*=1.-.084*unfoldAmount;
  }
  if(id>=0.&&id<7.){
   float amount=sprout[int(id)];
   float lift=amount*smoothstep(.39,1.,progress);
   p.xz*=1.+.115*lift;
   p.y+=lift*(.25+.11*sin(3.*p.x+p.z));
  }
  return p;
 }
 float dataPulse(float k,float age){
   if(flow<0. || k<0. || age>1.17)return 0.;
   float t=flow-(1.68+.104*k+1.84*clamp((age-.024)/.73,0.,1.));
   float r=min(abs(t),min(abs(t-.635),abs(t-1.27)));
   return 1.-smoothstep(.025,.235,r);
 }`;


const cuttings=[];
function tipCluster(p,k,t,reach){
 cuttings.push({p,k,t});
 const n=5+Math.floor(rand()*8);
 // Leaves follow the radial sweep of the tip, with an occasional falling spray.
 const azimuth=Math.atan2(p.z,p.x);
 for(let j=0;j<6;j++){
  const base=p.clone().add(polar(rand()*.107,tau*rand(),signed()*.064));
  const d=polar(1,azimuth+signed()*1.69,.26+signed()*1.32);
  const len=(.079+rand()*.19)*(.91+reach);
  leaf(base,d,len,len*(.123+rand()*.092),k,t,rand());
 }
 if(rand()<.137&&p.y>4.2&&Math.hypot(p.x,p.z)>1.56){
  const length=.25+rand()*.78;
  const pendulum=spline([p,p.clone().add(polar(.099,azimuth,-length*.33)),p.clone().add(polar(.12,azimuth,-length))]);
  path(pendulum,9,color(.07,.74,.75,.21),k,t,.995,.52);
  lum(pendulum.getPoint(1),13,.17,k,1);
  add(dots,pendulum.getPoint(1),[.24,.96,.85],k,1,2.6);
 }
 for(let j=0;j<n;j++){
  const a=rand()*tau,rr=pow(rand(),.57)*reach;
  const q=p.clone().add(polar(rr,a,signed()*.55*reach));
  const light=.16+.62*rand(),gold=rand()>.88;
  const rgb=gold?color(1,.74,.34,light):color(.23+rand()*.52,.95,.68+rand()*.32,light);
  add(dots,q,rgb,k,t+.03*rand(),.75+pow(rand(),2)*2.45);
  if(j===0&&rand()>.47)lum(q,22+rand()*47,.102,k,t);
  if(j===1&&rand()>.48){
   const end=q.clone().add(new V(.06*signed(),.05*rand(),.045*signed()));
   stroke(q,end,rgb,k,t);
  }
 }
}
// Each limb divides into smaller tapered tendrils and sprays of luminous buds.
function fork(origin,dir,len,k,level,at,side){
 const heading=dir.clone().normalize();
 const bend=new V(signed(),signed()*.62,signed()).multiplyScalar(.22*len);
 const end=origin.clone().addScaledVector(heading,len).add(bend);
 end.y=Math.min(7.52, end.y);
 const control=origin.clone().lerp(end,.54).addScaledVector(bend,-.85);
 control.y-=len*.095;
 const curve=new T.QuadraticBezierCurve3(origin,control,end);
 const finish=at+(1-at)*(.43+rand()*.14);
 const light=.15+rand()*.58;
 path(curve,level===0?4:7,color(.18+.21*rand(),.82+rand()*.16,.77,light),k,at,finish,.18);
 if(level>0)cable(curve,u=>(.009+level*.006)*(1.-u*.8),6,5,k,.42,at,finish);
 if(level===0){
  tipCluster(end,k,finish,.096+rand()*.16);
  if(rand()>.88){add(dots,end,[.75,1,.95],k,1,3.8);lum(end,18,.36,k,1);}
  return;
 }
 for(let j=0;j<3;j++){
  const f=j===0?1:.38+.44*rand();
  const d=curve.getTangent(f).multiplyScalar(.78);
  const next=side+(j-1)*1.05+signed()*.56;
  d.add(polar(.58+rand()*.38,next,.06+.45*rand()));
  d.y=clamp(d.y,-.4,1.5);
  fork(curve.getPoint(f),d,len*(.48+rand()*.29),k,level-1,at+f*(finish-at),next);
 }
}
// Dimensions are expressed in local tree units. Growth proceeds around the trunk.
const spread=[3.09,2.61,1.16,2.57,3.17,2.17,1.92];
const height=[4.16,5.35,6.08,5.24,4.28,5.85,5.08];
const joins=[2.15,2.68,3.42,3.25,2.29,3.12,2.68];
for(let k=0;k<7;k++){
 const angle=3.02+k*tau/7, y=joins[k],r=spread[k],top=height[k];
 angles.push(angle);
 const P=whirl(y,angle+y*1.58,.19);
 const end=polar(r,angle,top);
 const limb=spline([P,
  P.clone().add(polar(.46,angle-.22,.58)),
  polar(r*.46,angle+.14,y+(top-y)*.57),
  polar(r*.72,angle-.12,y+(top-y)*.73),end]);
 anchor.push(limb.getPoint(.91));
 // Braided structural ribs become the main branches.
 const knots=[];
 for(let j=0;j<=27;j++){
  const f=j/27,h=f*y;
  const radius=.184+.19*(1-f)+.49*Math.exp(-h*3.66);
  let v=whirl(h,angle+y*1.58-.45*sin(y*.91)*f,radius);
  v.lerp(P,clamp((j-23)/4));knots.push(v);
 }
 for(let j=1;j<=27;j++)knots.push(limb.getPoint(j/27));
 const spine=spline(knots);
 spines.push(Array.from({length:81},(_,i)=>spine.getPoint(.031+.924*i/80)));
 const mass=t=>.009+.149*(1-pow(t,1.72))+.075*Math.exp(-t*21);
 cable(spine,mass,100,11,k,k%3===1?.24:.5,0,.79);
 if(renderer)for(let j=0;j<5;j++){
  const contour=[];
  for(let i=0;i<=74;i++){
   const u=i/74,offset=tau*j/5+u*12;
   const tangent=spine.getTangent(u);
   const perp=new V().crossVectors(tangent,new V(.24,.14,1)).normalize();
   perp.applyAxisAngle(tangent,offset);
   contour.push(spine.getPoint(u).addScaledVector(perp,mass(u)*.99));
  }
  cable(spline(contour),u=>(j===0?.021:.014)*(1-.84*u),83,5,k,j===0?.94:j===1||j===4?.0:.77,0,.79);
 }
 for(let h=0;h<3;h++){
  const offset=angle+h*.23,base=spine.getPoint(.126);
  const rootPath=spline([base,spine.getPoint(.045),knots[0],
   polar(1.2,offset+y*1.58,.075),polar(1.67,offset+y*1.58+.15,.02),
   polar(2.2+rand()*.63,offset+y*1.58+.39,-.04)]);
  cable(rootPath,u=>(.066-h*.012)*(1-u)+.002,27,7,k,h===1?.02:.48,.11,0);
 }


 for(let i=0;i<16;i++){
  const phase=rand()*tau,off=.25+.76*rand(),brightness=.1+pow(rand(),3)*.74;
  const strand=[];
  for(let j=0;j<=14;j++){
   const f=j/14,h=f*y;
   const radius=(.28+.21*pow(1-f,2)+.58*Math.exp(-h*4.3))*(.68+rand()*.11+.32*off);
   const pos=whirl(h,angle+y*1.58+sin(phase)*.65*(1-f),radius);
   if(j>11)pos.lerp(P,(j-11)/3*.78);
   strand.push(pos);
  }
  for(let j=1;j<=14;j++){
   const f=j/14,p=limb.getPoint(f);
   const radius=(1-f)*.165*off+.013;
   p.add(polar(radius,phase+f*6,radius*sin(phase*3+f*9)));
   strand.push(p);
  }
  const rgb=i%8===0?color(.92,.73,.33,brightness):color(.16+rand()*.18,.92,.79+rand()*.2,brightness);
  path(spline(strand),62,rgb,k,0,.78,.045);
 }
 for(let j=0;j<15;j++){
  const f=.165+.805*j/14;
  const origin=limb.getPoint(f);
  const dir=polar(.57+rand()*.48,angle+(j%2?1:-1)*(.68+rand()*.63),.23+rand()*.94);
  const l=(.48+.44*rand())*(1.13-f*.37);
  fork(origin,dir,l,k,2,.37+f*.39,angle+(j%2?1:-1)*.89);
 }
 for(let j=0;j<4;j++){
  fork(end,polar(.72,angle+signed()*1.2,rand()*.94+.22),.49+rand()*.22,k,2,.76,angle);
 }
 lum(anchor[k],58,.35,k,.71,true);
 add(dots,anchor[k],[1,.88,.43],k,.71,5);
}
// Continuously twisting vascular strands and an outer double helix.
for(let j=0;j<44;j++){
 const controls=[],phase=rand()*tau,max=3.4+rand()*1.23,rr=.55+.55*rand();
 for(let i=0;i<=26;i++){
  let y=max*i/26;
  const radius=(.35+.52*Math.exp(-4*y)+.044*cos(3*y+phase))*(1-pow(i/26,3))*rr;
  controls.push(whirl(y,phase,radius));
 }
 path(spline(controls),57,color(.045,.31,.29,.18+rand()*.52),-2,.01,.43,.035);
}
const ribbon=[];
for(let j=0;j<14;j++){
 const strand=[];
 for(let i=0;i<=54;i++){
  const f=i/54,y=.13+f*4.54;
  const phase=.248+(j/13-.5)*(.75+.27*sin(8*f));
  const radius=(1.39-.65*f+.111*sin(phase*6+f*7))*(1-f*f*f*.96);
  strand.push(heart(y).add(polar(radius,phase-.50-y*3.52,0)));
 }
 ribbon.push(spline(strand));
 if(j===0||j===13||j===6)cable(ribbon[j],u=>(j===6?.014:.02)*(1.-u*.84),126,6,-3,j===13?.03:j===0?.99:.49);
 path(spline(strand),115,j%4===0?color(1,.64,.23,.86):color(.12,.9,.79,.21+rand()*.37),-3,0,1,.093);
}
// Tapered metal stitches suspended between the two sides of the helix.
for(let i=0;i<118;i++){
 const f=i/118,a=ribbon[0].getPoint(f),b=ribbon[13].getPoint(f+.002);
 const c=color(.62,.97,1.,i%4===0?.65:.28);
 stroke(a,b,c,-3,f);
 if(i%4===0)add(dots,a,[.97,.72,.4],-3,f,2.4);
}
// Points flowing through a wide corkscrew are drawn in as the visitor scrolls.
for(let i=0;i<1250;i++){
 const f=rand(),a=rand()*tau,rr=rand();
 add(dots,new V(a,rr,rand()),i%4?color(.33,1.,.84,.38+rr*.33):color(1,.71,.34,.63),-5,f,.71+rr*1.96);
}
// Branching roots trace the ground and dissolve into points.
for(let i=0;i<86;i++){
 const a=rand()*tau,reach=.95+pow(rand(),.56)*2.72;
 const strand=[whirl(.66+rand()*.5,a+1.67,.23),whirl(.32,a+.74,.4)];
 for(let j=0;j<=9;j++){
  let u=j/9;
  const p=polar(.5+reach*u,a+.5*pow(1-u,3)+signed()*.115,.06+rand()*.05-.17*u);
  strand.push(p);
  if(j>1&&rand()>.65){
   path(spline([p,p.clone().add(polar(.27,a+.62,.02)),p.clone().add(polar(.64,a+signed()*.81,0))]),6,color(.12,.72,.59,rand()*.36),-2,0,.06,.4);
  }
 }
 path(spline(strand),42,color(.18,.91,.77,.046+rand()*.32),-2,.08,0,.22);
}
for(let i=0;i<7;i++){
 const radius=[.91,1.33,2.34,2.43,3.39,3.44,4.12][i];
 for(let j=0;j<220;j++){
  if(i===3&&j%8<3||i===5&&j%2)continue;
  const a=tau*j/220;
  stroke(polar(radius,a,-.09),polar(radius,a+tau/220,-.09),color(.2,.93,.82,.09+rand()*.11));
 }
}
for(let i=0;i<2800;i++){
 const r=rand()*7,p=polar(r,rand()*tau,-.1+rand()*.06);
 add(dots,p,color(.31,.93,.81,Math.max(0,.72-r*.12)*rand()),-2,.04,rand()*1.7+.4);
}
// Segmented light tracks are fixed to the base of the model.
for(let ring=0;ring<4;ring++){
 const rad=1.1+ring*.53;
 for(let j=0;j<160;j++){
  const angle=tau*j/160,accent=(j%10===0);
  const di=accent?.096:.036;
  const rgb=color(.21,.86,.93,accent?.68:.36);
  if(ring!==0)stroke(polar(rad,angle,-.04),polar(rad+di,angle,-.04),rgb,-6,j/160);
  if(j%20<=11)stroke(polar(rad-.04,angle,-.04),polar(rad-.04,angle+.0393,-.04),rgb,-6,j/160);
  if(j%40===8){add(dots,polar(rad,angle,-.04),[.42,1.,.94],-6,j/160,3.5);lum(polar(rad,angle,-.04),19,.45)}
 }
}
for(let i=0;i<960;i++){
 const p=polar(.37+rand()*4.65,rand()*tau,rand()*8.4-.3);
 const light=.08+rand()*.41;
 add(dots,p,i%6?color(.22,.99,.84,light):color(1,.79,.36,light),-4,rand(),.63+rand()*1.77);
}
for(let i=0;i<7;i++){
 for(let j=0;j<110;j++){
  add(dots,anchor[i],color(1,.81,.31,.53+rand()*.41),i,rand()+2,1.3+rand()*2.7);
 }
}
lum(new V(0,.1,0),324,.28);
for(let j=0;j<=72;j++){
 const y=4*j/72;
 lum(heart(y),70+40*rand(),.025);
}
for(let k=0;k<7;k++)lum(anchor[k],117,.26,k,.71,true);
lum(new V(0,3.31,0),315,.09);


// Pin a series of tiny light guides to the actual braids. Each light has
// a short tail, and the selected branch carries a stronger travelling signal.
for(let k=0;k<7;k++){
 for(let i=0;i<160;i++){
  const f=i/159, p=spines[k][i>>1].clone();
  if(i%2===1)p.lerp(spines[k][(i>>1)+1],.5);
  const phase=f*16+k*.53;
  const r=.18*(1-f)+.044;
  p.x+=r*cos(phase);p.z+=r*sin(phase);
  add(dots,p,k%3===0?[1,.72,.33]:[.5,1,.91],k,.025+f*.73,-3.7);
  if(i%4===0)add(haze,p,k%3===0?[.57,.35,.17]:[.12,.42,.33],k,.025+f*.73,-25);
 }
}
// Branch ids and the distance along each filament let light climb from the roots.
const vertex=motionGLSL+`
attribute vec3 hue;
attribute vec3 info;

uniform vec3 tint;
varying vec3 v;
void main(){
 vec3 p=position;
 float k=info.x,t=info.y;
 float hit=selected(k);
 float alpha=1.;
 if(k < -5.5){
   alpha=.44+.51*smoothstep(.62,1.,cos(t*18.849-time*1.4-travel*3.));
 } else if(k < -4.5){
   float f=fract(t+time*.127+travel*.29+entry*.52);
   float y=.13+f*4.54, a=-.35-3.52*y+position.x*.09;
   float r=(1.29-.68*f+.33*position.y)*(1.-f*f*f*.94);
   r+=(1.-smoothstep(.0,.25,f))*1.5*position.z*gather;
   p=vec3(.3*sin(y*1.42)-.07*y+.025*y*y+r*cos(a),y+.09*position.z,.18*sin(y*1.31+.5)+r*sin(a));
   alpha=(.28+.72*gather)*smoothstep(.0,.07,f)*(1.-smoothstep(.76,1.,f));
 } else if(k < -3.5){
   p.y+=.23*sin(t*63.+time*.59)+.12*sin(time+t*14.);
   p.x+=.09*cos(t*36.+time*.48);
 }
 float since=growthTime(p,k,t);
 if(k>=0.&&t<1.15)p=unfold(p,k,t);
 if(entry<1.&&since<.24&&t<1.15){
   float grown=smoothstep(-.24,.24,since);
   float ghost=1.-grown;
   if(k>=0.){
    // A sparse, moving constellation of glass dust condenses into the crown.
    float a=ghost*(.74+.32*cos(p.y*2.4+time*.93));
    float wobble=.15*sin(p.x*6.+p.y*4.+time*1.35);
    float radius=1.+ghost*(.07+wobble);
    p.xz=mat2(cos(a),sin(a),-sin(a),cos(a))*p.xz*radius;
    p.y+=ghost*(wobble*1.5+.36*sin(time+position.z*2.9));
    float dust=(info.z>0. && info.z<5.) ? .17 : .018;
    alpha*=mix(dust,grown+.38*front(since),grown);
   }else{
    alpha*=.025+.975*grown;
   }
 }
 if(t>=2.){
   float f=fract(t*6.03+time*.23+travel*.62);
   float radius=(1.-f)*(.35+1.59*fract(t*29.));
   float az=t*130.+f*8.5;
   p+=vec3(cos(az)*radius, (f-1.)*1.4+radius*sin(az)*.45, sin(az)*radius);
   alpha=hit*min(1.,f*5.)*(.52+gather*.85);
 }
 vec4 mv=modelViewMatrix*vec4(p,1.);
 gl_Position=throughWater(projectionMatrix*mv);
 float depth=clamp(1.+(mv.z+17.)*.17,.27,1.55);
 float phase=fract(time*.245+travel*.64+k*.14-t*.87);
 float glint=exp(-pow(min(phase,1.-phase),2.)*620.);
 float gain=.77+.23*sin(dot(position,vec3(14.7,12.8,4.5))+time*1.17);
 if(k< -2.5 && k> -3.5){
   float pass=pow(max(0.,cos(t*14.-time*2.42-travel*4.)),8.);
   gain=.78+.45*sin(t*16.-time*2.-travel*4.)+pass*2.03;
 }
 vec3 lightColor=lightInk(hue,p.y);
 if(k>=0.&&t<1.15&&t>.65){
  float hueBias=smoothstep(.4,2.8,-mv.z-17.)*.78;
  lightColor=mix(lightColor,lightAt(3,p.y)*max(hue.g,hue.r),hueBias);
 }
 vec3 base=mix(lightColor,lightAt(4,p.y)*max(hue.g,hue.r)*1.15,hit*.91);
 float wave=max(dataPulse(k,t),previewPulse(k,t))+front(since)*.94;
 if(k>=0.&&t>.78&&t<1.15)alpha*=.61;
 if(k>=0.)alpha*=1.-.56*strength*(1.-hit)*smoothstep(.34,.72,t);
 alpha*=1.+.53*gleam(p.y);
 float marker=1.;
 if(info.z<0.){
  float head=fract(time*.156+k*.373+travel*.232+entry*.312);
  float age=(head*1.33-.14-t)/.112;
  marker=smoothstep(-.12,.025,age)*(1.-smoothstep(.02,1.04,age));
  alpha*=marker*(1.12+.78*hit);
 }
 base=mix(base,lightAt(4,p.y)*max(hue.r,hue.g),min(.88,wave*.64));
 // Limit this pass to the fibres on the roots, branches and spiral.
 // The outer light tracks, floating dust and flowers retain the room light.
 if(woodline>0.){
  bool limb=k>=0.&&t<.9;
  bool rootWire=k== -2.&&(t>0.||position.y>0.);
  bool ribbon=k== -3.||k== -5.;
  if(limb||rootWire||ribbon){
   float wood=walnutAt(p.y);
   if(limb)wood*=1.-smoothstep(.77,.9,t);
   float goldThread=smoothstep(.02,.21,hue.r-hue.b);
   float power=max(hue.r,max(hue.g,hue.b));
   vec3 chestnut=mix(vec3(.29,.117,.048),vec3(.94,.59,.274),goldThread);
   if(ribbon)chestnut=mix(vec3(.7,.34,.156),vec3(1.,.82,.51),goldThread);
   if(info.z<0.)chestnut=vec3(.92,.53,.235);
   vec3 woodInk=mix(chestnut,vec3(1.,.76,.46),clamp(wave*.8+.58*hit,0.,1.));
   base=mix(base,woodInk*power,wood);
  }
 }

 v=base*depth*alpha*gain*(1.+glint*.74+hit*.24+wave*.6);
 gl_PointSize=clamp(abs(info.z)*scale*(.84+.16*depth)*(1.+hit*.29+glint*.35)*(.38+.62*marker),.7,475.);
}`;
function model(data,kind,intensity){
 const geo=new T.BufferGeometry();
 for(const [name,list] of [['position',data.pos],['hue',data.color],['info',data.meta]])geo.setAttribute(name,new T.Float32BufferAttribute(list,3));
 const fs='varying vec3 v; void main(){float bright='+intensity.toFixed(3)+';'+
 (kind==='glow'?'bright*=pow(max(0.,1.-2.*length(gl_PointCoord-.5)),3.);':kind==='point'?'bright*=1.-smoothstep(.20,.5,length(gl_PointCoord-.5));':'')+
 'gl_FragColor=vec4(v*bright,max(max(v.r,v.g),v.b)*bright);}';
 const mat=new T.ShaderMaterial({vertexShader:vertex,fragmentShader:fs,uniforms:U,blending:T.AdditiveBlending,premultipliedAlpha:true,transparent:true,depthWrite:false,depthTest:kind!=="glow"});
 const obj=kind==='line'?new T.LineSegments(geo,mat):new T.Points(geo,mat);
 obj.frustumCulled=false;group.add(obj);
}
// The fine glass floor is part of the same coordinate system as the tree.
// Sample lower cables for their reflections. A moving surface breaks the
// reflected lines into soft, horizontally scattered glints.
function makePool(){
 const pool=[],ink=[],marks=[];
 const put=(pos,c,weight,kind,seed=rand())=>{
  pool.push(pos.x,pos.y,pos.z);ink.push(...c);marks.push(weight,kind,seed);
 };
 const segment=(pos,end,c,kind,seed=rand())=>{put(pos,c,0,kind,seed);put(end,c,0,kind,seed)};
 for(let i=0;i<3200;i++){
  const d=.075+Math.pow(rand(),1.45)*2.37,k=Math.floor(rand()*7);
  const at=clamp(d/joins[k])*.50;
  const point=spines[k][Math.floor(80*at)].clone();
  const w=.034+d*.09;
  point.y=-d-.136;
  point.x+=signed()*w;point.z+=signed()*w;
  const b=(.22+.78*rand())*Math.pow(1.-d/2.6,2)*.39;
  const hue=k===1||k===6?color(1,.60,.21,b*.75):color(.12,.99,.86,b);
  segment(point,point,hue,0);
 }
 for(let i=0;i<1200;i++){
  const r=.33+3.59*rand(),angle=rand()*tau;
  const p=polar(r,angle,-.14-rand()**2*.83);
  segment(p,p,color(.10,.88,.91,(1-r*.17)*rand()*.23),1);
 }
 // Thin interrupted traces along the rings catch the light in succession.
 for(let n=0;n<4;n++){
  const radius=[1.18,2.37,3.27,4.06][n];
  for(let i=0;i<300;i++){
   const a=i*tau/300;
   if(i%75>64)continue;
   const drift=.006*sin(a*12);
   const p=polar(radius+drift,a,-.076);
   const q=polar(radius+drift,a+tau/300,-.076);
   const c=n===1?color(1,.61,.24,.38):color(.12,.94,.83,.68);
   segment(p,q,c,2+n,a);
   if(i%5===0)segment(p,polar(radius+(i%25===0?.095:.038),a,-.073),c,2+n,a);
  }
 }
 const geometry=new T.BufferGeometry();
 for(const [name,values] of [['position',pool],['ink',ink],['mark',marks]])geometry.setAttribute(name,new T.Float32BufferAttribute(values,3));
 const pair=Float32Array.from({length:pool.length/3},(_,i)=>i%2-.5);
 geometry.setAttribute('edge',new T.BufferAttribute(pair,1));
 const material=new T.ShaderMaterial({uniforms:U,depthTest:true,depthWrite:false,transparent:true,blending:T.AdditiveBlending,premultipliedAlpha:true,
 vertexShader:lightGLSL+waterGLSL+`
  attribute float edge;
  attribute vec3 ink,mark;
  uniform float time,travel,flow,entry;
  varying vec3 v;
  void main(){
   vec3 p=position;
   float n=mark.y,s=mark.z;
   float launch=1.-smoothstep(.05,.57,entry);
   float tide=1.-smoothstep(.0,.32,abs(flow-1.82));
   vec4 mv=modelViewMatrix*vec4(p,1.);
   if(n<1.5){
    float phase=sin(p.y*79.+time*2.04)+.44*sin(p.y*162.-time*2.7);
    float wobble=(.17-p.y)*phase;
    mv.x+=.14*wobble+edge*(.027+.21*s*s)*(.48-p.y);
    mv.y+=.009*phase;
    float glimmer=.6+.4*cos(p.y*150.+s*3.14-time*2.);
    float angleFade=1.-smoothstep(.12,.85,abs(modelViewMatrix[1].z));
    v=ink*glimmer*angleFade*(.76+1.35*tide+launch*.65);
   }else{
    float u=fract((s+(n>3.5?-1.:1.)*time*.46+travel*.81+n*1.4)/6.28318);
    float line=exp(-min(u,1.-u)*17.);
    float crest=1.-smoothstep(.06,.63,abs((entry*12.5)-n*.96+1.));
    float ring=1.-smoothstep(.02,.34,abs(flow-1.3+.12*(n-2.)));
    v=ink*(.29+line*1.79+1.36*crest+ring*1.1);
   }
   v=lightInk(v,0.)*(1.+gleam(0.));
   gl_Position=throughWater(projectionMatrix*mv);
  }`,
 fragmentShader:`varying vec3 v;void main(){gl_FragColor=vec4(v,max(v.r,max(v.g,v.b)));}`});
 const mesh=new T.LineSegments(geometry,material);mesh.frustumCulled=false;group.add(mesh);
}



// The arch is fixed to the room. Its inner engraved scale responds to the
// orientation of the model, while the main ribs remain stationary in space.
function buildInstallation(){
 let s=41075;
 const random=()=>((s=(s*1664525+1013904223)>>>0)/4294967296);
 const glints={pos:[],meta:[]},wire={pos:[],meta:[]};
 const put=(buf,p,weight,hue,ring)=>{
  buf.pos.push(...p);buf.meta.push(weight,hue,ring);
 };
 const arc=(r,a,z=0)=>[r*cos(a),r*sin(a),z];
 function line(a,b,k,hue=0,ring=0){
  put(wire,a,k,hue,ring);put(wire,b,k,hue,ring);
 }
 for(let i=0;i<720;i++){
  const a=tau*i/720,b=a+tau/720,sector=i%120;
  if(sector<113)line(arc(4.35,a),arc(4.35,b),.24,0);
  if(sector<=75)line(arc(4.31,a),arc(4.31,b),.19,.75);
  if(sector>24&&sector<56)line(arc(4.369,a),arc(4.369,b),.43,.15);
  if(i%90<84)line(arc(3.94,a),arc(3.94,b),.14,.63,1);
  if(i%90<18)line(arc(3.974,a),arc(3.974,b),.39,1,1);
  if(i%3===0){
   const major=i%30===0;
   line(arc(4.06,a),arc(major?4.192:4.09+.047*random(),a),major?.56:.25,major?1:0,1);
   if(i%60===0){
    put(glints,arc(4.31,a),13,.2,0);
    put(glints,arc(4.31,a),3.3,.2,0);
   }
  }
  if(i%120===0){
   const A=arc(4.28,a),B=arc(4.49,a),C=arc(4.37,a-.012),D=arc(4.37,a+.012);
   line(A,C,.79,1);line(C,B,.79,1);line(B,D,.79,1);line(D,A,.79,1);
   put(glints,arc(4.37,a),32,1,0);put(glints,arc(4.37,a),4.7,1,0);
  }
  if(i%3===0&&i%45<34)line(arc(4.59,a),arc(4.59,a+.011),.21,.25);
 }
 // A thin fan of light picks out the bevel along each side.
 for(let j=0;j<6;j++){
  const a=.26+j*PI/3;
  for(let i=0;i<46;i++){
   const f=i/45,theta=a+f*.28;
   put(glints,arc(4.35,theta),17+25*f,.21,0);
   if(i%4===0)line(arc(4.325,theta),arc(4.34,theta),.71,.11);
  }
 }
 function mount(buf,points){
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(buf.pos,3));
  geo.setAttribute('carve',new T.Float32BufferAttribute(buf.meta,3));
  const shader=new T.ShaderMaterial({uniforms:U,transparent:true,depthWrite:false,depthTest:false,premultipliedAlpha:true,blending:T.AdditiveBlending,
   vertexShader:lightGLSL+`
   uniform float time,orientation,entry,travel,scale,flow,strength,archScale;
   uniform vec2 parallax;
   attribute vec3 carve;
   varying vec3 col;
   void main(){
    float a=carve.z*(orientation*.25+time*.022);
    vec2 q=mat2(cos(a),sin(a),-sin(a),cos(a))*position.xy;
    float h=q.y/4.35;
    float side=abs(q.x)/4.35;
    float rev=smoothstep(-.16,.08,entry*.95-.66*h-.09);
    float edge=smoothstep(-.04,.84,side);
    float shine=pow(max(0.,dot(normalize(q),vec2(cos(time*.47+travel),sin(time*.47+travel)))),36.);
    float band=1.-smoothstep(.05,.98,abs(q.y-((flow-1.4)*3.-3.2)));
    float intensity=(.39+.57*edge)*(.7+.3*rev+.72*shine+.95*band+.68*gleam(3.+q.y));
    vec3 base=mix(lightAt(0,3.+q.y),lightAt(4,3.+q.y),carve.y);
    float weight=${points?'carve.x>9. ? (carve.x>18.&&carve.y<.4 ? .046 : .16) : .99':'carve.x'};
    vec4 mv=modelViewMatrix*vec4(0.,3.21*archScale,0.,1.);
    mv.xy+=q*vec2(1.,.952)*archScale+parallax;
    mv.z-=6.;
    gl_Position=projectionMatrix*mv;
    gl_PointSize=max(1.,scale*carve.x);
    col=base*intensity*weight*1.24*smoothstep(-3.42,-2.48,q.y)*(.64+.36*rev)*(1.-.33*strength);
   }`,
   fragmentShader:`varying vec3 col;
    void main(){
     float a=${points?'pow(max(0.,1.-2.*length(gl_PointCoord-.5)),2.)':'1.'};
     gl_FragColor=vec4(col*a,max(max(col.r,col.g),col.b)*a);
    }`
  });
  const obj=points?new T.Points(geo,shader):new T.LineSegments(geo,shader);
  obj.renderOrder=-3;obj.frustumCulled=false;scene.add(obj);
 }
 U.archScale={value:1};U.parallax={value:new T.Vector2()};
 mount(wire,false);mount(glints,true);

 // A handful of fine pendants grow directly from the outer fork vertices.
 const sites=[];
 for(let i=0;i<glass.pivot.length;i+=36*6){
  const p=new V().fromArray(glass.pivot,i),k=glass.paint[i/3];
  if(Math.hypot(p.x,p.z)<2.52||p.y<4.05||p.y>6.9)continue;
  if(random()>.19)continue;
  if(sites.some(m=>m.p.distanceToSquared(p)<.126))continue;
  sites.push({p,k});
 }
 for(const {p,k} of sites){
  const len=.24+random()**1.36*1.47;
  const a=Math.atan2(p.z,p.x),phase=random()*tau;
  let prior=p;
  for(let i=1;i<=11;i++){
   const t=i/11;
   const q=p.clone().add(polar(.09*sin(t*2.2)+.04*t,a+.33*sin(phase+t*4),-len*t));
   const bright=.082+.29*pow(1-t,2);
   stroke(prior,q,color(.46,.99,1,bright),k,.91,.91+t*.13);
   if(i%3===0)add(dots,q,color(.64,.92,1,.53),k,.91+t*.13,1.2+random());
   prior=q;
  }
  const gold=random()>.71;
  const rgb=gold?[1,.72,.35]:[.31,.93,1];
  add(dots,prior,rgb,k,1.04,3.1+random());
  add(haze,prior,rgb.map(x=>x*.36),k,1.04,25);
  leaf(prior,polar(.04,a,-1),.06+.076*random(),.021,k,1.04,gold?.98:.69);
 }
 // Detached, folded petals tumble on different axes. A short burst lifts
 // them as Bloom reaches the canopy. All facets share one draw call.
 const coords=[],origin=[],data=[];
 const A=[0,-1,0],B=[-.44,-.03,0],C=[0,.98,.03],D=[.39,.15,.028],E=[.01,-.24,.27];
 for(let i=0;i<128;i++){
  const site=sites[i%sites.length];
  const p=site?site.p:polar(3,random()*tau,5);
  const v=[random(),.058+random()**3*.133,random(),site?site.k:i%7];
  for(const pt of [A,B,E,B,C,E,C,D,E,D,A,E]){
   coords.push(...pt);origin.push(...p.toArray());data.push(...v);
  }
 }
 const geo=new T.BufferGeometry();
 geo.setAttribute('position',new T.Float32BufferAttribute(coords,3));
 geo.setAttribute('origin',new T.Float32BufferAttribute(origin,3));
 geo.setAttribute('fall',new T.Float32BufferAttribute(data,4));
 const mat=new T.ShaderMaterial({uniforms:U,depthWrite:false,side:T.DoubleSide,transparent:true,
 vertexShader:motionGLSL+`
 attribute vec4 fall;
 attribute vec3 origin;
 varying vec4 sheen;
 mat2 spin(float a){return mat2(cos(a),sin(a),-sin(a),cos(a));}
 void main(){
  float seed=fall.x;
  float h=fract(seed+time*(.053+.039*fall.z));
  float life=smoothstep(0.,.107,h)*(1.-smoothstep(.74,1.,h));
  float wave=1.-smoothstep(.1,1.32,abs(flow-4.26));
  float gust=wave*.47+gather*.32;
  float a=seed*53.+time*(.86+fall.z);
  float drift=.72*sin(a*.66)+.33*sin(a*1.32);
  vec3 p=origin;
  p.xz+=normalize(p.xz)*(.46+fall.z*1.17+gust)*sin(h*3.14159);
  p.xz=spin(h*.64+drift*.23)*p.xz;
  p.y*=1.-h;
  p.y+=.28*sin(a*1.3)*life+gust*life;
  vec3 f=position*fall.y*(.68+.48*life);
  f.xz=spin(a*1.74)*f.xz;f.xy=spin(a*.92)*f.xy;f.zy=spin(.57*a)*f.zy;
  vec4 mv=modelViewMatrix*vec4(p+f,1.);
  float depth=smoothstep(-4.25,3.45,mv.z+17.);
  float facet=.54+.49*position.z*3.7+.34*position.y;
  float spark=pow(max(0.,cos(a*3.)),8.);
  vec3 pigment=mix(lightAt(0,p.y),lightAt(3,p.y),fall.z);
  if(fall.z>.81) pigment=lightAt(4,p.y);
  pigment=mix(pigment,lightAt(3,p.y),.38);
  float dim=1.-.64*strength*(1.-selected(fall.w));
  float appear=smoothstep(.49,1.,entry);
  sheen=vec4(pigment*facet+spark*vec3(.87,.9,.95),dim*life*(.35+.55*depth)*appear);
  gl_Position=throughWater(projectionMatrix*mv);
 }`,
 fragmentShader:`varying vec4 sheen;void main(){gl_FragColor=sheen;}`});
 const petals=new T.Mesh(geo,mat);
 petals.frustumCulled=false;petals.renderOrder=1;crown.add(petals);
}


// Sprays of five-petalled flowers. The branch tips are taken directly from
// the tree generator so the blossom stays attached during growth and rotation.
function growGarden(){
 let gen=22538;
 const rnd=()=>((gen=(gen*1664525+1013904223)>>>0)/4294967296);
 const living=[],wire=[],centers=[],links=[],lightSeeds=[],jewels=[];
 const byBranch=Array.from({length:7},()=>[]);
 for(const {p,k,t} of cuttings){
  const r=Math.hypot(p.x,p.z);
  if(p.y<3.35||r<1.09)continue;
  if(rnd()>(r>2.7?.87:.50))continue;
  const a=Math.atan2(p.z,p.x),base=p.clone();
  const bias=rnd(),phase=rnd()*tau,brilliance=rnd();
  const density=2+Math.floor(rnd()*3);
  const scale=.058+rnd()**2*.111;
  const addFloret=(off,size,shade,seed)=>{
   centers.push(...base.toArray());
   living.push(...off.toArray(),size);
   links.push(k,t,shade,seed);
   if(seed>.34){
    jewels.push(...base.toArray());lightSeeds.push(...off.toArray(),size,k,t,shade,seed);
   }
  };
  for(let j=0;j<density;j++){
   const u=j/(density-1);
   const off=polar(.044+u*.146,a+sin(phase+u*4.)*1.13,.01+.15*u*(brilliance+.26));
   addFloret(off,scale*(.81+.47*rnd()),bias,rnd());
  }
  if(r<2.46||p.y<4.08||rnd()>.36||byBranch[k].some(b=>b.distanceToSquared(p)<.119))continue;
  byBranch[k].push(p);
  const length=Math.min(p.y-2.05,.46+1.82*rnd()**1.66);
  const count=Math.ceil(11*length);
  let prev=new V();
  for(let i=1;i<=count;i++){
   const u=i/count;
   const p1=polar(.22*sin(u*1.81)+u*.07,a+.28*sin(phase+u*3),-length*u);
   for(const offset of [prev,p1])wire.push(...base.toArray(),...offset.toArray(),k,t,bias,brilliance);
   const off=p1.clone().add(polar(.035+.053*rnd(),a+i*2.4,.042*rnd()));
   if(rnd()>.16||i===count)addFloret(off,(.070+rnd()*.062)*(1.-u*.52),bias,rnd());
   prev=p1;
  }
 }
 const shared=motionGLSL+`
 uniform float calling;
 uniform vec3 beckon;
 attribute vec3 node;
 attribute vec4 spray;
 attribute vec4 flower;
 varying vec3 light;
 varying float opacity;
 mat2 rotate2(float a){return mat2(cos(a),sin(a),-sin(a),cos(a));}
 void main(){
  float k=flower.x,at=flower.y,bias=flower.z,seed=flower.w;
  float depth=max(0.,-spray.y);
  float born=growthTime(node,k,at)-.08-depth*.109;
  float size=smoothstep(-.14,.31,born);
  #if defined(FLORET) || defined(SPARK)
   if(size<.002){
    light=vec3(0.);opacity=0.;gl_PointSize=1.;
    gl_Position=vec4(2.,2.,2.,1.);return;
   }
  #endif
  vec3 stem=spray.xyz;
  float wind=sin(1.17*time+dot(node,vec3(1.3,.51,.23)));
  stem.x+=.094*depth*wind;
  stem.z+=.063*depth*sin(1.33*time+node.z+depth*2.);
  vec3 p=unfold(node+stem*size,k,at);
  vec3 pos=(modelMatrix*vec4(p,1.)).xyz;
  float lift=0.;
  #if defined(FLORET) || defined(SPARK)
   // A small subset of the detached flowers float out to the calling hand.
   if(calling>.06&&seed>=.988){
    float theta=seed*1512.+time*(.81+bias*.45);
    float radius=1.94+.66*bias;
    lift=smoothstep(.06,.94,calling);
    vec3 drift=vec3(radius*cos(theta),radius*sin(theta)*.81,-.32+.26*sin(2.*theta+seed*10.));
    drift=drift*mat3(viewMatrix);
    pos=mix(pos,beckon+drift,lift);
    pos.y+=sin(lift*3.14159)*cos(theta)*.94;
   }
  #endif
  vec4 mv=viewMatrix*vec4(pos,1.);
  float dist=smoothstep(-4.42,3.14,mv.z+17.);
  float highlight=selected(k);
  float flash=max(dataPulse(k,at),previewPulse(k,at))+.46*front(born);
  float bloom=pow(max(0.,sin(1.52*time+node.y*1.5+seed*47.)),14.);
  float change=smoothstep(.08,.9,calling);
  float rim=clamp(smoothstep(3.03,6.81,node.y-.59*node.x-.49*depth)*.86+bias*.36-.18,0.,1.);
  vec3 cold=lightAt(2,p.y),iris=lightAt(3,p.y),gold=lightAt(4,p.y);
  vec3 rose=mix(vec3(1.,.29,.61),iris,.21);
  vec3 hue=mix(cold,iris,smoothstep(.01,.64,rim));
  hue=mix(hue,rose,smoothstep(.48,.95,rim)*.96);
  float sweep=clamp(rim*.63+seed*.47,0.,1.);
  vec3 inSeason=year.x*mix(vec3(1.1,.26,.48),vec3(1.18,.85,.94),sweep)
               +year.y*mix(vec3(.11,1.,.65),vec3(.88,1.12,.46),sweep)
               +year.z*mix(vec3(1.14,.082,.026),vec3(1.26,.75,.15),sweep)
               +year.w*mix(vec3(.52,.74,1.07),vec3(.97,1.02,1.17),sweep);
  hue=mix(hue,inSeason,.962*dot(year,vec4(1.)));
  hue=mix(hue,gold,.83*highlight);
  hue=mix(hue,vec3(1.,.96,.86),flash*.44+.15*gleam(node.y));
  float dim=(1.-.65*strength*(1.-highlight))*(1.-change*.43+.13*lift);
  float glow=(.39+.74*dist)*(.69+seed*.39+.22*bloom+flash*.63);
  #ifdef FLORET
   float cycle=seed*6.28;
   vec3 f=position;
   f.z+=.4*length(f.xy)*(1.-size);
   f.xy*=1.+year.x*.26-year.y*.56-year.w*.35;
   f.xy=rotate2(cycle+.25*wind+.35*gust.x)*f.xy;
   f.yz=rotate2(.98*sin(2.56*cycle)+.21*wind)*f.yz;
   f.xz=rotate2(.91*cos(1.91*cycle)+.11*wind)*f.xz;
   mv.xyz+=f*spray.w*size*(.75+.29*dist+.39*flash-.19*lift);
   float edge=length(position.xy);
   vec3 silk=mix(hue*.64,mix(hue,vec3(1.),.31),edge);
   light=mix(silk,gold*1.23,1.-smoothstep(.05,.33,edge));
   light*=glow*dim*(.77+.38*uv.x);
   light+=hue*uv.y*.28*dim;
   opacity=1.;
  #elif defined(SPARK)
   float hot=smoothstep(.93,.999,bloom);
   light=mix(gold,hue,.42)*glow*dim*(.61+hot*.85)*size;
   gl_PointSize=scale*(3.3+hot*19.+flash*4.5+lift*6.);
   opacity=.82*size;
  #else
   light=mix(hue,gold,.23)*(.14+.24*glow)*dim*size;
   opacity=.79*size;
  #endif
  gl_Position=throughWater(projectionMatrix*mv);
  if(size<.002)gl_Position=vec4(2.,2.,2.,1.);
 }`;
 const frag=`varying vec3 light;varying float opacity;
 void main(){
  #ifdef SPARK
   vec2 q=abs(gl_PointCoord*2.-1.);
   float r=length(q);
   float a=pow(max(0.,1.-r),5.)*1.38+exp(-19.*min(q.x,q.y))*(1.-smoothstep(.07,.94,r))*.6;
   gl_FragColor=vec4(light,opacity*a);
  #else
   gl_FragColor=vec4(light,opacity);
  #endif
 }`;
 U.calling={value:0};U.beckon={value:new V()};
 const verts=[],details=[],indices=[];
 for(let i=0;i<5;i++){
  const a=tau*i/5,base=verts.length/3;
  const dot=(x,y,z,f,g)=>{
   verts.push(cos(a)*x-sin(a)*y,sin(a)*x+cos(a)*y,z);
   details.push(f,g);
  };
  dot(0,0,0,1,1);dot(.45,-.278,.14,.11,.32);dot(.51,0,.03,1.,.17);dot(.45,.278,.14,.86,.0);
  dot(.87,-.239,.34,.14,0);dot(1,0,.31,.61,1);dot(.87,.239,.34,.79,.31);
  for(const id of [0,1,2,0,2,3,1,4,2,2,4,5,2,5,6,2,6,3])indices.push(base+id);
 }
 const fresh=new T.InstancedBufferGeometry();
 fresh.setAttribute('position',new T.Float32BufferAttribute(verts,3));
 fresh.setAttribute('uv',new T.Float32BufferAttribute(details,2));
 fresh.setIndex(indices);
 for(const [key,array,stride] of [['node',centers,3],['spray',living,4],['flower',links,4]])fresh.setAttribute(key,new T.InstancedBufferAttribute(new Float32Array(array),stride));
 fresh.instanceCount=centers.length/3;
 const makeMaterial=(name,params)=>new T.ShaderMaterial({uniforms:U,defines:{[name]:1},vertexShader:shared,fragmentShader:frag,side:T.DoubleSide,...params});
 const cluster=new T.Mesh(fresh,makeMaterial('FLORET',{}));
 cluster.frustumCulled=false;crown.add(cluster);
 for(const sparkle of [false,true]){
  const geo=new T.BufferGeometry(),positions=[],seeds=[],values=[];
  if(sparkle){
   for(let i=0;i<lightSeeds.length;i+=8){seeds.push(...lightSeeds.slice(i,i+4));values.push(...lightSeeds.slice(i+4,i+8))}
   positions.push(...jewels);
  }else for(let i=0;i<wire.length;i+=10){
   positions.push(wire[i],wire[i+1],wire[i+2]);seeds.push(wire[i+3],wire[i+4],wire[i+5],0);values.push(...wire.slice(i+6,i+10))
  }
  const src=new T.Float32BufferAttribute(positions,3);
  geo.setAttribute('position',src);geo.setAttribute('node',src);
  geo.setAttribute('spray',new T.Float32BufferAttribute(seeds,4));
  geo.setAttribute('flower',new T.Float32BufferAttribute(values,4));
  const shader=makeMaterial(sparkle?'SPARK':'STEM',{transparent:true,depthWrite:false,blending:T.AdditiveBlending});
  const obj=sparkle?new T.Points(geo,shader):new T.LineSegments(geo,shader);
  obj.frustumCulled=false;obj.renderOrder=1;crown.add(obj);
 }
}


let warming=false;
if(renderer){
 buildInstallation();
 growGarden();
 renderer.setClearColor(0,0);
 makePool();
 reflectiveSurface(skins,false);reflectiveSurface(glass,true);
 model(lines,'line',.48);model(dots,'point',.77);model(haze,'glow',.87);
 // Start building the tree programs while JS prepares the controls and koi.
 // The optional pond effects have no part in the opening frame.
 if(!root.classList.contains('paused')&&!location.hash&&renderer.extensions.has('KHR_parallel_shader_compile')){
  warming=true;
  const ready=()=>{warming=false;request()};
  renderer.compileAsync(scene,camera).then(ready,ready)
 }
 // BufferGeometry owns these arrays now. Avoid retaining the JS build data.
 for(const data of [skins,glass,lines,dots,haze])for(const field of Object.keys(data))data[field]=null;
}
// The bird takes off from these branch tips on both renderers. Retain their
// positions in a compact buffer after the garden has consumed their metadata.
const tipPositions=new Float32Array(cuttings.length*3);
cuttings.forEach(({p},i)=>p.toArray(tipPositions,i*3));
cuttings.length=0;
let cssW=0,cssH=0,dpr=1,unit=1,raf=0,last=0,time=0;
let progress=0,active=-1,target=0,held=null,velocity=0,manual=0,turn=0,tilt=0,tiltGoal=0,px=0,py=0,mx=0,my=0,hover=-1;
let skill=0,step=0,boost=0,progressStops=[],first=true,dirty=true;
// The same live tree moves into a modal navigation view with labelled branches.
const lab=$('#explorer'),display=$('#display'),zoomControl=$('#scale'),routeLayer=$('#routes'),menu=$('#destinations');
const previews=[
 'I like solving problems and building intelligent systems.',
 'I’ve solved 350+ problems on LeetCode and also practice on Codeforces and HackerRank.',
 'C++, JavaScript, Node.js, Python, Generative AI and System Design.',
 'Team DEVVVs built LabelIQ, an AI-assisted tool for checking whether product labels meet legal metrology requirements.',
 'SIH 2026 internal-round shortlist and four LeetCode badges.',
 'NIT Warangal · Engineering undergraduate · Class of 2029',
 'Explore my work on GitHub or get in touch directly.'
];
let inLab=false,selected=0,labYaw=0;
const labButtons=[],destPoints=[];
function connector(name){
 const path=document.createElementNS('http://www.w3.org/2000/svg','path');
 path.classList.add(name);path.setAttribute('pathLength','1');routeLayer.append(path);
 return path
}
const linkLine=connector('thread'),linkPulse=connector('signal');
// Each stream starts in viewport space and joins a sampled 3D cable.
// Reproject the cables every frame so data follows the tree during a drag.
const dataCanvas=document.createElement('canvas');
dataCanvas.id='transfer';
dataCanvas.setAttribute('aria-hidden','true');
const ink=dataCanvas.getContext('2d');
const flowMatrix=new T.Matrix4();
const strands=spines.map(path=>path.map(()=>new V()));
// The last pen stroke under the name continues into the projected roots.
// One short-lived drawing on Bloom's existing canvas, with no extra frame loop.
const signature=(()=>{
 const pen=$('#name .flourish');
 let box=null;
 const colors=['#ffc7df','#98ffdc','#ffd293','#b7eeff'];
 const trail=Array.from({length:85},()=>({x:0,y:0,nx:0,ny:0,r:0}));
 function reset(){box=null}
 function draw(age,w,h,scene,paused){
  if(age<.72||age>3.66||paused||inLab||harp.open||scrollY>4||h<305)return;
  // Measure once, after the name has settled. The far end stays in 3D.
  if(!box)box=pen.getBoundingClientRect();
  if(!box.width||scene.height<95)return;
  const x0=box.left+box.width*.85,y0=box.top+box.height*.38;
  const vertical=small.matches;
  const scale=clamp(Math.min(w/940,h/670),.55,1.5);
  const color=colors[+root.dataset.season||0];
  const foot=strands[3][0],x3=foot.x,y3=foot.y;
  if(y3<=y0+33)return;
  const dx=x3-x0,dy=y3-y0;
  // In portrait the stroke travels through the free margin beside the
  // introduction, turning inward only after it has cleared the season row.
  const rail=Math.min(w-Math.min(16,w*.031),Math.max(x0+57,w*.5+244));
  const x1=vertical?rail:x0+dx*.44,y1=y0-(vertical?.033:.105)*dy;
  const x2=vertical?rail:x0+dx*.016,y2=vertical?scene.top+scene.height*.27:y3+dy*.04;
  const t=age-.72;
  const top=clamp(t/1.35),tail=clamp((t-1.79)/1.06);
  const visible=hermite(clamp(t/.4))*hermite(clamp((2.94-t)/.87));
  const n=trail.length-1;
  for(let i=0;i<=n;i++){
   const u=i/n,v=1-u,p=trail[i];
   if(vertical){
    if(u<.48){
     const f=u/.48,g=1-f;
     p.x=x0+(x1-x0)*(1-g*g*g*g)-sin(f*PI*2)**2*scale*5;
     p.y=y0+3*f*g*g*(y1-y0)+(scene.top-y0)*f*f;
    }else{
     const f=(u-.48)/.52,g=1-f;
     p.x=x2+(x3-x2)*f*f*(1.05-.05*f);
     p.y=scene.top*g*g*g+3*f*g*g*y2+3*f*f*g*(y3+dy*.02)+f*f*f*y3;
    }
   }else{
    p.x=v*v*v*x0+3*u*v*v*x1+3*u*u*v*x2+u*u*u*x3;
    p.y=v*v*v*y0+3*u*v*v*y1+3*u*u*v*y2+u*u*u*y3;
   }
   const a=trail[Math.max(0,i-1)],len=Math.hypot(p.x-a.x,p.y-a.y)||1;
   p.nx=(a.y-p.y)/len;p.ny=(p.x-a.x)/len;
   const spread=vertical?6+12*hermite(clamp((u-.39)/.32)):18;
   p.r=scale*spread*sin(PI*u)*(.76+.24*sin(12*u-t*2.5));
  }
  function along(i,k,point){
   const p=trail[i],offset=p.r*sin(i*.137-t*2.15+k*.87);
   point.x=p.x+offset*p.nx;point.y=p.y+offset*p.ny
  }
  const start={x:0,y:0},end={x:0,y:0};
  const first=Math.floor(tail*n),last=Math.floor(top*n);
  ink.save();
  for(let k=0;k<7;k++){
   const tint=k===0?'#fff6e7':k%2?color:flowColors[k%4];
   ink.strokeStyle=tint;ink.beginPath();
   for(let i=first;i<=last;i++){
    along(i,k,start);
    if(i===first)ink.moveTo(start.x,start.y);else ink.lineTo(start.x,start.y);
   }
   ink.lineWidth=(k===0?1.52:.77)*scale;ink.globalAlpha=(k===0?.84:.43)*visible*(vertical?.74:1);ink.stroke();
   if(k===0){ink.lineWidth=7*scale;ink.globalAlpha=.105*visible;ink.stroke()}
  }
  // Small glints pass down the twist, then fan into the seven real strands.
  ink.fillStyle=color;
  for(let j=0;j<60;j++){
   const u=(t-.021*j)/1.35;
   if(u<0||u>=1.42)continue;
   const k=j%7,hero=j%13===0;
   let x,y;
   if(u<1){
    const at=u*n,i=Math.floor(at),f=at-i;
    along(i,k,start);along(i+1,k,end);
    x=start.x+(end.x-start.x)*f;y=start.y+(end.y-start.y)*f;
   }else{
    const path=strands[k],at=(u-1)*(path.length-1);
    const i=Math.floor(at),f=at-i,a=path[i],b=path[i+1];
    x=a.x+(b.x-a.x)*f;y=a.y+(b.y-a.y)*f;
   }
   const r=scale*(hero?12:5+3*sin(j*28));
   ink.globalAlpha=visible*clamp(u*14)*clamp((1.42-u)*3.6);
   ink.drawImage(lights[hero?2:k%4],x-r,y-r,r*2,r*2);
   if(hero){
    ink.translate(x,y);ink.rotate(Math.PI*.14);
    ink.beginPath();ink.moveTo(-r*.67,0);ink.quadraticCurveTo(0,0,0,-r);
    ink.quadraticCurveTo(0,0,r*.67,0);ink.quadraticCurveTo(0,0,0,r);
    ink.quadraticCurveTo(0,0,-r*.67,0);ink.fill();
    ink.rotate(-Math.PI*.14);ink.translate(-x,-y)
   }
  }
  ink.restore()
 }
 return {draw,reset}
})();

const flowColors=['#85fff0','#51f6d7','#ffd58a','#acf9ff'];
function colorFlow(){
 const p=lightsByName[mode];
 flowColors.splice(0,4,p[0],p[2],p[4],p[3]);
}
colorFlow();
let lights;
function refreshLights(){lights=flowColors.map(value=>{
 const tile=document.createElement('canvas');tile.width=tile.height=48;
 const brush=tile.getContext('2d'),gradient=brush.createRadialGradient(24,24,0,24,24,24);
 gradient.addColorStop(0,'#ffffff');gradient.addColorStop(.094,value);
 gradient.addColorStop(.19,value+'7f');gradient.addColorStop(.42,value+'34');gradient.addColorStop(1,value+'00');
 brush.fillStyle=gradient;brush.fillRect(0,0,48,48);return tile;
})}
refreshLights();
// Project streams and controls through the same opening deformation as the tree.
function openingShape(p){
 if(entry>=.82||p.y<=.26)return p;
 const taper=1-hermite(clamp((entry-.02)/.8));
 const crown=hermite(clamp((p.y-.16)/4.64))*taper;
 p.x*=1-.179*crown;p.z*=1-.179*crown;p.y*=1-.084*crown;
 return p;
}
const span=6.12;
let packets=[],startFlow=-1,stillFlow=false,flowLead=0;
function makeStreams(){
 signature.reset();
 packets=[];
 const count=innerWidth<600?11:21;
 for(let wave=0;wave<3;wave++)for(let id=0;id<7;id++){
  const lane=wave*7+id;
  const edge=lane%4,source=((lane*0.618034+.23)%1);
  const bend=signed()*.32;
  for(let j=0;j<count;j++){
   const a=j/count;
   const t=clamp(source+signed()*.175,0,1);
   const f=rand()*.16;
   const x=[t,1.02-f,t,f-.02][edge],y=[f-.02,t,1.02-f,t][edge];
   const duration=1.42+rand()*.34;
   const start=.05+.104*id+.635*wave+a*.30;
   packets.push({x,y,id,bend:bend+signed()*.08,phase:rand()*tau,
    start,duration,inside:1.74+rand()*.17,
    reach:(.19+.18*rand())*(x<.5?-1:1),weight:.61+rand()**2*1.34,
    code:j%7===2?(rand()<.5?'0':'1'):'',color:j%6===0?2:j%3===0?3:id%2});
  }
 }
}
function triggerBloom(){
 skipOpening=true;window.arborTone?.(0,true);makeStreams();boost=1;
 if(freeze()){startFlow=-1;stillFlow=!stillFlow}
 else{stillFlow=false;flowLead=0;startFlow=performance.now()}
 request();
}
for(const b of [$('#bloom'),$('#bloom-again'),$('#explode')]){
 b.onclick=triggerBloom;
 b.title='Draw particles into the tree';
}
function flowClock(ms,paused){
 if(paused){
  if(startFlow>=0){stillFlow=true;startFlow=-1}
  return stillFlow?2.56:-1;
 }
 stillFlow=false;
 if(startFlow<0)return -1;
 const f=flowLead+Math.max(0,(ms-startFlow)*.001);
 if(f>span){startFlow=-1;return -1}
 return f;
}
const q0={x:0,y:0},q1={x:0,y:0},q2={x:0,y:0};
function drawFlow(seconds,rect,paused){
 if(seconds<0){
  if(dataCanvas.parentElement){
   dataCanvas.remove();
   dataCanvas.width=dataCanvas.height=1;
   root.classList.remove('charging');
   labels.forEach(a=>a.classList.remove('charged'));
  }
  return;
 }
 const host=inLab?lab:$('#forest');
 if(dataCanvas.parentElement!==host)host.append(dataCanvas);
 if(!root.classList.contains('charging'))root.classList.add('charging');
 const w=innerWidth,h=innerHeight,px=Math.min(embedded?1:1.6,devicePixelRatio||1,2200/w,2850/h,Math.sqrt(2900000/(w*h)))*[1,.90,.78][scaleLevel];
 const sw=Math.round(w*px),sh=Math.round(h*px);
 if(dataCanvas.width!==sw||dataCanvas.height!==sh){dataCanvas.width=sw;dataCanvas.height=sh}
 ink.setTransform(px,0,0,px,0,0);ink.clearRect(0,0,w,h);
 ink.globalCompositeOperation='lighter';ink.lineCap='round';
 ink.font='600 '+(w<500?10:12)+'px ui-monospace,monospace';
 const scale=clamp(Math.min(w,h)/710,.69,1.3);
 const offsetY=inLab?lab.scrollTop:0;
 flowMatrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse).multiply(group.matrixWorld);
 for(let k=0;k<7;k++){
  const points=strands[k],src=spines[k],m=points.length-1;
  for(let i=0;i<=m;i++){
   const p=openingShape(points[i].copy(src[i]));
   const t=clamp((i/m*.71-.36)/.58);
   const grow=U.sprout.value[k]*t*t*(3-2*t);
   p.x*=1+.115*grow;p.z*=1+.115*grow;p.y+=grow*(.25+.11*sin(3*p.x+p.z));
   p.applyMatrix4(flowMatrix);
   p.x=rect.left+(p.x+1)*cssW*.5;
   p.y=rect.top+(1-p.y)*cssH*.5+offsetY;
  }
  const end=points[m];
  end.x=rect.left+positions[k].x;end.y=rect.top+positions[k].y+offsetY;
  const arrival=seconds-3.55-.104*k;
  const power=arrival<-.24?0:Math.max(0,1-Math.abs(arrival-.12)*2.75,1-Math.abs(arrival-.755)*2.75,1-Math.abs(arrival-1.39)*2.75);
  labels[k].classList.toggle('charged',power>.18);
  if(power>0){
   ink.globalAlpha=power*.61;
   const r=62*scale;
   ink.drawImage(lights[2],end.x-r,end.y-r,r*2,r*2);
   ink.globalAlpha=power*.72;ink.lineWidth=1.1;ink.strokeStyle='#ffe899';
   ink.beginPath();ink.arc(end.x,end.y,(12+30*((arrival+.27)%.635))*scale,0,tau);ink.stroke();
  }
 }
 function location(d,age,out){
  const path=strands[d.id],root=path[0];
  if(age<d.duration){
   const f=clamp(age/d.duration),g=1-f;
   const sx=d.x*w,sy=d.y*h+offsetY,dx=root.x-sx,dy=root.y-sy;
   const bend=d.bend,arc=3*g*g*f,turn=3*g*f*f;
   const sway=Math.min(w,h)*.032*g*sin(f*8+d.phase);
   // Curving streams run along the floor before converging at the roots.
   out.x=g*g*g*sx+arc*(sx+.24*dx-bend*dy)+turn*(root.x+d.reach*w)+f*f*f*root.x+sway;
   out.y=g*g*g*sy+arc*(sy+.31*dy+bend*dx)+turn*(root.y+Math.min(.09*h,unit*.85))+f*f*f*root.y+sway*.66;
  }else{
   const f=clamp((age-d.duration)/d.inside),at=f*(path.length-1);
   const i=Math.min(path.length-2,Math.floor(at)),a=path[i],b=path[i+1];
   const offset=Math.min(10,unit*.105)*sin(PI*f);
   out.x=a.x+(b.x-a.x)*(at-i)+offset*sin(f*24+d.phase);
   out.y=a.y+(b.y-a.y)*(at-i)+offset*.63*cos(f*24+d.phase);
  }
 }
 for(const d of packets){
  const age=seconds-d.start,life=d.duration+d.inside;
  if(age<=0||age>life+.08)continue;
  const inner=age>=d.duration;
  let intensity=clamp(age/.18)*clamp((life+.08-age)/.22)*(.6+.4*sin(d.phase+age*4)**2);
  const size=d.weight*scale;
  location(d,age,q0);location(d,age-.032,q1);location(d,age-.096,q2);
  if(!inLab&&!inner){
   const clear=small.matches?clamp((q0.y-rect.top+76)/122):clamp((q0.x-w*.35)/(w*.21));
    intensity*=.21+.79*hermite(clear);
  }
  ink.strokeStyle=flowColors[d.color];
  ink.globalAlpha=intensity*(inner?.71:.50);
  ink.lineWidth=Math.max(.68,size*(inner?1.18:.71));
  ink.beginPath();ink.moveTo(q0.x,q0.y);ink.lineTo(q1.x,q1.y);ink.stroke();
  ink.globalAlpha=intensity*(inner?.26:.16);
  ink.beginPath();ink.moveTo(q1.x,q1.y);ink.lineTo(q2.x,q2.y);ink.stroke();
  const r=(inner?8.6:7)*size;
  ink.globalAlpha=intensity;
  ink.drawImage(lights[d.color],q0.x-r,q0.y-r,2*r,2*r);
  ink.fillStyle=flowColors[d.color];
  if(d.code&&age<d.duration*.81)ink.fillText(d.code,q0.x+3,q0.y-3);
  else ink.fillRect(q0.x-size*.67,q0.y-size*.67,size*1.34,size*1.34);
 }
 signature.draw(seconds-flowLead,w,h,rect,paused);
 // Keep the data visible around each gold rim without bleaching the icon.
 ink.globalCompositeOperation='destination-out';ink.globalAlpha=.89;
 ink.fillStyle='#000';
 const safeRadius=small.matches?(fullTree?11:9):clamp(innerHeight*.0165,11,15.5);
 for(let k=0;k<7;k++){
  if(!labels[k].emerge)continue;
  const last=strands[k][strands[k].length-1];
  ink.beginPath();ink.arc(last.x,last.y,safeRadius*labels[k].emerge,0,tau);ink.fill();
 }
 ink.globalAlpha=1;ink.globalCompositeOperation='source-over';
}


function layoutDestinations(){
 if(!inLab||fullTree||compactViewer.matches)return;
 const box=display.getBoundingClientRect();
 labButtons.forEach((button,j)=>{
  const b=button.getBoundingClientRect();
  destPoints[j]={x:(j<4?b.right:b.left)-box.left,y:b.top+b.height/2-box.top};
 });
}
function routeLines(){
 if(compactViewer.matches)return;
 const pos=positions[selected],d=destPoints[selected];
 if(!d)return;
 const x=Number(pos.x.toFixed(2)),y=Number(pos.y.toFixed(2)),end=d.x;
 const bend=(end-x)*.49;
 const path='M'+x+' '+y+' C'+(x+bend)+' '+y+' '+(end-bend)+' '+d.y+' '+end+' '+d.y;
 linkLine.setAttribute('d',path);linkPulse.setAttribute('d',path)
}
function choose(index,reset=false){
 selected=index;turn+=manual;manual=0;tiltGoal=0;velocity=0;boost=1;hover=-1;
 if(inLab&&!reset)window.arborTone?.(index);
 const angle=angles[index]-(index<4?2.56:.58);
 const ref=reset?angle:turn;
 labYaw=angle+Math.round((ref-angle)/tau)*tau;
 if(reset)turn=labYaw;
 labButtons.forEach((button,i)=>{
  button.setAttribute('aria-pressed',String(i===index));
 });
 $('.readout h2').textContent=titles[index];
 $('.readout p').textContent=previews[index];
 $('#visit').href='#'+ids[index];
 request();
}
function resetView(){
 framing.center();
 zoomControl.value=100;tiltGoal=0;startFlow=-1;stillFlow=false;
 if(fullTree){setSpin(false);turn+=manual;labYaw=manual=velocity=spinNow=0;hover=-1;request()}
 else choose(selected);
}
titles.forEach((title,i)=>{
 const button=document.createElement('button');
 button.textContent=title;button.className=i<4?'lhs':'rhs';
 button.style.top=(i<4?21+14.7*i:25.6+17*(i-4))+'%';
 button.onclick=()=>choose(i);
 button.addEventListener('keydown',e=>{
  const jump={ArrowLeft:-1,ArrowUp:-1,ArrowRight:1,ArrowDown:1}[e.key];
  if(!jump&&e.key!=='Home'&&e.key!=='End')return;
  e.preventDefault();
  const n=titles.length;
  const next=e.key==='Home'?0:e.key==='End'?n-1:(i+jump+n)%n;
  labButtons[next].focus({preventScroll:true});choose(next)
 });
 labButtons.push(button);menu.append(button);
});
// Keep a single live scene. Its projection moves from the page into a full-window canvas.
const switchView=$('#view-switch'),spin=$('#spin');
let fullTree=false,turntable=false,ownsScreen=false,opening=null;
let lastCenter=3.5,offsetX=0,offsetY=0;
// Keep a point of the model under the pointer as an orthographic camera zooms.
// The two-finger midpoint can move as the fingers spread. Frame and zoom
// interpolate at the same rate, so the selected detail stays in place.
const framing=(()=>{
 let x=0,y=0,aimX=0,aimY=0,aimScale=100;
 function center(snap=false){
  aimX=aimY=0;aimScale=100;
  if(snap)x=y=0
 }
 function position(cx,cy){
  return {x:cx-cssW*.5,y:cy-(cssH+above-below)*.5}
 }
 function anchor(cx,cy){
  return {...position(cx,cy),scale:Number(zoomControl.value),left:aimX,top:aimY}
 }
 function zoomAt(value,cx,cy,ref=anchor(cx,cy)){
  zoomControl.value=clamp(value,65,200);
  aimScale=Number(zoomControl.value);
  if(fullTree){
   const scale=aimScale;
   const ratio=scale/ref.scale,space=Math.max(0,scale*.01-1);
   const here=position(cx,cy);
   const mx=cssW*.5*space,my=(cssH-above-below)*.5*space;
   aimX=clamp(here.x-(ref.x-ref.left)*ratio,-mx,mx);
   aimY=clamp(here.y-(ref.y-ref.top)*ratio,-my,my);
   if(turntable)setSpin(false);
   spinNow=velocity=0
  }
  request()
 }
 function slide(){
  // The slider retains the focal area but returns to neutral at 100%.
  const last=Math.max(.0001,aimScale*.01-1);
  aimScale=Number(zoomControl.value);
  const extra=Math.max(0,aimScale*.01-1);
  aimX*=extra/last;aimY*=extra/last;
  aimX=clamp(aimX,-cssW*.5*extra,cssW*.5*extra);
  aimY=clamp(aimY,-cssH*.5*extra,cssH*.5*extra);
  request()
 }
 function apply(rate,energy){
  const weight=1-hermite(energy);
  x+=(aimX*weight-x)*rate;y+=(aimY*weight-y)*rate;
  offsetX+=x;offsetY+=y
 }
 function resize(w,h){
  if(!fullTree||!cssW||!cssH)return;
  x*=w/cssW;aimX*=w/cssW;y*=h/cssH;aimY*=h/cssH
 }
 return {center,anchor,zoomAt,slide,apply,resize}
})();

let returnPose=null;
function setSpin(value){
 turntable=value;
 if(value&&freeze()) lab.querySelector('.motion').click();
 spin.setAttribute('aria-pressed',String(value));
 request();
}
function enteringFrame(){
 if(freeze()||!cssW||first)return;
 const rect=view.getBoundingClientRect();
 opening={w:innerWidth,h:innerHeight,x:rect.left+rect.width*.5+offsetX,y:rect.top+rect.height*.5+offsetY,center:lastCenter,unit,stretch:group.scale.y,start:performance.now()};
}
function nativeScreen(){
 // Embedded browsers can deny native fullscreen. The modal already fills the viewport.
 if(embedded||!document.fullscreenEnabled||document.fullscreenElement||!root.requestFullscreen)return;
 try{
  const result=root.requestFullscreen({navigationUI:'hide'});
  result?.then(()=>{
   ownsScreen=document.fullscreenElement===root;
   if(!inLab)releaseScreen();
   dirty=true;request();
  }).catch(()=>{});
 }catch{}
}
function releaseScreen(){
 if(ownsScreen&&document.fullscreenElement===root)document.exitFullscreen().catch(()=>{});
 ownsScreen=false;
}
document.addEventListener('fullscreenchange',()=>{
 if(ownsScreen&&!document.fullscreenElement){
  ownsScreen=false;
  if(lab.open)lab.close();
 }
 dirty=true;request();
});
function changeMode(large,index=selected,firstOpen=false){
 endCall();
 for(const offset of displaced){offset.x=0;offset.y=0}
 if(!firstOpen)enteringFrame();
 framing.center(true);priorTap=0;
 fullTree=large;setBare(false);navPreview=-1;
 lab.classList.toggle('full-tree',large);
 lab.scrollTop=0;hover=-1;
 labels.forEach(a=>a.classList.remove('pointing'));
 switchView.querySelector('span').textContent=large?'Branches':'Full tree';
 switchView.querySelector('use').setAttribute('href',large?'#sprout':'#fit');
 canvas.setAttribute('aria-label',large?'Full-size tree. Drag or use the arrow keys to rotate. Home resets the view.':'Interactive 3D tree. Click or press Enter to enlarge. Drag or use arrow keys to rotate. Home resets the view.');
 zoomControl.value=100;velocity=0;dirty=true;
 if(large){
  labYaw=turn;
  setSpin(!freeze());
 }else{
  setSpin(false);
  // Use the closest equivalent angle, even after several complete spins.
  turn+=manual;manual=0;
  choose(index);layoutDestinations();
 }
 request();
}
function openView(large=true,index=Math.max(0,active)){
 if(lab.open)return;
 enteringFrame();
 returnPose={turn,manual,tilt,tiltGoal};
 selected=index;inLab=true;
 lab.showModal();display.append(view);
 view.style.removeProperty('--fold');
 changeMode(large,index,true);
 if(large)nativeScreen();
}
$('#explore').onclick=$('.drag-hint').onclick=()=>openView(true);
$('.open-lab').onclick=()=>openView(false);
switchView.onclick=()=>{
 changeMode(!fullTree);
 if(fullTree)nativeScreen();
};
spin.onclick=()=>setSpin(!turntable);
$('.exit-view').onclick=()=>lab.close();
$('#center').onclick=resetView;
zoomControl.oninput=framing.slide;
function leave(){
 if(!inLab)return;
 endCall();
 fingers.clear();pinch=null;dragged=false;
 inLab=false;hover=-1;velocity=0;opening=null;held=null;
 fullTree=false;setSpin(false);releaseScreen();
 lab.classList.remove('full-tree');
 canvas.classList.remove('turning');
 canvas.setAttribute('aria-label','Interactive 3D tree. Click or press Enter to enlarge. Drag or use arrow keys to rotate. Home resets the view.');
 if(returnPose)({turn,manual,tilt,tiltGoal}=returnPose);
 $('#forest').append(view);setBare(false);dirty=true;
 measure();request();
}
lab.onclose=leave;
$('#visit').onclick=()=>{lab.close();leave()};
let wheelRemainder=0,lastWheel=-Infinity;
lab.addEventListener('wheel',e=>{
 if(!inLab||e.ctrlKey||(!fullTree&&compactViewer.matches)||!view.contains(e.target))return;
 e.preventDefault();
 const dy=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?cssH:1);
 if(e.timeStamp-lastWheel>170)wheelRemainder=0;
 lastWheel=e.timeStamp;
 const change=dy*.085+wheelRemainder,step=Math.round(change);
 wheelRemainder=change-step;
 if(step)framing.zoomAt(Number(zoomControl.value)-step,e.clientX,e.clientY);
},{passive:false});
window.addEventListener('resize',layoutDestinations);
new ResizeObserver(layoutDestinations).observe(display);


const positions=anchor.map(()=>new V());
const displaced=anchor.map(()=>({x:0,y:0}));
const pins=anchor.map(()=>({x:0,y:0}));
// In projection two distinct 3D branches can cross. Ease their controls apart
// while they pass so neither hotspot gets buried behind another one.
function separatePins(dt,mid,paused){
 const decay=paused?0:Math.exp(-11*dt);
 const gap=cssH<230?29:cssH<360?33:mid||coarse.matches?(fullTree?44:39):clamp(innerHeight*.036+10,35,46);
 for(let k=0;k<7;k++){
  pins[k].x=positions[k].x+displaced[k].x*decay;
  pins[k].y=positions[k].y+displaced[k].y*decay;
 }
 for(let rep=0;rep<7;rep++){
  for(let i=0;i<6;i++)for(let j=i+1;j<7;j++){
   const a=pins[i],b=pins[j],dx=b.x-a.x,dy=b.y-a.y;
   const r=dx*dx+dy*dy;
   if(r>=gap*gap)continue;
   if(r<.0001){a.x-=.1;b.x+=.1;continue}
   const len=Math.sqrt(r),split=(gap-len)*.51/len;
   const sx=dx*split,sy=dy*split;
   a.x-=sx;a.y-=sy;b.x+=sx;b.y+=sy;
  }
 }
 for(let k=0;k<7;k++){
  const p=positions[k],q=pins[k];
  if((!inLab||zoomNow<=1.02)&&cssH>65){
   const margin=Math.min(21,gap*.49);
   q.x=clamp(q.x,margin,cssW-margin);
   q.y=clamp(q.y,margin+(fullTree?above:0),cssH-margin-(fullTree?below:0));
  }
  displaced[k].x=q.x-p.x;displaced[k].y=q.y-p.y;
  p.x=q.x;p.y=q.y;
 }
}
const freeze=()=>root.classList.contains('paused');
const infoTiny=tip.querySelector('small'),infoValue=tip.querySelector('strong');
const routeKeys=all('#nav a, .actions a');

// Previews never change scroll position, the selected section, or its URL.
let navPreview=-1,locked=-1,labelOnLeft=false,lastChosen=-1,litAt=-10;
const compactNav=matchMedia('(max-width:959px)');
const midWidthMenu=()=>small.matches||compactNav.matches||inLab;
routeKeys.forEach((a,i)=>{
 function mark(){if(!midWidthMenu()){navPreview=i;request()}}
 function clear(){if(navPreview===i){navPreview=-1;request()}}
 a.addEventListener('pointerenter',e=>{if(e.pointerType!=='touch')mark()});
 a.addEventListener('pointerleave',clear);
 a.addEventListener('focus',()=>{if(a.matches(':focus-visible'))mark()});
 a.addEventListener('blur',clear);
 a.addEventListener('click',clear);
});
const hidePins=$('#pins'),bearing=$('.bearing'),degrees=bearing.querySelector('b');
function setBare(bare){
 lab.classList.toggle('bare',bare);
 layer.inert=bare;
 if(bare)hover=-1;
 for(const a of labels)a.classList.remove('pointing');
 hidePins.setAttribute('aria-pressed',String(bare));
 hidePins.title=bare?'Show branch markers':'Hide branch markers';
 request();
}
hidePins.onclick=()=>{endCall();setBare(!lab.classList.contains('bare'))};
let nearby=false,lightX=0,lightY=0,intensity=0;
view.addEventListener('pointermove',e=>{
 if(e.pointerType==='touch'||freeze())return;
 lightX=e.clientX;lightY=e.clientY;nearby=true;
},{passive:true});
view.addEventListener('pointerleave',()=>nearby=false);
window.addEventListener('blur',()=>{nearby=false;navPreview=-1;request()});


const leader=document.createElementNS('http://www.w3.org/2000/svg','svg');
leader.classList.add('leader');
leader.setAttribute('aria-hidden','true');
const filament=document.createElementNS('http://www.w3.org/2000/svg','path');
leader.append(filament);view.insertBefore(leader,tip);

// Small wireframe models are projected into the branch annotation. Each one
// fits the same illuminated base. They sleep when no callout is visible.
const miniature=(()=>{
 const tile=document.createElement('canvas');
 tile.className='miniature';tile.setAttribute('aria-hidden','true');
 tip.prepend(tile);
 const card=$('#explorer .preview');
 const c=tile.getContext('2d');
 tile.width=280;tile.height=208;
 c.setTransform(2,0,0,2,140,101);
 c.lineJoin='round';c.lineCap='round';
 const objects=Array.from({length:7},()=>[]);
 const poly=(id,points,kind=0,width=1.2)=>objects[id].push({points,kind,width});
 const oval=(id,x,y,z,w,d,kind=0)=>{
  const pts=[];
  for(let n=0;n<=32;n++){const a=n*tau/32;pts.push([x+w*cos(a),y,z+d*sin(a)])}
  poly(id,pts,kind);
 };
 function square(id,x,y,z,w,d,kind=0,width){
  poly(id,[[x-w,y,z-d],[x+w,y,z-d],[x+w,y,z+d],[x-w,y,z+d],[x-w,y,z-d]],kind,width);
 }
 // A triangulated network.
 const nodes=[];
 for(const a of [-1,1])for(const b of [-1,1])
  nodes.push([0,a*15,b*24.27],[a*15,b*24.27,0],[b*24.27,0,a*15]);
 nodes.forEach((p,i)=>{
  poly(0,[p],i%3===0?1:2,2.3);
  nodes.slice(i+1).forEach(q=>{if(Math.hypot(...p.map((x,j)=>x-q[j]))<31)poly(0,[p,q],0,.86)});
 });
 // Two bevelled brackets and a diagonal slash.
 for(const s of [-1,1]){
  const front=[[14*s,15,5],[31*s,0,5],[14*s,-15,5]];
  const back=front.map(([x,y])=>[x,y,-5]);
  poly(1,back,0);poly(1,front,2,2.7);
  front.forEach((p,i)=>poly(1,[p,back[i]],0));
 }
 poly(1,[[-6,-20,4],[6,20,4]],1,2.8);
 // The selected technology changes the illuminated layer in the stack.
 for(let j=0;j<3;j++){
  const y=14*(j-1);
  square(2,0,y,0,20,20,j+3,1.6);
  square(2,0,y-3,0,20,20,0,.75);
  for(const x of [-20,20])for(const z of [-20,20])poly(2,[[x,y,z],[x,y-3,z]],0,.8);
 }
 for(let n=0;n<5;n++)poly(2,[[-11,14,-9+n*4],[8-3*(n%2),14,-9+n*4]],0,.95);
 // Original package line art. The face carries bars and lines of label text.
 for(const y of [-21,21])square(3,0,y,0,19,15,0,1.4);
 for(const x of [-19,19])for(const z of [-15,15])poly(3,[[x,-21,z],[x,21,z]],0,1.3);
 for(const x of [-3,3])poly(3,[[x,21,-15],[x,21,15],[x,16,15]],2);
 poly(3,[[-13,-13,15],[13,-13,15],[13,11,15],[-13,11,15],[-13,-13,15]],2,.86);
 for(let i=0;i<3;i++)poly(3,[[-9,7-i*3,15],[9-(i===2?6:0),7-i*3,15]],0,1);
 for(let i=0;i<9;i++)poly(3,[[-9+i*2,-4,15],[-9+i*2,-10,15]],0,i%3===0?1.6:.76);
 // A lathed trophy with two swept handles.
 oval(4,0,22,0,19,17,1);oval(4,0,18,0,18,16,0);
 oval(4,0,-22,0,14,11,1);oval(4,0,-18,0,12,10,0);
 for(let i=0;i<10;i++){
  const a=tau*i/10;
  poly(4,[[19,22],[16,6],[10,-1],[3,-5],[3,-14],[12,-18]].map(([r,h])=>[r*cos(a),h,r*sin(a)]),i%2,.95);
 }
 for(const s of [-1,1])poly(4,[[s*18,16,0],[s*27,17,0],[s*26,8,0],[s*21,2,0],[s*14,1,0]],1,1.8);
 // Graduation cap.
 square(5,0,12,0,24,24,2,1.65);
 square(5,0,9,0,24,24,0,.85);
 oval(5,0,-10,0,17,16,0);oval(5,0,6,0,17,16,0);
 for(const x of [-17,17])poly(5,[[x,6,0],[x,-10,0]]);
 poly(5,[[0,13,0],[24,13,9],[25,-6,9],[25,-14,9]],1,1.7);
 poly(5,[[25,-12,9]],1,2.35);
 // An open envelope and the edges of its letter.
 poly(6,[[-27,-17,5],[-27,11,5],[0,27,-4],[27,11,5],[27,-17,5],[-27,-17,5]],2,1.6);
 poly(6,[[-27,11,5],[0,-7,6],[27,11,5]],1,1.7);
 for(const s of [-1,1])poly(6,[[s*27,-17,5],[s*8,0,6]],0);
 for(let n=0;n<3;n++)poly(6,[[-12,13-n*4,1],[12-n*3,13-n*4,1]],0,1.3);
 let before=-1,lastTime=-1,ink,accent,base,cacheMode;
 function hide(){if(!tile.hidden)tile.hidden=true;before=-1}
 function draw(id,paused,branch=false){
  if(!c||(branch?compactViewer.matches:small.matches||cssW<486||cssH<540)){hide();return}
  const parent=branch?card:tip;
  if(tile.parentNode!==parent){parent.prepend(tile);before=-1}
  if(!paused&&id===before&&time-lastTime<1/42)return;
  if(tile.hidden)tile.hidden=false;before=id;lastTime=time;
  if(cacheMode!==mode){
   const css=getComputedStyle(root);
   ink=css.getPropertyValue('--glaze').trim();
   accent=css.getPropertyValue('--bloomInk').trim();
   base=css.getPropertyValue('--ice').trim();
   cacheMode=mode;
  }
  c.clearRect(-70,-51,140,104);c.globalAlpha=1;
  const aura=c.createRadialGradient(0,1,3,0,1,52);
  aura.addColorStop(0,'rgba(1,7,17,.94)');aura.addColorStop(.58,'rgba(3,13,24,.75)');aura.addColorStop(1,'rgba(4,16,32,0)');
  c.fillStyle=aura;c.fillRect(-70,-51,140,104);
  const yaw=[time*.29,.06,-.63,.56,-.1,.68,-.12][id]+sin(time*.85)*.145;
  const tilt=[.31,.14,.4,.33,.25,.39,.13][id];
  const ax=cos(yaw),az=sin(yaw),cy=cos(tilt),cz=sin(tilt);
  const bob=sin(time*1.56)*1.6;
  function paint({points,kind,width}){
   const gold=kind===1||(kind>=3&&(skill%3)+3===kind);
   c.beginPath();
   let deep=0;
   for(let i=0;i<points.length;i++){
    const [x,y,z]=points[i],xx=x*ax+z*az,zz=z*ax-x*az;
    const depth=zz*cy+y*cz;
    const scale=1.+depth*.0024;
    const px=xx*scale,py=(zz*cz-y*cy)*scale+bob-4;
    if(!i)c.moveTo(px,py);else c.lineTo(px,py);
    if(points.length===1)c.arc(px,py,width,0,tau);
    deep+=depth;
   }
   c.lineWidth=width;
   c.strokeStyle=gold?accent:kind===2?'#efffff':ink;
   c.globalAlpha=gold?1:clamp(.78+deep/points.length*.016,.23,1);
   if(points.length===1){c.fillStyle=c.strokeStyle;c.fill()}else c.stroke();
  }
  for(const segment of objects[id])paint(segment);
  if(id===3){
   const at=step===0?sin(time*2.5)*16:step===1?5:step===2?-10:0;
   if(step===3)paint({points:[[-6,-1,19],[0,-7,19],[12,8,19]],kind:1,width:3});
   else paint({points:[[-23,at,18],[23,at,18]],kind:1,width:2.4});
  }
  for(let i=0;i<3;i++){
   c.globalAlpha=[.24,.67,.9][i];c.strokeStyle=i===2?accent:base;c.lineWidth=1;
   c.beginPath();c.ellipse(0,36,40-i*4,6-i*.84,0,time*.85,time*.85+(i===2?1.48:tau));c.stroke();
  }
 }
 return {draw,hide};
})();


const previewsShort=['Software & AI/ML','350+ on LeetCode','C++ · Python · AI','LabelIQ · SIH 2026','4 LeetCode badges','Class of 2029','Email & profiles'];
const symbols=[
 '<circle cx="12" cy="7.6" r="3.9"/><path d="M4.6 20a7.4 6.5 0 0 1 14.8 0"/>',
 '<path d="m7 7-5 5 5 5m10-10 5 5-5 5M14 4l-4 16"/>',
 '<path d="m12 3 10 5-10 5L2 8zM2 12l10 5 10-5M2 16l10 5 10-5"/>',
 '<use href="#cube"/>',
 '<path d="M7 4h10v5a5 5 0 0 1-10 0zM7 6H3c0 4 2 6 5 6m9-6h4c0 4-2 6-5 6m-4 2v6m-4 0h8"/>',
 '<path d="m12 3 10.5 5.4L12 14 1.5 8.4 12 3ZM5 10.5v6c4 3 10 3 14 0v-6M22 9v6"/>',
 '<use href="#mail"/>'
];
const labels=titles.map((title,index)=>{
 const a=document.createElement('a');a.href='#'+ids[index];a.className='bud';
 a.innerHTML='<i><svg aria-hidden="true" viewBox="0 0 24 24">'+symbols[index]+'</svg></i><span>'+title+'<small>'+previewsShort[index]+'</small></span>';
 a.setAttribute('aria-label',title+' branch');
 a.style.setProperty('--arrival',(.53+.21*(height[index]-4)+index*.063).toFixed(2)+'s');
 function focus(){
  if(hover===index)return;
  hover=index;a.classList.add('pointing');window.arborTone?.(index);request()
 }
 function blur(){if(hover===index)hover=-1;a.classList.remove('pointing');request()}
 a.addEventListener('pointermove',e=>{if(!held&&e.pointerType==='mouse'&&Math.abs(progress-target)<.015&&(e.movementX||e.movementY))focus()});
 a.addEventListener('pointerleave',blur);a.onfocus=()=>{if(a.matches(':focus-visible'))focus()};a.onblur=blur;
 a.draggable=false;
 a.onclick=e=>{
  if(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;
  e.preventDefault();blur();
  if(!inLab)openView(false,index);
  else if(fullTree)changeMode(false,index);
  else choose(index);
 };
 layer.append(a);return a;
});
// Keep the drawing buffer stable as the phone header collapses. Reallocating
// it during every scroll frame stalls GPU work, especially on high DPI screens.
let scaleLevel=0,frameTotal=0,frameCount=0,qualitySince=0,lastWidth=0,lastHeight=0;
function trackBudget(ms,elapsed){
 if(!renderer||document.hidden||opening||elapsed<=0||elapsed>500||ms-qualitySince<900)return;
 frameTotal+=Math.min(elapsed,100);frameCount++;
 // Sample by time as well as frame count. Slower devices reach a decision
 // during the opening instead of waiting several seconds for eighty frames.
 if(frameCount<72&&(frameTotal<900||frameCount<12))return;
 const avg=frameTotal/frameCount;
 const tier=scaleLevel;
 if(avg>22.8&&scaleLevel<2)scaleLevel=avg>44?2:scaleLevel+1;
 else if(avg<17.35&&scaleLevel>0&&ms-qualitySince>11000)scaleLevel--;
 if(tier!==scaleLevel){dirty=true;qualitySince=ms}
 frameTotal=0;frameCount=0;
}
const mast=$('#header'),hero=$('#home'),intro=$('.intro'),dock=$('.dock');
const bar=lab.querySelector('.lab-controls'),head=lab.querySelector('.lab-head');
let above=0,below=0,homeTop=0,homeHeight=0,compactHeight=0,compactTop=0;
function resize(){
 const w=view.clientWidth,h=view.clientHeight;
 if(!w||!h)return;
 framing.resize(w,h);
 cssW=w;cssH=h;
 seasons.invalidate();
 // Read settled layout metrics, independent of entrance transforms.
 above=below=0;
 if(fullTree){
  above=head.offsetTop+head.offsetHeight+3;
  const controls=$('.season-view');
  above=Math.max(above,head.offsetTop+controls.offsetTop+controls.offsetHeight+3);
  head.style.setProperty('--toolbar-bottom',above+'px');
  below=cssH-bar.offsetTop+4;
 }
 const bh=small.matches&&!inLab&&!harp.open?Math.max(h,Math.round(homeHeight)):h;
 dpr=Math.min(devicePixelRatio||1,embedded?1.25:2,2850/w,3600/bh,Math.sqrt((embedded?1450000:3400000)/(w*bh)))*[1,.86,.72][scaleLevel];
 const rw=Math.ceil(w*dpr),rh=Math.ceil(bh*dpr);
 if(lastWidth!==rw||lastHeight!==rh){
  lastWidth=rw;lastHeight=rh;
  if(renderer)renderer.setDrawingBufferSize(w,bh,dpr);
  else {canvas.width=rw;canvas.height=rh}
 }
 if(!renderer)ctx.setTransform(rw/w,0,0,rh/h,0,0);
 dirty=false;
}
const chapterTrace=$('#chapter-trace i');
let measuredW=0,measuredH=0,readingPosition=0,scrollEnd=0;
let sceneTop=-1,sceneHeight=-1,homeOverflow=0;
function measure(){
 signature.reset();
 const changed=measuredW&&(measuredW!==innerWidth||Math.abs(measuredH-innerHeight)>Math.max(110,measuredH*.2));
 measuredW=innerWidth;measuredH=innerHeight;
 // Let the actual headline and buttons set the start of the mobile canvas.
 if(small.matches){
  homeOverflow=Math.max(0,hero.offsetHeight-measuredH);
  homeTop=intro.offsetTop+intro.offsetHeight+1;
  homeHeight=Math.max(100,dock.offsetTop-homeTop-2);
  compactTop=mast.offsetHeight;
  const cutoff=parseFloat(getComputedStyle(chapters[1]).scrollMarginTop);
  compactHeight=Math.min(homeHeight,Math.max(64,cutoff-compactTop));
 }
 const currentY=scrollY;
 scrollEnd=Math.max(0,document.documentElement.scrollHeight-measuredH);
 progressStops=chapters.map((element,index)=>{
  const box=element.getBoundingClientRect();
  const y=box.top+currentY;
  if(index===0)return 0;
  return small.matches?y-parseFloat(getComputedStyle(element).scrollMarginTop):y;
 });
 // A section can move by thousands of pixels when the device turns.
 // Reuse the last position within that section, including the contact footer.
 if(changed){
  const i=Math.min(progressStops.length-1,Math.floor(readingPosition));
  const next=progressStops[i+1]??scrollEnd;
  const top=progressStops[i]+(readingPosition-i)*Math.max(0,next-progressStops[i]);
  window.scrollTo({top,behavior:'instant'});
 }
 readScroll();dirty=true;request();
}
function readScroll(){
 if(inLab)return;
 // Read the viewport once before changing any of the navigation styles.
 const y=scrollY,w=innerWidth,height=innerHeight,mobile=small.matches;
 if(summon.on&&y>56)endCall();
 root.classList.toggle('beyond-home',y>(mobile?homeOverflow:0)+Math.min(68,height*.085));
 chapterTrace.style.transform=(mobile?'scaleX(':'scaleY(')+clamp(y/Math.max(1,scrollEnd))+')';
 let n=0;
 while(n<progressStops.length-2&&y>=progressStops[n+1])n++;
 const gap=progressStops[n+1]-progressStops[n];
 const value=n+clamp((y-progressStops[n])/Math.max(1,gap));
 if(measuredW===w&&measuredH===height){
  const end=progressStops[progressStops.length-1];
  const rest=scrollEnd-end;
  readingPosition=y>end&&rest>0?value+clamp((y-end)/rest):value;
  if(Math.abs(readingPosition-Math.round(readingPosition))<.002)readingPosition=Math.round(readingPosition);
 }
 if(Math.abs(value-target)>.002){
  const friction=Math.exp(-Math.abs(value-target)*5.1);
  manual=(manual-Math.round(manual/tau)*tau)*friction;velocity*=friction*friction;
  if(hover>=0){labels[hover].classList.remove('pointing');hover=-1}
 }
 target=value;
 const distance=progressStops[n+1]-y;
 const index=distance<Math.min(gap*.5,height*(mobile ? .26 : .43))?n:n-1;
 if(index!==active){
  navPreview=-1;
  boost=1;active=index;
  routeKeys.forEach((a,i)=>{
   a.classList.toggle('active',i===active);
   if(i===active)a.setAttribute('aria-current','location');else a.removeAttribute('aria-current');
  });
  root.classList.toggle('reading',active>=0);
 }
 if(mobile){
  const top=Math.max(compactTop,homeTop-Math.max(0,y));
  const h=clamp(homeTop+homeHeight-y-top,compactHeight,homeHeight);
  if(top!==sceneTop){view.style.setProperty('--scene-y',top.toFixed(2)+'px');sceneTop=top}
  if(h!==sceneHeight){view.style.setProperty('--scene-h',h.toFixed(2)+'px');sceneHeight=h}
  root.classList.toggle('pinned',top===compactTop);
 }else root.classList.remove('pinned');
 request();
}
let zoomNow=1,spinNow=0,enterClock=-1,entry=1,skipOpening=false;
// The two carp share one set of geometry. Coordinates run from nose to tail,
// with the spine along X. Fins are ruled surfaces with separate, flexible rays.
const swimKoi=(()=>{
 if(!renderer)return ()=>{};
 function surface(draw){
  const pos=[],meta=[],ix=[];
  draw((columns,rows,kind,sample)=>{
   const start=pos.length/3,step=rows+1;
   for(let c=0;c<=columns;c++)for(let r=0;r<=rows;r++){
    const u=c/columns,v=r/rows;
    pos.push(...sample(u,v));meta.push(u,v,kind);
    const n=start+c*step+r;
    if(c&&r)ix.push(n-step-1,n-1,n,n-step-1,n,n-step);
   }
  });
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('ray',new T.Float32BufferAttribute(meta,3));
  g.setIndex(ix);g.computeVertexNormals();return g;
 }
 const hull=surface(grid=>{
  // Taper to a narrow peduncle and let the forehead overhang the lower lip.
  const shape=[
   [.65,-.051,.01,.01],[.63,-.043,.056,.069],[.57,-.012,.113,.126],
   [.45,.01,.168,.163],[.31,.018,.206,.185],[.15,.024,.232,.18],
   [-.02,.022,.226,.155],[-.205,.023,.187,.125],[-.36,.017,.124,.084],
   [-.51,.006,.078,.056],[-.604,0,.059,.041],[-.68,0,.094,.035]
  ];
  grid(shape.length-1,22,0,(u,v)=>{
   const [x,y,h,w]=shape[Math.round(u*(shape.length-1))];
   return [x,y+h*cos(tau*v),w*sin(tau*v)];
  });
 });
 const silk=surface(grid=>{
  for(const side of [-1,1]){
   // The two lobes overlap at the fork, each with its own long leading ray.
   grid(21,16,1,(u,v)=>{
    const extent=.477+.44*v+.16*pow(v,6)+.044*cos(v*PI*7);
    const wing=.04+.42*v+(side===1?.1:.025)*v*v;
    return [-.59-u*extent,side*(wing*pow(u,1.28)+.059*v-.016),
      .024*side+.045*sin(PI*u)*sin(v*PI*6)+.075*side*u*u];
   });
   // Translucent pectoral fans, nimble ventral fins and tiny barbels.
   grid(12,11,2,(u,v)=>[.325-u*(.24+.45*(1-v)+.07*sin(PI*v)),
    -.049-u*(.08+.226*(1-v)+.114*sin(PI*v))+.054*sin(u*PI),
    side*(.135+u*(.21+.308*v)+.058*sin(u*PI)*cos(v*PI*4))]);
   grid(8,7,2,(u,v)=>[-.161-u*(.205+.232*(1-v)),-.09-u*(.084+.158*v),side*(.068+.17*u)]);
   grid(8,1,4,(u,v)=>[.596-.23*u*u,-.067-.165*u+.014*v,side*(.081+.138*u)]);
  }
  grid(10,14,3,(u,v)=>[.21-.65*v-u*(.29+.1*v),.233-.154*v*v+
    u*(.06+.178*sin(PI*pow(v,.68)))*(1.-.61*v),.024*sin(v*PI*3)*u]);
 });
 // Curve trailing vertebrae along the swimming arc before adding the
 // travelling muscular wave. This keeps the long tail inside a tight turn.
 const vertexShader=lightGLSL+waterGLSL+`
  attribute vec3 ray;
  uniform float time,bank,bend,family,call;
  varying vec3 local,fin,shine,tone,N;
  varying float crest;
  void main(){
   local=position;fin=ray;
   vec3 p=position,n=normal;
   float beat=time*(family<.5?5.36:5.73)+family*2.3;
   float t=max(0.,.25-p.x);
   float phase=beat-3.53*t;
   float sway=.113*t*t*sin(phase);
   p.z+=sway;
   n.x-=(.226*t*sin(phase)-.399*t*t*cos(phase))*n.z;
   if(ray.z>.5){
    p.z+=.036*ray.x*sin(phase+8.6*ray.y);
    if(ray.z<1.5)p.y+=.113*ray.x*ray.x*sin(phase-1.1+ray.y);
    if(ray.z>1.5&&ray.z<2.5)p.y+=.125*ray.x*sin(beat*.83+ray.y);
   }
   float ct=cos(bank),st=sin(bank);
   mat2 roll=mat2(ct,st,-st,ct);
   p.yz=roll*p.yz;n.yz=roll*n.yz;
   float d=min(0.,p.x+.085);
   float a=d*bend,ca=cos(a),sa=sin(a);
   vec2 offset=vec2(sa,1.-ca)/max(.001,bend);
   p.xy+=vec2(offset.x-d-p.y*sa,offset.y+p.y*(ca-1.));
   n.xy=mat2(ca,sa,-sa,ca)*n.xy;
   N=normalMatrix*n;
   float y=(modelMatrix*vec4(p,1.)).y;
   vec3 gold=mix(vec3(1.,.52,.155),lightAt(4,y),.54);
   vec3 aqua=mix(lightAt(0,y),lightAt(2,y),.37);
   tone=mix(gold,aqua,family);
   shine=mix(lightAt(4,y),lightAt(2,y),family);
   crest=gleam(y)+.34*call;
   #ifdef MIRROR
    vec4 world=modelMatrix*vec4(p,1.);
    world.y=-world.y-.08;
    vec4 reflected=viewMatrix*world;
    float wave=sin(67.*world.y-time*1.89)+.52*sin(144.*world.y+time*2.55+world.x*.9);
    reflected.x+=.043*wave*(1.-world.y);
    reflected.y+=.015*wave;
    crest=(1.-smoothstep(.58,2.52,-world.y))*(1.-smoothstep(.19,.79,abs(viewMatrix[1].z)));
    gl_Position=throughWater(projectionMatrix*reflected);
   #else
    gl_Position=throughWater(projectionMatrix*modelViewMatrix*vec4(p,1.));
   #endif
  }`;
 const fs=`
  varying vec3 local,fin,shine,tone,N;
  varying float crest;
  uniform float time,family,visibility;
  void main(){
   vec3 n=normalize(N);
   if(n.z<0.)n=-n;
   float x=local.x,y=local.y;
   float light=.34+.54*max(0.,dot(n,normalize(vec3(.39,.78,.63))));
   float edge=pow(max(0.,1.-abs(n.z)),2.);
   float silver=pow(max(0.,dot(n,vec3(.16,.46,.87))),16.);
   float sweep=.5+.5*sin(time*2.42+x*8.+y*6.);
   float glint=pow(sweep,8.);
   vec3 porcelain=mix(shine,vec3(1.),.79);
   vec3 color;
   float alpha=1.;
   if(fin.z<.5){
    // A staggered lattice of overlapping scales and irregular enamel patches.
    vec2 g=local.xy*vec2(12.,17.);
    g.x+=.5*mod(floor(g.y),2.);
    float rim=length(fract(g)-vec2(.68,.5));
    float scales=(1.-smoothstep(.0,.14,abs(rim-.48)))*(1.-smoothstep(.19,.32,x));
    float marbling=sin(14.*x+family*3.7)+.72*cos(19.*y+x*5.)+.31*cos(38.*(x+y));
    float ink=smoothstep(.07,.31,marbling+.22)*smoothstep(-.197,-.09,y);
    vec3 enamel=mix(vec3(.99,.32,.074),tone*.72,family);
    vec3 base=mix(porcelain,enamel,ink);
    color=base*(light+.24)+tone*(.34*edge+scales*(.21+.48*glint));
    color+=porcelain*(.58*silver+.14*glint+.18*crest);
    float gill=abs(x-.31-2.9*y*y);
    color*=1.-.52*(1.-smoothstep(.002,.015,gill))*(1.-smoothstep(.122,.148,abs(y)));
    if(x>.52&&y<0.)color*=.57+.43*smoothstep(.001,.014,abs(y+.057-.05*(.64-x)));
    if(abs(local.z)>.07){
     vec2 eye=local.xy-vec2(.493,.048);
     float r=length(eye);
     color=mix(color,shine*1.26,1.-smoothstep(.05,.062,r));
     color=mix(color,vec3(.018,.042,.072),1.-smoothstep(.032,.045,r));
     color+=vec3(.97)*(1.-smoothstep(.002,.015,length(eye-vec2(.011,.013))));
    }
   }else{
    float u=fin.x,v=fin.y;
    float thread=pow(.5+.5*cos(v*62.832),5.);
    float hem=pow(v,16.)+pow(1.-v,12.)+.6*pow(u,22.);
    float veil=.45+.42*pow(1.-u,2.)+.22*sweep;
    color=mix(tone,porcelain,.12+.48*u+.27*thread)*(.96+.17*light);
    color+=shine*(.41*hem+.22*thread+.37*glint+.26*crest);
    alpha=clamp(veil-.19+.26*thread+.46*hem,0.,1.);
    if(fin.z>3.5)alpha=.86;
   }
   #ifdef MIRROR
    float surface=.5+.5*sin(gl_FragCoord.y*.86+2.8*time+sin(gl_FragCoord.x*.06-time));
    gl_FragColor=vec4(mix(color,tone,.32),alpha*visibility*crest*(.054+.168*surface*surface));
   #else
    gl_FragColor=vec4(color,alpha*visibility);
   #endif
  }`;
 const fish=[0,1].map(i=>{
  const uniforms={...U,bank:{value:0},bend:{value:0},family:{value:i},call:{value:0},visibility:{value:1}};
  const rig=new T.Group(),mirrors=[];
  for(const geom of [hull,silk]){
   const mesh=new T.Mesh(geom,new T.ShaderMaterial({
    uniforms,vertexShader,fragmentShader:fs,side:T.DoubleSide,
    transparent:true,depthWrite:geom===hull
   }));
   mesh.material.forceSinglePass=true;
   mesh.renderOrder=geom===hull?5:6;
   mesh.frustumCulled=false;rig.add(mesh);
   const reflection=new T.Mesh(geom,new T.ShaderMaterial({
    uniforms,vertexShader,fragmentShader:fs,defines:{MIRROR:1},side:T.DoubleSide,
    transparent:true,depthWrite:false,blending:T.AdditiveBlending
   }));
   reflection.frustumCulled=false;reflection.material.forceSinglePass=true;
   reflection.renderOrder=-1;rig.add(reflection);mirrors.push(reflection);
  }
  // Soft spill from the iridescent scales and a wake of fading specks.
  const count=60,track=new T.BufferGeometry(),points=new Float32Array(count*3);
  const pos=new T.BufferAttribute(points,3).setUsage(T.DynamicDrawUsage);
  track.setAttribute('position',pos);
  track.setAttribute('age',new T.Float32BufferAttribute(Array.from({length:count},(_,j)=>j/(count-1)),1));
  const wake=new T.Points(track,new T.ShaderMaterial({
   uniforms,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
   vertexShader:lightGLSL+waterGLSL+`
    attribute float age;
    uniform float time,family,visibility,scale;
    varying vec4 glow;
    void main(){
     vec3 p=position;
     vec3 c=mix(lightAt(4,p.y),lightAt(0,p.y),family);
     float r=age*211.;
     float wave=.5+.5*cos(r+time*3.);
     p.xy+=age*.27*vec2(cos(r),sin(r*1.52)+.54);
     float halo=1.-step(.009,age);
     float power=mix((.34+.64*wave)*(1.-age),.19,halo);
     glow=vec4(c,visibility*power);
     gl_PointSize=scale*mix(1.25+2.16*wave,105.,halo);
     gl_Position=throughWater(projectionMatrix*modelViewMatrix*vec4(p,1.));
    }`,
   fragmentShader:`varying vec4 glow;void main(){
    vec2 p=2.*gl_PointCoord-1.;
    gl_FragColor=vec4(glow.rgb,glow.a*pow(max(0.,1.-dot(p,p)),3.));
   }`
  }));
  wake.frustumCulled=false;wake.renderOrder=4;
  // Hairline caustics trace the same path as the bubbles through a turn.
  const trace=new T.BufferGeometry(),thread=[],segments=[],laneCount=5;
  for(let j=0;j<count;j++)for(let k=0;k<laneCount;k++){
   const id=j*laneCount+k;
   thread.push(k/(laneCount-1)-.5);
   if(j>0)segments.push(id-laneCount,id);
  }
  const stream=new T.BufferAttribute(new Float32Array(count*laneCount*3),3).setUsage(T.DynamicDrawUsage);
  trace.setAttribute('position',stream);
  trace.setAttribute('lane',new T.Float32BufferAttribute(thread,1));
  trace.setAttribute('age',new T.Float32BufferAttribute(thread.map((v,i)=>Math.floor(i/laneCount)/(count-1)),1));
  trace.setIndex(segments);
  const trails=new T.LineSegments(trace,new T.ShaderMaterial({
   uniforms,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
   vertexShader:lightGLSL+waterGLSL+`
    attribute float age,lane;
    uniform float time,call,visibility,family,bank;
    varying vec4 tint;
    void main(){
     float a=age,b=lane;
     float phase=-a*8.+time*2.1+family*3.14;
     vec4 p=modelViewMatrix*vec4(position,1.);
     float curve=a*7.+.74*sin(phase+bank);
     vec2 ray=vec2(sin(curve),cos(curve));
     float s=.28*sin(phase*.9+4.*b)+.55*b;
     p.xy+=s*ray*(.36+.72*a);
     float tail=smoothstep(.04,.44,a)*(1.-smoothstep(.55,1.,a));
     float sparkle=pow(.5+.5*cos(phase*2.+b*9.),6.);
     vec3 color=mix(vec3(1.,.59,.24),lightAt(2,position.y),family);
     tint=vec4(mix(color,vec3(1.),.21*sparkle),visibility*tail*(.145+.14*call+.14*sparkle));
     gl_Position=throughWater(projectionMatrix*p);
    }`,
   fragmentShader:`varying vec4 tint; void main(){gl_FragColor=tint;}`
  }));
  trails.frustumCulled=false;trails.renderOrder=3;
  scene.add(rig,wake,trails);
  return {rig,uniforms,wake,points,pos,stamp:0,fresh:true,mirrors,stream,trails,laneCount};
 });
 const orbit=new V(),facing=new T.Quaternion(),natural=new T.Quaternion();
 let loop=0;
 return (dt,paused,summon)=>{
  const call=clamp(summon.weight),focus=summon.point;
  if(!paused)loop+=dt*call*.89;
  for(let i=0;i<fish.length;i++){
   const b=fish[i],{rig,uniforms,wake,points,pos}=b;
   rig.visible=wake.visible=entry>.25;
   b.trails.visible=rig.visible&&!paused;
   if(!rig.visible){b.fresh=true;continue}
   const t=.483*time+loop+1.12+i*PI+.13*sin(time*.49+i*1.91)*(1-call);
   const s=sin(t),c=cos(t);
   const rx=(i?2.91:3.13)*(1-call)+1.5*call;
   const ry=(i?.62:.72)*(1-call)+1.23*call;
   const ahead=clamp(-s*.6+.5);
   const y=(1.38+.115*sin(time*1.19+i*3))*group.scale.y;
   const dx=-rx*s,dy=ry*c;
   const tilt=Math.atan2(dy,dx);
   const yaw=.29*c*(1.-call);
   orbit.set(rx*c,ry*s,.12*c).applyQuaternion(camera.quaternion).add(focus);
   rig.position.set(rx*c,ry*s+y,-2.39*s).lerp(orbit,call);
   rig.rotation.set(0,yaw,tilt,'ZYX');
   natural.copy(rig.quaternion);
   facing.copy(camera.quaternion).multiply(natural);
   rig.quaternion.slerp(facing,call);
   const size=(i?.92:1.)*(.92+.115*ahead)*(1.-.12*call);
   for(const water of b.mirrors)water.visible=call<.8&&rig.position.y<2.55;
   rig.scale.setScalar(size);
   uniforms.call.value=call;
   uniforms.visibility.value=hermite(clamp((entry-.25)/.29))*(.82+.18*ahead+.1*call);
   uniforms.bank.value=Math.PI*(1.-hermite(clamp(.5-s*1.09)))+.44+.195*sin(time*2.5+i);
   uniforms.bend.value=clamp(size*rx*ry/pow(dx*dx+dy*dy,1.5),.055,1.03);
   const jump=Math.hypot(points[0]-rig.position.x,points[1]-rig.position.y,points[2]-rig.position.z);
   if(b.fresh||paused||jump>1.35){
    for(let j=0;j<points.length;j+=3)rig.position.toArray(points,j);
    b.stream.array.fill(0);
    if(!paused)for(let j=0;j<b.stream.array.length;j+=3)rig.position.toArray(b.stream.array,j);
    b.fresh=false;b.stamp=time;
   }else if(time-b.stamp>.03){
    points.copyWithin(3,0,points.length-3);b.stamp=time;
    b.stream.array.copyWithin(b.laneCount*3,0,-b.laneCount*3);
   }
   rig.position.toArray(points,0);pos.needsUpdate=true;
   if(!paused){
    for(let j=0;j<b.laneCount;j++)rig.position.toArray(b.stream.array,j*3);
    b.stream.needsUpdate=true;
   }else b.fresh=true;
  }
 };
})();

// A layered lotus opens towards the viewer. Each curved petal
// unfurls about a separate hinge, outer whorl first.
const showLotus=(()=>{
 if(!renderer)return ()=>{};
 const lotus=new T.Group(),corolla=new T.Group();
 lotus.add(corolla);scene.add(lotus);
 const verts=[],profile=[],indices=[],rows=10,cols=6;
 for(let ring=0;ring<3;ring++){
  const count=10-ring*2;
  for(let i=0;i<count;i++){
   const a=tau*i/count+.74*ring+.074*sin(48*i);
   for(let v=0;v<=rows;v++)for(let u=0;u<=cols;u++){
    const t=v/rows,s=2*u/cols-1,ix=verts.length/3;
    const w=(.303-.027*ring)*pow(Math.max(0,sin(t*PI)),.77);
    verts.push(t,w*s,s*s*w*.4+.13*t*t+.049*sin(PI*t)*(1.-Math.abs(s)));
    profile.push(a,ring,s,t);
    if(u&&v)indices.push(ix-cols-2,ix-1,ix,ix,ix-cols-1,ix-cols-2);
   }
  }
 }
 const geometry=new T.BufferGeometry();
 geometry.setAttribute('position',new T.Float32BufferAttribute(verts,3));
 geometry.setAttribute('blade',new T.Float32BufferAttribute(profile,4));
 geometry.setIndex(indices);
 const material=new T.ShaderMaterial({uniforms:U,side:T.DoubleSide,
 vertexShader:`
 attribute vec4 blade;
 varying vec4 details;
 uniform float time,calling;
 void main(){
  float a=blade.x,r=blade.y,t=blade.w;
  float open=smoothstep(.03,.97,calling*1.22-r*.1);
  float lean=mix(1.43,.16+r*.284+.083*cos(time*2.+a*4.),open);
  float l=t*(.91-r*.115);
  float d=.061+l*cos(lean)-position.z*sin(lean);
  float height=l*sin(lean)+position.z*cos(lean);
  vec3 p=vec3(d*cos(a)-position.y*sin(a),d*sin(a)+position.y*cos(a),height);
  details=blade;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
 }`,
 fragmentShader:lightGLSL+`
 varying vec4 details;
 void main(){
  float a=details.x,r=details.y,u=details.z,v=details.w;
  float vein=pow(abs(u),7.)*.42+.23*exp(-21.*abs(u))+.09*pow(abs(cos(u*13.+v*2.)),5.);
  vec3 base=mix(lightAt(3,3.),vec3(1.,.21,.48),.76);
  vec3 c=mix(base,vec3(1.,.88,.82),smoothstep(.33,1.,v)*.96);
  c=mix(lightAt(4,3.),c,smoothstep(.04,.39,v));
  c*=.49+.17*r+.31*v+.18*cos(a+u*1.78);
  c+=vec3(1.,.69,.53)*vein;
  gl_FragColor=vec4(c,1.);
 }`});
 const petals=new T.Mesh(geometry,material);
 petals.frustumCulled=false;corolla.add(petals);
 const heart=new T.Mesh(new T.SphereGeometry(.139,20,12),new T.ShaderMaterial({
  vertexShader:`varying vec3 N;
   void main(){
    N=normalMatrix*normal;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
   }`,
  fragmentShader:`varying vec3 N;
   void main(){
    float gloss=max(0.,dot(normalize(N),normalize(vec3(.23,.54,.77))));
    gl_FragColor=vec4(mix(vec3(.98,.47,.054),vec3(1.,.97,.76),gloss),1.);
   }`
 }));
 heart.position.z=.116;corolla.add(heart);
 const dots=[];
 for(let j=0;j<365;j++)dots.push(j/365,(j*.618034)%1,(j*.31035)%1);
 const dust=new T.BufferGeometry();
 dust.setAttribute('position',new T.Float32BufferAttribute(dots,3));
 const spark=new T.Points(dust,new T.ShaderMaterial({uniforms:U,depthWrite:false,transparent:true,blending:T.AdditiveBlending,
 vertexShader:lightGLSL+`
 uniform float calling,time,scale;
 varying vec4 light;
 void main(){
  float t=position.x,h=position.y,b=position.z;
  float a=h*6.283+time*.48;
  float k=step(.24,t);
  float f=fract(time*.41+b);
  float rad=mix(.14+.047*b,.86+f*(.81+.89*h),k);
  vec3 p=vec3(cos(a)*rad,sin(a)*rad,.185+.064*b+k*.21*sin(6.*h+time));
  float alpha=mix(.8,(1.-f)*.63,k);
  gl_PointSize=scale*(2.55+2.61*b);
  if(t<.001){p=vec3(0.,0.,.36);gl_PointSize=scale*95.;alpha=.37;}
  gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
  light=vec4(mix(lightAt(4,3.),lightAt(2,3.),k*smoothstep(.4,.95,h)),alpha*calling);
 }`,
 fragmentShader:`varying vec4 light;
 void main(){gl_FragColor=vec4(light.rgb,light.a*pow(max(0.,1.-length(gl_PointCoord*2.-1.)),2.));}`
 }));
 spark.frustumCulled=false;spark.renderOrder=8;corolla.add(spark);
 return (dt,paused,call)=>{
  const v=call.weight;
  lotus.visible=v>.015;
  if(!lotus.visible)return;
  lotus.position.copy(call.point);lotus.quaternion.copy(camera.quaternion);
  lotus.scale.setScalar(.90*hermite(v));
  corolla.rotation.set(-.48+.085*sin(time*1.7),0,time*.24);
 };
})();


// Keep click, drag and pinch independent of the hold gesture. A keyboard
// or button can latch the same behaviour without holding a pointer down.
const summon={weight:0,point:new V(0,2.3,3.8),aim:new V(),on:false,down:false,x:0,y:0,pointer:false,clock:0};
const callButtons=all('.call-koi');
let callTimer=0,noteCell=-1;
if(!renderer){
 root.classList.add('simple-tree');
 canvas.removeAttribute('aria-describedby');
}
function cancelCallTimer(){clearTimeout(callTimer);callTimer=0}
function signalCall(on){
 if(on===summon.on)return;
 summon.on=on;noteCell=-1;
 for(const el of callButtons){
  el.setAttribute('aria-pressed',String(on));
  el.title=on?'Release the koi':'Call koi or hold the tree to guide them';
  el.querySelector('span').textContent=on?'Release':'Call koi';
 }
 root.classList.toggle('summoning',on);
 if(on){
  skipOpening=true;
  window.arborTone?.(2);
 }else{boost=.72;window.arborTone?.(0)}
 request();
}
function endCall(){
 cancelCallTimer();
 summon.down=false;summon.pointer=false;
 signalCall(false);
}
function toggleCall(){
 if(summon.on){endCall();return}
 summon.clock=time;summon.pointer=false;
 signalCall(true);
}
function followCall(e){
 const r=view.getBoundingClientRect();
 summon.pointer=true;
 summon.x=(e.clientX-r.left)/r.width;
 summon.y=(e.clientY-r.top)/r.height;
 const cell=Math.floor(clamp(summon.x,0,.9999)*7);
 if(cell!==noteCell){if(noteCell>=0)window.arborTone?.(cell);noteCell=cell}
 request();
}
function prepareCall(e){
 cancelCallTimer();
 if(summon.on){
  dragged=true;summon.down=true;followCall(e);
  return;
 }
 const id=e.pointerId;
 callTimer=setTimeout(()=>{
  if(!held||held.id!==id||dragged||pinch||fingers.size!==1)return;
  dragged=true;velocity=0;summon.down=true;
  signalCall(true);followCall(e);
 },460);
}
function guide(dt,paused){
 const wanted=summon.on?1:0;
 const t=time-summon.clock;
 const follow=summon.pointer;
 const x=follow?(summon.x-.5)*cssW-offsetX:sin(t*.98)*1.91*unit;
 const y=follow?(.5-summon.y)*cssH+offsetY:unit*(-1.09+.34*cos(t*1.36));
 if(summon.on){
  const border=Math.min(1.82*unit,cssW*.36,Math.max(0,cssH-above-below)*.32);
  const xx=clamp(x,-cssW*.5-offsetX+border,cssW*.5-offsetX-border)/unit;
  const yy=clamp(y,-cssH*.5+offsetY+below+border,cssH*.5+offsetY-above-border)/unit;
  // Anchor in camera space so a tilted camera still meets the fingertip.
  summon.aim.set(xx,yy,-13.2).applyMatrix4(camera.matrixWorld);
  summon.point.lerp(summon.aim,paused||summon.weight<.002?1:1-Math.exp(-dt*7.7));
 }
 summon.weight+=(wanted-summon.weight)*(paused?1:1-Math.exp(-dt*(wanted?3.85:2.68)));
 if(Math.abs(summon.weight-wanted)<.0005)summon.weight=wanted;
 U.calling.value=summon.weight;
 U.beckon.value.copy(summon.point);
}
for(const el of callButtons)el.onclick=toggleCall;
view.addEventListener('pointermove',e=>{
 if(summon.on&&!held&&e.pointerType!=='touch')followCall(e);
},{passive:true});
view.addEventListener('pointerleave',()=>{
 if(!summon.down){summon.pointer=false;summon.clock=time;noteCell=-1}
});
canvas.addEventListener('contextmenu',e=>{
 if(renderer&&(callTimer||summon.down)&&e.button!==2)e.preventDefault();
});
window.addEventListener('blur',()=>{
 cancelCallTimer();
 if(summon.down)endCall();
});
window.addEventListener('keydown',e=>{
 if(e.key==='Escape'&&summon.on){e.preventDefault();endCall()}
});


const flight=(()=>{
// Flight chapter sculptures. Each component has a relative sampling budget so
// the same outlines, highlights and facets survive a lower point count.
function makeForm(id,n){
 const {sin,cos,PI,sqrt,hypot,abs}=Math, tau=2*PI;
 let seed=731549+id*7399;
 const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
 const lerp=(a,b,t)=>a+t*(b-a);
 const mix=(a,b,t)=>[lerp(a[0],b[0],t),lerp(a[1],b[1],t),lerp(a[2],b[2],t)];
 const add=(a,b,s=1)=>[a[0]+s*b[0],a[1]+s*b[1],a[2]+s*b[2]];
 const scale=(p,s)=>[p[0]*s,p[1]*s,p[2]*s];
 const distance=(a,b)=>hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
 const normal=p=>scale(p,1/hypot(...p));
 const cubic=(a,b,c,d)=>t=>{
  const u=1-t;
  return add(add(scale(a,u*u*u),b,3*t*u*u),add(scale(d,t*t*t),c,3*u*t*t));
 };
 let yaw=0,pitch=0,roll=0;
 const tasks=[];
 let budget=0;
 function put(weight,sample,color=.39,bright=.8,blur=.006){
  budget+=weight;
  tasks.push({weight,sample,color,bright,blur});
 }
 function segment(a,b,c=.48,bri=.88,d=48,blur=.006){
  put(d*distance(a,b),t=>mix(a,b,t),c,bri,blur);
 }
 function trace(points,c,bri,d,close=true,blur){
  const m=points.length;
  for(let j=0;j<m-(close?0:1);j++)segment(points[j],points[(j+1)%m],c,bri,d,blur);
 }
 function bead(p,r,w,c,b){
  put(w,(t,u)=>{
   const z=2*t-1,d=r*sqrt(1-z*z);
   return add(p,[d*cos(tau*u),d*sin(tau*u),r*z]);
  },c,b,.004);
 }
 function ring(r,y,c,b,w,depth=r){
  put(w,t=>[r*cos(tau*t),y,depth*sin(tau*t)],c,b);
 }
 function face(a,b,c,d,w,hue,light){
  put(w,(t,u)=>mix(mix(a,b,t),mix(d,c,t),u),hue,light,.005);
 }
 function facet(a,b,c,w,hue,light){
  put(w,(t,u)=>mix(a,mix(b,c,u),sqrt(t)),hue,light,.004);
 }

 if(id===1){
  // Curved outlines, milled front faces and a recessed second rim. The
  // holes in the zero and the openings of the 3 and 5 are cut by scanline.
  yaw=-.22;pitch=.14;roll=.022;
  function glyph(x,draw,accent=false){
   const contours=[];
   let path;
   const start=(u,v)=>{path=[[u+x,v-1.34,.265]];contours.push(path)};
   const line=(u,v)=>path.push([u+x,v-1.34,.265]);
   const curve=(a,b,c,d,e,f)=>{
    const bez=cubic(path[path.length-1],[x+a,b-1.34,.265],[x+c,d-1.34,.265],[x+e,f-1.34,.265]);
    for(let k=1;k<=13;k++)path.push(bez(k/13));
   };
   draw(start,line,curve);
   const edges=[];
   for(const points of contours)for(let i=0;i<points.length;i++){
    const a=points[i],b=points[(i+1)%points.length];
    const c=[a[0],a[1],-.265],d=[b[0],b[1],-.265];
    edges.push([a,b]);
    segment(a,b,accent?.78:.55,1.04,60);
    segment(c,d,accent?.96:.19,.47,33);
    face(a,b,d,c,51*distance(a,b),accent?.96:.15,.335);
    if(distance(a,b)>.3)segment(a,c,accent?.94:.39,.65,37);
   }
   const step=.034;
   for(let row=0;row<79;row++){
    const y=-1.34+(row+.5)*step,cuts=[];
    for(const [a,b] of edges)if((a[1]>y)!==(b[1]>y))cuts.push(lerp(a[0],b[0],(y-a[1])/(b[1]-a[1])));
    cuts.sort((a,b)=>a-b);
    for(let i=0;i<cuts.length-1;i+=2){
     const a=cuts[i],b=cuts[i+1];
     put(47*(b-a),(t,u)=>[lerp(a,b,t),y+(u-.5)*step*.66,.265],accent?.94:.32+y*.108,.44+.09*cos(row*.34),.005);
    }
   }
  }
  glyph(-3.76,(m,l,c)=>{
   m(.05,2.67);l(1.77,2.67);l(1.77,2.25);l(1.05,1.57);
   c(2.20,1.55,2.08,-.03,.91,-.03);
   c(.35,-.03,.06,.24,-.04,.65);
   l(.42,.79);c(.58,.18,1.42,.36,1.37,.82);
   c(1.35,1.11,1.12,1.22,.58,1.18);l(.51,1.55);
   l(1.20,2.23);l(.05,2.23);
  });
  glyph(-1.63,(m,l,c)=>{
   m(.14,2.67);l(1.74,2.67);l(1.74,2.22);l(.53,2.22);l(.49,1.61);
   c(1.06,1.97,1.89,1.67,1.89,.90);c(1.89,-.24,.26,-.37,-.02,.57);
   l(.43,.73);c(.61,.23,1.39,.32,1.39,.90);c(1.39,1.4,.79,1.48,.48,1.16);
   l(.04,1.18);
  });
  glyph(.55,(m,l,c)=>{
   for(const [w,h] of [[.99,1.37],[.49,.91]]){
    const z=.66;
    m(.99,1.34+h);
    c(.99+w*z,1.34+h,.99+w,1.34+h*z,.99+w,1.34);
    c(.99+w,1.34-h*z,.99+w*z,1.34-h,.99,1.34-h);
    c(.99-w*z,1.34-h,.99-w,1.34-h*z,.99-w,1.34);
    c(.99-w,1.34+h*z,.99-w*z,1.34+h,.99,1.34+h);
   }
  });
  glyph(2.85,(m,l)=>{
   m(.54,2.16);l(.95,2.16);l(.95,1.58);l(1.50,1.58);l(1.50,1.17);l(.95,1.17);l(.95,.59);l(.54,.59);l(.54,1.17);l(0,1.17);l(0,1.58);l(.54,1.58);
  },true);
 }else if(id===2){
  // Subdivide an icosahedron on a sphere. A second web of inner
  // connections gives the core a parallax effect through the outer cage.
  const mesh=[],midpoints=new Map(),edges=new Set();
  function node(p){mesh.push(scale(normal(p),1.22));return mesh.length-1}
  node([0,1,0]);
  for(let j=0;j<10;j++){
   const a=tau*(j%5+(j>=5?.5:0))/5+.16;
   node([2*cos(a),j<5?1:-1,2*sin(a)]);
  }
  node([0,-1,0]);
  const hash=(a,b)=>Math.min(a,b)*256+Math.max(a,b);
  function edge(a,b){
   const key=hash(a,b);
   if(edges.has(key))return;
   edges.add(key);
   const p=mesh[a],q=mesh[b];
   segment(p,q,.37,.62+.24*p[2],32);
  }
  function midpoint(a,b){
   const key=hash(a,b);
   if(!midpoints.has(key))midpoints.set(key,node(mix(mesh[a],mesh[b],.5)));
   return midpoints.get(key);
  }
  function tri(a,b,c){
   const u=midpoint(a,b),v=midpoint(b,c),w=midpoint(c,a);
   for(const [i,j,k] of [[a,u,w],[b,v,u],[c,w,v],[u,v,w]]){
    edge(i,j);edge(j,k);edge(k,i);
    facet(mesh[i],mesh[j],mesh[k],15,.18,.2+.09*rand());
   }
  }
  for(let i=0;i<5;i++){
   const a=1+i,b=1+(i+1)%5;
   tri(0,a,b);tri(a,b,a+5);tri(b,a+5,b+5);tri(11,a+5,b+5);
  }
  mesh.forEach((p,i)=>{
   bead(p,i%4?.056:.079,i%4?21:36,i%4?.53:.86,1.13);
   if(i%2===0)segment(p,scale(mesh[(i*5+9)%mesh.length],.32),.45,.39,17);
  });
  bead([0,0,0],.37,530,.89,.77);
  bead([0,0,0],.197,156,.68,1.05);
  for(let i=0;i<3;i++){
   const theta=i*PI/3+.09;
   const orbit=(a,r=1)=>{
    const x=3.53*r*cos(a),y=1.29*r*sin(a);
    return [x*cos(theta)-y*sin(theta),x*sin(theta)+y*cos(theta),3.28*r*sin(a)];
   };
   for(const [radius,light] of [[1,.96],[.969,.55]]){
    put(747,t=>orbit(t*tau,radius),i===1?.78:.42,(t)=>light*(.68+.33*sin(t*tau)),.007);
   }
   for(let j=0;j<2;j++){
    const a=(i===1?.34:-.38)+j*PI;
    const p=orbit(a),gold=(i+j)%2;
    bead(p,.191,220,gold?.93:.37,1.01);
    bead(p,.099,50,.58,1.14);
    put(260,(t,u)=>orbit(a-.86*t,1+(u-.5)*.079*t),gold?.84:.5,t=>.98-.72*t);
   }
  }
  pitch=.044;yaw=.032;

 }else if(id===3){
  // Packaging sample with a diagonal corner bevel, perforated sealing
  // tape, two registration marks and bars at four different widths.
  yaw=-.58;pitch=.30;roll=-.052;
  const X=1.84,Y=2.04,Z=1.37;
  const sides=[[X-.085,Z],[-X+.085,Z],[-X,Z-.085],[-X,-Z+.085],[-X+.085,-Z],[X-.085,-Z],[X,-Z+.085],[X,Z-.085]];
  for(let j=0;j<8;j++){
   const [x,z]=sides[j],[h,k]=sides[(j+1)%8],dim=j>=2&&j<=4;
   const a=[x,-Y,z],b=[h,-Y,k],c=[h,Y,k],d=[x,Y,z];
   face(a,b,c,d,distance(a,b)*[346,160,35,31,38,60,441,200][j],j===6?.19:.31,dim?.17:j===0?.29:.38);
   segment(a,d,.44,dim?.29:.93,53);
   segment(a,b,.51,dim?.33:1,58);segment(d,c,.5,.99,58);
   if(!dim)for(const e of [-1,1])segment([x,e*(Y-.085),z],[h,e*(Y-.085),k],.31,.51,42);
  }
  face([-X,Y,-Z],[X,Y,-Z],[X,Y,Z],[-X,Y,Z],1250,.38,.41);
  const rect=(x0,y0,x1,y1,z)=>[[x0,y0,z],[x1,y0,z],[x1,y1,z],[x0,y1,z]];
  const ink=(x,y,x1,y1,col=.52,lux=.85,d=48)=>segment([x,y,Z+.05],[x1,y1,Z+.05],col,lux,d);
  for(const x of [-.346,.346]){
   segment([x,Y+.017,-Z],[x,Y+.017,Z],.79,.99,52);
   ink(x,Y,x,1.33,.85,.92);
  }
  for(let j=0;j<27;j++)ink(-.346+j*.025,1.33,-.321+j*.025,1.33+(j%2?.046:-.046),.95,.96,60);
  face([-.34,Y+.015,Z],[.34,Y+.015,Z],[.34,Y+.015,-Z],[-.34,Y+.015,-Z],470,.91,.56);
  face(...rect(-.34,1.34,.34,Y,Z+.015),143,.89,.52);
  segment([0,Y+.023,-Z],[0,Y+.023,Z],.63,.92);
  trace(rect(-1.42,-1.28,1.42,.97,Z+.028),.52,.99,53);
  trace(rect(-1.37,-1.23,1.37,.92,Z+.032),.27,.54,37);
  // Label header, short ruled lines and a square registration target.
  for(const [i,width] of [1.45,1.06,.74].entries()){
   for(let k=0;k<(i===0?4:2);k++)ink(-1.15,.69-i*.22-k*.032,width-1.15,.69-i*.22-k*.032,i?.39:.74,.86);
  }
  trace(rect(.68,.21,1.14,.7,Z+.047),.51,.91);
  for(let j=0;j<5;j++)for(let k=0;k<5;k++)if((j*7+k*13+j*k)%5<3)ink(.749+.071*j,.29+k*.08,.79+.071*j,.29+k*.08,.69,.96,118);
  ink(-1.15,.052,1.15,.052,.35,.68);
  let x=-1.13;
  for(const w of [2,1,1,3,2,1,3,1,1,1,2,3,1,2,1,2,1,3,2,1,2,1,1,3]){
   const x0=x,end=x+.0215*w;
   put(w*34,(t,u)=>[lerp(x0,end,u),-.153-t*.69,Z+.06],.52,.99,.003);
   x=end+.052;
  }
  for(let j=0;j<13;j++)ink(-1.114+j*.177,-1.01,-1.034+j*.177,-1.01,.76,.93,81);
  // Up arrows stencilled onto the right face.
  const side=(z,y)=>[X+.025,y,z];
  for(const z of [-.66,-.04]){
   segment(side(z,1.08),side(z,1.71),.8,.98);
   trace([side(z-.19,1.52),side(z,1.71),side(z+.19,1.52)],.8,.98,51,false);
  }
  segment(side(.33,.978),side(-1,.978),.8,.92);
  for(let j=0;j<5;j++)segment(side(-.96,-1.42-.073*j),side(.91,-1.42-.073*j),.42,.61,39);
 }else if(id===4){
  pitch=.091;yaw=-.071;
  // Turned cup with a flared rim and foot.
  const profile=[[1.08,-2.6],[1.08,-2.37],[.968,-2.33],[.968,-2.14],[.81,-2.08],[.73,-1.97],[.72,-1.91],[.55,-1.86],[.23,-1.59],[.166,-1.46],[.166,-1.07],[.31,-1.01],[.31,-.91],[.22,-.83],[.21,-.74],[.47,-.63],[.79,-.41],[1.065,-.064],[1.245,.364],[1.336,.852],[1.401,1.49],[1.426,1.93],[1.49,2.01],[1.49,2.16],[1.407,2.198],[1.35,2.15]];
  for(let i=1;i<profile.length;i++){
   const [a,y0]=profile[i-1],[b,y1]=profile[i];
   const metal=i<15||i>21;
   const rise=hypot(y1-y0,b-a);
   put(690*(a+b)*.5*rise,(t,u)=>{
    const r=lerp(a,b,t);
    return [r*cos(u*tau),lerp(y0,y1,t),r*sin(u*tau)];
   },(t,u)=>metal?.85+.135*sin(tau*u):.22+.21*abs(cos(3*tau*u)),(t,u)=>.33+.16*sin(tau*u)+.17*abs(cos(u*tau*5))**8);
   if(metal||i===19)ring(b,y1,metal?.8:.245,metal?.786:.36,195*b);
  }
  // Highlight the vertical flutes of the narrow stem at phone resolution.
  for(let j=0;j<8;j++){
   const a=tau*j/8;
   trace(profile.slice(7,16).map(([r,y])=>[r*cos(a),y,r*sin(a)]),.81,.93,62,false);
  }
  ring(1.08,-2.6,.81,1,305);
  ring(1.4,1.8,.71,.9,460);
  ring(1.377,1.699,.52,.48,270);
  for(let k=0;k<24;k++){
   const angle=tau*(k+.5)/24;
   const line=profile.slice(14,22).map(([r,y])=>[r*cos(angle),y,r*sin(angle)]);
   trace(line,.47,.44,19,false);
  }
  // Five-pointed medallion against the bowl's front.
  const points=[];
  for(let j=0;j<10;j++){
   const r=j%2?.265:.585,a=j*PI/5;
   points.push([r*sin(a),.81+r*cos(a),1.378+.13*r*cos(a)]);
  }
  trace(points,.81,1.16,70);
  for(let j=0;j<10;j++)facet(points[j],points[(j+1)%10],[0,.81,1.59],43,j%2?.73:.97,j%2?.57:.9);
  for(const k of [-1,1]){
   const top=cubic([k*1.36,1.57,0],[k*2.46,2.33,.04],[k*2.67,1.02,0],[k*1.79,.398,0]);
   const bottom=cubic([k*1.79,.398,0],[k*1.36,.08,.09],[k*1.41,-.26,0],[k*.93,-.222,0]);
   for(const curve of [top,bottom]){
    for(let j=0;j<2;j++)put(curve===top?163:96,t=>add(curve(t),[k*.087*j,-.106*j,0]),.79,.923);
    put(curve===top?282:172,(t,u)=>add(curve(t),[k*.089*u,-.114*u,.089*sin(tau*u)]),.93,.51);
   }
   bead([k*1.35,1.57,0],.137,80,.72,1.04);
   // Paired laurel leaves on a tapering stem.
   const stem=cubic([k*1.24,-2.14,.24],[k*2.41,-1.86,.19],[k*2.87,-.79,.19],[k*2.85,.34,.04]);
   put(162,stem,.81,.92);
   for(let j=0;j<9;j++){
    const t=.025+.106*j,base=stem(t);
    for(const l of [-1,1]){
     const a=lerp(.22,1.51,t)+l*.62;
     const dir=[k*cos(a),sin(a),.12*l];
     const len=.45+.073*sin(PI*t);
     put(71,(u,v)=>add(add(base,dir,u*len),[k*sin(a),-cos(a),.14],(v-.5)*.179*sin(PI*u)),l===1?.76:.927,.68);
     put(25,u=>add(base,dir,u*len),.75,.93);
    }
   }
   put(78,(u,v)=>add(stem(.966),[k*.167*(v-.53)*sin(PI*u),u*.49,.08*u]),.76,.89);
  }

 }else if(id===5){
  // Mortarboard. Model in world space and project the tassel from the
  // actual front-right edge, leaving the cord free of the crown.
  const corner=(i,y)=>{
   const a=tau*i/4+.071;return [3.17*cos(a),y,3.17*sin(a)];
  };
  const middle=[0,.74,0];
  for(let i=0;i<4;i++){
   const a=corner(i,.74),b=corner(i+1,.74),c=corner(i+1,.552),d=corner(i,.552);
   facet(middle,a,b,818,i===0?.314:i===1?.244:i===2?.467:.38,.37);
   face(a,b,c,d,208,.22,.41);
   segment(a,b,.54,1.09,62);
   segment(d,c,.42,.92,44);
   segment(a,d,.62,.87);
   segment(mix(middle,a,.944),mix(middle,b,.944),.48,.61,39);
   segment(middle,a,.36,.49,29);
  }
  function crown(t,u){
   const a=tau*t,r=1.473-.084*sin(PI*u)-.165*u;
   const edge=-.966-.292*(1-abs(cos(a)))**1.63;
   return [r*cos(a),lerp(.521,edge,u),r*.959*sin(a)];
  }
  put(2950,(t,u)=>crown(t,u),t=>.154+.169*abs(cos(3*tau*t)),t=>.312+.191*abs(cos(4*tau*t)));
  for(const v of [0,.088,.92,1]){
   put(477,t=>crown(t,v),v>.8?.67:.45,.79);
  }
  for(let j=0;j<16;j++)put(54,t=>crown(j/16,t),.47,.42);
  bead([0,.795,0],.155,149,.775,1.08);
  // The tassel uses a reserved amber band for its independent motion.
  const end=mix(corner(0,.746),corner(1,.746),.266);
  const cord=cubic([0,.811,0],[.62,.801,.20],[end[0]-.55,.815,end[2]-.39],end);
  const knot=[end[0]+.106,-.841,end[2]+.123];
  const string=cubic(end,add(end,[.143,.007,.089]),add(knot,[-.169,.474,.01]),knot);
  for(let j=0;j<5;j++)for(const f of [string,cord]){
   put(114,t=>add(f(t),[.034*cos(31*t+tau*j/5),.04*sin(31*t+tau*j/5),.033*sin(31*t+tau*j/5)]),j%2?.837:.959,.832);
  }
  bead(knot,.124,152,.827,1.02);
  const tassel=add(knot,[0,-.185,0]);
  for(let j=0;j<4;j++)put(32,t=>add(tassel,[.111*cos(tau*t),j*.035,.111*sin(tau*t)]),.955,.91);
  for(let i=0;i<37;i++){
   const a=tau*i/37,len=.728+.237*rand();
   put(48,t=>{
    const r=.057+.235*t**1.37;
    return add(tassel,[r*cos(a)+.17*t-.37*t*t,-len*t+.097*t*sin(a),r*sin(a)+.228*t*t]);
   },i%3===0?.831:.987,i%4===0?.93:.583);
  }
  pitch=.403;
 }else if(id===6){
  // Folded sheet. Where the nose, keel and wing tips meet the crease
  // lines in depth, more of the milled edge is visible.
  const nose=[3.42,2.60,.02],left=[-2.46,.62,-1.13],right=[1.34,-2.59,1.04];
  const back=[-.473,-.208,.132],keel=[-.20,-1.83,-.203],front=[.085,-.565,.536];
  const plane=(a,b,c,w,hue,bri)=>{
   facet(a,b,c,w,hue,(t,u)=>bri*(.85+.2*cos(28.*u*t)+.18*u));
   for(let i=1;i<12;i++){
    const v=i/12;
    segment(mix(a,b,v),mix(a,c,v),hue,.26,22);
   }
  };
  plane(nose,left,back,2421,.396,.54);
  plane(nose,back,keel,807,.157,.36);
  plane(nose,keel,front,727,.316,.47);
  plane(nose,front,right,2390,.225,.426);
  for(const [j,p] of [left,back,keel,front,right].entries()){
   segment(nose,p,j===2?.906:.541,j===2?.88:1.06,65);
   segment(nose,add(p,[-.039,-.048,-.019]),.49,.57,42);
  }
  trace([left,back,keel,front,right],.672,.85,56,false);
  for(const [a,b] of [[left,back],[front,right]]){
   for(const v of [.056,.134,.165])segment(mix(a,nose,v),mix(b,nose,v),v===.134?.801:.579,.94,62);
  }
  bead(nose,.062,53,.662,1.07);
  // A fading dotted wake which turns once before it reaches the keel.
  const path=[
   cubic([-3.82,-2.74,-1.54],[-2.77,-2.58,-2.1],[-2.99,-.942,-2.3],[-2.02,-1.22,-1.51]),
   cubic([-2.02,-1.22,-1.51],[-1.42,-1.38,-.74],[-2.38,-2.46,-.916],[-2.955,-1.747,-.4]),
   cubic([-2.955,-1.747,-.4],[-3.644,-.849,.16],[-1.71,-1.51,.041],back)
  ];
  for(let i=0;i<3;i++){
   for(let j=0;j<6;j++)put(26,t=>path[i]((j+t*.626)/6),.915,.74+i*.144,.013);
   put(258,(t,u)=>add(path[i](t),[.213*(rand()-.5),.232*(u-.5),.247*(rand()-.5)]),.811,.383);
  }
  for(let i=0;i<8;i++){
   const side=i%2?front:left;
   const o=mix(side,i%2?right:back,.097+.24*(i>>1));
   segment(o,add(o,[-.41-.335*rand(),-.288-.307*rand(),-.095]),.36,.573,47);
  }
 }
 const out=new Float32Array(n*5);
 const sy=sin(yaw),cy=cos(yaw),sx=sin(pitch),cx=cos(pitch),sz=sin(roll),cz=cos(roll);
 let cursor=0,total=0,xmin=Infinity,xmax=-Infinity,ymin=Infinity,ymax=-Infinity,zmax=0;
 // Distribute rounding errors instead of dropping short strokes.
 for(const {weight,sample,color,bright,blur} of tasks){
  total+=weight;
  const count=Math.round(total*n/budget)-cursor,phase=rand();
  for(let j=0;j<count;j++){
   const t=(j+.31+.38*rand())/count,u=(phase+j*.618033989)%1;
   const [a,b,c]=sample(t,u);
   const h=a*cy+c*sy,z0=c*cy-a*sy,v=b*cx-z0*sx;
   const x=h*cz-v*sz+blur*(rand()*2-1);
   const y=h*sz+v*cz+blur*(rand()*2-1);
   const z=b*sx+z0*cx+blur*(rand()*2-1);
   xmin=Math.min(xmin,x);xmax=Math.max(xmax,x);
   ymin=Math.min(ymin,y);ymax=Math.max(ymax,y);
   zmax=Math.max(zmax,abs(z));
   const k=cursor++*5;
   out[k]=x;out[k+1]=y;out[k+2]=z;
   out[k+3]=typeof color==='function'?color(t,u):color;
   out[k+4]=Math.min(1.3,Math.max(.16,(typeof bright==='function'?bright(t,u):bright)*(.86+.28*rand())));
  }
 }
 const zoom=Math.min(7.47/(xmax-xmin),6.36/(ymax-ymin),3.96/zmax);
 for(let j=0;j<n;j++){
  const k=j*5,other=Math.floor(rand()*(j+1))*5;
  out[k]=(out[k]-(xmin+xmax)*.5)*zoom;
  out[k+1]=(out[k+1]-(ymin+ymax)*.5)*zoom;
  out[k+2]*=zoom;
  for(let m=0;m<5;m++){
   const a=out[k+m];out[k+m]=out[other+m];out[other+m]=a;
  }
 }
 return out;
}

// A wing is built up in three overlapping rows from the long primaries to
// the shoulder. Coordinates are in the same space as the other formations.
// Shoulders (±.29,.32,.42) remain stationary when the flight shader beats.
function makeWings(n){
 const out=new Float32Array(n*5),parts=[];
 let state=35285,offset=0,total=0;
 const random=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296);
 const {PI,sin,cos,sqrt,pow}=Math,tau=2*PI;
 const mark=(x,y,z,ink,power)=>{
  out[offset++]=x;out[offset++]=y;out[offset++]=z;
  out[offset++]=Math.min(1,Math.max(0,ink));
  out[offset++]=Math.min(1.3,Math.max(.16,power));
 };
 // Allocate even the smallest details at reduced point budgets.
 function add(weight,draw){total+=weight;parts.push([total,draw])}
 const bez=(p,t)=>{
  const a=1-t;
  return p[0]*a*a*a+3*t*a*(p[1]*a+p[2]*t)+p[3]*t*t*t;
 };
 function thread(weight,x,y,z,ink,power,jitter=.006){
  add(weight,t=>{
   mark(bez(x,t)+jitter*(random()-.5),bez(y,t)+jitter*(random()-.5),
    bez(z,t)+jitter*(random()-.5),ink,power*(.6+.56*random()));
  });
 }
 // One feather has a continuous shaft, a brighter leading edge, rows of
 // swept barbs and a shallow keel. Its tangent determines each cross-section.
 function feather(weight,x,y,z,width,ink,line,sign=1,tail=false){
  add(weight,(u,j,count)=>{
   const style=j%10;
   const shaft=style<3,edge=style===3||style===4;
   let t=(j*.61803398875+random()*.066)%1;
   if(shaft)t=(Math.floor(j/10)*3+style+.5*random())/(count*.3+1);
   if(edge)t=(Math.floor(j/10)*2+style-2.85)/(count*.2+1);
   t=Math.min(1,t);
   let side=shaft?.06*(random()-.5):edge?.96:(random()*2-1);
   if(!edge&&!shaft&&style===5)side=-.93;
   if(!edge&&!shaft)t=Math.min(1,Math.round(19*t)/20+.1*Math.abs(side)*(1-t));
   const dx=bez(x,t+.0005)-bez(x,t-.0005),dy=bez(y,t+.0005)-bez(y,t-.0005);
   const w=width*pow(sin(PI*t),tail?.51:.72)*(1.16-.37*t);
   const m=sign*side*w/Math.max(.000001,sqrt(dx*dx+dy*dy));
   const h=bez(z,t)+w*(1-Math.abs(side))*.57+side*w*.41;
   let tone=shaft?line:edge?ink+.17:ink+.055*side;
   const deep=shaft?.94:edge?.78:style===5?.63:.45;
   const tip=tail?Math.exp(-320*(t-.90)**2):Math.max(0,(t-.85)/.15);
   if(tail&&tip>.38)tone=.99;
   if(!tail&&tip>.44)tone=.81;
   mark(bez(x,t)-dy*m,bez(y,t)+dx*m,h,tone,
        (deep*(.57+.81*t)+tip*.22)*(.72+.51*random()));
  });
 }
 // Elbow and wrist swept back in depth. Tips curve into the light.
 const primaries=[
  [1.49,1.35, 2.03,2.19, 2.9,2.38, 3.03,3.43,.17],
  [1.44,1.21, 2.08,1.90, 3.23,2.08, 3.48,3.13,.17],
  [1.41,1.09, 2.23,1.67, 3.51,1.71, 3.76,2.69,.175],
  [1.39,.96,  2.31,1.44, 3.56,1.24, 3.94,2.15,.176],
  [1.35,.84,  2.16,1.16, 3.48,.90,  3.94,1.59,.168],
  [1.30,.70,  2.19,.92,  3.37,.55,  3.87,1.07,.166],
  [1.23,.59,  2.05,.60,  3.18,.21,  3.72,.56,.166],
  [1.17,.48,  1.96,.31,  2.95,-.10, 3.49,.13,.16],
  [1.08,.37,  1.83,.02,  2.66,-.40, 3.23,-.19,.148],
  [.98,.28,   1.64,-.20, 2.36,-.65, 2.92,-.44,.14],
  [.88,.22,   1.42,-.31, 2.01,-.81, 2.54,-.62,.14],
  [.72,.12,   1.16,-.41, 1.63,-.91, 2.15,-.77,.13],
  [.57,.04,    .90,-.44, 1.28,-.93, 1.73,-.85,.117],
  [.41,.02,    .65,-.38,  .95,-.94, 1.34,-.87,.105]
 ];
 for(const s of [-1,1]){
  const lift=s===1?.955:1,skew=-.39*s;
  const wingspan=(x)=>s*x;
  const high=(y)=>y*lift;
  for(let i=0;i<primaries.length;i++){
   const b=primaries[i],f=i/(primaries.length-1),r=1-f;
   const x=[b[0],b[2],b[4],b[6]].map(wingspan),y=[b[1],b[3],b[5],b[7]].map(high);
   const z=[.32-.55*r,-.35-.69*r+skew*.41,-.85-.59*r+skew,-.75+skew-.1*i];
   feather(142+103*Math.min(1,2*r),x,y,z,b[8],.137+.17*f,.44+.16*f,s);
   // Coverts nest between the extended flight feathers.
   const tx=bez(x,.46),ty=bez(y,.46);
   feather(76+36*r,[s*.4,s*(.83+.17*r),tx-.52*s,tx],
     [.16,.87*r-.11,ty-.31+.47*f,ty],
     [.52,.54,.16+skew*.56,bez(z,.4)+.21],b[8]*.81,.295,.71,s);
   if(i%2===0||i<7){
    feather(62,[s*.24,s*.66,s*(.74+.65*r),bez(x,.075)],
     [.29,.45,.22+r*.33,bez(y,.13)],
     [.48,.55,.52,.33+skew*.21],.1,.69,.98,s);
   }
  }
  for(let j=0;j<2;j++){
   thread(100,[.24,.94,.83,1.65].map(wingspan),[.34,.66+j*.059,1.05,1.65+j*.098].map(high),
    [.54,.41,.37,.12],j?.45:.89,.89);
   thread(80,[1.65,2.04,2.75,3.03].map(wingspan),[1.65+j*.054,2.21+j*.09,2.76+j*.085,3.43].map(high),
    [.12,-.46,-.93,-.75+skew],j?.31:.86,.63);
  }
 }
 // The long central streamers turn through two bends. Outer plumes open
 // sideways to leave a sliver of sky between the wings and the tail.
 const train=[
  [-.26,-.62, -1.26,-1.35, -2.42,-1.51, -3.03,-.72,.106],
  [-.27,-.61, -1.06,-1.63, -2.11,-2.13, -2.86,-1.52,.127],
  [-.27,-.63, -.93,-1.96, -1.96,-2.59, -2.56,-2.21,.136],
  [-.26,-.74, -.80,-2.38, -1.37,-2.85, -2.05,-3.10,.152],
  [-.25,-.72, -.80,-2.39, -.64,-2.56, -1.09,-3.43,.161],
  [-.24,-.71, -.64,-2.41, .28,-2.44, -.16,-3.29,.133],
  [-.15,-.72, -.27,-2.16, .96,-2.45, .96,-3.04,.128],
  [-.14,-.66, .25,-1.91, 1.39,-2.12, 1.87,-2.26,.133],
  [-.11,-.64, .56,-1.75, 1.78,-1.99, 2.34,-1.66,.122],
  [-.12,-.58, .80,-1.41, 2.04,-1.55, 2.96,-.96,.084]
 ];
 for(let i=0;i<train.length;i++){
  const b=train[i],swirl=sin(i*2.13);
  const x=[b[0],b[2],b[4],b[6]],y=[b[1],b[3],b[5],b[7]],z=[.21,-.94+.75*swirl,-1.29+swirl,-.46+swirl];
  feather(244,x,y,z,b[8],.139+.073*cos(i),i%3?.39:.82,1,true);
  thread(69,[x[0],x[1]+.26,x[2]+.19,x[3]+.085],y,[.16,-.86,-.91+swirl,z[3]],.83,.62);
  if(i!==9)thread(54,[x[0],x[1]-.25,x[2]-.28,x[3]-.062],y,[.12,-.74,-.76+swirl,z[3]],.43,.58);
 }
 // Torso and neck, horizontal sections listed as y, mid-x, mid-z,
 // horizontal radius and depth radius.
 const body=[
  [-1.18,-.32,.01,.033,.041],[-.86,-.275,.19,.156,.22],[-.55,-.19,.36,.285,.29],
  [-.27,-.125,.49,.366,.4],[.02,-.048,.55,.41,.44],[.28,-.025,.62,.391,.39],
  [.52,-.041,.75,.305,.31],[.76,-.04,.83,.19,.245],[1.03,-.061,.94,.144,.166],
  [1.26,-.028,1.08,.167,.205],[1.45,.088,1.16,.237,.222],[1.65,.167,1.22,.238,.21],
  [1.781,.175,1.22,.152,.156],[1.834,.175,1.22,.028,.027]
 ];
 function section(t){
  const a=Math.min(body.length-2,Math.floor(t*(body.length-1))),p=body[a],q=body[a+1];
  return p.map((c,i)=>c+(q[i]-c)*(t*(body.length-1)-a));
 }
 add(1610,(u,j)=>{
  const [y,x,z,w,d]=section(u);
  const a=j%5===0?PI*(j%2):tau*random(),r=cos(a);
  const bright=sin(a)>.01;
  const px=x+w*r;
  if(y>1.42&&((px-.254)/.086)**2+((y-1.62)/.058)**2<1.)return false;
  mark(px,y,z+d*sin(a),bright?.67+.31*pow(r,2):.132+.27*u,
   (.39+.28*pow(r,4))*(.58+.68*random()));
 });
 // Overlapping swept feathers form a breastplate.
 for(const s of [-1,1])for(let i=0;i<6;i++){
  const t=.5-.048*i,b=section(t);
  feather(72,[b[1]+b[3]*s,b[1]+b[3]*s,b[1]+.107*s,b[1]-.045],
   [b[0],b[0]-.21,b[0]-.265,b[0]-.46],[b[2],b[2]+.28,b[2]+.36,b[2]+.35],
   .067,.26+i*.02,.88,s);
 }
 // Crest, tilted head and hooked bill, with negative space around the eye.
 for(let i=0;i<5;i++){
  const h=i/4;
  feather(93,[.191,.035-.06*h,-.47-.14*h,-.23-.73*h],
   [1.77-.26*h,2.17-.48*h,1.96-.17*h,2.56-.86*h],[1.25,1.08,.74,.41+.57*h],.058,.28,.92);
 }
 add(125,t=>{
  const width=.178*(1-t*t);
  mark(.34+.506*t,1.597-.254*pow(t,5)+width*(random()-.43),1.25+.21*t,.93,.64);
 });
 thread(49,[.319,.668,.852,.848],[1.704,1.673,1.61,1.338],[1.24,1.32,1.4,1.49],.65,1.02);
 thread(44,[.34,.56,.707,.775],[1.505,1.45,1.55,1.438],[1.26,1.3,1.4,1.43],.37,.92);
 add(34,u=>mark(.254+.074*cos(tau*u),1.62+.045*sin(tau*u),1.39,.15,.54));
 add(9,u=>mark(.269+.014*cos(tau*u),1.62+.018*sin(tau*u),1.41,.51,1.27));
 for(const [end,draw] of parts){
  const goal=Math.round(end*n/total),count=goal-offset/5;
  for(let j=0;j<count;j++)draw((j+.39)/count,j,count);
 }
 return out;
}

// Paint the distant scenery only when the viewport changes. Successive
// mountain ridges and their broken reflections share the same height field.
function panorama(w,h,focus,horizon,stack){
 const c=night.getContext('2d'),d=Math.min(1780/w,1.28);
 night.width=Math.floor(w*d);night.height=Math.floor(h*d);
 c.setTransform(d,0,0,d,0,0);
 let seed=8173;
 const noise=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
 function gradient(x1,y1,x2,y2,stops){
  const g=c.createLinearGradient(x1,y1,x2,y2);
  for(const [pos,color] of stops)g.addColorStop(pos,color);
  return g;
 }
 function halo(x,y,rad,col){
  const g=c.createRadialGradient(x,y,0,x,y,rad);
  g.addColorStop(0,col);g.addColorStop(1,'transparent');
  c.fillStyle=g;c.fillRect(x-rad,y-rad,rad*2,rad*2);
 }
 const ridge=horizon*.28,peak=Math.min(horizon*.57,w*.31);
 c.fillStyle=gradient(0,0,0,horizon,[[0,'#030614'],[.46,'#08162e'],[.78,'#12315a'],[.94,'#31677b'],[1,'#e39b72']]);
 c.fillRect(0,0,w,h);
 halo(focus,horizon*.89,Math.min(w*.7,1.28*horizon),'#36d4de46');
 halo(w*.95,horizon*.45,horizon*.8,'#7942bc39');
 c.globalCompositeOperation='lighter';
 // Fine curtains of light, with folds of different frequencies.
 const step=1.28/d;
 for(let i=0;i<2;i++){
  const wash=gradient(0,0,w,0,[[0,'#6391ff'],[.4,'#3b7eee'],[.66,'#33ffe2'],[.96,'#a394ff']]);
  c.fillStyle=wash;
  for(let x=0;x<w;x+=step){
   const u=x/w;
   const j=u*8+i*2.4;
   const line=.22+.12*sin(j+1.3)+.072*cos(1.87*j)+.03*cos(3.7*j)+i*.04;
   const a=.029*(.81+noise()*.29)*(.74+.26*sin(j*4.1))*(i?.46:1);
   for(let r=0;r<12;r++){
    c.globalAlpha=a*(1-r/12);
    const y=horizon*(line+.085*(1.-r/12));
    c.fillRect(x,y-horizon*.55,step*1.1,horizon*.55);
   }
  }
 }
 c.globalAlpha=1;
 for(let i=0;i<Math.min(1300,w*horizon*.00195);i++){
  const x=w*noise(),y=noise()*horizon*.93,glow=noise()**6;
  c.fillStyle='rgba(207,240,250,'+(.14+noise()*.59)+')';
  c.fillRect(x,y,.55+glow*1.16,.55+glow*1.16);
  if(glow>.88)halo(x,y,3.3+glow*3.6,'#70bdff6a');
 }
 c.globalCompositeOperation='source-over';
 const terrain=['#234569','#163553','#102743','#071932','#051126','#030c19'];
 for(let k=0;k<terrain.length;k++){
  const f=k/5,count=Math.floor(w*.66)+3,heights=new Float32Array(count);
  for(let block=128;block>0;block>>=1){
   let v=noise(),q=noise();
   for(let j=0;j<count;j++){
    if(j%block===0){v=q;q=noise()}
    heights[j]+=(v+(q-v)*(j%block/block))*(block/128)**.84;
   }
  }
  const shine=gradient(0,horizon-peak,0,horizon,[[0,'#487999'],[.77,terrain[k]],[1,k<4?'#0c2138':terrain[k]]]);
  c.beginPath();c.moveTo(0,horizon);
  for(let j=0;j<count;j++){
   const x=j*w/(count-1),dist=Math.abs(x-focus)/w;
   const sides=clamp(dist*(stack?2:3))**1.33;
   const edge=Math.max(0,sides-.1);
   const amp=(.105+heights[j]*.21+.79*edge)*(.7-.1*k+.15*cos(x/w*14+k));
   const y=horizon-(.014+amp)*peak;
   c.lineTo(x,y);
  }
  c.lineTo(w,horizon);c.fillStyle=shine;c.fill();
  if(k===0||k===2){
   c.strokeStyle=k===0?'#90f7ff38':'#ffcec129';c.lineWidth=.68;c.stroke();
  }
 }
 halo(focus,horizon,peak*.7,'#68f8ff30');
 for(let i=0;i<160;i++){
  const x=focus+ridge*(noise()-.5)*4.4,y=horizon-1-noise()**3*9;
  c.fillStyle=i%3===0?'#ffde9d91':'#72d2ec94';
  c.fillRect(x,y,noise()*2+.36,.8);
 }
 c.fillStyle='#031020';c.fillRect(0,horizon,w,h-horizon);
 const surface=Math.max(1,Math.floor(horizon*d));
 const mirrored=document.createElement("canvas");mirrored.width=night.width;mirrored.height=surface;
 mirrored.getContext("2d").drawImage(night,0,0);
 c.save();c.setTransform(1,0,0,1,0,0);
 for(let y=1;y<night.height-surface;y+=2){
  const shift=Math.round((noise()-.5)*(4+y*.31));
  c.globalAlpha=.27+noise()*.36;
  c.drawImage(mirrored,0,Math.max(0,Math.floor(surface-2-y*1.54)),night.width,2,shift,surface+y-1,night.width,2);
 }
 c.restore();
 c.fillStyle=gradient(0,horizon,0,h,[[0,'#04081900'],[.5,'#030a16b8'],[1,'#020514']]);c.fillRect(0,horizon,w,h-horizon);
 for(let i=0;i<960;i++){
  const a=noise()**2,x=focus+(noise()-.5)*w*(a+.34);
  c.fillStyle='rgba(115,237,244,'+(noise()**2*(1-a)*.32)+')';
  c.fillRect(x,horizon+a*(h-horizon),2+noise()*w*.031,.25+noise()*.76);
 }
 c.fillStyle=stack?gradient(0,horizon*.63,0,Math.min(h,horizon+h*.18),[[0,'#02061500'],[.69,'#040917bb'],[1,'#040814f7']]):
  gradient(0,0,w,0,[[0,'#030713f7'],[.28,'#040919de'],[.55,'#06102833'],[.75,'#03102200'],[1,'#03071b52']]);
 c.fillRect(0,0,w,h);
}

// A shared point buffer keeps the last rendered pose. Even mid-transition
// a new destination can take over without snapping back to the last shape.
function projector(){
 const n=!renderer?6000:innerWidth<610||embedded?9000:18000;
 // Give every chapter a complete outline on an independent 2D surface.
 // The GPU adds the finer points, soft glow and water reflections.
 const points=$('#flight-points'),pen=points.getContext('2d');
 const stride=n===18000?3:n===9000?2:1;
 let entering=false,gpu=!!renderer;
 function useCanvas(){
  gpu=false;
  canvas.style.visibility='hidden';
 }
 canvas.addEventListener('webglcontextlost',()=>{if(dialog.open)request()});
 canvas.addEventListener('webglcontextrestored',()=>{if(dialog.open){resizeArt();request()}});
 const poses=[],r=new Float32Array(n),s=new Float32Array(n),q=new Float32Array(n);
 const origin=new Float32Array(5*n),live=origin.slice();
 let randomState=7422;
 const random=()=>((randomState=(Math.imul(randomState,1664525)+1013904223)>>>0)/4294967296);
 for(let i=0;i<n;i++){r[i]=random();s[i]=random();q[i]=random()}
 let w=1,h=1,cx=0,cy=0,ground=0,zoom=1,dpi=1,goal,id=-1;
 const rgb=[[54,119,255],[48,237,237],[189,255,243],[255,225,172],[255,150,54]];
 const ink=Array.from({length:256},(_,j)=>{
  const v=j/255*4,m=Math.min(3,Math.floor(v));
  const a=rgb[m].map((c,i)=>Math.floor(c+(rgb[m+1][i]-c)*(v-m)));
  return 'rgb('+a.join(',')+')'
 });
 const geo=new T.BufferGeometry(),world=new T.Scene(),eye=new T.OrthographicCamera(-1,1,1,-1,.1,10);
 const pos=new T.BufferAttribute(new Float32Array(n*3),3).setUsage(T.DynamicDrawUsage);
 const paint=new T.BufferAttribute(new Float32Array(n*2),2).setUsage(T.DynamicDrawUsage);
 geo.setAttribute('position',pos);geo.setAttribute('detail',paint);
 geo.setAttribute('flair',new T.BufferAttribute(s,1));
 const uniforms={radius:{value:1},horizon:{value:1},clock:{value:0}};
 if(renderer){
  for(let pass=0;pass<3;pass++){
   const mat=new T.ShaderMaterial({
    depthWrite:false,depthTest:false,transparent:true,blending:T.AdditiveBlending,premultipliedAlpha:true,
    defines:{PASS:pass},uniforms,
    vertexShader:`
     attribute vec2 detail;
     attribute float flair;
     uniform float radius,horizon,clock;
     varying vec3 pigment;
     void main(){
      float k=detail.x;
      vec3 a=mix(vec3(.12,.31,.99),vec3(.16,.93,.99),smoothstep(0.,.29,k));
      a=mix(a,vec3(.73,1.,.97),smoothstep(.28,.5,k));
      a=mix(a,vec3(1.,.88,.67),smoothstep(.5,.76,k));
      a=mix(a,vec3(1.,.49,.12),smoothstep(.76,1.,k));
      pigment=a*detail.y;
      vec2 p=position.xy;
      float size=radius*(.7+flair*.48+.23*detail.y);
      #if PASS==0
       float d=horizon-p.y;
       float wave=sin(d*351.+clock*2.1)+.62*sin(721.*d-clock*.94+p.x*14.);
       p.y=horizon+.65*d+.005*wave;
       p.x+=wave*(.003+.024*abs(d));
       pigment*=.15*(1.-smoothstep(.0,.67,abs(d)))*(.73+.29*wave);
       if(d>0.)pigment*=0.;
       size*=1.43;
      #elif PASS==1
       pigment*=.043;
       size*=6.9;
       if(flair<.62){size=1.;pigment*=0.;}
      #else
       size=max(1.25,size);
      #endif
      gl_Position=vec4(p,0.,1.); gl_PointSize=size;
     }`,
    fragmentShader:`
     varying vec3 pigment;
     void main(){
      vec2 p=gl_PointCoord*2.-1.;
      float b=max(0.,1.-dot(p,p));
      #if PASS==1
       b=b*b*b;
      #endif
      // The canvas is premultiplied. A transparent fragment cannot carry light.
      vec3 rgb=clamp(pigment*b,0.,1.);
      gl_FragColor=vec4(rgb,max(rgb.r,max(rgb.g,rgb.b)));
     }`
   });
   const group=new T.Points(geo,mat);group.frustumCulled=false;group.renderOrder=pass;world.add(group)
  }
 }
 function resizeArt(){
  const a=art.getBoundingClientRect();
  w=dialog.clientWidth;h=dialog.clientHeight;
  const stack=a.left<w*.25;
  cx=a.left+a.width*.5;cy=a.top+a.height*.47;
  zoom=Math.min(a.width/8.96,a.height/8.27);
  ground=cy+zoom*3.97;
  dpi=Math.min(devicePixelRatio||1,embedded?1.12:2,Math.sqrt((embedded?1400000:3200000)/(w*h)));
  const density=Math.min(dpi,1.65,Math.sqrt(1800000/(w*h)));
  points.width=Math.round(w*density);points.height=Math.round(h*density);
  pen.setTransform(points.width/w,0,0,points.height/h,0,0);
  pen.globalCompositeOperation='lighter';
  if(gpu){
   try{renderer.setDrawingBufferSize(w,h,dpi)}
   catch{useCanvas()}
  }else useCanvas();
  uniforms.radius.value=dpi*clamp(zoom*(n===9000?.044:.031),1.32,5.49);
  uniforms.horizon.value=1-2*ground/h;
  panorama(w,h,cx,ground,stack);
 }
 function arbor(){
  const pt=new V(),axis=new V(0,1,0);
  for(let i=0;i<n;i++){
   const j=i*5;
   if(s[i]<.54)pt.fromArray(tipPositions,3*Math.floor(r[i]*(tipPositions.length/3)));
   else pt.copy(spines[i%7][Math.floor(r[i]*80)]);
   pt.applyAxisAngle(axis,group.rotation.y);
   live[j]=pt.x+.17*cos(127*q[i]);live[j+1]=pt.y-3.4+.13*sin(419*q[i]);live[j+2]=pt.z;
   live[j+3]=s[i]<.54?q[i]:.4;live[j+4]=.32+.27*q[i];
  }
 }
 function morph(next,initial){
  entering=initial;
  if(initial)arbor();
  origin.set(live);
  id=next;
  goal=poses[id]??(poses[id]=id?makeForm(id,n):makeWings(n));
 }
 function pointer(x,y){return [(x-cx)/zoom,(cy-y)/zoom]}
 const ramp=x=>x<=0?0:x>=1?1:x*x*(3-2*x);
 function paintPose(t,amount,aim,wave){
  const age=t-wave.born,front=5.88*age;
  const angle=(id===2?.39:.17)*sin(.84*t+id*.81)+.064*aim.x*aim.strength;
  const a=cos(angle),b=sin(angle),tilt=.08*sin(t*.77+id)-.042*aim.y*aim.strength;
  const c=cos(tilt),d=sin(tilt);
  const pulse=sin(t*2.28),up=.069*sin(t*1.32),scan=2.26*sin(t*1.55);
  const xbuf=pos.array,inkbuf=paint.array;
  const enhanced=gpu&&!renderer.getContext().isContextLost();
  pen.clearRect(0,0,w,h);
  const size=clamp(zoom*(enhanced?.023:.031),1.2,4.75),xs=zoom*2/w,ys=zoom*2/h;
  const norm=clamp(zoom/(n>9000?66:35),.48,1);
  for(let i=0,j=0;i<n;i++,j+=5){
   let x=goal[j],y=goal[j+1],z=goal[j+2],k=goal[j+3],v=goal[j+4];
   if(id===0){
    const wing=ramp((Math.abs(x)-.34)/.91)*ramp((y+1.12)/.74);
    const flex=Math.max(0,Math.abs(x)-.29);
    const beat=sin(t*2.12-flex*.53);
    y+=wing*flex*(.14*beat-.088);
    z+=wing*flex*.28*cos(t*2.12-flex*.53);
    x+=ramp(-y*.31)*.21*sin(t*1.73+y*1.23);
   }else if(id===5&&k>.81)x+=(y-1.13)*.041*pulse;
   if(id===3)v+=1.38*Math.max(0,1-Math.abs(y-scan)*8);
   if(id===2)v*=.96+.28*sin(y*2.1+t*3.);
   const xx=a*x+b*z,zz=a*z-b*x;
   z=zz*c+y*d;
   const perspective=22/(22-z);
   x=xx*perspective;y=(y*c-zz*d)*perspective+up;
   // The wings are legible from the first paint while the remaining
   // lights rise from the branches and settle into the feathers.
   if(amount<1&&(!entering||q[i]>.65)){
    const f=ramp((amount-.28*s[i])/.72),g=4*f*(1-f);
    const twirl=q[i]*tau+t*.87+f*3.;
    x=origin[j]+(x-origin[j])*f+g*cos(twirl)*(1.7+2.4*r[i]);
    y=origin[j+1]+(y-origin[j+1])*f+g*(1.57*sin(twirl)+r[i]-.24);
    z=origin[j+2]+(z-origin[j+2])*f+g*(r[i]-.5)*5;
    k=origin[j+3]+(k-origin[j+3])*f;
    v=(origin[j+4]+(v-origin[j+4])*f)*(1-g*.35);
   }
   live[j]=x;live[j+1]=y;live[j+2]=z;live[j+3]=k;live[j+4]=v;
   const dx=x-aim.x,dy=y-aim.y,dist=dx*dx+dy*dy;
   if(aim.strength>.01&&dist<1.18){
    const g=aim.strength*(1.-dist/1.18)**2;
    x+=g*(.74*dx-.31*dy);y+=g*(.74*dy+.31*dx);
    k+=(.82-k)*g;v+=g*.76;
   }
   // Propagate from the actual contact point. A crest throws the particles
   // out, then the trailing trough draws them back to the moving sculpture.
   if(age<2.2){
    const rx=x-wave.x,ry=y-wave.y,dist=Math.sqrt(rx*rx+ry*ry+.01);
    const phase=front-dist-.6*r[i];
    if(phase>-.68&&phase<3.35){
     const envelope=ramp((phase+.68)*1.3)*(1-ramp((phase-.03)/3.32));
     const spring=envelope*cos(phase*2.67);
     const spark=q[i]>.74?(q[i]-.74)*3.8:0;
     const lift=spring*(.26+.69*spark)/dist,turn=spark*envelope*.24;
     x+=rx*lift-ry*turn;
     y+=ry*lift+rx*turn;
     v*=1+envelope*(.38+spark*.96);
     k+=(.78+.2*s[i]-k)*envelope;
    }
   }
   const flash=sin(s[i]*290+t*(.8+q[i]*1.49));
   v*=clamp(.82+.14*z,.38,1.26)*(.88+.15*flash+(flash>.98?.47:0))*norm;
   if(i%stride===0){
    pen.fillStyle=ink[clamp(Math.floor(k*255),0,255)];
    pen.globalAlpha=clamp(v*(enhanced?1.1:1.55));
    pen.fillRect(cx+x*zoom-size*.5,cy-y*zoom-size*.5,size,size);
   }
   if(enhanced){
    xbuf[i*3]=cx*2/w-1+xs*x;
    xbuf[i*3+1]=1-cy*2/h+ys*y;
    inkbuf[i*2]=k;inkbuf[i*2+1]=i%stride===0?v*.57:v;
   }
  }
  if(enhanced){
   pos.needsUpdate=paint.needsUpdate=true;
   uniforms.clock.value=t;
   try{renderer.render(world,eye)}
   catch{useCanvas()}
  }
 }
 return {morph,paintPose,pointer,resizeArt};
}

const dialog=$('#flight'),art=$('#flight-art'),night=$('#night'),nav=$('#flight-nav'),play=$('#flight-play');
const soundButton=$('#flight-sound'),soundSource=$('#sound'),jump=$('#flight-open');
const stories=[
 ['Veera Varma','Bommagani','I’m exploring software engineering and AI at NIT Warangal. I like solving problems and building intelligent systems.','A phoenix takes shape from the flowering tree'],
 ['Problem','solving',previews[1],'The number 350+ in lights'],
 ['Technical','skills','I work with C++, JavaScript, Node.js and Python. I’m exploring generative AI and system design.','Rings of light orbit a central core'],
 ['LabelIQ','',previews[3],'A light scans the barcode of a package'],
 ['Hackathon','shortlist','NIT Warangal shortlisted Team DEVVVs in its internal round of Smart India Hackathon 2026.','A glowing trophy'],
 ['NIT','Warangal','Class of 2029. I study Materials and Metallurgical Engineering with a minor in Computer Science and Engineering.','A graduation cap with a golden tassel'],
 ['Get in','touch','Explore my code on GitHub, find me on LinkedIn or get in touch directly.','A folded paper plane with a trail of light']
];
let projection,chapter=0,playing=false,resized=true,clock=0,stamp=0,elapsed=0,amount=0,completed=false;
const aim={x:0,y:0,strength:0},wave={x:0,y:0,born:-10},duration=8.5;
let near=false,swipe=null;
const stops=titles.map((name,i)=>{
 const b=document.createElement('button');
 b.type='button';b.className='flight-stop';
 b.innerHTML='<i><svg aria-hidden="true" viewBox="0 0 24 24">'+symbols[i]+'</svg></i><span>'+name+'</span>';
 b.setAttribute('aria-label',name);
 b.title=name;b.onclick=()=>show(i);
 nav.appendChild(b);
 return b;
});
function transport(){
 play.setAttribute('aria-pressed',String(playing));
 art.setAttribute('aria-disabled',String(!playing));
 art.tabIndex=playing?0:-1;
 art.title=playing?'Tap for a wave of light':'';
 if(!playing)near=false;
 play.title=completed?'Replay tour':playing?'Pause tour':'Play tour';
 play.setAttribute('aria-label',play.title);
 play.querySelector('use').setAttribute('href',playing?'#pause':'#play');
}
function show(i,initial=false){
 const n=stories.length;
 chapter=(i+n)%n;elapsed=0;completed=false;
 amount=playing?0:1;
 projection.morph(chapter,initial);
 const [a,b,body,description]=stories[chapter];
 $('#flight-index').textContent='0'+(chapter+1)+' / 0'+n;
 $('#flight-topic').textContent=titles[chapter];
 const span=document.createElement('span');
 span.textContent=b;
 $('#flight-title').replaceChildren(a+(b?' ':''),span);
 $('#flight-body').textContent=body;
 art.setAttribute('aria-label',description+'. Send a wave through the lights.');
 wave.born=-10;
 jump.setAttribute('aria-label','Open '+titles[chapter]+' section');
 nav.style.setProperty('--travel',chapter*100/(n-1)+'%');
 stops.forEach((el,index)=>index===chapter?el.setAttribute('aria-current','step'):el.removeAttribute('aria-current'));
 if(playing){
  const story=$('.flight-story');
  story.getAnimations().forEach(a=>a.cancel());
  story.animate([{opacity:.15,transform:'translateY(12px)'},{opacity:1,transform:'none'}],{duration:480,easing:'ease-out'});
 }
 window.arborTone?.(chapter,true);
 transport();request();
}
function syncSound(){
 soundButton.setAttribute('aria-pressed',soundSource.getAttribute('aria-pressed'));
 soundButton.lastElementChild.textContent=soundSource.lastElementChild.textContent;
}
new MutationObserver(syncSound).observe(soundSource,{attributes:true,attributeFilter:['aria-pressed']});
soundButton.onclick=()=>soundSource.click();
function invalidate(){if(dialog.open){resized=true;request()}}
const observer=new ResizeObserver(invalidate);
observer.observe(art);observer.observe(dialog);
window.addEventListener('resize',invalidate);
document.addEventListener('visibilitychange',()=>{stamp=0});
$('#take-flight').onclick=()=>{
 if(dialog.open)return;
 endCall();skipOpening=true;entry=1;enterClock=0;startFlow=-1;stillFlow=false;drawFlow(-1);
 root.classList.remove('unveil');water.update(performance.now(),true);
 canvas.tabIndex=-1;canvas.setAttribute('aria-hidden','true');
 night.after(canvas);
 playing=!freeze();resized=true;stamp=clock=0;aim.x=aim.y=aim.strength=0;near=false;
 syncSound();dialog.showModal();
 projection??=projector();show(0,true);
 // Paint before returning control to the host, even when rAF is throttled.
 tourFrame(performance.now());
};
function restore(){
 if(dialog.open||canvas.parentElement!==dialog)return;
 water.update(performance.now(),true);
 swipe=null;playing=false;canvas.style.removeProperty("visibility");view.prepend(canvas);canvas.tabIndex=0;canvas.removeAttribute('aria-hidden');
 lastWidth=lastHeight=last=0;dirty=true;measure();request();
}
function leave(){dialog.close();restore()}
dialog.onclose=restore;
$('#flight-exit').onclick=leave;
jump.onclick=()=>{
 const id=ids[chapter],target=document.getElementById(id);
 leave();
 location.hash=id;
 target.scrollIntoView({block:'start',behavior:'instant'});
 target.tabIndex=-1;target.focus({preventScroll:true});
};
play.onclick=()=>{
 playing=!playing;stamp=0;
 if(!playing&&amount<1)amount=1;
 if(playing&&completed)show(0);
 transport();request();
};
$('#flight-next').onclick=()=>show(chapter+1);
$('#flight-prev').onclick=()=>show(chapter-1);
dialog.onkeydown=e=>{
 if(e.ctrlKey||e.altKey||e.metaKey)return;
 if(e.key==='ArrowRight')show(chapter+1);
 else if(e.key==='ArrowLeft')show(chapter-1);
 else if(e.key==='Home')show(0);
 else if(e.key==='End')show(stories.length-1);
 else return;
 e.preventDefault();
};
function ripple(x=0,y=0){
 if(!playing)return;
 wave.x=clamp(x,-4,4);wave.y=clamp(y,-3.8,3.8);wave.born=clock;
 // Let the full wave pass before advancing to the next sculpture.
 elapsed=Math.min(elapsed,duration-2.2);
 window.arborTone?.((chapter+Math.round(Math.abs(y)))%7);
}
art.onkeydown=e=>{
 if(e.key==='Enter'||e.key===' '){e.preventDefault();if(!e.repeat)ripple()}
};
art.onclick=e=>{if(e.detail===0)ripple()};
const middle=$('.flight-middle');
middle.onpointerdown=e=>{
 if(e.target.closest('button')||!e.isPrimary||e.button!==0)return;
 swipe={x:e.clientX,y:e.clientY,id:e.pointerId,hit:e.target===art};
 middle.setPointerCapture(e.pointerId);
};
middle.onpointermove=e=>{
 if(!projection||!playing)return;
 const [x,y]=projection.pointer(e.clientX,e.clientY);
 near=Math.abs(x)<5&&Math.abs(y)<4.5;
 if(near){aim.x=x;aim.y=y}
};
middle.onpointerleave=()=>{near=false};
middle.onpointercancel=()=>{near=false;swipe=null};
middle.onpointerup=e=>{
 if(swipe?.id!==e.pointerId)return;
 const dx=e.clientX-swipe.x,dy=e.clientY-swipe.y,hit=swipe.hit;
 swipe=null;if(e.pointerType==='touch')near=false;
 if(Math.abs(dx)>Math.max(32,Math.abs(dy)*1.2))show(chapter+(dx<0?1:-1));
 else if(hit&&dx*dx+dy*dy<196)ripple(...projection.pointer(e.clientX,e.clientY));
};
function tourFrame(ms){
 if(!projection)return;
 if(resized){projection.resizeArt();resized=false}
 const dt=stamp?clamp((ms-stamp)*.001,0,.18):0;
 stamp=ms;
 if(playing){
  clock+=dt;elapsed+=dt;amount=clamp(amount+dt/1.72);
  aim.strength+=((near?1:0)-aim.strength)*(1-Math.exp(-dt*8));
  if(elapsed>=duration){
   if(chapter===stories.length-1){playing=false;completed=true;transport()}
   else show(chapter+1)
  }
 }
 play.querySelector('circle').style.strokeDashoffset=100-100*clamp(elapsed/duration);
 projection.paintPose(clock,amount,aim,wave);
 water.update(ms,!playing);
 if(playing)request();
}
return {get open(){return dialog.open},frame:tourFrame};


})();
// Silk trails lead from the tour entrance towards the roots.
const silk=$('#silk-wake'),silkCtx=silk.getContext('2d'),launch=$('#take-flight');
let silkTime=-1,flightHint=-100,asleep=true;
function beckon(){if(!freeze()){flightHint=time;request()}}
launch.addEventListener('pointerenter',beckon);
launch.addEventListener('focus',beckon);
function homeSilk(paused){
 const c=silkCtx,w=innerWidth,h=innerHeight;
 if(inLab||small.matches||scrollY>h*.3||h<470){
  if(!asleep){c.clearRect(0,0,w*2,h*2);asleep=true}
  return;
 }
 const d=Math.min(1.42,devicePixelRatio||1,1920/w),sw=Math.round(w*d),sh=Math.round(h*d*.4);
 if(!asleep&&!paused&&time-silkTime<1/30&&silk.width===sw&&silk.height===sh)return;
 silkTime=time;asleep=false;
 if(silk.width!==sw||silk.height!==sh){silk.width=sw;silk.height=sh}
 c.setTransform(d,0,0,d,0,0);c.clearRect(0,0,w+1,h*.4+1);
 const t=time*.54,fo=clamp(1-scrollY/(h*.3))*(.17+.83*entry);
 const line=(u,k)=>h*(.246-.055*u+.032*sin(u*10.1+t+.54*k)+(.014*cos(u*15-t)+.025*sin(u*8.2+t*.65))*k);
 c.globalCompositeOperation='lighter';
 for(let j=0;j<21;j++){
  const k=j/10-1;
  c.strokeStyle=j<7?'#5bf6ff':j<15?'#aa91ff':'#ffcc7c';
  c.globalAlpha=fo*(j%7===0?.26:.085);
  c.lineWidth=.72;c.beginPath();
  for(let i=0;i<=90;i++){
   const u=i/90;c.lineTo(w*u*.72,line(u,k));
  }
  c.stroke();
 }
 for(let j=0;j<77;j++){
  const u=(j*.618+t*.116)%1,x=w*.72*u,y=line(u,sin(j*28.7))+.013*h*sin(j*92.1+t);
  c.globalAlpha=fo*(.28+.28*cos(j+t*2));
  c.fillStyle=j%2?'#a7fff7':'#ffdda9';
  c.fillRect(x,y,1.3+j%3,.95);
 }
 harp.river(c,w,h,fo,line);
 if(paused)return;
 const fly=time-flightHint;
 for(let j=0;j<6;j++){
  const f=(fly-j*.124)/2.25;if(f<=0||f>=1)continue;
  const x=w*(.195+.476*f),y=h*(.16+.042*f-.093*sin(f*3.14)+.037*cos(j*19+f*4.2));
  const len=(8+6*cos(j*4.76))*clamp(w/1150,.6,1.4),bend=sin(f*23+j*.7);
  c.save();c.translate(x,y);c.rotate(-.22+.24*f);
  c.globalAlpha=fo*sin(f*PI)*.9;
  c.fillStyle=j%3===1?'#8cfff3':'#ffdfa5';
  c.beginPath();c.moveTo(len*.53,0);c.lineTo(-len*.45,-len*(.42+.6*bend));c.lineTo(-len*.27,0);
  c.lineTo(-len*.8,len*(.29+.57*bend));c.closePath();c.fill();c.restore();
 }
}


const hermite=t=>t*t*(3-2*t);
function unveil(){
 endCall();
 if(freeze()||scrollY>4||inLab)return;
 skipOpening=false;enterClock=-1;root.classList.remove('unveil');request();
}
$('.brand').addEventListener('click',e=>{
 if(scrollY<=4&&!e.ctrlKey&&!e.metaKey&&!e.shiftKey){e.preventDefault();unveil()}
});
const morpho=(()=>{
// The two membranes share a single hinge. Each pair of neighbouring veins
// defines a local coordinate system for the scales, stripes and windows.
function makePlumage(c){
 const [ink,deep,blue,aqua,ice,pearl,metal,amber]=[
  '#030823','#12136a','#215dff','#12d9ee','#affff5','#fffddd','#ffcd76','#ff9245'
 ];
 const {sin,cos,PI,sqrt}=Math;
 let seed=13198;
 const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
 const hind=new Path2D('M7 342 C151 246 304 265 379 361 C364 383 378 404 380 423 C356 447 365 468 354 493 C326 499 333 535 315 552 C283 552 291 607 331 636 C293 638 283 579 259 581 C223 587 283 660 258 710 Q249 728 234 736 C205 701 251 611 199 608 C185 619 164 598 136 619 C130 599 103 580 82 581 C74 559 60 546 41 541 C37 497 1 491 7 342 Z');
 const fore=new Path2D('M7 321 C56 223 110 163 211 126 C319 82 369 105 454 35 C477 15 487 19 482 53 C481 76 470 90 474 112 C458 126 446 156 450 177 C433 187 417 217 416 238 C395 242 380 266 376 293 C358 291 335 313 326 333 C299 329 280 348 268 365 C245 353 221 371 201 380 C178 365 151 385 129 381 C86 381 44 363 7 342 Z');
 const upper=[
  [8,324,128,126,291,145,478,34],
  [9,326,143,136,323,185,474,112],
  [10,329,148,171,301,206,450,177],
  [11,330,150,206,276,224,416,238],
  [11,332,151,222,272,296,376,293],
  [11,333,140,243,245,333,326,333],
  [11,334,134,279,194,357,268,365],
  [11,335,105,316,146,377,201,380],
  [10,337,51,339,107,383,129,381]
 ],lower=[
  [10,344,118,299,295,267,379,361],
  [10,345,153,320,253,363,380,423],
  [11,346,144,351,278,430,354,493],
  [12,347,143,382,249,511,315,552],
  [12,348,133,401,224,537,259,581],
  [11,349,125,434,176,581,199,608],
  [11,350,87,445,92,596,136,619],
  [11,351,52,445,54,555,82,581],
  [11,352,23,434,17,520,41,541]
 ];

 function tint(g,colors){colors.forEach((col,i)=>g.addColorStop(i/(colors.length-1),col));return g}
 const radial=(x,y,r,...s)=>tint(c.createRadialGradient(x,y,0,x,y,r),s);
 const linear=(x,y,x1,y1,...s)=>tint(c.createLinearGradient(x,y,x1,y1),s);
 function fill(p,col,a=1){c.globalAlpha=a;c.fillStyle=col;c.fill(p)}
 function line(p,col,w=1,a=1){c.globalAlpha=a;c.strokeStyle=col;c.lineWidth=w;c.stroke(p)}
 function oval(x,y,a,b,angle=0){
  const p=new Path2D();p.ellipse(x,y,a,b,angle,0,PI*2);return p
 }
 function flare(x,y,r,col){
  const halo=radial(x,y,r*2,col+'bf',col+'23',col+'00');
  fill(oval(x,y,2*r,2*r),halo);
  const p=new Path2D();
  p.moveTo(x-r,y);p.quadraticCurveTo(x,y-1,x,y-r*1.45);
  p.quadraticCurveTo(x,y-1,x+r,y);p.quadraticCurveTo(x,y+1,x,y+r*1.45);
  p.quadraticCurveTo(x,y+1,x-r,y);fill(p,'white');
 }
 const at=(rail,t)=>{
  const u=1-t;
  return [0,1].map(j=>rail[j]*u*u*u+3*t*u*(rail[j+2]*u+rail[j+4]*t)+rail[j+6]*t*t*t)
 };
 const between=(a,b,t,f)=>{
  const [x,y]=at(a,t),[u,v]=at(b,t);
  return [x+(u-x)*f,y+(v-y)*f]
 };
 // A tapered window follows its neighbours, so the natural sweep of the
 // veins appears even in the tiny iridescent lunules near the trailing edge.
 function windowPath(a,b,start,end,offset,wide,curve=0){
  const p=new Path2D();
  for(let j=0;j<=56;j++){
   const phase=j*PI/28,t=(1-cos(phase))*.5;
   const distance=start+(end-start)*t;
   const side=offset+sin(phase)*wide*(.68+.45*t);
   const xy=between(a,b,distance+curve*(side-offset)**2,side);
   if(j)p.lineTo(...xy);else p.moveTo(...xy)
  }
  p.closePath();return p
 }
 function gem(x,y,r,angle){
  c.save();c.translate(x,y);c.rotate(angle);c.scale(r,r);
  const p=(a,b,d=0,h=0)=>oval(d,h,a,b);
  const gild=linear(-1,-1,.8,1,amber,pearl,metal,amber,pearl);
  fill(p(1.54,1.16),radial(.05,0,1.5,ink,ink,ink+'00'));
  fill(p(1.21,.84),linear(0,-1,0,1,ink,blue,ice,aqua,ink));
  line(p(1.22,.85),gild,.022);
  fill(p(1.1,.75,-.055),ink);
  line(p(.94,.646,.04),gild,.029);
  fill(p(.88,.59,.05),linear(-.73,0,.91,0,blue,aqua,ice,pearl,amber));
  fill(p(.78,.51,-.025),ink);
  fill(p(.62,.455,-.011),radial(.01,.18,.67,deep,blue,ink));
  fill(p(.48,.36,-.04,-.035),ink);
  fill(p(.33,.176,-.155,-.19),radial(-.16,-.18,.33,pearl,ice,aqua+'00'));
  fill(p(.093,.074,-.20,-.19),pearl);
  fill(p(.057,.044,.186,.155),ice);
  for(let j=0;j<20;j++){
   const a=(j+.5)*PI/10;
   fill(p(.023,.016,1.04*cos(a),.704*sin(a)),pearl,.79)
  }
  c.restore();
 }
 c.save();c.lineCap=c.lineJoin='round';
 const gild=linear(35,345,419,159,amber,pearl,metal,amber,pearl,metal);
 const silk=linear(34,120,363,549,ice,metal,pearl,aqua,metal,pearl);
 function membrane(edge,rails,top){
  // Soft emit around the silhouette without a canvas blur or an extra surface.
  for(const w of [26,16,9,5])line(edge,aqua,w,.07);
  fill(edge,linear(42,320,top?367:230,top?120:566,ink,deep,blue,deep,ink),.96);
  c.save();c.clip(edge);
  fill(edge,top?radial(189,224,212,ice,aqua,blue,ink+'00'):radial(161,419,187,ice,aqua,blue,ink+'00'),.89);
  const bars=top?[.77,.72,.69,.72,.71,.70,.66,.62]:[.87,.86,.84,.81,.85,.79,.8,.79];
  for(let i=0;i<rails.length-1;i++){
   const a=rails[i],b=rails[i+1],end=bars[i];
   const window=(l,r,k=.5,w=.46,bend=0)=>windowPath(a,b,l,r,k,w,bend);
   const A=between(a,b,.22,.5),B=between(a,b,end,.5);
   const sheen=linear(...A,...B,deep,blue,aqua,ice,(i%3?blue:aqua));
   const cell=window(.055,end,.5,.48,.22);
   fill(cell,sheen,.68);
   line(cell,ice,1.3,.65);
   // Hair-fine silk fibres, broken into overlapping streaks.
   for(let j=0;j<20;j++){
    const k=rand();
    fill(window(.11+.34*rand(),end-.13*rand(),.09+.83*k,.006+rand()*.018),j%3===1?ink:pearl,.06+rand()*.21)
   }
   fill(window(.075,end-.065,.218,.135),linear(...A,...B,ink,blue,ice),.46);
   fill(window(.196,end-.037,.685,.094),linear(...A,...B,ice,pearl,aqua),.57);
   const tip=window(end-.035,.935,.5,.46,.058);
   fill(tip,ink,.91);
   line(tip,silk,.87,.76);
   const lune=window(end-.015,end+.068,.51,.36,.326);
   fill(lune,i%4===0?metal:ice);
   fill(window(end+.013,end+.068,.51,.326,.32),blue,.66);
   fill(window(end+.041,end+.069,.49,.206,.23),pearl,.95);
   const [x,y]=between(a,b,.915,.5);
   fill(oval(x,y,3.1,3.1),pearl);
   for(const j of [-1,1]){
    const [u,v]=between(a,b,.912,.5+j*.19);
    fill(oval(u,v,1.6,1.6),metal)
   }
   if(i===1||i===4||i===6)flare(x,y,8,ice);
   for(let j=0;j<43;j++){
    const [x,y]=between(a,b,end+rand()*.151-.024,rand());
    const r=.31+rand()**3;
    fill(oval(x,y,r,r),j%3===0?pearl:aqua,.26+rand()*.63)
   }
  }
  for(let j=0;j<rails.length;j++){
   const a=rails[j],p=new Path2D();p.moveTo(a[0],a[1]);p.bezierCurveTo(...a.slice(2));
   line(p,ink,8,.19);line(p,ink,4.3,.87);line(p,gild,j%3===1?1.55:1,.92);
   for(let i=0;i<40;i++){
    const [x,y]=at(a,.27+i*.018);
    fill(oval(x+1.7,y-.7,.65,.72),pearl,.93)
   }
  }
  if(top){
   // Branching cross veins frame the leading discal cell.
   const nerve=new Path2D('M20 312 Q109 161 257 151 Q254 187 241 211 Q218 225 204 253 Q175 264 157 284 C102 288 39 326 16 331');
   line(nerve,ink,4,.63);line(nerve,gild,1.6);
   const crest=new Path2D('M10 317 C95 155 190 142 302 110 Q374 91 453 45');
   line(crest,metal,2.4);line(crest,pearl,.77);
   for(let i=0;i<49;i++){
    const [x,y]=at(upper[0],.18+i*.016);
    fill(oval(x,y-4,i%5?1:2,i%5?1:2),i%4?ice:pearl,.96);
   }
   for(const [x,y,r] of [[257,151,10],[204,253,6],[241,211,4],[455,77,8],[158,284,5]])flare(x,y,r,pearl)
  }else{
   const tail=new Path2D('M172 467 C215 514 248 546 245 585 C238 624 264 678 235 732 Q210 717 219 643 Q221 568 172 467 Z');
   fill(tail,linear(221,540,258,721,ink,blue,ink,ice,aqua));
   line(tail,gild,1.8);
   const flick=new Path2D('M242 520 C286 560 269 600 328 634 C288 628 275 573 242 520 Z');
   fill(flick,aqua,.91);line(flick,metal,1.7);
   const thread=new Path2D('M156 432 C277 557 212 586 235 731');
   line(thread,ice,4,.51);line(thread,gild,1.8);
   gem(236,683,20,1.49);
   gem(306,409,33,.41);
   gem(129,527,31,1.17);
   gem(215,472,56,.845);
   flare(210,455,9,pearl);
   flare(249,505,9,ice)
  }
  // The shadow under the forewing separates the two membranes.
  if(!top){line(fore,ink,54,.23);line(fore,ink,26,.45)}
  for(let i=0;i<15000;i++){
   const x=rand()*484,y=(top?25:293)+rand()*(top?360:420);
   const size=.35+rand()**2*1.06;
   c.globalAlpha=.1+rand()*.39;c.fillStyle=i%7===1?pearl:i%2?ice:ink;
   c.fillRect(x,y,size*1.33,size)
  }
  line(edge,ink,13,.89);line(edge,ice,8,.41);line(edge,ink,6);
  c.restore();
  line(edge,silk,1.64);
  for(const a of rails)flare(a[6],a[7],3.4+rand()*4,ice);
 }
 membrane(hind,lower,false);
 const back=plate(c.canvas);
 c.clearRect(0,0,500,760);
 membrane(fore,upper,true);
 const front=plate(c.canvas);
 c.restore();
 return [back,front];
}

function buffer(w,h){
 const a=document.createElement('canvas');
 a.width=Math.max(1,Math.round(w));a.height=Math.max(1,Math.round(h));
 return a;
}
function bloomAt(c,x,y,r,col,opacity=1){
 if(r<=0)return;
 c.save();
 const g=c.createRadialGradient(x,y,0,x,y,r);
 g.addColorStop(0,col);g.addColorStop(.3,col+'70');g.addColorStop(1,col+'00');
 c.globalAlpha*=opacity;c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r);c.restore();
}
function glint(c,x,y,s,col){
 c.save();c.translate(x,y);c.scale(s,s);c.beginPath();c.moveTo(0,-1.65);
 c.quadraticCurveTo(.05,-.09,1,0);c.quadraticCurveTo(.06,.06,0,1.65);
 c.quadraticCurveTo(-.05,.08,-1,0);c.quadraticCurveTo(-.05,-.07,0,-1.65);
 c.fillStyle=col;c.fill();c.restore();
}
function bodyPlate(){
 const sample=.5,a=buffer(300*sample,760*sample),b=a.getContext('2d');
 const [mint,frost,leaf,mid,gold]=['#6dfcf9','#c3eaff','#08232e','#007e88','#ffda93'];
 b.scale(sample,sample);b.translate(150,0);
 function oval(x,y,rx,ry,col){
  b.beginPath();b.ellipse(x,y,rx,ry,0,0,tau);b.fillStyle=col;b.fill();
 }
 function enamel(x,y,rad,len){
  const g=b.createLinearGradient(x-rad,y,x+rad,y);
  [gold,'#43222f','#030515',mid,leaf,'#02091e',gold].forEach((a,i)=>g.addColorStop(i/6,a));
  oval(x,y,rad,len,g);
 }
 for(const sign of [-1,1]){
  b.save();b.scale(sign,1);
  b.lineCap='round';
  b.beginPath();b.moveTo(5,251);b.bezierCurveTo(29,157,110,144,114,84);
  b.strokeStyle='#061a2c';b.lineWidth=4.4;b.stroke();b.strokeStyle=gold;b.lineWidth=1.45;b.stroke();
  b.fillStyle=frost;b.beginPath();b.ellipse(113,87,3,14,.17,0,tau);b.fill();bloomAt(b,114,82,21,gold,.78);
  for(let j=0;j<5;j++){
   b.beginPath();b.moveTo(12,280+j*13);b.quadraticCurveTo(38-j*3,282+j*11,48,252+j*17);b.strokeStyle=j%2?mint:gold;b.lineWidth=1.4;b.stroke()
  }
  b.restore()
 }
 for(let j=11;j>=0;j--){
  const y=356+16*j,rad=14.5-8.3*(j/11)**2;
  enamel(0,y,rad,16);
  oval(0,y,2.7,3.7,j%2?mint:gold)
 }
 enamel(0,308,22,67);enamel(0,248,17.5,20);
 for(const sign of [-1,1]){oval(14*sign,247,6,9,'#071323');oval(15*sign,243,2.4,3.1,frost)}
 for(let j=0;j<10;j++){
  const y=273+j*9;
  b.beginPath();b.moveTo(-15,y);b.quadraticCurveTo(0,y+21,15,y);b.strokeStyle=j%2?mint:gold;b.lineWidth=1.6;b.stroke()
 }
 bloomAt(b,0,298,39,mint,.63);glint(b,0,298,8,'#fff8d4');
 return a;
}

// Project independent forewings and hindwings about the thorax. The outer
// ribs flex later in each stroke and catch a narrow band of reflected sky.
const air=$('#garden-air'),perch=$('#perch'),note=$('#perch-note');
const c=air.getContext('2d');
let plates,thorax,span=0,pxScale=1;
function plate(source){
 const map=buffer(270,410),b=map.getContext('2d');
 b.imageSmoothingQuality='high';
 b.drawImage(source,0,0,map.width,map.height);
 return map
}
function prepare(){
 const scratch=buffer(750,1140),b=scratch.getContext('2d');
 b.scale(1.5,1.5);
 plates=makePlumage(b);thorax=bodyPlate();
 scratch.width=0
}
function membrane(b,map,side,fore,roll,pitch,fold,lag,shine,small){
 const count=small?6:10,step=500/count,cut=map.width/count;
 let x=0,y=0;
 b.save();
 b.rotate(side*(fore?-.022-.036*fold:.025+.058*fold));
 for(let j=0;j<count;j++){
  const u=(j+.5)/count;
  const angle=fold*(1-.195*u*u)+side*roll+lag*u+.046*sin(PI*u);
  const dx=side*cos(angle),dy=sin(pitch)*sin(angle);
  const width=j===count-1?step:step+(small?6.4:3.85);
  b.save();
  b.transform(dx,dy,0,cos(pitch),x,y);
  b.drawImage(map,j*cut,0,cut*width/step,map.height,0,-334,width,760);
  // At oblique angles the blue scales gain a travelling silver edge.
  const band=Math.max(0,1-2.15*Math.abs(u-shine-.14*side));
  b.globalCompositeOperation='screen';
  b.globalAlpha=(.075+.43*band*band)*(.86+.14*cos(angle*3));
  b.drawImage(map,j*cut,0,cut,map.height,0,-334,step,760);
  b.restore();
  x+=dx*step;y+=dy*step;
 }
 b.restore()
}
function render(b,size,bank,beat,bankY,pitch,lag,shine){
 b.save();b.rotate(bank);b.scale(size/994,size/994);
 for(const side of [-1,1]){
  membrane(b,plates[0],side,false,bankY,pitch,beat*.87-lag*.37,lag*.8,shine+.14,size<92);
  membrane(b,plates[1],side,true,bankY,pitch,beat,lag,shine,size<92);
 }
 b.scale(1,cos(pitch));b.drawImage(thorax,-150,-334,300,760);
 b.restore()
}
let measureAgain=true,roost=null,gesture=false,keyboard=false,timer=0;
let lastMode='',previousPhase=-9,from=null,started=0,duration=.75,pose=null;
let orientation=0,vitality=0,phase=0,aimX=0,aimY=0,lastStamp=0,pixelReady=false;
let lastTarget=-1,landing=0,hitScroll=-1;
const pointer={x:0,y:0,seen:false};
const measureNext=()=>{measureAgain=true;request()};
const observer=new ResizeObserver(measureNext);
for(const el of [view,hero,intro,mast,$('#name')])observer.observe(el);
window.addEventListener('resize',measureNext,{passive:true});
document.fonts.ready.then(measureNext);
window.addEventListener('pointermove',e=>{
 if(e.pointerType==='touch'||!e.isPrimary)return;
 pointer.x=e.clientX;pointer.y=e.clientY;pointer.seen=true
},{passive:true});
window.addEventListener('blur',()=>{pointer.seen=gesture=false;cancel()});
document.addEventListener('pointerout',e=>{if(!e.relatedTarget)pointer.seen=false});
function cancel(){
 if(!timer)return;
 clearTimeout(timer);timer=0;
 perch.setAttribute('aria-pressed','false');note.textContent='';request()
}
perch.onclick=()=>{
 if(timer){cancel();return}
 if(inLab||harp.open||flight.open)return;
 skipOpening=true;entry=1;enterClock=0;root.classList.remove('unveil');
 perch.setAttribute('aria-pressed','true');
 note.textContent=titles[0]+'. '+previews[0];
 timer=setTimeout(cancel,3500);request()
};
perch.onpointerenter=e=>{if(e.pointerType==='mouse'){gesture=true;request()}};
perch.onpointerleave=()=>{gesture=false;request()};
perch.onfocus=()=>{keyboard=perch.matches(':focus-visible');request()};
perch.onblur=()=>{keyboard=false;cancel();request()};
document.addEventListener('keydown',e=>{if(e.key==='Escape')cancel()});
window.addEventListener('scroll',()=>{if(scrollY>12)cancel()},{passive:true});
function preview(){
 if(timer&&(inLab||harp.open||flight.open||hover>=0||navPreview>=0||summon.on||held||scrollY>12))cancel();
 return !!timer
}
// The resting place stays outside both the headline and the touch targets.
function locate(kind){
 const mobile=small.matches,full=kind==='full';
 const header=mast.offsetHeight;
 let size,x,y;
 if(full){
  size=clamp(Math.min(cssW*.134,cssH*.132),42,152);
  x=Math.max(.11*cssW,cssW*.5-3.61*unit);
  y=above+Math.max(size*.64,.14*(cssH-above-below))
 }else if(inLab){
  size=clamp(unit*.79,30,74);x=cssW*.23;y=cssH*.31;
 }else if(mobile){
  size=Math.min(clamp(cssW*.22,45,148),cssH*.30);
  x=cssW*.813;
  y=Math.max(size*.57,cssH*.14);
 }else{
  const name=$('#name'),tag=$('.intro .eyebrow');
  const edge=intro.offsetLeft+name.offsetLeft+name.offsetWidth;
  const top=intro.offsetTop+name.offsetTop;
  const room=Math.max(0,top-header);
  size=Math.min(228,cssW*.214,cssH*.205);
  // Use the air above the name on tall screens and the gap at its right otherwise.
  if(room>size*1.02){
   x=Math.max(intro.offsetLeft+tag.offsetLeft+tag.offsetWidth+size*.55,edge-size*.16);
   y=top-size*.52;
  }else{
   const gap=Math.max(50,cssW*.51+view.offsetLeft-edge);
   size=Math.min(size,gap*.73);
   x=edge+size*.54+4;
   y=Math.max(header+size*.54,top-size*.345);
  }
  x-=view.offsetLeft;y-=view.offsetTop;
 }
 roost={x,y,size,left:view.offsetLeft,top:view.offsetTop,header};
 if(!inLab){
  const hit=clamp(size*.76,Math.min(40,size),130);
  perch.style.width=perch.style.height=hit+'px';
  roost.hit=hit;hitScroll=-1
 }
 // Keep the small transparent canvas stable while the phone scene shortens.
 // The actual wing size still follows the available space.
 const surfaceSize=mobile&&!inLab?clamp(cssW*.22,45,148):size;
 span=Math.ceil(Math.max(90,surfaceSize*1.77));
 pxScale=Math.min(embedded?1.35:2.4,Math.max(1.7,devicePixelRatio||1));
 const pixels=Math.ceil(span*pxScale);
 if(air.width!==pixels){
  air.width=air.height=pixels;
  air.style.width=air.style.height=span+'px';
  c.setTransform(pixels/span,0,0,pixels/span,0,0);
  c.imageSmoothingQuality='high'
 }
 measureAgain=false;lastMode=kind;
 previousPhase=-9;pose=null;lastTarget=-1;lastStamp=-1
}
// Choose a side of the real, projected branch where the butterfly will not
// sit on a label. Stick to it as the branch rises and turns.
const ends=[[-1,-.24],[1,-.24],[-.76,.65],[.76,.65],[-.72,-.69],[.72,-.69],[0,.98],[0,-1]];
function beside(k,size){
 const q=positions[k],distance=size*.57+22;
 const pad=size*.46,smallPage=small.matches&&!inLab;
 const ceiling=(fullTree?above:inLab||smallPage?0:roost.header)+pad;
 const left=smallPage||inLab?pad:Math.max(pad,innerWidth*.437-roost.left+pad);
 const right=cssW-pad,floor=cssH-pad-(fullTree?below:0);
 let best=Infinity,point;
 for(let i=0;i<ends.length;i++){
  const [dx,dy]=ends[i];
  const x=q.x+distance*dx,y=q.y+distance*dy;
  const outside=Math.max(0,left-x,x-right,ceiling-y,y-floor);
  let cost=outside*3.5+(q.x<cssW*.5?dx:-dx)*5+(lastTarget===k&&landing===i?-10:0);
  for(let j=0;j<7;j++){
   if(j===k)continue;
   const pn=positions[j];cost+=Math.max(0,distance-Math.hypot(pn.x-x,pn.y-y))*1.6
  }
  if(hover===k&&Math.abs(x-q.x)<100&&dy<0)cost+=80;
  if(cost<best){best=cost;point={x:clamp(x,left,right),y:clamp(y,ceiling,floor),size,i}}
 }
 landing=point.i;lastTarget=k;
 return point
}
function stamp(b){
 if(pixelReady&&!air.hidden)b.drawImage(air,pose.x-span/2,pose.y-span/2,span,span)
}
function draw(ms,dt,paused,chosen){
 if(harp.open){if(!air.hidden)air.hidden=true;lastMode='';return}
 const kind=fullTree?'full':inLab?'branch':'page';
 if(kind!==lastMode||measureAgain||!roost)locate(kind);
 if(!plates)prepare();
 if(air.hidden)air.hidden=false;
 const home=kind==='page'&&scrollY<Math.min(68,innerHeight*.085);
 // The drawing lives in the fixed tree. Its stable hit area lives in the
 // scrolling page, so resynchronise only while the home controls are visible.
 if(home&&hitScroll!==scrollY){
  hitScroll=scrollY;
  const hx=roost.left+roost.x-roost.hit*.5;
  const hy=roost.top+roost.y+hitScroll-roost.hit*.5;
  perch.style.transform='translate3d('+hx.toFixed(2)+'px,'+hy.toFixed(2)+'px,0)'
 }
 const resting=home&&chosen<0;
 const choice=chosen>=0?chosen:resting?-1:-2;
 const changing=choice!==previousPhase;
 if(!paused&&!changing&&!measureAgain&&ms-lastStamp<1000/(embedded?30:55))return;
 const delta=Math.min(.075,Math.max(dt,(ms-lastStamp)*.001));lastStamp=ms;
 const near=resting&&(gesture||keyboard);
 const hand=pointer.seen&&resting&&!paused;
 const dx=hand?pointer.x-roost.left-roost.x:0;
 const dy=hand?pointer.y-roost.top-roost.y:0;
 const proximity=hand?Math.exp(-Math.hypot(dx,dy)/(roost.size*2.25)):0;
 const follow=paused?1:1-Math.exp(-delta*6.3);
 aimX+=(clamp(dx/roost.size,-1,1)*proximity-aimX)*follow;
 aimY+=(clamp(dy/roost.size,-1,1)*proximity-aimY)*follow;
 vitality+=((near?1:proximity*.34)-vitality)*follow;
 const calm=paused?0:1;
 let goal;
 if(choice>=0){
  const size=clamp(unit*1.02,Math.min(cssW*.135,38),Math.min(104,span*.56));
  goal=beside(choice,size);
 }else if(choice===-2&&!inLab){
  goal={x:cssW*.76,y:cssH*.24,size:clamp(unit*.92,32,94)}
 }else{
  const size=roost.size*(1+.11*vitality);
  goal={x:roost.x+calm*size*(.034*sin(time*.92)+aimX*.106),
        y:roost.y+calm*size*(.032*cos(time*1.54)+aimY*.08),size}
 }
 if(changing){
  from=pose||goal;started=ms;
  duration=clamp(.42+Math.hypot(from.x-goal.x,from.y-goal.y)*.0007,.46,.90)*1000;
  if(!pose||paused)started-=duration;
  previousPhase=choice;
 }
 const f=paused||!pose?1:clamp((ms-started)/duration);
 const travel=hermite(f),lift=sin(PI*travel);
 let x=from.x+(goal.x-from.x)*travel;
 let y=from.y+(goal.y-from.y)*travel-lift*Math.min(cssH*.105,76);
 if(!paused&&pose&&choice>=0&&f>=1){
  const smooth=1-Math.exp(-delta*10);
  x=pose.x+(x-pose.x)*smooth;y=pose.y+(y-pose.y)*smooth
 }
 const size=from.size+(goal.size-from.size)*travel;
 const moving=!paused&&lift>.015;
 const direction=moving?clamp((goal.x-from.x)/180,-1,1):choice>=0?clamp((positions[choice].x-x)/size,-1,1):0;
 const lean=choice>=0&&f>.83?direction*.42:-.32;
 const angle=moving?direction*1.04:lean+aimX*.38+calm*.08*sin(time*1.36);
 orientation+=(angle-orientation)*(paused||!pose?1:1-Math.exp(-delta*10));
 phase+=calm*delta*(9+lift*20+vitality*5);
 const rhythm=pow(.5+.5*sin(time*1.42+.7),5);
 const energy=paused?0:Math.max(lift,.46*rhythm,.23*vitality);
 const fold=.19+calm*(.11*sin(phase*.33)+energy*(.55-.52*cos(phase)));
 const lag=calm*(.19*energy*sin(phase)+.052*sin(phase*.7));
 const shine=.49+.38*sin(phase*.32+.4)+aimX*.27;
 const upper=clamp(.5+aimY*.8,0,1);
 const pitch=.24+.15*upper+.28*lift;
 const roll=clamp(-.108+aimX*.24+direction*.17,-.3,.3);
 pose={x,y,size};
 const glow=['#86ceff','#73fff3','#ffd692','#aaaaff'][Number(root.dataset.season)||0];
 c.clearRect(0,0,span,span);
 c.save();c.translate(span*.5,span*.5);
 bloomAt(c,0,1,size*.64,glow,.12+.13*vitality);
 bloomAt(c,0,2,size*.46,'#001339',.32);
 render(c,size,orientation,fold,roll,pitch,lag,shine);
 c.restore();pixelReady=true;
 air.style.transform='translate3d('+(x-span/2).toFixed(2)+'px,'+(y-span/2).toFixed(2)+'px,0)';
 const away=!resting||moving;
 perch.classList.toggle('away',away);
}
return {draw,stamp,preview};


})();
const harp=(()=>{
// A twilight valley. All distances are CSS pixels, with the horizon at the roots.
function paintGlade(ctx,w,h,base){
 if(w<=0||h<=0)return;
 const c=ctx,{sin,cos,PI,min,max,pow,floor}=Math;
 const cx=w*.5,H=min(h-1,max(1,base)),R=min(w*.64,H),lake=h-H;
 let seed=374553;
 const rnd=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
 const noise=()=>2*rnd()-1;
 function wash(y,z,colors){
  const g=c.createLinearGradient(0,y,0,z);
  for(const [p,k] of colors)g.addColorStop(p,k);
  c.fillStyle=g;c.fillRect(0,y,w,z-y)
 }
 function glow(x,y,rx,ry,color,a){
  c.save();c.translate(x,y);c.scale(rx,ry);
  const g=c.createRadialGradient(0,0,0,0,0,1);
  g.addColorStop(0,color);g.addColorStop(.4,color+'76');g.addColorStop(1,color+'00');
  c.fillStyle=g;c.globalAlpha=a;c.fillRect(-1,-1,2,2);c.restore()
 }
 function line(color,width,alpha){
  c.strokeStyle=color;c.lineWidth=width;c.globalAlpha=alpha;c.stroke()
 }
 function fill(color,alpha){
  c.fillStyle=color;c.globalAlpha=alpha;c.fill()
 }
 function jewel(x,y,r,gold,a){
  const color=gold?'#ffc46c':'#9feaff';
  glow(x,y,r*6,r*6,color,a*.48);
  c.beginPath();c.moveTo(x,y-r*2.6);c.lineTo(x+r*.36,y-r*.36);
  c.lineTo(x+r*1.6,y);c.lineTo(x+r*.36,y+r*.36);c.lineTo(x,y+r*2.6);
  c.lineTo(x-r*.36,y+r*.36);c.lineTo(x-r*1.6,y);c.lineTo(x-r*.36,y-r*.36);
  fill(gold?'#fff3bf':'#edfdff',a)
 }
 c.save();c.globalCompositeOperation='source-over';c.globalAlpha=1;
 c.fillStyle='#010416';c.fillRect(0,0,w,h);
 wash(0,H,[[0,'#050519'],[.28,'#11143c'],[.62,'#293e78'],[.85,'#2896a9'],[1,'#93cfd8']]);
 glow(cx,.67*H,w*.42,H*.76,'#11c5be',.62);
 glow(cx,.32*H,w*.36,H*.54,'#236bd6',.39);
 for(const side of [-1,1]){
  glow(cx+side*w*.28,.61*H,w*.26,H*.45,'#9c58e0',.42);
  glow(cx+side*w*.26,.815*H,w*.28,H*.122,'#ff94ba',.5)
 }
 glow(cx,H*.846,w*.52,H*.155,'#92ffff',.83);
 // Thin light shafts seen through the mist.
 c.globalCompositeOperation='lighter';
 const haze=c.createLinearGradient(0,0,0,H);
 haze.addColorStop(0,'#9ba7ff00');haze.addColorStop(.42,'#86deff');haze.addColorStop(1,'#4a80ff00');
 c.fillStyle=haze;
 for(let i=0;i<68;i++){
  const x=cx+noise()*w*.54,d=rnd()**3*w*.083;
  c.beginPath();c.moveTo(x,0);c.lineTo(x+d,0);c.lineTo(cx+.44*(x+d-cx)+w*.08,H);
  c.lineTo(cx+.44*(x-cx)+w*.08,H);fill(haze,.002+rnd()*.013)
 }
 // A soft belt of stars over the open sky.
 const count=min(1800,floor(w*H/530)+185);
 for(let i=0;i<count;i++){
  const u=rnd(),x=w*u;
  const y=H*(i%2?rnd()*.86:.4+.12*sin(4.3*u+2.6)+noise()*rnd()*.31);
  if(y<0||y>H*.88)continue;
  const r=.42+1.3*rnd()**5;
  c.fillStyle=i%11===0?'#ffe3bf':i%4?'#d4d4ff':'#95f4ff';
  c.globalAlpha=.14+rnd()*.6;c.fillRect(x,y,r,r);
  if(r>1.54&&i%4===0)jewel(x,y,r*.86,i%12===0,.68)
 }
 c.globalCompositeOperation='source-over';
 // Piecewise fractal height fields. More distant ridges lose their contrast.
 const ridges=['#4b73a0','#344d7c','#21385c','#162344','#0a162e','#071024'];
 const bins=min(1800,Math.ceil(w*.96)+1);
 for(let k=0;k<6;k++){
  const field=new Float32Array(bins);
  for(let step=128;step>=1;step>>=1){
   let a=noise(),b=noise();
   for(let i=0;i<bins;i++){
    if(i%step===0){a=b;b=noise()}
    field[i]+=(a+(b-a)*(i%step/step))*pow(step/128,.82)
   }
  }
  const ridge=new Path2D(),land=new Path2D(),slope=noise()*.034;
  for(let i=0;i<bins;i++){
   const u=i/(bins-1),t=2*u-1,side=pow(Math.abs(t),1.38);
   const peaks=side*(.36-.024*k+.082*sin(15*u+2.8*k)+slope*t);
   const d=(.155-.029*k)+peaks+(.027+.042*side)*field[i]+.025*sin(20*u+k*3.71);
   const x=u*w,y=H-R*max(.003,d);
   if(!i){ridge.moveTo(x,y);land.moveTo(0,H)}
   ridge.lineTo(x,y);land.lineTo(x,y);
   if(k>=3&&rnd()<.39&&side>.22){
    const l=R*(.004+rnd()**4*.024)*side;
    land.lineTo(x+.15*l,y-l);land.lineTo(x+.24*l,y)
   }
  }
  land.lineTo(w,H);land.closePath();
  const ink=c.createLinearGradient(0,H-R*.4,0,H);
  ink.addColorStop(0,ridges[k]);ink.addColorStop(.81,ridges[k]);
  ink.addColorStop(1,k<4?'#296688':'#0b233b');
  c.globalAlpha=k===0?.6:.94;c.fillStyle=ink;c.fill(land);
  c.strokeStyle=k%2?'#9db9ef':'#dcb2ff';c.globalAlpha=.18-k*.022;c.lineWidth=.68;c.stroke(ridge);
  if(k===1||k===3)glow(cx,H-.033*R,w*.55,.156*R,'#9ceaff',.35)
 }
 glow(cx,H,w*.32,R*.14,'#57fff9',.49);
 for(let i=0;i<280;i++){
  const x=rnd()*w,y=H-rnd()**3*R*.027;
  c.globalAlpha=.15+rnd()*.61;c.fillStyle=i%3?'#aff7ff':'#ffdda6';
  c.fillRect(x,y,.63+rnd()**2*2.25,.8);
  if(i%14===0)glow(x,y,7,3,'#97efff',.56)
 }
 // Mirror the ridges once, then break up the reflection with short glints.
 c.save();c.beginPath();c.rect(0,H,w,lake);c.clip();
 c.translate(0,H*1.64);c.scale(1,-.64);
 c.globalAlpha=.74;c.drawImage(c.canvas,0,0,w,h);c.restore();
 c.globalAlpha=1;
 wash(H,h,[[0,'#05233781'],[.37,'#071939b0'],[.74,'#060925df'],[1,'#020414']]);
 glow(cx,H,w*.35,lake*.82,'#2aa6c2',.37);
 for(let i=0;i<min(3600,w*3);i++){
  const v=rnd()**1.72,x=rnd()*w,y=H+lake*v;
  const center=1-Math.abs(x-cx)/cx;
  c.fillStyle=i%3===0?'#010412':i%8===0?'#fdb0ce':'#78e3ff';
  c.globalAlpha=(.03+rnd()**4*.32)*(.36+.64*center)*(1-.67*v);
  c.fillRect(x,y,(.012+rnd()**2*.105)*R*(.32+v),.27+rnd()**2*.89)
 }
 for(let i=0;i<9;i++){
  c.beginPath();c.ellipse(cx,H+R*.006,R*(.175+.057*i),R*(.019+.005*i),0,0,PI*2);
  line('#baf6ff',i%2?.85:.48,.22-i*.018)
 }
 c.globalAlpha=1;
 // Sepals and petals have a broad outer face and a fine luminous seam.
 function petal(x,y,dx,dy,breadth,color,edge,a){
  const inv=breadth/(Math.hypot(dx,dy)||1),nx=-dy*inv,ny=dx*inv;
  c.beginPath();c.moveTo(x,y);
  c.bezierCurveTo(x+dx*.3+nx,y+dy*.3+ny,x+dx*.77+nx,y+dy*.77+ny,x+dx,y+dy);
  c.quadraticCurveTo(x+dx*.4,y+dy*.4,x,y);
  fill(color,a);
  c.beginPath();c.moveTo(x,y);
  c.quadraticCurveTo(x+dx*.53-nx*.61,y+dy*.53-ny*.61,x+dx,y+dy);
  c.quadraticCurveTo(x+dx*.4,y+dy*.4,x,y);fill(edge,a*.86)
 }
 const span=min(w*.246,H*.61),l=min(span*.053,R*.035);
 for(let side=0;side<2;side++){
  c.save();if(side){c.translate(w,0);c.scale(-1,1)}
  // Riparian silhouette with a fringe of fireflies and reeds.
  const bank=span*.77;
  glow(0,H*.67,span*1.3,H*.73,'#01051c',.69);
  for(let i=0;i<84;i++){
   const u=rnd(),x=bank*u,y=H+R*.075*(1-u)+rnd()*l;
   const size=l*(.6+rnd()*5.4)*(1-u*.9);
   petal(x,y,noise()*.7*size,-size,size*.125,'#01091b',i%4?'#0c283e':'#155772',.93);
   if(i%3===0){
    const fx=x+rnd()*l,fy=y-size-rnd()**2*R*.11;
    glow(fx,fy,8,8,i%2?'#ffb33e':'#47faff',.58);
    c.fillStyle=i%2?'#ffe7b1':'#a9ffff';c.globalAlpha=.89;c.fillRect(fx-1,fy-1,2,1.72);
   }
  }
  // Three tiers of wisteria, with shadowed sprays behind the near blossoms.
  for(let k=0;k<3;k++){
   const reach=span*(1.09-k*.132),depth=k===0?.47:k===1?.79:.99;
   const wood=k===0?'#161938':'#070c20';
   const start=.14+noise()*.046;
   const branch=u=>H*(start+.071*sin(u*3.92+.51*k)-.227*u*u);
   c.beginPath();c.moveTo(-5,branch(0));
   for(let i=1;i<=36;i++)c.lineTo(i/36*reach,branch(i/36));
   line(wood,l*(1.06+.41*k),depth);line('#383363',.92,depth*.53);
   for(let i=0;i<14;i++){
    const u=(i+.75*rnd())/14,x=reach*u,y=branch(u);
    const dy=(.18+rnd()**2*.34)*H*(1-.76*u)*(.8+.14*k);
    const swing=l*noise()*1.49,lean=l*(.16+rnd()*.44);
    const bend=t=>x+swing*t+lean*sin(t*5.31+x);
    c.beginPath();c.moveTo(x,y);
    for(let j=1;j<=16;j++)c.lineTo(bend(j/16),y+dy*j/16);
    line(i%5===0?'#edbb69':'#5a81ad',k===2?.96:.69,.46*depth);
    const n=9+floor(rnd()*9);
    for(let j=0;j<n;j++){
     const t=(j+.33)/n,rx=bend(t),ry=y+t*dy;
     const v=(1-t*.71)*l*(.8+rnd()*.79)*(.78+.14*k);
     const tint=pow(t,1.65),b=rnd()*.32+tint*.49;
     const blue=b<.24?'#21285b':b<.42?'#4540a0':'#7868d6';
     const light=b<.24?'#373978':b<.42?'#656dd7':b<.61?'#a58cfc':'#ffe3fc';
     for(const sign of [-1,1]){
      const len=v*(.74+.58*rnd());
      petal(rx,ry,sign*len*(1.08-t*.36),len*(1.06+t*.32),.59*v,
       blue,light,depth*(.62+.35*rnd()))
     }
     if(t>.57&&rnd()<.28)glow(rx,ry,1.33*v,1.73*v,'#9674ff',.46*depth);
     if(k===2&&j<3)petal(rx,ry,l*(1.26+rnd()),l*1.08,l*.75,'#091733','#193876',.94)
    }
    if(k===2&&i%4===1){
     // Fine gold chains end in faceted seeds.
     const tx=bend(1),ty=y+dy,drop=l*(1.8+2.28*rnd());
     c.beginPath();c.moveTo(tx,ty);c.lineTo(tx,ty+drop);
     line('#ffd887',.8,.73);
     for(let j=0;j<3;j++){
      const a=l*(.058+j*.028);
      c.beginPath();c.arc(tx,ty+drop*(.24+j*.26),a,0,2*PI);fill('#ffe29d',.74)
     }
     const cy=ty+drop+l*.69;
     glow(tx,cy,1.89*l,2.62*l,'#ffac38',.39);
     c.beginPath();c.moveTo(tx,cy-l*.78);c.lineTo(tx+l*.29,cy);
     c.lineTo(tx,cy+l*.78);c.lineTo(tx-l*.29,cy);c.closePath();
     fill('#c4792c',.54);line('#fff1bb',1,.86);
     jewel(tx,cy,l*.19,true,.99)
    }
   }
  }
  c.restore()
 }
 c.globalAlpha=1;
 wash(0,H*.42,[[0,'#020515ff'],[.21,'#04061cef'],[.57,'#06072266'],[1,'#03081700']]);
 wash(H,h,[[0,'#02061200'],[.49,'#02061348'],[.77,'#030616ca'],[1,'#020410']]);
 if(!renderer){
  // The line rendering has no opaque trunk. Keep the sky behind it in shadow.
  c.globalCompositeOperation='source-over';
  glow(cx,H*.71,R*.8,H*.65,'#030a26',.91);
  glow(cx,H*.78,R*.42,H*.44,'#071028',.9)
 }
 c.restore()
}

// The strings ring in D major pentatonic. Render each note once and share
// its stereo samples between Web Audio playback and the offline WAV writer.
function createHarpVoice(){
 const rate=32000,frames=rate*4;
 const pitches=[62,64,66,69,71,74,76].map(m=>440*2**((m-69)/12));
 const voices=[],buffers=[],activeNotes=new Set();
 let context,input;
 const valid=i=>Number.isInteger(i)&&i>=0&&i<pitches.length;

 function render(i){
  if(voices[i])return voices[i];
  const f=pitches[i],dry=new Float32Array(frames);
  // Damped sinusoidal resonators. Closely spaced frequencies give the
  // glass a slow shimmer. The upper modes fade before the string body.
  function mode(ratio,level,decay,attack,phase){
   const omega=2*Math.PI*f*ratio/rate;
   const loss=Math.exp(-1/(decay*rate)),rise=Math.exp(-1/(attack*rate));
   const dx=loss*Math.cos(omega),dy=loss*Math.sin(omega);
   let x=level*Math.cos(phase),y=level*Math.sin(phase),fade=1;
   const stop=Math.min(frames,Math.ceil(rate*decay*10));
   for(let k=0;k<stop;k++){
    dry[k]+=y*(1-fade);
    const next=x*dx-y*dy;
    y=y*dx+x*dy;x=next;fade=fade>.000001?fade*rise:0;
   }
  }
  mode(.5,.030,.44,.009,.7);
  mode(1,.179,.69,.0034,0);
  mode(1.0027,.035,.84,.013,.45);
  mode(1.999,.052,.42,.003,.33);
  mode(2.005,.021,.61,.012,1.37);
  mode(3.006,.034,.21,.0024,.76);
  mode(4.018,.017,.15,.002,.21);
  mode(5.04,.008,.084,.0018,.4);
  mode(2.72,.009,.115,.0018,.9);
  mode(6.78,.004,.055,.002,1.7);
  // A short, band-limited brush of noise at the point of contact.
  let seed=12345+i*37,lp=0,low=0;
  for(let k=0;k<rate*.16;k++){
   seed=Math.imul(1664525,seed)+1013904223|0;
   lp+=.43*(seed/2147483648-lp);low+=.055*(lp-low);
   dry[k]+=.014*(lp-low)*Math.min(1,k/60)*Math.exp(-k/(rate*.024));
  }
  // Four incommensurate delay lines with a lossless reflection matrix.
  // Low-pass feedback lets the high overtones die away first.
  const a=new Float32Array(1091),b=new Float32Array(1303);
  const c=new Float32Array(1567),d=new Float32Array(1823);
  const left=new Float32Array(frames),right=new Float32Array(frames);
  const pan=(1+(i-3)*.095)*Math.PI*.25;
  const l=Math.SQRT2*Math.cos(pan),r=Math.SQRT2*Math.sin(pan);
  let u=0,v=0,w=0,z=0;
  for(let k=0;k<frames;k++){
   const ai=k%a.length,bi=k%b.length,ci=k%c.length,di=k%d.length;
   u+=.66*(a[ai]-u);v+=.66*(b[bi]-v);
   w+=.66*(c[ci]-w);z+=.66*(d[di]-z);
   const sum=.5*(u+v+w+z),feed=dry[k]*.108;
   a[ai]=feed+.885*(sum-u);b[bi]=feed+.864*(sum-v);
   c[ci]=-feed+.844*(sum-w);d[di]=feed+.816*(sum-z);
   const tail=Math.min(1,(frames-1-k)/(rate*.15));
   left[k]=(dry[k]*l+u-.57*w+.34*z)*tail;
   right[k]=(dry[k]*r+v+.57*w-.34*u)*tail;
  }
  return voices[i]=[left,right];
 }

 // Leave the natural attack intact and soften only dense overlaps. Scale
 // before the WaveShaper to keep even a full chord inside its input range.
 const ceiling=x=>Math.abs(x)<.4?x:Math.sign(x)*(.4+.48*Math.tanh((Math.abs(x)-.4)/.48));
 const headroom=8;
 function unlock(){
  try{
   if(!context||context.state==='closed'){
    const Audio=window.AudioContext||window.webkitAudioContext;
    if(!Audio)return false;
    const ctx=new Audio({latencyHint:'interactive'}),gain=ctx.createGain(),shaper=ctx.createWaveShaper();
    gain.gain.value=1/headroom;
    shaper.curve=Float32Array.from({length:16385},(_,k)=>ceiling(headroom*(k/8192-1)));
    gain.connect(shaper).connect(ctx.destination);
    input=gain;context=ctx;buffers.length=0;
   }
   if(context.state!=='running')context.resume().catch(()=>{});
   return true;
  }catch{return false}
 }
 function prepare(i){
  if(!buffers[i]){
   const samples=render(i),buffer=context.createBuffer(2,frames,rate);
   buffer.getChannelData(0).set(samples[0]);buffer.getChannelData(1).set(samples[1]);
   buffers[i]=buffer;
  }
 }
 function play(events){
  // Render cold samples first, then use one audio clock origin for all strings.
  for(const {i} of events)prepare(i);
  const start=context.currentTime+.04;
  for(const {i,at} of events)note(i,at,start)
 }
 function note(i,delay=0,origin){
  if(!context||context.state==='closed'||!valid(i))return;
  prepare(i);
  const at=(origin??context.currentTime)+Math.max(0,delay);
  const source=context.createBufferSource(),gain=context.createGain();
  source.buffer=buffers[i];source.connect(gain).connect(input);
  const voice={source,gain,at};
  source.onended=()=>{activeNotes.delete(voice);source.disconnect();gain.disconnect()};
  source.start(at);activeNotes.add(voice);
 }
 function silence(){
  if(!context||context.state==='closed')return;
  const now=context.currentTime;
  for(const {source,gain,at} of activeNotes){
   if(at>now){source.stop(now);continue}
   gain.gain.setValueAtTime(1,now);
   gain.gain.linearRampToValueAtTime(0,now+.036);
   source.stop(now+.038);
  }
  activeNotes.clear();
 }

 function wav(events){
  const notes=events.filter(e=>valid(e.i)&&Number.isFinite(e.at)&&e.at>=0)
   .map(({i,at})=>({i,start:Math.round(at*rate)}));
  const count=notes.reduce((n,e)=>Math.max(n,e.start+frames),0);
  const mix=new Float32Array(count*2);
  for(const {i,start} of notes){
   const [l,r]=render(i);
   for(let k=0,q=start*2;k<frames;k++,q+=2){
    mix[q]+=l[k];mix[q+1]+=r[k];
   }
  }
  const data=new ArrayBuffer(44+mix.length*2),view=new DataView(data);
  function text(offset,s){for(let k=0;k<s.length;k++)view.setUint8(offset+k,s.charCodeAt(k))}
  const u16=(k,x)=>view.setUint16(k,x,true),u32=(k,x)=>view.setUint32(k,x,true);
  text(0,'RIFF');u32(4,data.byteLength-8);text(8,'WAVEfmt ');u32(16,16);
  u16(20,1);u16(22,2);u32(24,rate);u32(28,rate*4);u16(32,4);u16(34,16);
  text(36,'data');u32(40,data.byteLength-44);
  for(let k=0;k<mix.length;k++)view.setInt16(44+2*k,Math.round(32767*ceiling(mix[k])),true);
  return new Blob([data],{type:'audio/wav'});
 }
 return {unlock,note,play,silence,wav};
}

const colors=['#78d5ff','#7dffe3','#c5a0ff','#ffda84','#ffa4c3','#9baaff','#73fffb'];
const depths=['#236de6','#009f92','#8040de','#e27226','#d42e83','#4540bd','#00a3bc'];
function aura(b,x,y,r,color,value){
 const g=b.createRadialGradient(x,y,0,x,y,r);
 g.addColorStop(0,color);g.addColorStop(.25,color+'77');g.addColorStop(1,color+'00');
 b.save();b.globalAlpha*=value;b.fillStyle=g;b.fillRect(x-r,y-r,2*r,2*r);b.restore()
}
function spark(b,x,y,r,col){
 b.fillStyle=col;b.beginPath();b.moveTo(x,y-1.6*r);
 b.quadraticCurveTo(x+.1*r,y-.06*r,x+r,y);b.quadraticCurveTo(x+.07*r,y+.09*r,x,y+1.6*r);
 b.quadraticCurveTo(x-.08*r,y+.08*r,x-r,y);b.quadraticCurveTo(x-.08*r,y-.11*r,x,y-1.6*r);b.fill()
}
// Baked translucent membranes. The glow, strings and reflections are live.
function lily(i){
 const tile=document.createElement('canvas');tile.width=512;tile.height=324;
 const b=tile.getContext('2d'),hue=colors[i],shade=depths[i];
 b.translate(256,228);b.scale(2.7,2.7);
 function leaf(x,y,w,dark){
  const len=Math.hypot(x,y),a=Math.atan2(x,-y);
  b.save();b.rotate(a);
  const g=b.createLinearGradient(-w,-len*.3,w,-len*.77);
  const face=new Path2D();
  face.moveTo(0,2);face.bezierCurveTo(-.74*w,-len*.14,-w,-len*.47,0,-len);
  face.bezierCurveTo(.63*w,-len*.53,.97*w,-len*.34,0,2);
  for(const [t,col] of [[0,shade],[.25,shade+'bb'],[.48,hue+'dc'],[.51,hue+'72'],[.61,shade+'b8'],[.95,hue]])g.addColorStop(t,col);
  b.fillStyle=g;b.fill(face);
  b.lineWidth=1.64;b.strokeStyle=dark?hue:'#eeffff';b.stroke(face);
  b.clip(face);b.strokeStyle='#f6feff77';b.lineWidth=.68;
  for(let n=-4;n<=4;n++){
   b.beginPath();b.moveTo(0,1);b.quadraticCurveTo(n*w*.22,-len*.54,0,-len);b.stroke();
  }
  b.restore()
 }
 for(let j=0;j<3;j++){
  const n=[7,6,5][j];
  for(let k=0;k<n;k++){
   const f=k/(n-1)*2-1,a=f*(1.49+j*.115),r=72-12*j;
   leaf(r*sin(a),-r*cos(a)*.93+(j===1?4:0),20-j,j===0)
  }
 }
 b.globalCompositeOperation='lighter';
 aura(b,0,-15,45,hue,.88);aura(b,0,-4,23,'#fff7cc',1);
 for(let j=0;j<19;j++){
  const x=(j-9)*2.28,y=-20-18*Math.pow(sin(j*7.23),2);
  b.strokeStyle='#fff2acb0';b.lineWidth=.94;b.beginPath();b.moveTo(0,1);b.quadraticCurveTo(x*.3,-18,x,y);b.stroke();
  b.fillStyle='#fff8c6';b.beginPath();b.arc(x,y,j%2?1.7:1.12,0,tau);b.fill()
 }
 spark(b,0,-17,9,'#fffdee');
 return tile
}
function harpCurve(i,r,t,flex){
 const a=keys[i],u=1-t,k=i-3;
 const x0=a.x,y0=a.y-a.r*.36,x1=x0-k*a.r*.09+flex,y1=y0-H*.235;
 const x2=r.x+k*a.r*.76-flex*.6,y2=r.y+H*.135;
 return [x0*u*u*u+3*t*u*(x1*u+x2*t)+r.x*t*t*t,y0*u*u*u+3*t*u*(y1*u+y2*t)+r.y*t*t*t]
}
function shimmer(i,r,t,age,pressed){
 const a=keys[i],col=colors[i],k=i-3;
 const v=age<0||age>2.4?0:Math.exp(-age*2.27);
 const force=pressed?.59:0;
 const bend=a.r*(.08*sin(1.6*t+i)+v*.57*sin(age*26));
 const gain=clamp(v+force),size=a.r*(1+.16*gain),bottom=a.y;
 const b=trails;
 b.save();
 const [X,Y]=harpCurve(i,r,0,0);
 const ramp=b.createLinearGradient(X,Y,r.x,r.y);
 ramp.addColorStop(0,col);ramp.addColorStop(.55,'#ffdeab');ramp.addColorStop(.95,col);
 b.globalCompositeOperation='lighter';
 for(let j=-1;j<=1;j++){
  const f=bend+j*a.r*(.145+v*.18);
  b.beginPath();b.moveTo(X,Y);
  b.bezierCurveTo(X-k*a.r*.09+f,Y-H*.235,r.x+k*a.r*.76-f*.6,r.y+H*.135,r.x,r.y);
  b.globalAlpha=j===0?.63+.28*gain:.23+.37*gain;
  b.lineWidth=j===0?1.05+1.1*gain:.76;b.strokeStyle=ramp;b.stroke()
 }
 for(let j=0;j<14;j++){
  const p=(t*.075+i*.05+j*.07547)%1,[x,y]=harpCurve(i,r,p,bend);
  b.globalAlpha=.22+.72*sin(17*j+i+t*2)**2;
  if(j%4===0){aura(b,x,y,7,col,.53);spark(b,x,y,2.5+gain,col)}
  else{b.fillStyle='#fff5b2';b.fillRect(x,y,1.34,1.6)}
 }
 const orb=clamp(a.r*.125,4.1,11);
 b.globalAlpha=1;aura(b,r.x,r.y,orb*(3.7+2*gain),col,.67+.3*gain);
 b.globalCompositeOperation='source-over';
 b.strokeStyle='#ffedb0df';b.lineWidth=1.18;
 b.fillStyle='#061028ec';b.beginPath();b.arc(r.x,r.y,orb+1,0,tau);b.fill();b.stroke();
 spark(b,r.x,r.y,orb*.68,col);
 b.globalCompositeOperation='lighter';
 if(age>=0&&age<.76){
  const f=age/.76;
  for(let j=12;j>=0;j--){
   const v=f-j*.016;if(v<0)continue;
   const [x,y]=harpCurve(i,r,1-(1-v)**1.4,bend);
   const s=(1-j/13);
   aura(b,x,y,22*s,col,.39);spark(b,x,y,s*6,'#fff9d1')
  }
 }
 if(age>.48&&age<2.25){
  const d=(age-.48)/1.77;
  const petal=clamp(unit*.8,15,110);
  for(let j=0;j<97;j++){
   const theta=tau*j/97,taper=(.23+.77*Math.pow(Math.abs(sin(theta*3.5)),.63))*(.84+.16*cos(17*j));
   const radius=petal*taper*(1-(1-d)**4);
   const u=theta+.15*d;
   const x=r.x+cos(u)*radius,y=r.y+sin(u)*radius+petal*.5*(d**2-.23);
   b.globalAlpha=.93*pow(1-d,1.5);
   if(j%7===0)spark(b,x,y,3.4,col);
   else{
    b.strokeStyle=j%3?col:'#ffdf8a';b.lineWidth=1.2;b.beginPath();b.moveTo(x,y);
    b.lineTo(x-cos(u)*radius*.21,y-sin(u)*radius*.21);b.stroke()
   }
  }
 }
 b.globalAlpha=1;
 const ox=a.x,oy=bottom+size*.08;
 aura(b,ox,oy,size*1.19,col,.37+gain*.38);
 for(let j=0;j<5;j++){
  const u=(t*.4+j*.2+i*.08)%1;
  b.globalAlpha=(1-u)*.73;b.lineWidth=.74;b.strokeStyle=j===1?'#ffdf98':col;
  b.beginPath();b.ellipse(ox,oy+2,size*(.58+u*.91),size*(.07+u*.19),0,0,tau);b.stroke();
 }
 b.globalAlpha=.16+.12*gain;
 for(let j=0;j<12;j++){
  const dx=cos(t*2.26+j*14.7)*size*.065*j/12;
  b.drawImage(a.flower,0,Math.max(0,224-j*17),512,17,ox-size+dx,oy+j*size*.046,size*2,size*.049);
 }
 b.globalAlpha=1;b.globalCompositeOperation='source-over';
 b.drawImage(a.flower,ox-size,bottom-size*.89+size*.032*cos(t*2+i),2*size,size*1.2656);
 b.globalCompositeOperation='lighter';
 for(let j=0;j<13;j++){
  const v=(t*(.27+.04*(j%4))+j*.32454+i*.24)%1;
  const x=ox+size*.7*sin(j*11.35+v*.73+i),y=bottom-size*(v+.03);
  b.globalAlpha=clamp((1-v)*(.63+gain));spark(b,x,y,1.58+gain*2.2,col)
 }
 b.restore();
}
function river(c,w,h,amount,line){
 c.save();
 const featured=trailHover&&!freeze(),count=song.length||7;
 const t=time*(featured?.045:.015),bright=featured?1:.52;
 for(let j=0;j<count;j++){
  const i=song.length?song[j].i:j;
  const u=(t+(j+.5)/count)%1;
  const x=w*u*.72,y=line(u,.8-i*.26);
  const s=clamp(w*.00076,.8,1.64);
  c.globalAlpha=amount*bright*(.49+.51*pow(cos(time+i+j),2));
  aura(c,x,y,13*s,colors[i],.8);
  c.fillStyle=colors[i];c.beginPath();c.ellipse(x,y,s*4,s*2.5,-.48,0,tau);c.fill();
  c.strokeStyle=colors[i];c.lineWidth=1;
  c.beginPath();c.moveTo(x+3*s,y);c.lineTo(x+3*s,y-12*s);c.quadraticCurveTo(x+9*s,y-7*s,x+7*s,y-4*s);c.stroke();
 }
 c.restore();
}

const panel=$('#harp'),surface=$('#strings'),trigger=$('#play-tree'),back=$('#glade');
const strings=$('#resonance'),trails=strings.getContext('2d'),strip=$('#score'),plot=strip.getContext('2d');
const player=$('#harp-replay'),undo=$('#harp-undo'),erase=$('#harp-clear'),save=$('#harp-save'),mute=$('#harp-sound');
const description=$('#harp-visit'),hint=$('#harp-hint'),caption=$('.harp-caption');
const voice=createHarpVoice(),song=[],fingers=new Map(),hits=new Float64Array(7).fill(-10000);
const names=['D4','E4','F♯4','A4','B4','D5','E5'],limit=24;
// The first phrase climbs the tree, the second resolves on an open fifth and octave.
const demo=[
 [1,0],[3,.23],[4,.48],[6,.73],[5,1.28],[4,1.56],[2,1.97],
 [3,2.54],[5,2.79],[7,3.04],[6,3.54],[4,3.81],[5,4.28],
 [3,4.59],[2,5.05],[4,5.27],[1,5.91],[4,6.03],[6,6.18]
].map(([key,at])=>({i:key-1,at}));
let demoShown=false;
const score=()=>demoShown?demo:song;
let W,H,dpi,base,scale,stretch=1,scoreW,scoreH,needsSize=true,previous=-1,tone=-1,playAt=0,cursor=0,trailHover=false;
let sounding=true,resumeSound=false,openVisit=false,focused=-1,mouse=-1,lastNote=0,reminder=0,changes=true;
let remembered=null;
// The harp uses a fixed camera bearing, so its strings stay in the same order.
const order=anchor.map((v,k)=>k).sort((i,j)=>anchor[i].x-anchor[j].x);
const keys=order.map((k,i)=>{
 const button=document.createElement('button');
 button.type='button';button.className='harp-key';
 button.setAttribute('aria-label','Play '+names[i]+', '+titles[k]+' branch, key '+(i+1));
 button.setAttribute('aria-keyshortcuts',String(i+1));
 button.style.setProperty('--tone',colors[i]);
 button.innerHTML='<span class="lotus" aria-hidden="true"></span><span class="key-line"><span class="key-index">'+(i+1)+'</span><span class="key-name">'+titles[k]+'</span></span>';
 surface.appendChild(button);
 button.onclick=e=>{if(!e.detail)strike(i)};
 button.onfocus=()=>{focused=i;request()};button.onblur=()=>{focused=-1;request()};
 return {i,k,button,x:0,y:0,r:0,flower:null}
});
function initBuffer(node,width,height,max){
 const ratio=Math.min(dpi,max);
 node.width=Math.max(1,Math.round(width*ratio));node.height=Math.max(1,Math.round(height*ratio));
 node.getContext('2d').setTransform(node.width/width,0,0,node.height/height,0,0)
}
function layout(){
 W=panel.clientWidth;H=panel.clientHeight;
 if(!W||!H)return;
 dpi=Math.min(devicePixelRatio||1,embedded?1.25:2,Math.sqrt(3000000/(W*H)));
 const top=$('.harp-head').getBoundingClientRect().bottom;
 const low=$('.score-controls').getBoundingClientRect().top;
 const span=Math.min(W*(W<815?.985:.901),Math.max(696,H*1.43),1680),step=span/7;
 const size=Math.min(step*.53,H*.091);
 const label=keys[0].button.lastChild.getBoundingClientRect().height;
 const baseline=low-label-Math.max(15,H*.021)-size*.22;
 const rise=Math.min((low-top)*.089,H*.068,W*.095);
 for(const k of keys){
  const i=k.i;
  k.x=W*.5+step*(i-3);
  k.y=baseline-rise*pow((i-3)/3,2);k.r=size;
  if(!k.flower)k.flower=lily(i);
  k.button.style.left=(k.x-step*.489)+'px';k.button.style.width=(step*.978)+'px';
  k.button.style.top=(k.y-size*.9)+'px';
  k.button.firstChild.style.height=(size*1.07)+'px'
 }
 base=baseline-rise*.96;
 const ceiling=top+(W<=510&&H>470?56:0);
 const room=Math.max(78,base-ceiling);
 scale=Math.min(W/9.65,room/7.68);stretch=clamp(room/7.68/scale,1,1.38);
 if(stretch>=1.38)base-=(room-7.68*scale*stretch)*.4;
 const rect=strip.getBoundingClientRect();scoreW=Math.max(1,rect.width);scoreH=Math.max(1,rect.height);
 initBuffer(back,W,H,1.32);initBuffer(strings,W,H,2);initBuffer(strip,scoreW,scoreH,2);
 paintGlade(back.getContext('2d'),W,H,base);
 needsSize=false;changes=true
}
function resizeHarp(){if(panel.open){needsSize=dirty=true;request()}}
const observer=new ResizeObserver(resizeHarp);
observer.observe(panel);observer.observe(strip);observer.observe($('.score-controls'));
window.addEventListener('resize',resizeHarp);
function remark(text){
 clearTimeout(reminder);caption.textContent=text;
 reminder=setTimeout(()=>caption.textContent='',2300);
}
function control(){
 const notes=score(),empty=!notes.length;
 undo.disabled=!song.length&&!remembered;erase.disabled=save.disabled=empty;
 player.querySelector('use').setAttribute('href',playAt?'#harp-stop':'#play');
 player.lastElementChild.textContent=playAt?'Stop':song.length?'Replay':'Play demo';
 player.title=playAt?'Stop playback':song.length?'Replay melody':'Play demo';
 player.setAttribute('aria-label',player.title);
 undo.title=remembered?'Restore melody':'Undo last note';undo.setAttribute('aria-label',undo.title);
 $('#score-length').textContent=demoShown?'Demo':song.length+' / '+limit;
 strip.setAttribute('aria-label',empty?'Empty melody':(demoShown?'Demo. ':'')+notes.length+' notes. '+notes.map(n=>names[n.i]).join(', '));
 hint.hidden=tone>=0;description.hidden=tone<0;
 if(tone>=0){
  const k=keys[tone].k;
  description.firstChild.textContent=titles[k]+' · '+previewsShort[k];
  description.setAttribute('aria-label','Open '+titles[k]+' section. '+previewsShort[k]);
 }
 changes=true;request()
}
function reveal(i){
 tone=i;hits[i]=performance.now();boost=.84;litAt=time;control()
}
function stop(){
 if(playAt)voice.silence();
 cursor=0;playAt=0;control()
}
function ready(){
 if(!sounding)return false;
 if(!voice.unlock()){remark('Audio unavailable. You can still save a WAV.');return false}
 return true
}
function strike(i){
 if(!panel.open||!keys[i])return;
 if(playAt)stop();
 if(demoShown){demoShown=false;hits.fill(-10000);voice.silence()}
 const now=performance.now();
 if(ready())voice.note(i);
 const at=song.length?song[song.length-1].at+clamp((now-lastNote)/1000,.034,1.65):0;
 lastNote=now;remembered=null;
 song.push({i,at});
 if(song.length===limit)remark('The harp keeps your latest 24 notes.');
 if(song.length>limit){
  song.shift();
  const start=song[0].at;for(const event of song)event.at-=start;
 }
 reveal(i)
}
function resetLights(){
 demoShown=false;
 hits.fill(-10000);tone=song.length?song[song.length-1].i:-1;
 if(tone>=0)hits[tone]=performance.now();
 control()
}
undo.onclick=()=>{
 stop();voice.silence();
 if(remembered){song.push(...remembered);remembered=null}
 else song.pop();
 lastNote=performance.now();resetLights();
};
erase.onclick=()=>{
 stop();voice.silence();if(song.length)remembered=song.splice(0);resetLights()
};
player.onclick=()=>{
 if(playAt){stop();return}
 demoShown=!song.length;
 voice.silence();hits.fill(-10000);cursor=0;
 if(ready())voice.play(score());
 playAt=performance.now()+40;
 control()
};
save.onclick=()=>{
 if(!score().length)return;
 const a=document.createElement('a'),url=URL.createObjectURL(voice.wav(score()));
 a.href=url;a.download='Veera-Varma-Echo.wav';panel.append(a);a.click();a.remove();
 setTimeout(()=>URL.revokeObjectURL(url),45000)
};
mute.onclick=()=>{
 sounding=!sounding;
 mute.setAttribute('aria-pressed',String(sounding));mute.title=sounding?'Mute instrument':'Unmute instrument';
 mute.lastElementChild.textContent=sounding?'Sound on':'Sound off';
 if(!sounding)voice.silence();
 else if(ready()&&playAt){
  const t=(performance.now()-playAt)*.001;
  for(const {i,at} of score())if(at>=t)voice.note(i,at-t)
 }
};
function pick(e){
 const b=e.target.closest?.('.harp-key');
 if(b&&e.type==='pointerdown')return keys.findIndex(k=>k.button===b);
 const x=e.clientX,y=e.clientY;
 let near=-1,distance=Infinity;
 for(const a of keys){
  const anchor=positions[a.k],d=(anchor.x-x)**2+(anchor.y-y)**2;
  if(d<distance){near=a.i;distance=d}
 }
 if(distance<Math.min(37,W*.073)**2)return near;
 if(y<base-.13*H&&y>H*.1){
  let nearest=Infinity,n=-1;
  for(const a of keys){
   const end=positions[a.k];
   if(y<end.y-28)continue;
   for(let j=0;j<=12;j++){
    const q=harpCurve(a.i,end,j/12,0),d=(x-q[0])**2+(y-q[1])**2;
    if(d<nearest){n=a.i;nearest=d}
   }
  }
  if(nearest<(44*dpi)**2)return n;
 }
 return clamp(Math.round((x-W*.5)/(keys[1].x-keys[0].x))+3,0,6)
}
surface.onpointerdown=e=>{
 if(e.button!==0||!panel.open)return;
 e.preventDefault();surface.setPointerCapture(e.pointerId);
 const i=pick(e);fingers.set(e.pointerId,i);strike(i)
};
surface.onpointermove=e=>{
 const start=fingers.get(e.pointerId);
 if(start===undefined){
  if(e.pointerType==='mouse'&&e.clientY>base-H*.12){mouse=pick(e);request()}
  else if(mouse>=0){mouse=-1;request()}
  return
 }
 const i=pick(e);if(start===i)return;
 const sign=Math.sign(i-start);
 for(let n=start+sign;n!==i+sign;n+=sign)strike(n);
 fingers.set(e.pointerId,i)
};
surface.onpointerup=surface.onpointercancel=surface.onlostpointercapture=e=>fingers.delete(e.pointerId);
surface.onpointerleave=()=>{mouse=-1;request()};
panel.onkeydown=e=>{
 if(e.altKey||e.metaKey||e.ctrlKey)return;
 if(/^[1-7]$/.test(e.key)){e.preventDefault();if(!e.repeat)strike(Number(e.key)-1)}
 else if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
  e.preventDefault();const step=e.key==='ArrowLeft'?-1:1;
  keys[focused<0?3:(focused+7+step)%7].button.focus()
 }
};
function drawScore(now){
 const notes=score(),b=plot,n=notes.length;
 b.clearRect(0,0,scoreW,scoreH);
 const start=6,gap=(scoreW-start*2)/23;
 const x=i=>start+gap*i,y=i=>scoreH*(.8-.1*i);
 b.strokeStyle='#cceaff27';b.lineWidth=1;
 for(const yy of [.2,.5,.8]){
  b.beginPath();b.moveTo(0,scoreH*yy);b.lineTo(scoreW,scoreH*yy);b.stroke()
 }
 for(let i=0;i<24;i++){
  b.fillStyle='#9cd1e472';b.fillRect(x(i)-.6,scoreH*.5-1,1.2,2);
 }
 if(n){
  for(let i=0;i<n;i++){
   const k=notes[i].i,col=colors[k],gx=x(i),gy=y(k);
   b.globalAlpha=playAt&&i>=cursor?.48:1;
   if(i>0){
    const py=y(notes[i-1].i);b.beginPath();b.moveTo(x(i-1),py);
    b.bezierCurveTo(gx-gap*.47,py,gx-gap*.51,gy,gx,gy);
    b.lineWidth=1.22;b.strokeStyle=col+'b4';b.stroke()
   }
   const active=playAt&&i===cursor-1,r=clamp(gap*.26,1.2,3.75);
   aura(b,gx,gy,active?19:10,col,active?.97:.46);
   b.fillStyle=active?'#fff':col;b.beginPath();b.arc(gx,gy,r+(active?1.44:0),0,tau);b.fill()
  }
  b.globalAlpha=1
 }
 changes=false
}
function tick(ms,paused){
 if(needsSize)layout();
 const sec=(ms-playAt)/1000;
 if(playAt){
  const notes=score();
  while(cursor<notes.length&&sec>=notes[cursor].at)reveal(notes[cursor++].i);
  if(cursor===notes.length&&sec>notes[cursor-1].at+1.68){playAt=0;cursor=0;control()}
 }
 const choice=focused>=0?focused:mouse;
 if(choice!==previous){previous=choice;changes=true}
}
function draw(ms,paused){
 if(changes)drawScore(ms);
 trails.clearRect(0,0,W,H);
 for(const a of keys){
  const age=paused?(a.i===tone?0:9):Math.max(0,(ms-hits[a.i])/1000);
  a.button.classList.toggle('sounding',age<1.24||a.i===previous);
  shimmer(a.i,positions[a.k],paused?0:time,paused?9:age,a.i===previous||paused&&a.i===tone)
 }
}
trigger.onpointerenter=trigger.onfocus=()=>{trailHover=true;request()};
trigger.onpointerleave=trigger.onblur=()=>{trailHover=false;request()};
trigger.onclick=()=>{
 if(panel.open||inLab||flight.open)return;
 skipOpening=true;entry=1;enterClock=0;startFlow=-1;stillFlow=false;drawFlow(-1);
 endCall();hover=navPreview=-1;velocity=0;boost=0;
 root.classList.remove('unveil');water.update(performance.now(),true);
 resumeSound=$('#sound').getAttribute('aria-pressed')==='true';
 if(resumeSound)$('#sound').click();
 openVisit=true;view.inert=true;
 $('#harp-display').append(view);
 panel.showModal();
 needsSize=dirty=true;last=0;previous=focused=mouse=-1;
 layout();control();
 if(raf)cancelAnimationFrame(raf);
 frame(performance.now())
};
function restore(){
 if(panel.open||!openVisit)return;
 openVisit=false;stop();voice.silence();fingers.clear();caption.textContent='';
 if(demoShown)resetLights();
 if(resumeSound&&$('#sound').getAttribute('aria-pressed')!=='true')$('#sound').click();
 resumeSound=false;view.inert=false;$('#forest').append(view);
 lastWidth=lastHeight=last=0;dirty=true;measure();request()
}
function leave(){panel.close();restore()}
panel.onclose=restore;$('#harp-close').onclick=leave;
panel.oncancel=e=>{e.preventDefault();leave()};
description.onclick=()=>{
 if(tone<0)return;
 const id=ids[keys[tone].k],target=document.getElementById(id);
 leave();location.hash=id;target.scrollIntoView({block:'start',behavior:'instant'});
 target.tabIndex=-1;target.focus({preventScroll:true});
};
document.addEventListener('visibilitychange',()=>{if(document.hidden&&panel.open){stop();voice.silence()}});
return {get open(){return panel.open},get running(){return !!playAt},get base(){return base},get scale(){return scale},
 get stretch(){return stretch},get yaw(){return 0},
 get branch(){return tone>=0&&(freeze()||performance.now()-hits[tone]<1460)?keys[tone].k:-1},tick,draw,river};



})();
const seasons=(()=>{
// The same valley in four lights. Generate and cache once per viewport and season.
// Coordinates are CSS pixels. The waterline meets the roots of the foreground tree.
function drawValley(c,w,h,horizon,season,centerX=w*.5){
 if(w<1||h<1)return;
 const {min,max,abs,sin,cos,PI,floor}=Math;
 const bound=(n,a=0,b=1)=>min(b,max(a,n));
 const H=bound(horizon,1,h),L=h-H,S=min(w*1.15,H),focus=bound(centerX,.36*w,.75*w);
 const winter=season===3;
 const P=[
  {sky:['#020616','#101032','#343370','#955583','#e3848d','#ffbb9b','#ffe4c6'],
   cloud:'#503263',thread:'#ffb097',halo:'#ffc78e',mist:'#ffc7cd',
   ridge:['#9c6989','#755484','#463d73','#2d2b55','#171a3a','#070e23'],shade:'#140f38',
   rock:'#e89298',haze:'#9582c7',water:'#422756',spark:'#ffc3a8'},
  {sky:['#020718','#06173e','#15497e','#1e87ac','#48b8bc','#8be2ce','#fff1bd'],
   cloud:'#284c7b',thread:'#bcece7',halo:'#76fdf0',mist:'#bafce0',
   ridge:['#3d97aa','#257899','#1c567d','#103e5b','#082845','#061323'],shade:'#091531',
   rock:'#8cdfc6',haze:'#4cc1cb',water:'#0a445f',spark:'#85ffe4'},
  {sky:['#080518','#201135','#632c54','#b44b57','#ee784c','#ffb253','#ffeaa9'],
   cloud:'#732e4b',thread:'#ffa356',halo:'#ffbb57',mist:'#ffb377',
   ridge:['#b45350','#893d4a','#5f3150','#3a203e','#23162c','#0e0b1e'],shade:'#230d29',
   rock:'#ff9258',haze:'#cb615c',water:'#64253f',spark:'#ffb759'},
  {sky:['#00061c','#05173b','#143269','#295187','#3784b6','#7dcedb','#b8fcff'],
   cloud:'#272e63',thread:'#8fc9ff',halo:'#4dffdb',mist:'#a1e7ff',
   ridge:['#3a6ba0','#35528b','#203972','#122954','#121f43','#060d24'],shade:'#070e31',
   rock:'#84c4f9',haze:'#5390df',water:'#133670',spark:'#92ebff'}
 ][season];
 let seed=338245;
 function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
 const dev=()=>rand()*2-1;
 function style(color,a=1){c.fillStyle=color;c.globalAlpha=bound(a)}
 function fill(color,a){style(color,a);c.fill()}
 function stroke(color,width,a=1){
  c.strokeStyle=color;c.lineWidth=width;c.globalAlpha=bound(a);c.stroke()
 }
 function tint(y0,y1,stops){
  const grad=c.createLinearGradient(0,y0,0,y1);
  for(const [p,color] of stops)grad.addColorStop(p,color);
  return grad
 }
 function veil(y0,y1,stops,a=1){
  style(tint(y0,y1,stops),a);c.fillRect(0,y0,w,y1-y0)
 }
 function halo(x,y,rx,ry,color,alpha){
  c.save();c.translate(x,y);c.scale(rx,ry);
  const g=c.createRadialGradient(0,0,0,0,0,1);
  g.addColorStop(0,color);g.addColorStop(.34,color+'92');g.addColorStop(1,color+'00');
  style(g,alpha);c.fillRect(-1,-1,2,2);c.restore()
 }
 function lantern(x,y,r,a=1){
  halo(x,y,8*r,6*r,'#ff892e',.64*a);
  style('#ffba60',a);c.fillRect(x-r,y-r*.8,2*r,1.6*r);
  style('#fff5b1',a);c.fillRect(x-r*.56,y-r*.57,r*1.12,r*1.14)
 }
 function dot(x,y,r,col,a){
  c.beginPath();c.arc(x,y,r,0,2*PI);fill(col,a)
 }
 c.save();
 c.globalCompositeOperation='source-over';c.lineJoin='round';
 style('#010417');c.fillRect(0,0,w,h);
 veil(0,H,[0,.19,.397,.592,.728,.836,1].map((p,k)=>[p,P.sky[k]]));
 halo(focus,H*.782,w*.67,H*.515,P.halo,.35);
 halo(focus*.35,H*.73,w*.32,H*.17,P.mist,.24);
 c.globalCompositeOperation='lighter';
 for(let i=0;i<min(1260,w*H/830+186);i++){
  const x=rand()*w,y=H*(i%3?rand()*.68:.325+.17*sin(x/w*5.4)+dev()*rand()*.255);
  if(y<0)continue;
  const r=.46+1.28*rand()**6,a=(.25+.68*rand())*bound(1-y/H*1.26);
  const col=['#d7e9ff','#cad1ff','#ffe5be','#91f3ff'][i%4];
  style(col,a);c.fillRect(x,y,r,r);
  if(r>1.54&&i%4===0){
   halo(x,y,7,7,col,.49*a);
   style(col,.47*a);c.fillRect(x+.56,y-r*2,.55,5*r);c.fillRect(x-r*1.9,y+.56,r*4,.55)
  }
 }
 if(winter){
  // Narrow overlapping translucent curtains fading toward their upper ends.
  for(let k=0;k<3;k++){
   const bend=u=>H*(.22+.05*k+.09*sin(u*5.8+k*1.46)+.036*sin(u*15+k*1.6)+.011*cos(u*28+k*.87));
   const col=k===1?'#1590fa':k===2?'#42ffd1':'#70ffbc';
   const n=min(620,Math.ceil(w*.39));
   const g=tint(0,H*.56,[[0,'#4354ff00'],[.2,'#3f3cff36'],[.47,col+'82'],[.78,col],[1,col]]);
   const dx=w/n;
   for(let i=-1;i<n;i++){
    const u=i/n,Y=bend(u),X=w*u,v=(.16+.15*rand())*S;
    const dx0=(.54-u)*S*.076;
    const a=.3+.3*sin(u*6+k)+.18*sin(u*36)+.15*rand();
    if(a<=0)continue;
    c.beginPath();c.moveTo(X,Y);c.lineTo(X+dx*1.06,bend(u+1/n));
    c.lineTo(X+dx0+dx*.97,Y-v);c.lineTo(X+dx0,Y-v);
    fill(g,a*.5);
    if(i%9===0)halo(X,Y-.02*S,dx*12,.053*S,col,a*.18)
   }
  }
 }
 c.globalCompositeOperation='source-over';
 // Thin cirrus clouds with silk-like breaks along the sunlit edges.
 seed=91745;
 for(let k=0;k<22;k++){
  const X=rand()*w,Y=(.33+rand()*.465)*H;
  const R=(.07+.28*rand())*S,dy=3+rand()*S*.028,sag=dev()*.104;
  const opacity=bound((Y/H-.24)*1.63,.15,.95);
  halo(X,Y,R*1.5,dy*1.6,P.thread,.125*opacity);
  for(let j=0;j<21;j++){
   const u=dev(),x=X+u*R;
   const y=Y+(.65*u*u+u*sag*4-.6+dev()*.36)*dy;
   const r=R*(.044+rand()*.59)*(1.12-abs(u)*.62);
   const d=dy*(.014+.43*rand()**3),rise=r*(.03*u+sag);
   c.beginPath();c.moveTo(x-r,y-rise);
   c.bezierCurveTo(x-.27*r,y-.2*rise-d*1.32,x,y-d,x+r,y+rise);
   c.quadraticCurveTo(x,y+d*.56,x-r,y-rise);
   fill(j%4?P.cloud:P.thread,opacity*(.055+.17*rand()));
   if(j%3===0)stroke(P.thread,.53,opacity*.38)
  }
 }
 // Turbulence is continuous and deterministic across the mountain layers.
 const tbl=Float32Array.from({length:1024},dev);
 function noise(t){
  const i=floor(t),u=t-i;
  return (1-u)*tbl[i&1023]+u*tbl[(i+1)&1023]
 }
 function crags(t){
  return noise(t)+.48*noise(t*2.48)+.25*noise(t*5.7)+.125*noise(t*13.19)+.066*noise(t*33.7)
 }
 function pine(x,y,H,col,snow=false){
  const bend=dev()*.094;
  c.beginPath();
  for(const side of [-1,1]){
   c.moveTo(x,y);
   for(let j=7;j>0;j--){
    const u=j/8,X=x+H*(1-u)*bend,Y=y-H*(1-u);
    c.lineTo(X+side*.024*H,Y);
    c.lineTo(X+side*H*u*(.148+rand()*.175),Y-H*.037);
    c.lineTo(X+side*H*u*.054,Y-H*.157)
   }
   c.lineTo(x+H*bend,y-H);c.closePath()
  }
  fill(col);
  if(snow){
   c.beginPath();
   for(let j=1;j<=6;j++){
    const u=j/8,X=x+H*(1-u)*bend,Y=y-H*(1-u);
    c.moveTo(X,Y-.13*H);c.lineTo(X-H*u*.217,Y-.045*H);c.lineTo(X,Y-.093*H)
   }
   fill('#accfff',.46)
  }
 }
 // Pine silhouettes on top of wind-carved stone and overlapping jagged ranges.
 const N=bound(Math.ceil(w*.96),240,2024),dx=w/N,profile=new Float32Array(N+1);
 const py=x=>profile[bound(Math.round(x/dx),0,N)];
 function peak(x,at,radius,power=2){
  return max(0,1-abs((x-at)/radius)**power)
 }
 const karst=[
  [[.008,.103,.275],[.125,.038,.33],[.184,.064,.28],[.331,.054,.15],[.4,.03,.2],[.46,.045,.125],[.794,.046,.12],[.843,.026,.17],[.995,.034,.29]],
  [[.017,.11,.334],[.062,.031,.123],[.16,.058,.18],[.302,.049,.2],[.38,.024,.15],[.918,.038,.104],[.994,.065,.33]]
 ];
 function ridge(k){
  const col=P.ridge[k],Y=H-S*(.078-.013*k),distant=k<2;
  const extent=.53*min(1,S/H*.66+.56);
  const pick=rand()*129.7;
  const mask=new Path2D();
  mask.moveTo(0,H);
  for(let j=0;j<=N;j++){
   const x=j*dx,u=j/N,t=x/S,dist=abs(x-focus)/w,b=bound(dist*2.6);
   const a=.47+.53*b;
   let elev=0;
   if(distant){
    elev=(k===0?.14:.082)+.09*b+.066*sin(14*u+k*3.3)+.098*a*crags(t*5.55+pick)+.023*crags(t*15.9+pick);
    elev+=peak(u,.21+k*.09,.129,.79)*.16+peak(u,.81-k*.08,.101,.7)*.059
   }else if(k===2||k===3){
    const p=k===2;
    elev=(p?.072:.044)+b*.073+a*.037*crags(t*9+pick)+.008*crags(t*52+pick);
    for(const [x,d,v] of karst[k-2])elev+=peak(u,x,d,1.9)*v*(.54+.46*b)
   }else{
    const edge=k===4?
      peak(u,0,.253,1.72)*.26+peak(u,.251,.107,2.1)*.052+peak(u,.963,.115,1.68)*.13:
      peak(u,-.014,.155,2.12)*.151+peak(u,.997,.073,1.62)*.072;
    elev=edge+b*.029*crags(t*13+pick)+.008*crags(t*44+pick)
   }
   const y=profile[j]=Y-max(0,elev)*S;
   mask.lineTo(x,y)
  }
  mask.lineTo(w,H);mask.closePath();
  const paint=tint(H-extent*S,H,[[0,col],[k<3?.56:.68,col],[1,k<3?P.haze:col]]);
  style(paint,k===0?.78:.98);c.fill(mask);
  c.save();c.clip(mask);
  // Each ridge casts its own fractured shadows. Winter exposes snow faces.
  for(let j=0;j<N;){
   const n=1+floor(rand()*min(23,S*.029/dx)),x=j*dx,y=profile[j],rise=y-py(x+n*dx);
   const height=(H-y)*(.18+rand()*.8);
   const lit=rise*(x<focus?-1:1)>0;
   const tilt=distant?-rise*(3.5+rand()*3):dev()*.022*S;
   c.beginPath();c.moveTo(x,y-S*.06);c.lineTo(x+n*dx,y-S*.06);
   c.lineTo(x+n*dx+tilt*.39,y+height*.44);c.lineTo(x+tilt+dx*dev(),y+height);
   c.lineTo(x+tilt*.46,y+height*.42);
   fill(lit?P.rock:P.shade,(.035+rand()*.144)*(distant?1:.83));
   if(winter&&distant&&y<H-S*.143){
    c.beginPath();c.moveTo(x,y-.075*S);c.lineTo(x+n*dx,y-.075*S);
    c.lineTo(x+n*dx+tilt*.24,y+height*.08);c.lineTo(x+tilt*.41,y+height*(.435+noise(j)*.115));
    c.lineTo(x+tilt*.09,y+height*.07);
    fill(lit?'#d9faff':'#70a0df',.39+.24*noise(j*7))
   }
   j+=n
  }
  c.restore();
  if(k>=2){
   const count=min(740,w*.49),mag=.017+max(0,k-3)*.013;
   for(let i=0;i<count;i++){
    const x=w*rand(),y=py(x),height=S*mag*(.1+rand()**2)*bound(1.38*(H-y)/(.09*S));
    if(height>1.47)pine(x,y+height*.206,height,col,winter&&height>7)
   }
  }
  const m=k<3?.164:.086;
  if(k<5){
   veil(H-S*m,H,[[0,P.mist+'00'],[.74,P.mist],[1,P.haze]],k<3?.42:.19);
   for(let i=0;i<9;i++){
    const x=rand()*w,y=H-S*(.036+.12*rand())*(k<3?1:.6);
    halo(x,y,w*(.16+rand()*.16),S*(.007+.014*rand()),P.mist,k<3?.21:.115)
   }
  }
 }
 seed=85374;
 for(let k=0;k<6;k++)ridge(k);


 // A lantern-lit pavilion rises from a final bluff above a cascade.
 seed=2576;
 const X=w*.922,Y=H-.242*S,Q=min(S*.134,w*.13),ink=P.ridge[5];
 const bluff=new Path2D();
 function hill(x){
  const u=(x-X)/Q;
  return H-S*(.009+.148*peak(u,.12,1.17,1.4)+.083*peak(u,-.05,.69,3)+.011*crags(u*5.68))
 }
 const lo=X-Q*1.35,hi=min(w,X+Q*1.35);
 bluff.moveTo(lo,H);
 for(let x=lo;x<hi+1.01;x+=1)bluff.lineTo(x,hill(x));
 bluff.lineTo(hi+1,H);bluff.closePath();style(ink);c.fill(bluff);
 c.save();c.clip(bluff);
 for(let i=0;i<105;i++){
  const x=X+dev()*Q,y=hill(x),d=dev()*Q*.26,length=(H-y)*(.34+.72*rand());
  c.beginPath();c.moveTo(x,y-.016*S);c.lineTo(x+rand()*.13*Q,y);
  c.lineTo(x+d*.4,y+.6*length);c.lineTo(x+d,y+length);c.lineTo(x+d*.3,y+.44*length);
  fill(i%7?P.haze:P.rock,rand()*.149)
 }
 c.restore();
 for(let j=0;j<46;j++){
  const x=X+dev()*Q*1.18,y=hill(x);
  if(abs(x-X)>.22*Q&&y<H-13)pine(x,y+2,Q*(.042+.29*rand()**2),ink,winter)
 }
 const spill=X-.59*Q,lip=hill(spill)+.07*Q;
 c.globalCompositeOperation='lighter';
 const fall=tint(lip,H,[[0,P.mist+'33'],[.17,P.mist+'c6'],[.51,P.mist+'88'],[1,P.mist+'14']]);
 for(let i=0;i<52;i++){
  const x=spill+dev()*Q*(i%4?.04:.086),width=rand()*Q*.02,d=(.08+dev()*.062)*Q;
  c.beginPath();c.moveTo(x,lip);c.bezierCurveTo(x-.03*Q,lip,x-d*.54,H-.32*Q,x-d,H);
  stroke(fall,.4+width,.045+rand()*.165)
 }
 halo(spill-Q*.07,H-Q*.068,Q*.39,.17*Q,P.mist,.27);
 c.globalCompositeOperation='source-over';
 c.save();c.translate(X,Y);c.scale(Q/100,Q/100);
 style(ink);c.fillRect(-30,-5,60,12);
 for(let i=-3;i<=3;i++)c.fillRect(i*8.5-1.2,6,2.4,26);
 for(let i=0;i<3;i++){
  const y=-i*24,size=48-i*6,top=y-(i===2?43:32);
  style(ink);c.fillRect(-size*.58,y-23,size*1.16,25);
  const lanterns=i===2?5:7;
  for(let j=0;j<lanterns;j++){
   const x=(j-(lanterns-1)/2)*6;
   style(j%3===1?'#ffd987':'#ff8c44',.68+.18*rand());c.fillRect(x-1.9,y-16,3.8,10)
  }
  style(ink);c.fillRect(-size*.74,y-10,1.48*size,1.1);
  c.fillRect(-size*.76,y-3,1.52*size,2.1);
  c.beginPath();c.moveTo(-size,y-26);
  c.quadraticCurveTo(-size*.74,y-17,0,top);
  c.quadraticCurveTo(size*.74,y-17,size,y-26);
  c.lineTo(size*.75,y-19);c.quadraticCurveTo(0,y-15,-size*.75,y-19);c.closePath();fill(ink);
  stroke(winter?'#afdcff':P.rock,1.3,.83);
  for(const side of [-1,1]){
   style(ink);c.fillRect(side*size*.86,y-22,.8,6);
   lantern(side*size*.86,y-15,1.65)
  }
  halo(0,y-11,40,16,'#ffaa43',.23)
 }
 style(ink);c.fillRect(-1.34,-109,2.68,22);
 dot(0,-102,3.15,ink);dot(0,-96,4.16,ink);
 lantern(0,-110,1.38,.82);c.restore();
 // Mist veils and lamp clusters at the bottom of the valley.
 halo(focus,H,w*.43,.089*S,P.haze,.52);
 for(let i=0;i<11;i++){
  const x=w*rand(),y=H-S*(.004+.027*rand());
  halo(x,y,w*(.06+.22*rand()),S*(.005+.011*rand()),P.mist,.22);
  for(let j=0;j<8;j++){
   const size=.23+rand()**2*.8;
   lantern(x+dev()*S*.047,H-rand()**2*.012*S-1,size,.37+.62*rand())
  }
 }
 if(L>0){
  // Mirror the image once. Fine cross-strokes break the surface of the lake.
  c.save();c.beginPath();c.rect(0,H,w,L);c.clip();
  c.translate(0,H*1.62);c.scale(1,-.62);c.globalAlpha=1;
  c.drawImage(c.canvas,0,0,w,h);c.restore();
  veil(H,h,[[0,P.spark+'3b'],[.048,P.water+'35'],[.39,P.water+'96'],[1,'#030619ef']]);
  halo(focus,H,w*.36,L*.83,P.halo,.23);
  for(let i=0;i<min(3480,w*2.95);i++){
   const u=rand()**1.7,x=rand()*w,y=H+u*L,l=(1+rand()**3*51)*(.55+u);
   style(i%3===0?'#050922':i%5===0?P.mist:P.spark,(.023+rand()**4*.31)*(1-.79*u));
   c.fillRect(x,y,l,.21+rand()**3*.89)
  }
  for(let i=0;i<70;i++){
   const a=rand()**1.64;
   style('#ffd076',(.09+.67*rand())*(1-a)*.57);
   c.fillRect(X+dev()*Q*(.16+.27*a),H+L*a*.96,.67+rand()**3*16,.52+.61*rand())
  }
  veil(H,h,[[0,'#02071a00'],[.72,'#04091e90'],[1,'#020615e0']])
 }
 c.restore()
}


// The same seeded drift is used at any resolution, including still captures.
// Small hand-drawn materials share one transparent atlas, prepared on first use.
function makeWeather(){
 const {PI,sin,cos,min,max,abs,floor}=Math,turn=2*PI;
 const frac=x=>x-floor(x),limit=x=>max(0,min(1,x));
 const smooth=x=>{const a=limit(x);return a*a*(3-2*a)};
 const cell=128;
 let seed=246281,atlas=null,drift=0,lift=0,swirl=0,lastTime;
 const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
 const motes=Array.from({length:144},(_,i)=>({
  x:frac(i*.61803398875+random()*.13), y:random(), phase:random()*turn,
  depth:frac(i*.75487766+.071), beat:.67+random()*.85, weight:.77+random()*.55,
  shade:random(), spin:random()<.5?1:-1
 })).sort((a,b)=>a.depth-b.depth);
 function prepare(){
  atlas=document.createElement('canvas');atlas.width=cell*4;atlas.height=cell*3;
  const b=atlas.getContext('2d');
  const start=i=>{
   b.setTransform(1,0,0,1,cell*(.5+i%4),cell*(.5+floor(i/4)));
   b.lineCap='round';b.lineJoin='round'
  };
  const wash=(...colors)=>{
   const g=b.createLinearGradient(-22,-49,17,46);
   colors.forEach((color,i)=>g.addColorStop(i/(colors.length-1),color));return g
  };
  const paint=(path,color,edge,width)=>{
   const p=new Path2D(path);
   if(color){b.fillStyle=color;b.fill(p)}
   if(edge){b.strokeStyle=edge;b.lineWidth=width;b.stroke(p)}
  };
  const stroke=(color,width)=>{b.strokeStyle=color;b.lineWidth=width;b.stroke()};
  // A notched tip, folded rim and capillaries converging into a pink heel.
  for(let i=0;i<3;i++){
   start(i);
   const shape='M-11 53C-10 27-49 9-33-35Q-22-59-4-48L4-36Q16-51 27-38C55-4 24 33-11 53Z';
   paint(shape,[wash('#fffcf2','#ffd7ed','#e36b94','#ffacc6'),wash('#fff1e2','#ffaabd','#ef598e','#9a346d'),wash('#ffffff','#fce4f4','#f6bbd9','#ec6597')][i],'#fff7eeea',2.3);
   paint('M-11 53C-9 17 28 3 15-44Q35-46 37-10Q42 17-11 53Z','#b82c6b3a');
   paint('M-11 53C-7 35-27 14-20-16Q-25 6-7 25Z','#fffbfb9c');
   for(let j=-2;j<=2;j++){
    b.beginPath();b.moveTo(-10,49);
    b.quadraticCurveTo(-5+j*3,21,4+13*j,-20+abs(j)*4);stroke('#fff1ee9c',1.32)
   }
  }
  start(3);
  paint('M-29 50Q-53-24 35-54Q20-44 28-8Q33 39-29 50Z',wash('#edff9e','#73eb96','#07ac86','#124452'),'#caffc1cc',2);
  paint('M-29 50Q-53-24 35-54Q24-51-29 50Z','#075e645e');
  paint('M-34 57Q2-18 35-54M-24 38L-21 1M-15 24L12 10M-9 9L-4-21M-2-3L19-16',null,'#edffbccf',1.6);
  // Five lobes with a toothed margin. A warm backlit edge remains visible
  // even as a leaf turns almost edge-on.
  const half=[[0,-56],[7,-35],[11,-39],[11,-24],[17,-27],[12,-10],[26,-21],[26,-14],[46,-24],[36,-6],[42,-6],[22,9],[38,9],[36,14],[53,19],[34,25],[36,29],[9,25],[14,36],[0,27]];
  for(let i=0;i<3;i++){
   start(4+i);
   b.beginPath();b.moveTo(0,-56);
   for(const [x,y] of half)b.lineTo(x,y);
   for(let j=half.length-2;j>=0;j--)b.lineTo(-half[j][0],half[j][1]);
   b.fillStyle=[wash('#fff4a4','#ffa22e','#eb4025','#8f1743'),wash('#ffdf71','#fd6240','#c82524','#661536'),wash('#fffdb6','#ffdb52','#f08b24','#dc522c')][i];
   b.fill();stroke('#ffed9ddf',2.05);
   paint('M0-53L0 24L-41-22L-12-9Z','#b11c263d');
   paint('M6 54Q0 45 0 20L0-49M0 20L42-21M0 20L48 19M0 20L-41-20M0 20L-47 19M0-16L8-28M0-9L-9-21M19 2L29 0M-21 0L-22-10',null,'#ffe8a7df',1.86)
  }
  start(7);
  for(let i=0;i<6;i++){
   b.rotate(PI/3);
   paint('M0 0V-54M0-38L-10-46M0-38L10-46M0-27L-14-39M0-27L14-39M0-12L-10-18L0-25L10-18Z',null,'#ccfaff',3.35)
  }
  const flare=(k,rgb,core)=>{
   start(k);
   const g=b.createRadialGradient(0,0,0,0,0,62);
   g.addColorStop(0,'#fff');g.addColorStop(core*.62,'#ffffe9');
   g.addColorStop(core,rgb);g.addColorStop(core+.09,rgb+'77');
   g.addColorStop(.62,rgb+'20');g.addColorStop(1,rgb+'00');
   b.fillStyle=g;b.fillRect(-62,-62,124,124)
  };
  flare(8,'#d8ff66',.088);flare(9,'#ffce46',.116);flare(10,'#bce9ff',.31);
  start(11);paint('M0-58 Q3-4 42 0Q3 4 0 58Q-3 4-42 0Q-3-4 0-58Z','#f1ffff');
 }
 // Body points to the right. The wrist leads the feather tips on the
 // upstroke, while the two wings foreshorten in opposite directions.
 function crane(c,x,y,len,phase,bank){
  c.save();c.translate(x,y);c.rotate(bank);c.scale(len/100,len/100);
  const angle=.16+.84*sin(phase),tip=.12+.98*sin(phase-.68);
  function wing(side){
   const elbow=-3+side*10,wrist=3+side*18-4*cos(phase);
   const a=-29*sin(angle)+side*6*cos(angle),wy=a-19*sin(angle-.12)+side*5*cos(angle);
   const end=wrist-13+side*10*cos(tip),ey=wy-31*sin(tip)+side*8*cos(tip);
   c.beginPath();c.moveTo(6,-1);
   c.quadraticCurveTo(elbow+3,a,wrist+3,wy);
   c.quadraticCurveTo(wrist+2,wy*.38+ey*.62,end,ey);
   for(let j=1;j<=5;j++){
    const dx=end-j*3.5,dy=ey+(wy-ey)*j*.058;
    c.lineTo(dx+1,(dy*2+wy)/3);c.lineTo(dx,dy)
   }
   c.quadraticCurveTo(wrist-20,wy-3,elbow-10,a*.77);
   c.quadraticCurveTo(-11,a*.41,-14,2);c.closePath();
   c.fillStyle=side<0?'#34304d':'#121729';c.fill();
   c.beginPath();c.moveTo(5,-1);c.quadraticCurveTo(elbow+3,a,wrist+3,wy);
   c.strokeStyle='#ffeda69c';c.lineWidth=1.2;c.stroke()
  }
  wing(-1);
  c.lineCap='round';c.strokeStyle='#171732';c.lineWidth=1.75;
  c.beginPath();c.moveTo(-12,0);c.lineTo(-43,1);c.lineTo(-51,2);c.moveTo(-12,1);c.lineTo(-46,5);c.stroke();
  c.fillStyle='#11162a';c.beginPath();c.moveTo(-29,1);
  c.quadraticCurveTo(-10,-8,8,-4);c.bezierCurveTo(20,-3,28,-8,34,-8);
  c.quadraticCurveTo(39,-12,42,-8);c.lineTo(54,-7);c.lineTo(40,-5.5);
  c.bezierCurveTo(25,-5,19,0,10,1);c.quadraticCurveTo(-3,8,-19,2);c.closePath();c.fill();
  c.strokeStyle='#ffedcaaa';c.lineWidth=1.35;
  c.beginPath();c.moveTo(-17,-2);c.quadraticCurveTo(-3,-7,8,-4);c.bezierCurveTo(20,-3,28,-8,34,-8);c.stroke();
  c.fillStyle='#f97b49';c.fillRect(36,-10,4,2);
  wing(1);c.restore()
 }
 function migration(c,w,h,H,cx,t,opacity){
  const u=frac((t+6.85)/25);
  if(u>.59)return;
  const right=cx>.6*w;
  const x=w*((right?.88:.82)+(u-.30)*.63),y=H*(.36-(u-.30)*.35-.022*sin(8.1*(u-.30)));
  const scale=min(w*.061,h*.065,73)*(1.16-.78*u);
  const alpha=opacity*smooth(u/.085)*smooth((.59-u)/.092)*.94;
  const count=w<580?3:5;
  for(let i=count-1;i>=0;i--){
   const rank=(i+1)>>1,side=i%2?1:-1;
   const px=x-rank*scale*(side>0?.87:.66);
   const py=y+scale*(rank*(side>0?.66:-.43)+.092*sin(t*1.65+i*2.3));
   const phase=5*t+1.21+i*2.24+.22*sin(i+t);
   c.globalAlpha=alpha*(1-i*.085)*smooth((px/w-(right?.67:.6))/.09)*smooth((1.028-px/w)/.068);
   if(c.globalAlpha>.01)crane(c,px,py,scale*(1-i*.11),phase,-.075+.07*sin(t*.7+i))
  }
 }
 return function draw(c,w,h,base,cx,unit,season,t,dt,windX,windY,still){
  if(!(w>0&&h>0))return;
  if(!atlas)prepare();
  if(still&&lastTime!==undefined)t=lastTime;
  else lastTime=t;
  const H=min(h*.98,max(.46*h,base)),right=cx>.6*w;
  const a=frac(season*.25)*4,first=floor(a),blend=smooth(a-first);
  const alpha=c.globalAlpha;
  const step=still?0:min(.08,max(0,dt));
  const flow=still?0:windX,rise=still?0:windY;
  drift+=flow*step*.32;lift+=rise*step*.23;
  swirl+=(flow-swirl)*(1-Math.exp(-5*step));
  const scale=max(.57,min(1.36,min(w,h)/800));
  const amount=min(1,.26+w*h/1510000);
  c.save();
  migration(c,w,h,H,cx,t,alpha);
  for(let pass=0;pass<2;pass++){
   const weight=pass?blend:1-blend;
   if(weight<.001)continue;
   const s=(first+pass)%4,summer=s===1,winter=s===3,fall=s===2;
   const density=amount*(winter?1:summer?.87:.72),opacity=alpha*weight;
   for(let i=0;i<motes.length;i++){
    const p=motes[i];
    if(frac((i+1)*.381966) > density)continue;
    const fly=summer&&p.shade<.82;
    const near=p.depth*p.depth,D=.38+near;
    const phi=p.phase+s*2.14,beat=p.beat*t,spin=beat*(fall?1.65:2.06)+phi;
    const q=frac(p.y+s*.37+t*D*(fly?.011:winter?.048:.066)*p.weight+lift*(fly?.64:D));
    const driftX=p.x+s*.283+(drift+t*(fly?.005:winter?.016:.025))*D;
    const swing=sin(beat*.83+phi)+sin(spin)*.33;
    const x=frac(driftX+swing*(fly?.045:.027)*D)*w;
    const y=fly?H*(.35+q*.68+.065*cos(spin)):H*(q*1.13-.095+.014*D*sin(spin*2.03+phi));
    if(y<-30)continue;
    const left=right?smooth((x/w-.37)/.17):1;
    if(left<.008)continue;
    const lit=.69+.31*sin(beat+phi);
    const power=opacity*left*(.51+.47*near)*(.65+.35*lit);
    // A landing leaves a short, widening ellipse in the lake.
    if(!fly&&y>H){
     if(!winter&&near>.43){
      const u=limit((y-H)/(.035*H)),r=(.3+u)*D*11*scale;
      c.globalAlpha=power*(1-u)*.68;c.strokeStyle=fall?'#ffe6b7':'#ffd9f0';c.lineWidth=.9;
      c.beginPath();c.ellipse(x,H+(p.shade*7+3)*scale,r,r*.19,0,0,turn);c.stroke()
     }
     continue
    }
    const fade=smooth(q*15)*smooth((1-q)*(fly?9:23));
    if(fly){
     const pulse=.5+.5*sin(spin+sin(beat));
     c.globalAlpha=opacity*left*fade*(.23+.75*pulse);
     const r=(7+near*19)*scale*(.8+.36*pulse);
     c.drawImage(atlas,p.shade<.49?0:cell,cell*2,cell,cell,x-r,y-r,r*2,r*2);
     if(near>.69&&pulse>.79){
      const v=.42*r;c.globalAlpha*=(pulse-.79)*3.7;
      c.drawImage(atlas,3*cell,2*cell,cell,cell,x-v,y-v,2*v,2*v)
     }
     continue
    }
    c.globalAlpha=power*fade;
    if(winter&&(near<.6||p.shade<.57)){
     const r=(1.9+near*6.7)*scale*p.weight;
     c.drawImage(atlas,cell*2,cell*2,cell,cell,x-r,y-r,r*2,r*2);
     continue
    }
    const id=winter?7:summer?3:(fall?4:0)+floor(p.shade*3);
    const size=(4+near*near*22+near*5)*p.weight*scale*(winter?.78:fall?1.18:1);
    const f=cos(spin*.73+1.2*sin(spin*.58));
    c.save();c.translate(x,y);
    c.rotate(phi+p.spin*(winter?beat*.37:beat*.61+sin(spin)*1.18)+swirl*1.35);
    if(!winter)c.transform(.15+.85*abs(f),.15*sin(spin),.18*cos(spin),1,0,0);
    c.drawImage(atlas,(id%4)*cell,floor(id/4)*cell,cell,cell,-size/2,-size/2,size,size);
    c.restore()
   }
  }
  c.restore()
 }
}

// A moving sun by day, a softly textured moon in the winter sky.
// The brass divisions around it follow the same angle as the season hand.
function celestial(c,w,h,base,cx,d){
 const wide=cx>w*.6,span=Math.min(w,base),r=Math.max(8,span*(wide?.076:.085));
 const x=w*(wide?.902:.837)-w*(.025*sin(d*2)+.008*d);
 const y=Math.max(r*1.55,base*((wide?.315:.353)-.077*sin(d*2.06)+.036*sin(d*1.18)));
 const frost=clamp(d-2);
 const mix=(v,k)=>v[Math.floor(d)][k]*(1-(d%1))+v[Math.min(3,Math.floor(d)+1)][k]*(d%1);
 const color=v=>'rgb('+[0,1,2].map(i=>Math.round(mix(v,i))).join(',')+')';
 const gold=color([[255,177,151],[255,237,171],[255,152,50],[125,211,255]]);
 const ivory=color([[255,250,210],[255,254,222],[255,235,140],[235,254,255]]);
 let seed=41;
 function random(){seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296}
 function circle(R){c.beginPath();c.arc(0,0,R,0,tau)}
 c.save();c.translate(x,y);
 c.globalCompositeOperation='lighter';
 const mist=c.createRadialGradient(0,0,r*.26,0,0,r*4.8);
 mist.addColorStop(0,ivory);mist.addColorStop(.16,gold);mist.addColorStop(.36,gold.replace('rgb','rgba').replace(')',',.41)'));
 mist.addColorStop(1,gold.replace('rgb','rgba').replace(')',',0)'));
 c.globalAlpha=.39;c.fillStyle=mist;c.fillRect(-r*5,-r*5,r*10,r*10);
 c.globalCompositeOperation='source-over';c.globalAlpha=.97;
 c.shadowColor=gold;c.shadowBlur=r*.47;
 const surface=c.createLinearGradient(0,-r,0,r);
 surface.addColorStop(0,'#fffff4');surface.addColorStop(.44,ivory);surface.addColorStop(1,gold);
 circle(r);c.fillStyle=surface;c.fill();c.shadowBlur=0;
 c.save();c.clip();
 if(frost>0){
  c.fillStyle='#4160b0';
  for(let i=0;i<370;i++){
   const a=random()*tau,l=r*Math.sqrt(random());
   c.globalAlpha=frost*(.014+random()*.068);c.beginPath();
   c.arc(cos(a)*l,sin(a)*l,r*(i%9?.007+.083*random():.105+.15*random()),0,tau);c.fill();
  }
 }
 c.restore();
 c.globalAlpha=.82;c.strokeStyle=ivory;c.lineWidth=.85;circle(r);c.stroke();
 c.globalAlpha=.39;c.lineWidth=.74;
 circle(r*1.22);c.stroke();
 c.save();c.rotate(d*PI*.36);
 for(let i=0;i<60;i++){
  c.rotate(tau/60);c.lineWidth=i%5?.65:1;
  c.beginPath();c.moveTo(0,1.29*r);c.lineTo(0,(i%5?1.323:1.398)*r);c.stroke();
 }
 c.restore();
 c.fillStyle=ivory;
 for(let i=0;i<10;i++){
  const offset=(.36+random()*.69)*r;
  c.globalAlpha=random()*.21;
  c.beginPath();c.ellipse((random()-.5)*r*2,offset,r*random()*2,r*.014,0,0,tau);c.fill()
 }
 c.restore();
 // Fine horizontal streaks keep the reflection inside the water.
 c.save();c.fillStyle=gold;c.globalCompositeOperation='lighter';
 const lake=h-base;
 for(let i=0;i<100;i++){
  const t=random(),length=(.03+random()*.46)*r*(1.+t);
  c.globalAlpha=(1-t)*(.018+.21*random());
  c.fillRect(x-length*.5+(.12+1.35*t)*r*(random()-.5),base+lake*t,length,.38+1.28*t);
 }
 c.restore()
}

const deck=$('#panorama'),wind=$('#wind'),valley=$('#valley'),lake=$('#lake');
const dials=all('.season-dial'),sliders=dials.map(e=>e.querySelector('input'));
const names=['Spring','Summer','Autumn','Winter'];
const inkColors=['#ffa5ca','#69f7cb','#ff9952','#b1e8ff'],sparks=['#fff1ac','#baff8c','#ffe478','#b5fbff'];
const paintAir=makeWeather(),home=$('#forest'),sunset=$('#save-scene'),status=$('.print-state');
const cache=new Map(),watermark=document.createElement('canvas');
const chooseSeason=v=>Math.round(clamp(v,0,3));
let targetYear=0;
try{targetYear=chooseSeason(Number(localStorage.getItem('meridian-season'))||0)}catch{}
let year=targetYear,start=year,when=-1,windX=0,windY=0,forceX=0,forceY=0,prior=null;
let activeWorld='',W=0,H=0,line=0,cx=0,lastLand=-1,saveNext=false,notice,airClock=-1,airTime=-1,mirrorAt=-1;
let gridW=0,gridH=0,activeSeason=targetYear,layoutDirty=true,originLeft=0,originTop=0;
function setUI(value){
 const n=chooseSeason(value);
 root.dataset.season=String(n);
 dials.forEach((dial,id)=>{
  dial.style.setProperty('--rail',value/3*100+'%');
  sliders[id].value=String(value);
  sliders[id].setAttribute('aria-valuetext',names[n]);
  for(const b of dial.querySelectorAll('button'))b.setAttribute('aria-pressed',String(+b.dataset.season===n))
 });
 if(activeSeason!==n){
  activeSeason=n;boost=.74;window.arborTone?.([1,4,2,5][n])
 }
}
function set(value,scrub=false){
 const next=clamp(value,0,3);
 if(!scrub){
  try{localStorage.setItem('meridian-season',String(chooseSeason(next)))}catch{}
 }
 start=year;targetYear=next;
 when=scrub||freeze()||Math.abs(year-next)<.001?-1:performance.now();
 if(when<0)year=next;
 setUI(next);request()
}
setUI(year);
for(const [i,dial] of dials.entries()){
 const slider=sliders[i];
 for(const b of dial.querySelectorAll('button'))b.onclick=()=>set(+b.dataset.season);
 let finger=null;
 const move=e=>{
  if(e.pointerId!==finger)return;
  const box=slider.parentElement.getBoundingClientRect();
  set(3*(e.clientX-box.left)/box.width,true)
 };
 slider.onpointerdown=e=>{
  if(finger!==null||e.button!==0)return;
  e.preventDefault();finger=e.pointerId;
  slider.setPointerCapture(finger);slider.focus({preventScroll:true});move(e)
 };
 slider.onpointermove=move;
 slider.onpointerup=slider.onlostpointercapture=slider.onpointercancel=e=>{
  if(e.pointerId!==finger)return;
  if(e.type==='pointerup')move(e);
  finger=null;set(chooseSeason(targetYear))
 };
 slider.oninput=()=>{if(finger===null)set(+slider.value,true)};
 slider.onchange=()=>{if(finger===null)set(chooseSeason(+slider.value))};
 slider.onkeydown=e=>{
  const key=e.key;
  const n=key==='Home'?0:key==='End'?3:({'ArrowLeft':-1,'ArrowRight':1,'ArrowDown':-1,'ArrowUp':1,'PageUp':1,'PageDown':-1})[key];
  if(n===undefined)return;
  e.preventDefault();set(key==='Home'||key==='End'?n:activeSeason+n)
 };
}
window.addEventListener('pointermove',e=>{
 if(!e.isPrimary||freeze()||harp.open||flight.open)return;
 if(prior&&prior.id===e.pointerId&&e.timeStamp-prior.time<98){
  const rate=13/Math.max(7,e.timeStamp-prior.time);
  forceX=clamp(forceX*.64+(e.clientX-prior.x)*rate*.024,-1,1);
  forceY=clamp(forceY*.64+(e.clientY-prior.y)*rate*.025,-1,1);
 }
 prior={x:e.clientX,y:e.clientY,time:e.timeStamp,id:e.pointerId}
},{passive:true});
function update(ms,dt,paused){
 if(when>=0){
  const f=paused?1:clamp((ms-when)/(600+Math.abs(targetYear-start)*170));
  year=start+(targetYear-start)*hermite(f);
  if(f>=1){when=-1;year=targetYear}
 }
 if(paused||harp.open){windX=windY=forceX=forceY=0;prior=null}
 const ease=1-Math.exp(-dt*7.4);
 windX+=(forceX-windX)*ease;windY+=(forceY-windY)*ease;
 forceX*=Math.exp(-dt*3.8);forceY*=Math.exp(-dt*3.8);
 U.gust.value.set(windX,windY);
 const weights=U.year.value;
 weights.set(0,0,0,0);
 if(!harp.open){
  const lo=Math.floor(year),f=year-lo;
  weights.setComponent(lo,1-f);
  if(lo<3)weights.setComponent(lo+1,f)
 }
 if(saveNext&&fullTree){
  const longest=Math.max(cssW,cssH);
  const pixels=Math.min(3500,Math.max(2048,Math.floor(longest*(devicePixelRatio||1))));
  const ratio=Math.min(pixels/longest,Math.sqrt(7500000/(cssW*cssH)));
  if(renderer){
   renderer.setDrawingBufferSize(cssW,cssH,ratio);dpr=ratio;
  }else{
   canvas.width=Math.round(cssW*ratio);canvas.height=Math.round(cssH*ratio);
   ctx.setTransform(ratio,0,0,ratio,0,0)
  }
  lastWidth=0;dirty=true;request()
 }
}
function fit(el,width,height,density,rows=height){
 const w=Math.max(1,Math.round(width*density)),h=Math.max(1,Math.round(rows*density));
 if(el.width!==w)el.width=w;
 if(el.height!==h)el.height=h;
 const context=el.getContext('2d');
 context.setTransform(w/width,0,0,h/height,0,0);
 return context
}
function layout(){
 layoutDirty=false;
 const place=fullTree?'view':inLab?'branch':small.matches?'mobile':'home';
 const dest=fullTree?lab:inLab?display:small.matches?view:home;
 const w=place==='home'?home.clientWidth:cssW,h=place==='home'?home.clientHeight:cssH;
 if(place!==activeWorld||deck.parentElement!==dest){
  if(fullTree)lab.insertBefore(deck,display);
  else if(inLab)display.insertBefore(deck,view);
  else if(place==='mobile')view.insertBefore(deck,canvas);
  else home.insertBefore(deck,$('.horizon'));
  dest.append(wind);activeWorld=place;
  W=gridW=0;
 }
 if(w===W&&h===H)return;
 W=w;H=h;
 originLeft=place==='home'?view.offsetLeft:0;
 originTop=place==='home'?view.offsetTop:0;
 cx=originLeft+cssW*.5;
 // Align the painted horizon with the projected roots at the camera's rest pose.
 const mobile=place==='mobile',top=originTop;
 const usable=fullTree?Math.max(.38*H,H-above-below):cssH;
 const stretch=fullTree?clamp(usable/cssW*1.08,1,1.54):1;
 const u=Math.min(cssW/(fullTree?9.7:inLab&&!compactViewer.matches?13.4:9.94),usable/(fullTree?8.83*stretch:inLab?9.45:mobile?9.82:10.82));
 const height=fullTree?3.58*stretch*u:clamp((mobile?.343:.305)*cssH,3.22*u,4.08*u);
 line=clamp(top+cssH*.5+(fullTree?(above-below)*.5:0)+height*cos(.135),H*.59,H*.87);
 // During the phone's transition from hero to pinned tree, keep the backing
 // store sized for the taller view. Redraw in actual CSS coordinates, so the
 // sun and the ripples keep their proportions throughout the transition.
 const rows=mobile?Math.max(H,Math.round(homeHeight)):H;
 const density=Math.min(embedded?1.12:1.65,devicePixelRatio||1,Math.sqrt(2150000/(W*rows)));
 // Keep one painting through the small height changes as a phone's header contracts.
 if(gridW!==W||Math.abs(gridH-H)>Math.max(144,gridH*.58)){
  gridW=W;gridH=H
 }
 fit(valley,W,H,density,rows);
 lake.style.top=(line/H*100)+'%';lake.style.height=((H-line)/H*100)+'%';
 fit(lake,W,H-line,Math.min(1.05,density),mobile?rows*.24:H-line);
 fit(wind,W,H,Math.min(1.67,devicePixelRatio||1,Math.sqrt(1600000/(W*rows))),rows);
 lastLand=airClock=mirrorAt=-1
}
function background(i){
 // Hold one previous view so returning from the viewer reuses the landscape.
 const key=activeWorld+'-'+gridW+'-'+gridH+'-'+i;
 const saved=cache.get(key);
 if(saved){cache.delete(key);cache.set(key,saved);return saved}
 if(cache.size>=2){
  const oldest=cache.keys().next().value;
  cache.get(oldest).width=0;cache.delete(oldest)
 }
 const plate=document.createElement('canvas');
 const c=fit(plate,W,H,valley.width/W);
 drawValley(c,W,H,line,i,cx);
 cache.set(key,plate);
 return plate
}
function paintLand(c,high=false){
 const lo=Math.floor(year),part=year-lo;
 for(const i of part?[lo,lo+1]:[lo]){
  let surface;
  if(high){
   surface=document.createElement('canvas');
   const g=fit(surface,W,H,c.canvas.width/W);
   drawValley(g,W,H,line,i,cx)
  }else surface=background(i);
  c.globalAlpha=i===lo?1:part;c.drawImage(surface,0,0,W,H);
  if(high)surface.width=0;
 }
 c.globalAlpha=1;
 celestial(c,W,H,line,cx,year)
}
function reflection(c,high){
 const height=H-line;
 c.save();c.translate(originLeft,high?line:0);
 const wave=high?2:1;
 const n=Math.ceil(cssW*wave),m=activeWorld==='mobile'&&!high?lake.height:Math.max(1,Math.round(height*wave));
 // Sample the lower trunk once, then shift shallow strips by different amounts.
 if(watermark.width!==n)watermark.width=n;
 if(watermark.height!==m)watermark.height=m;
 const source=watermark.getContext('2d');
 source.setTransform(1,0,0,1,0,0);source.clearRect(0,0,n,m);
 source.setTransform(1,0,0,-1,0,m);
 const base=canvas.height*clamp((line-originTop)/cssH);
 const depth=Math.min(base,canvas.height*height/cssH*1.52);
 source.drawImage(canvas,0,base-depth,canvas.width,depth,0,0,n,m);
 c.globalCompositeOperation='screen';
 for(let i=2;i<m;i+=2){
  const t=i/m,y=t*height;
  const dx=(.6+t*8.8)*(sin(y*.59+time*1.18)+.54*cos(y*1.64-time*1.78)+.42*sin(y*24.2+time));
  c.globalAlpha=(.16+.23*pow(Math.abs(sin(y*21.34+time*.65)),3))*pow(1.-t,1.36);
  c.drawImage(watermark,0,i,n,2,dx,y,cssW,2*height/m+.21)
 }
 c.restore()
}
function exportImage(){
 saveNext=false;
 if(!fullTree)return;
 const picture=document.createElement('canvas');
 const c=fit(picture,W,H,canvas.width/W);
 const n=chooseSeason(year);
 paintLand(c,true);reflection(c,true);c.drawImage(canvas,0,0,W,H);
 morpho.stamp(c);
 paintAir(c,W,H,line,cx,unit,year,time,0,windX,windY,freeze());
 // Encode the snapshot asynchronously. Avoid making a second, base64 copy.
 sunset.setAttribute('aria-busy','true');
 clearTimeout(notice);
 notice=setTimeout(()=>{status.textContent='Saving…'},280);
 picture.toBlob(blob=>{
  picture.width=0;
  if(blob){
   const link=document.createElement('a');
   link.download='Meridian-'+names[n]+'.png';
   const url=URL.createObjectURL(blob);link.href=url;
   lab.append(link);link.click();link.remove();
   setTimeout(()=>URL.revokeObjectURL(url),30000)
  }
  sunset.removeAttribute('aria-busy');
  clearTimeout(notice);status.textContent=blob?'PNG ready':'Could not save this view.';
  notice=setTimeout(()=>{status.textContent=''},1750)
 },'image/png')
}
sunset.onclick=()=>{if(!saveNext&&fullTree&&!sunset.hasAttribute('aria-busy')){saveNext=true;request()}};
function paint(ms,dt,paused,warming){
 if(harp.open){
  if(!deck.hidden)deck.hidden=wind.hidden=true;
  if(saveNext)saveNext=false;
  return
 }
 if(deck.hidden)deck.hidden=wind.hidden=false;
 if(layoutDirty)layout();
 const repaint=lastLand!==year;
 if(repaint){
  paintLand(valley.getContext('2d'));lastLand=year
 }
 if(saveNext){
  try{exportImage()}catch(error){
   saveNext=false;clearTimeout(notice);sunset.removeAttribute('aria-busy');
   status.textContent='Could not save this view.';console.error(error)
  }
 }
 if(!warming&&(paused||ms-mirrorAt>69||mirrorAt<0)){
  const b=lake.getContext('2d');b.clearRect(0,0,W,H-line);
  reflection(b,false);mirrorAt=ms
 }
 if(repaint||paused||airClock<0||ms-airClock>(embedded?48:24)){
  const b=wind.getContext('2d');b.clearRect(0,0,W,H);
  const gap=airTime<0?dt:Math.max(0,time-airTime);
  paintAir(b,W,H,line,cx,unit,year,time,gap,windX,windY,paused);
  airClock=ms;airTime=time
 }
}
return {paint,update,invalidate(){layoutDirty=true},get ink(){return inkColors[activeSeason]},get spark(){return sparks[activeSeason]}};


})();
let visible=true;
if(embedded&&'IntersectionObserver' in window){
 new IntersectionObserver(([item])=>{visible=item.isIntersecting;if(visible){last=0;request()}}).observe(document.documentElement);
}
function request(){if(!raf&&(visible||flight.open||harp.open)&&!document.hidden)raf=requestAnimationFrame(frame)}
function frame(ms){
 raf=0;const paused=freeze();
 if(flight.open){flight.frame(ms);return}
 const elapsed=last?ms-last:0;
 const dt=Math.max(.001,Math.min(.075,elapsed*.001));last=ms;
 if(!paused)trackBudget(ms,elapsed);
 if(dirty)resize();
 water.update(ms,paused);
 if(enterClock<0){
  enterClock=ms;
  const deepLink=first&&location.hash&&location.hash!=='#home';
  entry=(paused||scrollY>10||inLab||deepLink)?1:0;
  if(!entry){
   root.classList.add('unveil');
   // Begin in flight, with information arriving from all four sides on frame one.
   makeStreams();startFlow=ms;flowLead=.86;stillFlow=false;boost=1;
   if(!first)window.arborTone?.(0,true);
  }
 }
 if(paused){entry=1;root.classList.remove('unveil')}
 if(!paused)time+=dt;
 seasons.update(ms,dt,paused);
 if(held||inLab||scrollY>4)skipOpening=true;
 if(entry<1)entry=clamp(Math.max((ms-enterClock)/4120,entry+(skipOpening?dt*2.45:0)));
 U.entry.value=entry;
 if(!harp.open)homeSilk(paused);else harp.tick(ms,paused);
 const lift=1-hermite(entry);
 const phase=U.flow.value=flowClock(ms,paused);
 const sceneRect=phase>=0||opening||hover>=0||nearby||intensity>.001?view.getBoundingClientRect():null;
 const energy=phase<0?0:clamp(Math.min(phase/.6,(span-phase)/.55));

 const rate=first||paused?1:1-Math.exp(-10.4*dt);
 const prev=progress;
 progress+=(target-progress)*rate;
 if(!held&&!paused){
  const drift=Math.exp(-5.7*dt);
  manual+=velocity*(1-drift)/5.7;velocity*=drift;
  if(Math.abs(velocity)<.0003)velocity=0;
  const pointerEase=1-Math.exp(-4*dt);
  mx+=(px-mx)*pointerEase;my+=(py-my)*pointerEase;
 }
 tilt+=(tiltGoal-tilt)*rate;
 if(paused&&turntable)setSpin(false);
 const speedGoal=(fullTree&&turntable&&!paused&&hover<0&&!held) ? .255 : 0;
 if(held||!fullTree||paused||hover>=0)spinNow=0;
 else spinNow+=(speedGoal-spinNow)*(1-Math.exp(-6.4*dt));
 manual+=spinNow*dt;
 const index=inLab?(fullTree?-1:selected):active;
 const guided=morpho.preview();
 const preview=guided?0:(!inLab&&!midWidthMenu()&&!held)?navPreview:-1;
 const chosen=harp.open?harp.branch:hover>=0?hover:preview>=0?preview:index;
 const skillIndex=!inLab&&index===2?skill:0;
 const highlight=chosen;
 const mid=small.matches;
 const factor=Math.min(1,progress);
 const sectionAngle=progress<1?progress*(angles[0]-2.11):angles[0]-2.11+(progress-1)*tau/7;
 const goal=inLab?labYaw:sectionAngle+skillIndex*.29+(index===3?step*.17:0);
 const arc=goal-turn;
 turn+=(arc-Math.round(arc/tau)*tau)*rate;
 const growRate=paused?1:1-Math.exp(-5.8*dt), focusRate=paused?1:1-Math.exp(-10*dt);
 for(let j=0;j<7;j++){
  U.sprout.value[j]+=((j===index?1:0)-U.sprout.value[j])*growRate;
  U.focus.value[j]+=((j===chosen?1:0)-U.focus.value[j])*focusRate;
 }
 first=false;
 const yaw=harp.open?harp.yaw:turn+manual-.89*lift+(fullTree?0:mx*.127+.102*sin(time*.33));
 const pitch=harp.open?.14:.135+tilt+.072*lift+(fullTree?0:my*.044+sin(progress*2)*.025);
 const userZoom=Number(zoomControl.value)*.01;
 const zoomGoal=inLab?userZoom-Math.max(0,userZoom-1)*hermite(energy):1+factor*(.018+.047*sin(progress*1.8));
 const zoomRate=paused?1:1-Math.exp(-(pinch?33:15)*dt);
 zoomNow+=(zoomGoal-zoomNow)*zoomRate;
 const zoom=zoomNow*(1+.092*lift);
 if(fullTree)lab.classList.toggle('close-up',zoom>1.09);
 // Match the camera to the available area between the actual toolbars.
 const compact=compactViewer.matches;
 const usable=Math.max(cssH*.38,cssH-above-below);
 let stretch=fullTree?clamp(usable/cssW*1.08,1,1.54):1;
 const width=fullTree?9.7:inLab&&!compact?13.4:9.94;
 const height=fullTree?8.83*stretch:inLab?9.45:mid?9.82:10.82;
 unit=Math.min(cssW/width,usable/height)*zoom;
 const floor=inLab?.859:mid?.843:.805;
 let center=fullTree?3.58*stretch:clamp((floor-.5)*cssH/unit,3.22,4.08);
 offsetX=0;offsetY=(above-below)*.5;
 if(fullTree)framing.apply(zoomRate,energy);

 if(opening && (Math.abs(opening.w-innerWidth)>1||Math.abs(opening.h-innerHeight)>110))opening=null;
 if(opening){
  const t=paused?1:clamp((ms-opening.start)/680);
  const rest=1-t*t*(3-2*t);
  const rect=sceneRect;
  unit+=(opening.unit-unit)*rest;
  stretch+=(opening.stretch-stretch)*rest;
  center+=(opening.center-center)*rest;
  offsetX=(opening.x-rect.left-cssW*.5)*rest;
  offsetY+=(opening.y-rect.top-cssH*.5-offsetY)*rest;
  if(t===1)opening=null;
 }
 if(harp.open){
  unit=harp.scale;stretch=harp.stretch;center=0;offsetX=0;offsetY=harp.base-cssH*.5;
 }
 lastCenter=center;group.scale.y=stretch;
 camera.left=(-cssW*.5-offsetX)/unit;camera.right=(cssW*.5-offsetX)/unit;
 camera.top=(cssH*.5+offsetY)/unit;camera.bottom=(-cssH*.5+offsetY)/unit;


 camera.position.set(0,center+sin(pitch)*17,cos(pitch)*17);
 camera.lookAt(0,center,0);camera.updateProjectionMatrix();camera.updateMatrixWorld();
 group.rotation.y=yaw;group.updateMatrixWorld();
 U.time.value=time;U.travel.value=progress;U.scale.value=dpr*clamp(unit/71,.61,1.6);
 if(highlight!==lastChosen){
  litAt=highlight<0||paused ? -10 : time;
  lastChosen=highlight;
 }
 U.selectedId.value=highlight;
 U.strength.value+=((highlight<0?0:1)-U.strength.value)*focusRate;
 if(paused){litAt=-10;switchAt=-10;nearby=false}
 U.branchTime.value=time-litAt;
 U.wash.value=Math.min(2,(time-switchAt)*1.21);
 updateWood(dt,paused);
 U.orientation.value=yaw;
 if(renderer){
  U.archScale.value=clamp(stretch,1,1.04);
  U.parallax.value.set(fullTree?0:-mx*.14,fullTree?0:my*.095);
  intensity+=((nearby&&!paused?1:0)-intensity)*rate;
  if(intensity>.001){
   const b=sceneRect;
   U.stageSize.value.set(canvas.width,canvas.height);
   U.pointerLight.value.set((lightX-b.left)*canvas.width/Math.max(1,b.width),(b.bottom-lightY)*canvas.height/Math.max(1,b.height),intensity);
  }else U.pointerLight.value.z=0;
 }
 if(fullTree){
  const angle=(Math.round(yaw*180/PI)%360+360)%360;
  const shown=!!held||Math.abs(velocity)>.12;
  bearing.classList.toggle('live',shown);
  if(shown){
   const label=String(angle).padStart(3,'0')+'°';
   if(degrees.textContent!==label)degrees.textContent=label;
   bearing.style.setProperty('--bearing',(angle%30)/30*48+'px');
  }
 }



 U.gather.value=paused?0:Math.min(1,boost+energy*.8+lift*.8+Math.abs(prev-progress)*16);
 boost*=Math.exp(-1.75*dt);
 if(renderer){
  guide(dt,paused);
  swimKoi(dt,paused,summon);
  showLotus(dt,paused,summon);
  // Show the sky, the butterfly and the incoming data during a cold shader
  // compile. A direct interaction, pause or deep link always takes precedence.
  if(warming&&(entry>.27||paused||inLab||harp.open||skipOpening))warming=false;
  // All buds start growing beyond the first fork. Avoid submitting the entire
  // canopy to the GPU while its vertices are still hidden below the water.
  crown.visible=entry>.24;
  if(!warming)renderer.render(scene,camera)
 }else simple();
 for(let k=0;k<7;k++){
  const point=openingShape(positions[k].copy(anchor[k]));
  const grow=U.sprout.value[k]*.80;
  point.y+=grow*(.25+.11*sin(point.x*3+point.z));point.x*=1+.115*grow;point.z*=1+.115*grow;
  point.applyMatrix4(group.matrixWorld).project(camera);
  const x=(point.x*.5+.5)*cssW,y=(.5-point.y*.5)*cssH;
  point.set(x,y,point.z);
 }
 separatePins(dt,mid,paused);
 morpho.draw(ms,dt,paused,chosen);
 seasons.paint(ms,dt,paused,warming);
 const hoverBounds=sceneRect;
 for(let k=0;k<7;k++){
  const point=positions[k],x=point.x,y=point.y;
  const a=labels[k];
  const emerge=hermite(clamp((entry*4.12-2.37-.104*k)/.46));
  if(a.emerge!==emerge){
   a.emerge=emerge;
   a.style.opacity=emerge.toFixed(3);
   a.style.visibility=emerge===0?'hidden':'visible';
   a.style.pointerEvents=emerge<.6?'none':'auto';
   a.style.setProperty('--size',(.48+.52*emerge).toFixed(3));
  }
  a.style.transform='translate3d('+x.toFixed(2)+'px,'+y.toFixed(2)+'px,0) translate(-50%,-50%) scale(var(--size,1))';
  a.classList.toggle('selected',k===highlight);
  const priority=k===highlight?10:Math.round(6-point.z*6);
  if(a.stack!==priority){a.stack=priority;a.style.zIndex=priority}
  if(hover===k){
   const box=hoverBounds;
   const shift=clamp(box.left+x,102,innerWidth-102)-x-box.left;
   a.style.setProperty('--shift',shift.toFixed(1)+'px');
   a.classList.toggle('below',box.top+y<(inLab?148:162));
  }
 }
 drawFlow(phase,sceneRect,paused);
 if(harp.open)harp.draw(ms,paused);
 if(inLab&&!fullTree)routeLines();
 if(!harp.open&&!inLab&&chosen>=0&&hover<0&&labels[chosen].emerge>.8){
  const projected=positions[highlight];
  if(locked!==chosen){locked=chosen;labelOnLeft=projected.x<cssW*.5}
  const left=labelOnLeft;
  const inset=mid?Math.min(cssW*.269,110):Math.max(cssW*.248,116);
  const atFoot=mid&&root.classList.contains('pinned');
  const x=atFoot?cssW*.5:left?inset:cssW-inset;
  const y=atFoot?cssH-(cssW<326?21:17):cssH*(mid ? .728 : (cssH>=540 ? .72 : .681));
  filament.setAttribute('d','M '+projected.x+' '+projected.y+' C '+projected.x+' '+(y-36)+', '+x+' '+(projected.y+22)+', '+x+' '+y);
  leader.classList.add('show');
  tip.style.transform='translate3d('+x+'px,'+y+'px,0) translate(-50%,-50%)';
  if(infoTiny.textContent!==titles[chosen])infoTiny.textContent=titles[chosen];
  const detail=preview>=0?previewsShort[chosen]:details[chosen];
  if(infoValue.textContent!==detail)infoValue.textContent=detail;
  miniature.draw(chosen,paused);tip.classList.add('show');
 }else {
  locked=-1;
  if(inLab&&!fullTree)miniature.draw(selected,paused,true);else miniature.hide();
  if(tip.classList.contains('show')){tip.classList.remove('show');leader.classList.remove('show')}
 }
 if(!paused||harp.running)request();
}
// The same generated model is projected with Canvas 2D on devices without WebGL.
const matrix=new T.Matrix4(), p0=new V(),p1=new V();
function simple(){
 matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse).multiply(group.matrixWorld);
 ctx.clearRect(0,0,cssW,cssH);ctx.globalCompositeOperation='lighter';
 function growing(meta,array,i){
  if(entry>=1)return false;
  const y=array[i+1],id=meta[i],u=meta[i+1];
  if(y<.2||id<=-4)return false;
  const due=id<0?y*.43:.27+2.34*clamp((u-.024)/.73)+id*.104+Math.max(0,u-.754)*1.93;
  return entry*4.12<due;
 }
 function project(v,array,i){openingShape(v.fromArray(array,i)).applyMatrix4(matrix);v.set((v.x+1)*cssW*.5,(1-v.y)*cssH*.5,0)}
 const woodHeight=U.woodline.value*9.76-1.1;
 function wood(meta,points,i){
  const k=meta[i],u=meta[i+1];
  return points[i+1]<woodHeight&&((k>=0&&u<.83)||k===-3||(k===-2&&u>0))
 }
 for(const hit of [false,true]){
  const grain=U.woodline.value>0?new Path2D():null;
  ctx.strokeStyle=hit?lightsByName[mode][4]+'ac':harp.open?lightsByName[mode][0]+'45':seasons.ink+'ab';ctx.lineWidth=.78;ctx.beginPath();
  for(let i=0;i<lines.pos.length;i+=6){
   if((lines.meta[i]===U.selectedId.value)!==hit||growing(lines.meta,lines.pos,i))continue;
   project(p0,lines.pos,i);project(p1,lines.pos,i+3);
   const pen=grain&&wood(lines.meta,lines.pos,i)?grain:ctx;
   pen.moveTo(p0.x,p0.y);pen.lineTo(p1.x,p1.y);
  }
  ctx.stroke();
  if(grain){
   ctx.save();ctx.globalCompositeOperation='source-over';
   ctx.strokeStyle=hit?'#a85929':'#492317e8';ctx.lineWidth=clamp(unit*.036,1.2,4);ctx.stroke(grain);
   ctx.strokeStyle=hit?'#ffdb93':'#ad6539b3';ctx.lineWidth=.76;ctx.stroke(grain);ctx.restore()
  }
  ctx.fillStyle=hit?lightsByName[mode][4]+'c9':harp.open?lightsByName[mode][2]+'a1':seasons.spark+'eb';
  for(let i=0;i<dots.pos.length;i+=6){
   if(dots.meta[i]===-5||(dots.meta[i]===U.selectedId.value)!==hit||dots.meta[i+1]>2||growing(dots.meta,dots.pos,i))continue;
   if(grain&&wood(dots.meta,dots.pos,i)&&i%30!==0)continue;
   project(p0,dots.pos,i);ctx.fillRect(p0.x,p0.y,1.23,1.23);
  }
 }
}
// A click enlarges the tree. Motion beyond a small threshold is an orbit gesture.
let dragged=false,pinch=null;
const fingers=new Map();
view.addEventListener('pointerdown',e=>{
 if(e.button!==0||!(e.target===canvas||e.target.closest('.bud')))return;
 const surface=e.target.closest('.bud')||canvas;
 surface.setPointerCapture(e.pointerId);
 fingers.set(e.pointerId,{x:e.clientX,y:e.clientY});
 if(fingers.size>1)endCall();
 if(fingers.size===2&&inLab){
  const [a,b]=fingers.values();
  pinch={distance:Math.max(5,Math.hypot(a.x-b.x,a.y-b.y)),anchor:framing.anchor((a.x+b.x)/2,(a.y+b.y)/2)};
  dragged=true;velocity=0;setSpin(false);return;
 }
 if(fingers.size>1)return;
 held={id:e.pointerId,x:e.clientX,y:e.clientY,at:e.timeStamp};
 velocity=0;dragged=false;
 if(renderer&&surface===canvas)prepareCall(e);
});
view.addEventListener('pointermove',e=>{
 if(!held||!fingers.has(e.pointerId))return;
 fingers.set(e.pointerId,{x:e.clientX,y:e.clientY});
 if(pinch&&fingers.size===2){
  const [a,b]=fingers.values();
  framing.zoomAt(pinch.anchor.scale*Math.hypot(a.x-b.x,a.y-b.y)/pinch.distance,
    (a.x+b.x)/2,(a.y+b.y)/2,pinch.anchor);
  return;
 }
 if(e.pointerId!==held.id)return;
 if(summon.down){followCall(e);return}
 const dx=e.clientX-held.x,dy=e.clientY-held.y;
 if(!dragged){
  if(Math.hypot(dx,dy)<5)return;
  cancelCallTimer();
  if(e.pointerType==='touch'&&!fullTree&&(!inLab||compactViewer.matches)&&Math.abs(dy)>Math.abs(dx))return;
  dragged=true;hover=-1;
  if(turntable)setSpin(false);
  labels.forEach(a=>a.classList.remove('pointing'));
  canvas.classList.add('turning');
 }
 const speed=inLab?tau/clamp(cssW*.82,270,825):tau/clamp(cssW*1.12,315,795);
 manual+=dx*speed;
 const measured=dx*speed*405/Math.max(8,e.timeStamp-held.at);
 velocity=velocity*.46+clamp(measured,-3.75,3.75)*.54;
 tiltGoal=fullTree?clamp(tiltGoal+dy*.005,-1.38,1.21):clamp(tiltGoal+dy*.0025,-.13,.25);
 held.x=e.clientX;held.y=e.clientY;held.at=e.timeStamp;request();
});
function endGesture(e){
 if(!fingers.delete(e.pointerId))return;
 if(held?.id===e.pointerId)endCall();
 if(e.type==='pointercancel')velocity=0;
 if(fingers.size===1&&pinch){
  const [id,p]=fingers.entries().next().value;
  pinch=null;held={...p,id,at:e.timeStamp};return;
 }
 if(fingers.size===0){
  if(held&&e.timeStamp-held.at>78)velocity=0;
  held=null;pinch=null;canvas.classList.remove('turning');request();
 }
}
for(const type of ['pointerup','pointercancel','lostpointercapture'])view.addEventListener(type,endGesture);
view.addEventListener('click',e=>{
 if(dragged&&e.detail>0){e.stopImmediatePropagation();e.preventDefault()}
},true);
function enlarge(){
 if(!inLab)openView(true);
 else if(!fullTree){changeMode(true);nativeScreen()}
}
// Double taps zoom the isolated model. Scroll gestures on the page are native.
let priorTap=0,tapX=0,tapY=0;
canvas.onclick=e=>{
 if(flight.open)return;
 if(fullTree&&e.detail>0){
  if(e.timeStamp-priorTap<310&&priorTap>0&&Math.hypot(e.clientX-tapX,e.clientY-tapY)<36){
   framing.zoomAt(Number(zoomControl.value)>115?100:160,e.clientX,e.clientY);
   priorTap=0;
  }else {priorTap=e.timeStamp;tapX=e.clientX;tapY=e.clientY}
  return;
 }
 priorTap=0;enlarge()
};
canvas.onkeydown=e=>{
 if(flight.open)return;
 if(renderer&&e.key.toLowerCase()==='k'){e.preventDefault();if(!e.repeat)toggleCall();return}
 if(e.key==='Enter'||e.key===' '){e.preventDefault();enlarge();return}
 if(inLab&&e.key==='Home'){resetView();e.preventDefault();return}
 if(e.key==='ArrowLeft'||e.key==='ArrowRight'){manual+=e.key==='ArrowRight' ? .32 : -.32}
 else if(fullTree&&(e.key==='ArrowDown'||e.key==='ArrowUp'))tiltGoal=clamp(tiltGoal+(e.key==='ArrowDown'?.13:-.13),-1.38,1.21);
 else if(e.key==='Home'){manual=tiltGoal=velocity=0}else return;
 if(turntable)setSpin(false);
 e.preventDefault();request();
};


window.addEventListener('pointermove',e=>{
 if(e.pointerType!=='mouse')return;
 px=e.clientX/innerWidth*2-1;py=e.clientY/innerHeight*2-1;
});
window.arbor={
 request,
 skill(i){skill=i;turn+=manual;manual=0;window.arborTone?.(i);boost=1;details[2]=all('.tech strong')[i].textContent;request()},
 step(i){step=i;window.arborTone?.(i+2);boost=1;details[3]=all('.steps button')[i].textContent;request()}
};
window.addEventListener('scroll',readScroll,{passive:true});
window.addEventListener('resize',measure);
new ResizeObserver(()=>{dirty=true;request()}).observe(view);
const layoutObserver=new ResizeObserver(measure);
for(const elem of [intro,mast,dock,$('main'),$('footer'),...chapters])layoutObserver.observe(elem);
const controlsObserver=new ResizeObserver(()=>{if(inLab){dirty=true;layoutDestinations();request()}});
controlsObserver.observe(head);controlsObserver.observe(bar);
controlsObserver.observe($('.season-view'));
window.addEventListener('pageshow',measure);
document.addEventListener('visibilitychange',()=>{
 last=0;frameCount=frameTotal=0;
 if(!document.hidden)request()
});
document.fonts.ready.then(measure);
measure();
})();
