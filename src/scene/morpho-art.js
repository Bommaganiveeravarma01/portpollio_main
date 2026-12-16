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
