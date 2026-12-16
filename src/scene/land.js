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

