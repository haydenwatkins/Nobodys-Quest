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
const canvas=document.querySelector('canvas'),ctx=canvas.getContext('2d');
const gentle=matchMedia('(prefers-reduced-motion:reduce)').matches;
let width,height,portrait,scene='cover',clock=0,elapsed=0,rise=false,altitude=.52,vy=0,stars=0;
function size(){
  const scale=Math.min(devicePixelRatio||1,2,1800/Math.max(innerWidth,innerHeight));
  canvas.width=innerWidth*scale;canvas.height=innerHeight*scale;
  height=720;width=height*canvas.width/canvas.height;portrait=width/height<=1.2;
  ctx.setTransform(canvas.height/height,0,0,canvas.height/height,0,0);
}
size();addEventListener('resize',size);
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
  elapsed=stars=vy=0;altitude=.52;el('lights').textContent='✦ 0';show('fly');
}
const TAU=2*Math.PI,{sin,cos,PI}=Math;
const clamp=(n,l=0,h=1)=>Math.max(l,Math.min(n,h));
const mix=(a,b,t)=>a+(b-a)*t;
function ease(t){t=clamp(t);return t*t*(3-2*t)}
function seed(i){return (sin(i*193.22+4)*43171.71%1+1)%1}
function gradient(y,h,...colors){
  const g=ctx.createLinearGradient(0,y,0,y+h);colors.forEach((color,i)=>g.addColorStop(i/(colors.length-1),color));return g;
}
function fill(path,color,border,w=2){
  ctx.fillStyle=color;ctx.fill(path);
  if(border){ctx.lineWidth=w;ctx.strokeStyle=border;ctx.stroke(path)}
}
function shape(d,...styles){fill(new Path2D(d),...styles)}
function line(d,color,w=2){
  ctx.lineWidth=w;ctx.strokeStyle=color;ctx.stroke(new Path2D(d));
}
function oval(x,y,w,h,...styles){
  const p=new Path2D();p.ellipse(x,y,w,h,0,0,TAU);fill(p,...styles);
}
function rect(x,y,w,h,c){ctx.fillStyle=c;ctx.fillRect(x,y,w,h)}
function local(x,y,scale,fn,rot=0){
  ctx.save();ctx.translate(x,y);ctx.scale(scale,scale);ctx.rotate(rot);fn();ctx.restore();
}
function glow(x,y,r,c){
  const g=ctx.createRadialGradient(x,y,0,x,y,r);
  g.addColorStop(0,c);g.addColorStop(1,c.slice(0,7)+'00');rect(x-r,y-r,r*2,r*2,g);
}
const shine=new Path2D('M0 -13 Q2 -2 10 0 Q2 2 0 13 Q-2 2 -10 0 Q-2 -2 0 -13');
function sparkle(x,y,n,c='#fff5b4'){
  local(x,y,n,()=>fill(shine,c));
}
const ink='#382244',cream='#fff2c4',gold='#ffc864',berry='#bf4160';
function wing(flap,paint){
  ctx.save();ctx.scale(1,flap);
  shape('M0 0 Q-6 -68 -107 -94 Q-90 -56 -119 -26 Q-86 -31 -77 -5 Q-49 -16 -37 5 Q-18 -1 0 9Z',paint?gradient(-90,100,'#fdadbb','#ae65ba','#553778'):gradient(-90,100,cream,gold,'#be5c45'),ink,5);
  line('M-2 -1 Q-13 -65 -106 -94 M-2 0 Q-45 -48 -116 -27 M-3 3 Q-36 -14 -76 -5',gold,4);
  line('M-22 -5 Q-70 -38 -108 -31 M-14 -13 Q-53 -63 -93 -79','#fff3c8',2);
  sparkle(-68,-45,.85);sparkle(-44,-32,.45);
  ctx.restore();
}
function patchling(t){
  shape('M-4 -35 Q-41 -54 -75 -30 L-64 -26 L-78 -19 Q-53 -15 -9 -27Z','#3bb9b4',ink,4);
  line('M-11 -33 Q-33 -42 -62 -29','#98f4d6',3);
  oval(0,-13,21,26,'#398487',ink,4);
  oval(3,-1,7,13,'#554665',ink,3);
  shape('M-22 -40 Q-38 -53 -27 -87 L-11 -78 Q21 -87 28 -62 Q40 -29 3 -26 Q-14 -25 -22 -40',gradient(-78,50,'#fffbea','#fddfae','#b18e91'),ink,4);
  shape('M-21 -67 L-8 -69 L-5 -56 L-19 -55Z','#e99751',ink,2);
  line('M-19 -72 Q-5 -49 -12 -33','#ab796d',2);
  line('M-15 -59 l9 -3 M-14 -49 l8 -2 M-15 -39 l8 -2',cream,2);
  oval(17,-49,3,sin(t*2)>.985?1:6,ink);oval(13,-42,5,2,'#fc9386');
  line('M21 -42 Q24 -40 26 -43',ink,1.6);
  line('M-3 -28 Q14 -22 25 -31','#68d8c0',7);
  oval(22,-23,8,7,'#ffebc9',ink,3);
}
function dragon(t,flying){
  const flap=.68+.36*sin(t*(flying?9:3)),paint=home.paint;
  const honey=gradient(-61,99,'#ffe597','#ef9942','#be543d');
  local(18,-17,.87,()=>wing(flap,paint),.44);
  for(let i=0;i<7;i++){
    const x=-59-i*17,y=8-i*4+sin(t*3-i*.5)*7;
    local(x,y,1-i*.085,()=>{
      shape('M0 0 L-14 -38 L18 -6Z',berry,ink,3);
      oval(0,0,24,17,'#d8733c',ink,3);
      line('M-12 -10 Q-4 0 -12 9',gold,3);
      if(i===6)sparkle(-28,0,1.9);
    });
  }
  for(const x of [-45,40])local(x,flying?31:44,1,()=>{
    oval(0,0,18,18,'#522d48',ink,4);oval(0,0,12,12,'#d97645','#ffcf77',3);
    line('M-10 0 H10 M0 -10 V10','#ffe7a8',3);oval(0,0,5,5,ink);
  },t*(flying?1:3));
  shape('M-88 4 Q-48 -42 25 -31 L54 -82 L100 -51 Q100 38 34 44 Q-46 53 -88 4Z',honey,ink,5);
  shape('M-65 22 Q44 61 77 -21 Q72 72 -65 22','#ffdb86');
  line('M-50 1 Q0 -6 37 4 M-26 15 Q-6 6 24 14 M32 35 Q45 27 39 17','#ac513a',2);
  local(-6,-27,1,()=>patchling(t),-.09);
  local(-18,3,.9,()=>wing(flap,paint),-.12);
  oval(-19,3,11,11,gold,ink,3);oval(-19,3,5,5,cream,'#ae543d',2);
  local(80,-53+sin(t*3)*2,1,()=>{
    shape('M-25 -17 L-55 -37 L-48 -12 L-64 -17 L-50 7 L-31 12Z',berry,ink,4);
    shape('M-21 -15 Q-46 -42 -38 -62 Q-23 -42 4 -38 L-5 -16',gold,ink,4);
    shape('M-31 26 Q-51 -19 -14 -36 Q25 -54 37 -11 Q72 -10 64 18 Q60 38 17 35 Q-20 37 -31 26Z',honey,ink,5);
    shape('M0 23 Q34 35 64 12 Q63 38 10 34Z','#fff0a7');
    line('M-32 -9 Q-8 -47 23 -25','#fff4c2',5);
    oval(7,-6,11,13,ink);oval(11,-11,4,4,'white');oval(5,0,2,2,'#ffcf7a');
    oval(-8,11,10,5,'#ff8168');oval(48,2,4,3,'#803443');
    line('M21 15 Q34 28 63 12',ink,3);
    shape('M35 21 l6 7 l3 -8Z',cream,ink,1.5);
    line('M-23 -10 Q-31 -2 -20 6 M-17 -9 Q-23 -2 -16 1','#bf6140',2);
  },sin(t*2)*.05);
}
function house(x,y,n,baker=false){
  local(x,y,n,()=>{
    rect(-23,-42,46,44,'#352850');rect(-20,-40,40,37,'#815069');
    rect(-14,-72,9,28,'#342749');
    shape('M-32 -39 L-4 -72 L32 -39Z','#b64356','#402453',4);
    line('M-32 -40 L-4 -72 L30 -40','#ffb267',3);
    if(baker&&home.bread)for(let i=0;i<4;i++){
      const s=(clock*.45+i/4)%1;ctx.globalAlpha=(1-s)*.55;oval(-10+s*16,-78-s*40,5+6*s,5+5*s,'#ffdcc1');ctx.globalAlpha=1;
    }
    for(const dx of [-12,8]){
      rect(dx,-31,7,10,!baker||home.bread?'#ffd679':'#31264b');
      if(!baker||home.bread)glow(dx+3,-26,18,'#ff985677');
    }
    if(baker){oval(0,-14,14,8,'#9a4b32',ink);line('M-7 -17 l2 5 M0 -18 l2 5 M6 -17 l2 4',cream,2)}
  });
}
function beacon(x,y){
  local(x,y,1,()=>{
    shape('M-22 0 L-12 -101 H12 L22 0Z','#fce2ba',ink,4);
    shape('M-16 -60 L15 -76 L17 -46 L-19 -29Z','#cb485f');
    rect(-16,-119,32,22,ink);rect(-10,-116,20,15,home.light?'#fffbbc':'#453c66');
    shape('M-22 -118 L0 -139 L22 -118Z',berry,ink,4);
    if(home.light){
      glow(0,-110,60,'#ffe99bfa');
      shape('M0 -110 L-290 -130 L-280 -55Z','#fff4bd2b');
    }
  });
}
function coast(distance,finish){
  const sky=gradient(0,574,'#0e1846','#363374','#ad5782','#ff986e','#ffd898');
  rect(0,0,width,720,sky);
  const moon=width*(portrait?.64:.742);
  glow(moon,portrait?408:255,320,'#ffaf8677');
  oval(moon,portrait?408:255,portrait?100:144,portrait?100:144,gradient(155,300,'#fffcd2','#ffcb84'));
  for(let i=1;i<105;i++){
    const x=seed(i)*width,y=seed(i+40)*455;
    sparkle(x,y,(.15+.4*seed(i+6))*(1+.32*sin(clock*2+i)));
  }
  for(let i=0;i<11;i++){
    const x=(seed(i+2)*(width+390)-distance*.07%(width+390)+width+390)%(width+390)-190;
    const y=127+seed(i+8)*316;
    oval(x,y,58+seed(i)*120,2,'#ffe0ae45');oval(x+34,y+10,55,1,'#ffffff52');
  }
  for(let k=0;k<3;k++){
    const path=new Path2D();path.moveTo(-2,600);
    for(let x=-2;x<=width+12;x+=10){
      const s=x+distance*(.09+.115*k);
      path.lineTo(x,424+47*k+sin(s*.012+k)*42+sin(s*.033)*19+sin(s*.11)*6);
    }
    path.lineTo(width+10,604);fill(path,['#a05576','#674975','#40365f'][k]);
  }
  rect(0,553,width,175,gradient(553,167,'#ee8e83','#76537f','#222c57'));
  for(let i=0;i<80;i++)rect(seed(i)*width,555+seed(i+11)*133,seed(i+3)*47+5,1,'#ffe6b852');
  for(let i=0;i<33;i++)rect(moon+sin(i*9+clock)*49-23,555+i*4,18+seed(i)*51,2,'#fff3b9aa');
  const span=Math.max(width,930),offset=scene==='cover'?0:span*ease(elapsed/7)*(1-ease((elapsed-17)/7));
  if(offset<width*.72+190){
    local(-offset,0,1,()=>{
      const a=width*.24,b=width*.76;
      if(home.bridge){
        rect(a-94,543,b-a+160,9,ink);
        for(let v=a;v<b;v+=40){
          rect(v,552,7,33,ink);rect(v+2,531,3,12,ink);
          oval(v+3,531,3,3,gold);
        }
      }
      oval(a,566,151,27,'#2a284f');oval(b,571,111,20,'#312450');
      for(let i=-2;i<3;i++)house(a+i*(portrait?28:43),562,(portrait?.7:1)+seed(i+8)*.49,i===0);
      house(b+42,569,.86);beacon(b,564);
    });
  }
  for(let i=-1;i<width/67+3;i++){
    const x=i*67-(distance*1.4)%67;
    oval(x,713,85,45+sin((i+Math.floor(distance*1.4/67))*13)*32,'#151a39');
  }
  if(scene==='cover'||finish>0){
    const g=ctx.createLinearGradient(0,0,portrait?0:width*.62,portrait?394:0);
    g.addColorStop(0,'#101339a3');g.addColorStop(.75,'#21183e56');g.addColorStop(1,'#11123400');rect(0,0,width,720,g);
  }
}
const endTime=26,trail=[],notes=[];
let distance=0;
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
  unlock();score.currentTime=0;notes.length=trail.length=0;distance=0;
  for(let i=0;i<35;i++){
    const a=2+i*.58;
    notes.push({time:a,y:.53+.178*sin(i*.68)+.038*sin(i*1.37),caught:false});
  }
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
function fireworks(x,y,n){
  for(let i=0;i<n;i++){
    const a=TAU*(i/n),v=70+seed(i)*155;
    trail.push({x,y,vx:cos(a)*v,vy:sin(a)*v,life:.82});
  }
}
function update(dt){
  const held=gamepad()||rise;
  if(scene==='pause')return;
  clock+=dt*(gentle?.4:1);
  for(const p of trail){p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=dt*86;p.life-=dt}
  while(trail.length&&trail[0].life<=0)trail.shift();
  if(scene!=='fly')return;
  elapsed+=dt;distance+=dt*(gentle?72:144)*(1-ease((elapsed-21)/3));
  vy+=((held?-.48:.33)-vy)*(1-Math.exp(-dt*6.5));
  altitude=clamp(altitude+vy*dt,.185,.79);
  if(altitude===.185||altitude===.79)vy=0;
  el('hint').hidden=elapsed>4;
  if(elapsed>=23&&elapsed-dt<23){
    fireworks(width*(portrait?.53:.74),portrait?414:247,gentle?8:38);
    tone(4);
  }
  for(const n of notes){
    if(!n.caught&&Math.abs(n.time-elapsed)<.185&&Math.abs(n.y-altitude)<.117){
      n.caught=true;fireworks(width*.28,altitude*height,gentle?4:15);
      tone(stars++);el('lights').textContent='✦ '+stars;
    }
  }
  if(elapsed>=endTime){show('end');syncSound();el('message').textContent=stars?'“We caught '+stars+(stars===1?' light':' lights')+'! Can we go again?” — Pip':'“We flew all the way home!” — Pip'}
}
function flyby(){
  // The cart road, a windmill and a flotilla lead back to the quay.
  if(elapsed<1||scene==='cover')return;
  for(const [i,time] of [4,11,18].entries()){
    const x=width*(.5+(time-elapsed)*.21);
    if(x< -280||x>width+280)continue;
    local(x,677,.94,()=>{
      if(i===0){
        oval(0,10,207,48,'#202145');
        for(let j=-2;j<=2;j++){
          const y=-116+sin(j*5)*32,tx=j*78;
          rect(tx-7,y,14,-y,'#47243f');
          for(let k=0;k<5;k++)oval(tx+cos(k*1.25)*29,y+sin(k*1.25)*22,34,35,'#183955');
          for(let k=0;k<6;k++)oval(tx+cos(k)*42,y+sin(k)*31,5,6,'#fa755b');
        }
        rect(-61,-70,115,33,'#a75345');rect(-63,-75,120,8,gold);
        for(const w of [-39,36]){oval(w,-34,21,21,ink,'#e4a253',4);oval(w,-34,6,6,gold)}
        for(let j=-1;j<=1;j++)rect(j*36-15,-99,30,24,'#e6ad65');
      }else if(i===1){
        oval(0,18,190,52,'#262752');
        shape('M-50 -26 L-23 -183 H23 L50 -26Z','#d58269',ink,5);
        shape('M-49 -163 L0 -231 L49 -163Z','#78304f',ink,4);
        rect(-9,-89,18,24,'#ffde84');glow(0,-77,47,'#ffc65e99');
        for(let k=0;k<4;k++)local(0,-155,1,()=>{
          shape('M-6 0 L-7 -112 L23 -112 L11 -30 L-1 -30 L0 0Z','#ffdfa3',ink,3);
          for(let z=-100;z< -30;z+=18)line('M-6 '+z+' h18','#d58a59',2);
        },clock*.65+k*PI/2);
        oval(0,-155,10,10,gold,ink,4);
      }else{
        for(let j=-1;j<=1;j++)local(j*123,-18+sin(clock*2+j)*6,j===0?1.45:.75,()=>{
          shape('M-53 -20 H57 L34 4 H-35Z','#442749',gold,2);
          rect(-2,-122,4,102,ink);
          shape('M-6 -114 L-6 -33 L-51 -33Z','#e76857',ink,3);
          shape('M5 -103 Q48 -60 44 -31 L5 -31Z','#ffd593',ink,3);
          glow(0,-123,24,'#ffed77ee');sparkle(0,-123,1);
        },sin(clock*2+j)*.04);
      }
    });
  }
}
function constellation(){
  if(elapsed<21)return;
  const center=width*(portrait?.53:.74),cy=portrait?414:247;
  const progress=ease((elapsed-21)/2.5);
  const opacity=ctx.globalAlpha;
  ctx.globalAlpha=progress*.65;rect(0,0,width,720,gradient(0,700,'#071745','#26205f','#a74162'));
  ctx.globalAlpha=opacity;
  for(let i=0;i<stars;i++){
    const t=clamp((elapsed-21-i*.033)/2);
    const theta=TAU*(i*.38+t);
    const r=Math.min(width*.46,267);
    const x=mix(width*.28,center,ease(t))+cos(theta)*r*t;
    const y=mix(altitude*height,cy,ease(t))+sin(theta)*r*.72*t;
    glow(x,y,20,'#ffd28788');sparkle(x,y,.94+.3*sin(clock*4+i));
  }
}

