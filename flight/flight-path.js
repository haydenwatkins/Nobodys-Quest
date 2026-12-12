'use strict';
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
const endTime=26,trail=[],notes=[];
let distance=0;
function resetFlight(){
  elapsed=stars=vy=0;altitude=.52;
  notes.length=trail.length=0;distance=0;
  for(let i=0;i<35;i++){
    const a=2+i*.58;
    notes.push({time:a,y:.53+.178*sin(i*.68)+.038*sin(i*1.37),caught:false});
  }
}
function fireworks(x,y,n){
  for(let i=0;i<n;i++){
    const a=TAU*(i/n),v=70+seed(i)*155;
    trail.push({x,y,vx:cos(a)*v,vy:sin(a)*v,life:.82});
  }
}
function animate(dt){
  clock+=dt*(gentle?.4:1);
  for(const p of trail){p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=dt*86;p.life-=dt}
  while(trail.length&&trail[0].life<=0)trail.shift();
}
function advanceFlight(dt,held,tone){
  elapsed+=dt;distance+=dt*(gentle?72:144)*(1-ease((elapsed-21)/3));
  vy+=((held?-.48:.33)-vy)*(1-Math.exp(-dt*6.5));
  altitude=clamp(altitude+vy*dt,.185,.79);
  if(altitude===.185||altitude===.79)vy=0;
  if(elapsed>=23&&elapsed-dt<23){
    fireworks(width*(portrait?.53:.74),portrait?414:247,gentle?8:38);
    tone(4);
  }
  for(const n of notes){
    if(!n.caught&&Math.abs(n.time-elapsed)<.185&&Math.abs(n.y-altitude)<.117){
      n.caught=true;fireworks(width*.28,altitude*height,gentle?4:15);
      tone(stars++);
    }
  }
}
