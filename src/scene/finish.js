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
