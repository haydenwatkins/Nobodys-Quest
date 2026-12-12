'use strict';
const el=id=>document.getElementById(id);
function read(key){
  try{return JSON.parse(localStorage.getItem(key))}catch{return null}
}
function homecoming(){
  const selected=read('nobodys-quest-active-slot');
  const slot=[1,2,3].includes(selected)?selected:1;
  const save=read('nobodys-quest-save-v2-slot-'+slot);
  const delivery=save?.delivery,parcels=Array.isArray(delivery?.parcels)?delivery.parcels:[];
  const requests=Array.isArray(save?.town?.requests)?save.town.requests:[];
  const complete=delivery?.complete===true;
  if(!complete&&!parcels.includes('present'))return {name:'Sample adventure',bridge:true,bread:true,light:true,paint:true};
  return {name:'Adventure '+slot,bridge:complete||delivery.keeper===true,bread:complete||parcels.includes('bread'),light:requests.includes('beacon'),paint:requests.includes('dragon')};
}
const home=homecoming();
el('from').textContent=home.name+'  ·  Sunrise Quay';
let inputMode='touch';
function instruction(){
  const key=inputMode==='pad'?' A':inputMode==='keyboard'?' Space':'';
  return 'Hold'+key+' to climb · Catch the lights';
}
function show(mode){
  document.activeElement?.blur();
  scene=mode;rise=false;
  for(const id of ['cover','hud','rest','pause'])el(id).hidden=true;
  if(mode==='fly'){
    el('hint').textContent=instruction();
    el('hud').hidden=el('pause').hidden=false;
  }else{
    el('rest').hidden=false;
    el('rest').querySelector('h2').textContent=mode==='pause'?'A little rest':'He flew!';
    el('message').textContent=mode==='pause'?instruction()+'. Let go to glide.':'';
    el('again').textContent=mode==='pause'?'Resume':'Fly again';
  }
}
function takeOff(){
  el('lights').textContent='✦ 0';show('fly');
}
const audioPref=read('nobodys-quest-audio-v2')||{};
let muted=audioPref.sound===false&&audioPref.music===false,ac;
const score=new Audio('two-roads.mp3');score.volume=.58;
function syncSound(){
  el('audio').textContent=muted?'×':'♫';
  el('audio').setAttribute('aria-pressed',String(!muted));
  if(muted||scene!=='fly'||audioPref.music===false&&audioPref.sound!==false)score.pause();
  else score.play().catch(()=>{});
}
function tone(i){
  if(!ac||muted||audioPref.sound===false&&audioPref.music!==false)return;
  const t=ac.currentTime,g=ac.createGain(),o=ac.createOscillator();
  o.frequency.value=440*2**([5,9,12,14,17,21,24][i%7]/12);
  g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(.115,t+.012);
  g.gain.exponentialRampToValueAtTime(.0001,t+.62);o.connect(g).connect(ac.destination);o.start();o.stop(t+.65);
}
function unlock(){
  if(!ac&&window.AudioContext)ac=new AudioContext();
  if(ac?.state==='suspended')ac.resume().catch(()=>{});
}
el('audio').onclick=()=>{unlock();muted=!muted;syncSound()};
syncSound();
function startTrip(){
  unlock();score.currentTime=0;resetFlight();
  takeOff();syncSound();
}
function pauseTrip(){if(scene==='fly'){show('pause');syncSound()}}
function play(){
  if(scene==='pause'){show('fly');syncSound()}
  else if(scene!=='fly')startTrip();
}
el('launch').onclick=el('again').onclick=play;
el('pause').onclick=pauseTrip;
canvas.onpointerdown=e=>{
  if(scene!=='fly')return;
  canvas.setPointerCapture(e.pointerId);rise=true;
};
canvas.onlostpointercapture=canvas.onpointercancel=canvas.onpointerup=()=>rise=false;
addEventListener('pointerdown',()=>{inputMode='touch'},true);
addEventListener('keydown',e=>{
  inputMode='keyboard';
  if(e.key==='Escape'&&!e.repeat){scene==='pause'?play():pauseTrip();return}
  if(!['Space','ArrowUp','Enter'].includes(e.code)||e.target.matches('button:focus-visible')&&e.code!=='ArrowUp')return;
  e.preventDefault();if(!e.repeat){if(scene==='fly')rise=true;else play()}
});
addEventListener('keyup',e=>{if(['Space','ArrowUp','Enter'].includes(e.code))rise=false});
addEventListener('blur',pauseTrip);
document.addEventListener('visibilitychange',()=>{if(document.hidden)pauseTrip()});
let lastA=false,lastPause=false,waitForRelease=false;
function gamepad(){
  const pad=Array.from(navigator.getGamepads?.()||[]).find(Boolean);
  const a=!!pad?.buttons[0]?.pressed,pause=!!pad?.buttons[9]?.pressed;
  if(a||pause)inputMode='pad';
  if(!a)waitForRelease=false;
  if(a&&!lastA&&scene!=='fly'){waitForRelease=true;play()}
  if(pause&&!lastPause){waitForRelease=a;scene==='pause'?play():pauseTrip()}
  lastA=a;lastPause=pause;
  return (a&&!waitForRelease)||pad?.axes[1]<-.3;
}
function update(dt){
  const held=gamepad()||rise;
  if(scene==='pause')return;
  animate(dt);
  if(scene!=='fly')return;
  advanceFlight(dt,held,tone);
  el('hint').hidden=elapsed>4;
  el('lights').textContent='✦ '+stars;
  if(elapsed>=endTime){show('end');syncSound();el('message').textContent=stars?'“We caught '+stars+(stars===1?' light':' lights')+'! Can we go again?” — Pip':'“We flew all the way home!” — Pip'}
}
let last=performance.now();
function frame(now){
  const dt=clamp((now-last)/1000,0,.1);last=now;
  update(dt);paintFlight();requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
