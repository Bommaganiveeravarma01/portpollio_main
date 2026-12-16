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
