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
