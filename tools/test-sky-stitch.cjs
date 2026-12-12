const test=require('node:test'),assert=require('node:assert/strict');
const {journey,nextStop}=require('../sky/journey.js');
function move(g,seconds,dir=0,held=false){
  for(let i=0;i<Math.round(seconds*60);i++)g.step(1/60,dir,held);
}
test('Patchling walks from Pip to the feather and needs the breeze to reach the first lamb',()=>{
  const g=journey();
  assert.equal(g.form,'Patchling');
  move(g,3,1);
  assert.equal(g.form,'Kitefox');
  assert.equal(g.flock.length,0);
  move(g,1.5,0,true);
  assert.ok(g.y<295,'flower wind lifts an open coat');
  move(g,1.5,1,true);
  assert.equal(g.flock.length,1);
});
test('a missed family can be found by walking back and holding the coat open',()=>{
  const g=journey();move(g,22,1);
  assert.equal(g.flock.length,0);assert.equal(g.phase,'meadow');
  move(g,21,-1);move(g,21,1,true);
  assert.equal(g.flock.length,3);assert.equal(g.phase,'tickle');
  move(g,4,0,true);assert.equal(g.phase,'tickle','held glide cannot tickle');
  move(g,.4);move(g,.3,0,true);assert.equal(g.phase,'sniff');
  move(g,3);assert.equal(g.phase,'tickle','a missed sneeze leaves a retry');
  move(g,4,0,true);assert.equal(g.phase,'spark');
  move(g,2,0,true);assert.equal(g.phase,'spark','a held press cannot launch');
  move(g,.2);move(g,.2,0,true);assert.equal(g.phase,'flight');
});
test('a deliberate detour finds a brooch just once before rejoining the trail',()=>{
  const g=journey();move(g,5.5,1);
  assert.deepEqual(g.pins.map(p=>p.name),['Peach']);
  move(g,2.5,-1);move(g,2.5,1);assert.equal(g.pins.length,1);
});
test('a collector can bring all three brooches to Nimbus in one trip',()=>{
  const g=journey();
  const walk=(x,hold)=>move(g,Math.abs(x-g.x)/190,Math.sign(x-g.x),hold);
  walk(1020,true);walk(1210,false);move(g,.6);walk(1470,true);move(g,1,0,true);
  walk(2180,true);walk(2310,false);move(g,.6);
  walk(2540,true);move(g,1,0,true);walk(3850,true);
  assert.deepEqual(g.pins.map(p=>p.name),['Peach','Seashell','Crescent']);
  assert.equal(g.phase,'tickle');
});
test('the high route and the sneeze lift work across different frame rates',()=>{
  for(const hz of [10,24,30,60,90,120]){
    const g=journey();
    for(let i=0;i<21*hz;i++)g.step(1/hz,1,true);
    assert.equal(g.phase,'tickle');
    assert.ok(g.pins.some(p=>p.name==='Crescent'));
    move(g,.4);move(g,2.5,0,true);
    assert.equal(g.phase,'soar');assert.ok(g.y<185);
  }
});

test('the return sign leads far enough back to ride the whole updraft',()=>{
  const g=journey();
  move(g,21,1);
  for(let i=0;i<1500&&nextStop(g).returning;i++)g.step(1/60,-1,false);
  assert.ok(g.x<670&&g.x>550);
  move(g,21,1,true);
  assert.equal(g.phase,'tickle');
});
test('pressing on the very last frame of the sneeze cannot skip the spark',()=>{
  const g=journey();move(g,21,1,true);move(g,.3);move(g,1.9,0,true);
  assert.equal(g.phase,'soar');
  while(g.age+1/60<1.15)g.step(1/60,0,false);
  g.step(1/60,0,true);
  assert.equal(g.phase,'spark');
  move(g,1,0,true);assert.equal(g.phase,'spark');
  move(g,.1);move(g,.1,0,true);assert.equal(g.phase,'flight');
});
test('a quick second press leaves time for the spark to reach Thimble',()=>{
  const g=journey();move(g,21,1,true);move(g,.3);move(g,3,0,true);
  assert.equal(g.phase,'spark');move(g,.1);move(g,.1,0,true);
  assert.equal(g.phase,'spark');
  move(g,1.2);move(g,.1,0,true);assert.equal(g.phase,'flight');
});
