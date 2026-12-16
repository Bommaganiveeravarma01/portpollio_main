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
