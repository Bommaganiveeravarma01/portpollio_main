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
