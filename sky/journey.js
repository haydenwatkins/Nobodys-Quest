'use strict';
function journey(){
  const ground=565;
  const platforms=[
    {x:1040,y:345,w:325},{x:1820,y:260,w:360},
    {x:2310,y:405,w:250},{x:2730,y:226,w:340},
    {x:3280,y:375,w:275},{x:3860,y:304,w:320}
  ];
  const flowers=[{x:710,top:245},{x:1470,top:139},{x:2160,top:282},{x:2540,top:127},{x:3060,top:127},{x:3590,top:194}];
  const lambs=[{x:990,y:316},{x:1805,y:231},{x:2770,y:197}];
  const pins=[{x:1190,y:492,name:'Peach'},{x:2310,y:371,name:'Seashell'},{x:3020,y:142,name:'Crescent'}];
  const g={phase:'meadow',age:0,x:140,y:ground,vy:0,dir:1,t:0,form:'Patchling',flock:[],pins:[],flowers,platforms,lambs,treasures:pins,ground,
    events:[],step,canFly:false,spread:false,walking:false};
  const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
  let wasHeld=false;
  function enter(phase){
    g.age=0;g.phase=phase;g.events.push(phase);
  }
  function meetNimbus(dt,pressed,hold){
    g.walking=false;g.dir=1;
    if(g.phase==='tickle'&&pressed)enter('sniff');
    if(g.phase==='sniff'&&g.age>=1.3)enter('sneeze');
    if(g.phase==='sneeze'){
      if(hold&&g.age>=.35)enter('soar');
      else if(g.age>1.5)enter('tickle');
    }
    g.spread=g.phase==='soar';
    g.grounded=false;
    if(g.phase==='soar'){
      g.y=304-150*Math.sin(Math.min(g.age/1.15,1)*Math.PI/2);
      if(g.age>=1.15)enter('spark');
    }else if(g.phase==='spark'){
      g.y=154+150*Math.min(g.age,1)**2;
      if(g.canFly&&pressed)enter('flight');
      g.canFly=g.age>=1;
    }else g.y=Math.min(304,g.y+dt*180);
    g.grounded=g.y===304;
  }
  function step(dt,dir,hold){
    g.t+=dt;g.age+=dt;
    const pressed=hold&&!wasHeld;
    wasHeld=hold;
    if(g.phase!=='meadow'){meetNimbus(dt,pressed,hold);return}
    const previous=g.y;
    g.walking=!!dir;
    if(dir)g.dir=Math.sign(dir);
    g.x=clamp(g.x+190*dt*clamp(dir,-1,1),65,4040);
    if(g.form==='Patchling'&&g.x>=450){
      g.form='Kitefox';g.events.push('form');
    }
    g.spread=hold&&g.form==='Kitefox';
    const breeze=g.spread&&flowers.find(f=>Math.abs(f.x-g.x)<109);
    if(breeze)g.vy=Math.max(-340,g.vy-dt*1800);
    else g.vy=Math.min(g.spread?102:600,g.vy+dt*(g.spread?1120:1500));
    g.y+=g.vy*dt;
    if(breeze&&g.y<breeze.top&&previous>=breeze.top){g.y=breeze.top;g.vy=0}
    let floor=ground;
    for(const p of platforms){
      if(Math.abs(g.x-p.x)<=p.w/2&&previous<=p.y&&g.y>=p.y)floor=Math.min(floor,p.y);
    }
    if(g.y>=floor){g.y=floor;g.vy=0}
    if(g.y<127){g.y=127;g.vy=0}
    g.grounded=g.y===floor;
    if(g.flock.length===3&&g.x>=3780&&g.y<=305){g.x=3780;enter('tickle')}
    for(const item of [...lambs,...pins]){
      if(Math.hypot(g.x-item.x,g.y-30-item.y)>62)continue;
      const collection=item.name?g.pins:g.flock;
      if(collection.includes(item))continue;
      collection.push(item);g.events.push(item.name?'pin':'lamb');
    }
  }
  return g;
}
function nextStop(g){
  const missed=g.lambs.findIndex(l=>!g.flock.includes(l));
  const target=g.lambs[missed]||{x:3834,y:230};
  const flower=g.flowers[[0,1,3][missed]??5];
  const tooLow=g.y>target.y+90&&g.x>flower.x+90;
  const turningBack=g.dir<0&&g.x>flower.x-100;
  if(tooLow||turningBack||g.x>target.x+60)return {x:flower.x-85,y:496,returning:true};
  return target;
}
if(typeof module!=='undefined')module.exports={journey,nextStop};
