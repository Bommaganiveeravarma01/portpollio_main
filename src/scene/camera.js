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
