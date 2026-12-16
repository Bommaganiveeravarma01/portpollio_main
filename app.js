(() => {
'use strict';
const $=selector=>document.querySelector(selector), all=selector=>[...document.querySelectorAll(selector)];
const root=document.documentElement,header=$('#header'),menu=$('#menu');
const links=all('#nav a, .actions a');
function toggleMenu(open) {
 header.classList.toggle('expanded',open);
 menu.setAttribute('aria-expanded',String(open));
 menu.setAttribute('aria-label',open?'Close navigation':'Open navigation');
}
menu.onclick=()=>{
 const open=!header.classList.contains('expanded');
 toggleMenu(open);
 if(open){
  $('#nav').scrollTop=0;
  links[0].focus({preventScroll:true});
 }
};
// Tab and Shift+Tab must leave the focused item below the fixed scene.
document.addEventListener('focusin',({target})=>{
 if(!target.matches('main .panel a:focus-visible,main .panel button:focus-visible,footer a:focus-visible'))return;
 requestAnimationFrame(()=>{
  if(document.activeElement!==target||document.querySelector('dialog[open]'))return;
  const r=target.getBoundingClientRect();
  const margin=parseFloat(getComputedStyle(target).scrollMarginTop)||header.offsetHeight;
  if(r.top<margin||r.bottom>innerHeight-10)target.scrollIntoView({block:'nearest',behavior:'instant'});
 });
});
header.addEventListener('focusout',e=>{
 if(e.relatedTarget&&!header.contains(e.relatedTarget))toggleMenu(false);
});
header.addEventListener('click',event=>{if(event.target.closest('a'))toggleMenu(false)});
document.addEventListener('keydown',event=>{
 if(event.key==='Escape' && header.classList.contains('expanded')){toggleMenu(false);menu.focus()}
});
matchMedia('(max-width:959px)').addEventListener('change',()=>toggleMenu(false));
window.addEventListener('scroll',()=>header.classList.toggle('scrolled',scrollY>36),{passive:true});
const preference=matchMedia('(prefers-reduced-motion:reduce)');
let paused;
function motion(value,remember=false){
 paused=value;
 root.classList.toggle('paused',paused);
 root.classList.toggle('opted-in',!paused);
 for(const button of all('.motion')){
  button.title=paused?'Resume motion':'Pause motion';
  button.setAttribute('aria-label',button.title);
  button.querySelector('use').setAttribute('href',paused?'#play':'#pause');
 }
 if(remember)try{localStorage.setItem('vv-motion',paused?'off':'on')}catch{}
 window.arbor?.request();
}
for(const button of all('.motion'))button.onclick=()=>motion(!paused,true);
preference.onchange=()=>motion(preference.matches);
let saved;try{saved=localStorage.getItem('vv-motion')}catch{}
motion(saved?saved==='off':preference.matches);

// An opt-in ambient chord built from slow, independently moving sine tones.
const sound=$('#sound');
let audio,master,sounding=false;
function synth(){
 audio=new AudioContext();
 master=audio.createGain();master.gain.value=0;master.connect(audio.destination);
 const tones=[55,82.41,110,164.81,220.16,246.94,329.63,440.2];
 tones.forEach((frequency,i)=>{
  const tone=audio.createOscillator(),gain=audio.createGain(),lfo=audio.createOscillator(),amount=audio.createGain();
  tone.frequency.value=frequency;gain.gain.value=.065/(1+i*.4);
  amount.gain.value=gain.gain.value*.72;lfo.frequency.value=.024+i*.008;
  lfo.connect(amount).connect(gain.gain);tone.connect(gain).connect(master);lfo.start();tone.start();
 });
}
// Optional touch tones share the same muted-by-default output bus.
const toneHz=[220,246.94,293.66,329.63,369.99,440,493.88];
let lastTone=-1;
window.arborTone=(index,chord=false)=>{
 if(!sounding||!audio||document.hidden)return;
 const t=audio.currentTime;
 if(!chord&&t-lastTone<.12)return;
 lastTone=t;
 for(const j of chord?[0,2,3,5]:[index]){
  const at=t+(chord?j*.105:0);
  const voice=audio.createOscillator(),level=audio.createGain();
  voice.frequency.value=toneHz[j]*2;
  level.gain.setValueAtTime(.00001,at);
  level.gain.exponentialRampToValueAtTime(chord?.026:.035,at+.042);
  level.gain.exponentialRampToValueAtTime(.00001,at+1.23);
  voice.connect(level).connect(master);
  voice.onended=()=>{voice.disconnect();level.disconnect()};
  voice.start(at);voice.stop(at+1.28);
 }
};
let audioTimer;
function setSound(){
 if(!master)return;
 clearTimeout(audioTimer);
 const on=sounding&&!document.hidden;
 if(on)audio.resume().catch(()=>{sounding=false;setSound()});
 master.gain.setTargetAtTime(on ? .62 : 0,audio.currentTime,on ? .6 : .11);
 if(!on)audioTimer=setTimeout(()=>audio.suspend(),720);
 sound.setAttribute('aria-pressed',String(sounding));
 sound.lastElementChild.textContent=sounding?'Sound on':'Sound off';
}
sound.onclick=()=>{try{if(!audio)synth();sounding=!sounding;setSound()}catch{notice('Audio unavailable in this browser')}};
document.addEventListener('visibilitychange',setSound);

const medal=$('#medal');
medal.querySelector('.close').onclick=()=>medal.close();
medal.addEventListener('click',e=>{
 const b=medal.getBoundingClientRect();
 if(e.target===medal&&(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom))medal.close();
});
function select(group,fn){
 const buttons=all(group+' button');
 buttons.forEach((button,i)=>button.onclick=()=>{
  buttons.forEach((b,j)=>b.setAttribute('aria-pressed',String(i===j)));
  fn(i);
 });
}
select('.tech',index=>window.arbor?.skill(index));
const walkthrough=$('#work .lab');
if('IntersectionObserver' in window){
 const visibility=new IntersectionObserver(([entry])=>walkthrough.classList.toggle('on-page',entry.isIntersecting));
 visibility.observe(walkthrough);
}
const steps=['OCR reads the text printed on the product label.','Computer vision checks the size of the lettering.','LabelIQ brings the checks together in a compliance report.','A person reviews the generated report.'];
select('.steps',index=>{$('.lab').dataset.step=index;$('#step-info').textContent=steps[index];window.arbor?.step(index)});
for(const b of all('.badge'))b.onclick=()=>{
 $('#medal img').src=b.querySelector('img').src;
 $('#medal-title').textContent=b.querySelector('strong').textContent;
 $('#medal p').textContent=b.querySelector('span').textContent;
 medal.showModal();
};
let timer;
function notice(message){
 const toast=$('#toast');toast.textContent=message;toast.classList.add('show');
 clearTimeout(timer);timer=setTimeout(()=>toast.classList.remove('show'),2300);
}
for(const button of all('.copy'))button.onclick=async()=>{
 const span=button.previousElementSibling.querySelector('span'),value=span.lastChild.textContent;
 try{
  await navigator.clipboard.writeText(value);
  notice(span.querySelector('small').textContent+' copied');
 }catch{
  const range=document.createRange();range.selectNodeContents(span.lastChild);
  const selection=getSelection();selection.removeAllRanges();selection.addRange(range);
  notice('Selected for copying');
 }
};
})();