function skyDragon(progress){
  const k=Math.min(width/(portrait?590:1020),portrait?.88:1.12);
  local(width*(portrait?.53:.74),portrait?414:247,k,()=>{
    ctx.globalAlpha=progress;
    const outline='M-242 25 Q-143 83 -96 -19 Q-144 -50 -173 -137 Q-78 -146 0 -60 Q34 -103 98 -102 L119 -147 L137 -108 Q160 -100 165 -71 L210 -55 L188 -28 L118 -32 Q78 92 3 80 Q-24 110 -49 95 Q-191 132 -242 25Z';
    ctx.shadowColor=gold;ctx.shadowBlur=18;
    shape(outline,'#38277999','#fff6ac',3);
    line('M-95 -16 Q-69 -48 -4 -58 M-50 -35 L-149 -119 M-107 -17 Q-69 44 12 23 Q68 7 97 -56',gold,3);
    sparkle(136,-74,1.6);
    for(let i=0;i<16+stars;i++){
      const x=seed(i+3)*478-248,y=seed(i+11)*248-149;
      sparkle(x,y,.45+seed(i)*.95+.27*sin(clock*4+i));
    }
  });
}
function paint(){
  ctx.lineJoin=ctx.lineCap='round';
  const title=scene==='cover',finish=ease((elapsed-22)/2),launch=title?0:ease(elapsed/1.45);
  coast(distance,finish);flyby();constellation();
  const heroScale=Math.min(width/490,1.24),small=Math.min(width/1600,.45);
  const x=mix(width*(portrait?.54:.744),width*.28,launch)+finish*width*(portrait?.26:.43);
  const y=mix(mix(portrait?453:319,altitude*720,launch),portrait?586:498,finish)+sin(clock*3)*5;
  const scale=mix(heroScale,small,launch)+finish*.22;
  if(finish)skyDragon(finish);
  if(!title){
    for(const n of notes){
      const dx=n.time-elapsed,nx=width*(.28+dx*.42),ny=n.y*height;
      if(n.caught||nx<-26||nx>width+26)continue;
      glow(nx,ny,38,'#ffcf389c');oval(nx,ny,18,18,'#d96843','#ffe99a',3);
      sparkle(nx,ny,1+.2*sin(clock*6),cream);
    }
  }
  for(const p of trail)if(p.life>0)sparkle(p.x,p.y,p.life);
  for(let i=1;i<30;i++){
    const j=i/30;
    sparkle(x-(151+j*220)*scale,y+scale*(Math.sin(i*.32+clock*5)*24-14),scale*(1-j)*(.38+seed(i)*.9),i%3?cream:'#65fce2');
  }
  local(x,y,scale,()=>dragon(clock,!title),finish?0:title?-.12:vy*.49);
}
let last=performance.now();
function frame(now){
  const dt=clamp((now-last)/1000,0,.1);last=now;
  update(dt);paint();requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
