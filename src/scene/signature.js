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
