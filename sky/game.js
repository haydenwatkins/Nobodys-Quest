'use strict';
const el=id=>document.getElementById(id);
const home={bridge:true,bread:true,light:true,paint:true};
const music=soundtrack(),followers=[];
let game,paused=false,transform=0;
const playing=()=>!paused&&(scene==='quest'||scene==='fly');
const input=controls(play,togglePause,playing,toggleSound);
function setText(id,value){
  if(el(id).textContent!==value)el(id).textContent=value;
}
function show(){
  document.activeElement?.blur();
  el('cover').hidden=scene!=='cover';
  el('hud').hidden=!playing();
  const card=el('card');
  card.hidden=!paused&&scene!=='end';
  if(!card.hidden){
    card.querySelector('h2').textContent=paused?'A little rest':'All home!';
    const collection=game.pins.map(p=>p.name).join(' · ');
    card.querySelector('p').textContent=paused?(scene==='fly'?'Hold to climb. Let go to glide. Catch the lights!':el('task').textContent):
      '“He’s flying! My little Thimble!” — Pip\n✦ '+stars+' / 35     ♡ '+game.pins.length+' / 3 brooches'+(collection?'\n'+collection:'');
    setText('go',paused?'Resume':'Play again');
  }
  input.clear();music.sync(playing());
}
function play(){
  music.unlock();
  if(paused)paused=false;
  else if(!playing()){
    game=journey();followers.length=0;transform=0;
    scene='quest';resetFlight();music.rewind();
    guide('touch');
  }
  show();
}
function togglePause(){
  if(paused)play();
  else if(playing()){paused=true;show()}
}
function rest(){if(playing())togglePause()}
addEventListener('blur',rest);
document.addEventListener('visibilitychange',()=>{if(document.hidden)rest()});
el('start').onclick=el('go').onclick=play;
el('pause').onclick=togglePause;
el('mute').onclick=toggleSound;
function toggleSound(){
  const muted=music.toggle(playing());
  setText('mute',muted?'×':'♫');el('mute').setAttribute('aria-pressed',String(!muted));
};
function guide(mode){
  const g=game,flying=scene==='fly',walk=g.phase==='meadow';
  const key=mode==='keyboard'?'Space':mode==='pad'?'A':'';
  const action={meadow:'Glide',tickle:'Tickle',sniff:'Hold',sneeze:'Hold',soar:'Whee!',spark:g.canFly?'Fly':'✦',flight:'Climb'}[g.phase];
  el('steer').hidden=!walk;
  el('lift').hidden=g.form==='Patchling';
  setText('lift',action);
  el('lift').setAttribute('aria-label',action);
  setText('count',flying?'✦ '+stars:g.form==='Patchling'?'':'Lambs '+g.flock.length+'/3');
  let text;
  if(flying)text=elapsed<(portrait?1.4:4)?(key?'Hold '+key+' to climb':'Hold to climb · Let go to glide'):'';
  else if(g.form==='Patchling')text='His spark blew away! Follow the feather →';
  else if(walk){
    const route=nextStop(g);
    if(route.returning)text='← Back to the wind flowers';
    else if(transform>0)text='Kitefox! Hold '+(key||action)+' →';
    else text='Hold '+(key||action)+(g.flock.length<3?' to find the lambs →':' to reach Nimbus →');
  }else if(g.phase==='tickle')text=(key?'Press '+key+' to tickle':'Tickle')+' his nose!';
  else if(g.phase==='spark'&&!g.canFly)text='Wake up, Thimble!';
  else if(g.phase==='spark')text='The spark! '+(key?'Press '+key:'Tap Fly')+' to fly home';
  else if(g.phase==='soar')text='Up we go!';
  else text='Hold '+(key||'the button')+' to ride the sneeze!';
  setText('task',text);el('task').hidden=!text;
}
function quest(dt,keys){
  const g=game;
  g.step(dt,keys.dir,keys.hold);
  for(const event of g.events){
    music.cue(event);
    if(event==='form')transform=1;
    if(event==='lamb')followers.push({...g.flock.at(-1)});
    if(event==='flight'){scene='fly';show()}
  }
  g.events.length=0;
  transform=Math.max(0,transform-dt*.65);
  music.theme(g.t,followers.length);
  for(const [i,f] of followers.entries()){
    const k=1-Math.exp(-dt*6);
    const space=portrait?65:77;
    f.x=mix(f.x,g.x-g.dir*(110+i*space),k);
    f.y=mix(f.y,g.y-67-13*sin(i+clock*2),k);
  }
}
// Each pin leaves its own trail of thread behind the dragon.
function stitchTrail(dragonX,dragonY,scale){
  const fade=ease((elapsed-1.45)/.6)*(1-ease((elapsed-21)/.95));
  if(!fade)return;
  const colors={Peach:'#ff9972',Seashell:'#7cfce4',Crescent:'#ffda68'};
  const start=dragonX-155*scale;
  for(const [i,p] of game.pins.entries()){
    const color=colors[p.name];
    const offset=28*(i-(game.pins.length-1)*.5);
    for(let j=0;j<21;j++){
      const u=(j/21+clock*.44)%1;
      const y=dragonY+u*offset+sin(u*8-clock*4)*17-8;
      sparkle(start*(1-u),y,fade*(1-u*.7)*.8,color);
    }
  }
}
function homecomingArt(){
  const finish=ease((elapsed-22)/2);
  if(!finish)return;
  const x=width*(portrait?.48:.71),y=portrait?460:379;
  local(x,y,finish*Math.min(.96,width/560),()=>{
    local(0,-22,.88,()=>lamb(clock,true,'home'));
    for(let i=-1;i<=1;i++)local(i*78,24+sin(clock*3+i)*4,.46,()=>lamb(clock+i));
    local(-145,52,.88,()=>pip(clock));
    for(const [i,p] of game.pins.entries())local(102+52*i,-14,.83,()=>brooch(p.name));
  });
}
let last=performance.now();
function frame(now){
  const dt=clamp((now-last)/1000,0,.1);last=now;
  const keys=input.sample();
  if(!paused){
    animate(dt);
    if(scene==='quest')quest(dt,keys);
    else if(scene==='fly'){
      advanceFlight(dt,keys.hold,music.light);
      if(elapsed>=endTime){scene='end';show()}
    }
    if(playing())guide(keys.mode);
  }
  ctx.lineJoin=ctx.lineCap='round';
  if(scene==='cover')coverArt();
  else if(scene==='quest')drawMeadow();
  else{paintFlight(stitchTrail);homecomingArt()}
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
