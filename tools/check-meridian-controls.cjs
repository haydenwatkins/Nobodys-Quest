#!/usr/bin/env node
'use strict';
// Meridian must stay readable beside the east wall on a phone held sideways.
// Original RAF, AI, physics and pointer input. The earned portfolio, first-trial
// checkpoint, phase health and Patchling's endless hearts are supplied.
//
// node tools/check-meridian-controls.cjs URL OUT [--webkit] [--arcade] [--baseline]
//   --arcade    URL is a built Pocket Arcade; play inside its game frame.
//   --baseline  Record how much is covered without requiring see-through buttons.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const playwright=require(require.resolve('playwright',{paths:[process.env.CODEX_PRIMARY_RUNTIME_NODE_MODULES||'node_modules']}));
const [url,out]=process.argv.slice(2),flag=n=>process.argv.includes('--'+n);
const arcade=flag('arcade'),baseline=flag('baseline'),engine=flag('webkit')?'webkit':'chromium';
const label=(arcade?'arcade':'standalone')+'-'+engine+(baseline?'-before':'-after');
const phones=[[667,375],[568,320],[844,390],[1024,768]];

(async()=>{
 fs.mkdirSync(out,{recursive:true});
 const executablePath=engine==='chromium'?process.env.CHROMIUM_EXECUTABLE_PATH:undefined;
 const browser=await playwright[engine].launch({headless:true,...(executablePath?{executablePath}:{})});
 const report={label,url,phones:[]};
 try{
  for(const phone of phones)report.phones.push(await touchPhone(...phone));
  report.keyboard=await keyboard();
  console.log(JSON.stringify(report,null,1));
 }finally{await browser.close();}

 async function open(options){
  const context=await browser.newContext(options),page=await context.newPage(),errors=[];
  page.setDefaultTimeout(20000);
  page.on('pageerror',e=>errors.push(e.message));
  let f;
  const enter=async()=>{
   if(arcade){
    await page.locator('[data-act="play:patchling"]').first().click();
    await page.locator('[data-act="start:0"]').first().click();
    const el=page.locator('iframe.patchling-frame');await el.waitFor();
    f=await (await el.elementHandle()).contentFrame();
    await f.waitForSelector('#save-slots .save-slot-card');
   }else f=page.mainFrame();
   await f.waitForFunction(()=>typeof G!=='undefined'&&G.state?.player);
   if(await f.evaluate(()=>!!G.saveSlotScreenOpen))await f.locator('[data-save-slot="1"]').first().click();
   await f.waitForFunction(()=>!G.saveSlotScreenOpen);
   await page.waitForTimeout(400);
  };
  await page.goto(url);
  const offline=arcade||/\/Nobodys-Quest\//.test(url);
  if(offline){
   // The public worker waits for the next visit instead of taking over.
   await page.evaluate(()=>navigator.serviceWorker.ready);
   if(arcade)await page.waitForSelector('#offlineBadge[data-offline="ready"]',{state:'attached'});
   await context.setOffline(true);await page.reload();
   await page.waitForFunction(()=>!!navigator.serviceWorker.controller);
  }
  await enter();
  const drain=async()=>{
   for(let i=0;await f.evaluate(()=>G.ui.dialogueOpen||G.storyEndingOpen);i++){
    if(i===60)assert.fail('dialogue did not finish');
    if(await f.evaluate(()=>!!G.storyEndingOpen)){await f.locator('[data-ending-close]').click();continue;}
    if(options.hasTouch){const v=page.viewportSize();await page.touchscreen.tap(v.width/2,v.height/2);}else await page.keyboard.press('Space');
    await page.waitForTimeout(170);
   }
  };
  await drain();
  return {context,page,errors,enter,drain,offline,frame:()=>f};
 }

 // Same supplied checkpoint as check-meridian-roads-realtime.cjs.
 async function checkpoint(f){
  await f.evaluate(()=>{
   Object.assign(G.state.opening,{started:true,version:2,complete:true});G.state.delivery.complete=true;
   if(!G.state.items.includes('trophy-heartwood-crown')){
    G.state.items.push('trophy-heartwood-crown',...Object.keys(G.WORLDWAKE_MARKS));
    G.state.worldwake=G.normalizeWorldwake(undefined,{items:G.state.items});
    G.state.claimedForms.push(...G.formOrder.slice(0,8));
    G.questsDone.push(...G.formOrder.slice(0,8).flatMap((id,i)=>G.forms[id].quests.slice(0,i<3?4:2).map(q=>q.id)));
   }
   if(!G.finalExamMastery().ready)throw Error('earned portfolio missing');
   G.setForm('nobody');G.world.load('godTrial');
   window.boss=G.state.enemies.find(e=>e.id==='godAvatar');
   Object.assign(G.state.player,{x:boss.x+40,y:boss.y+70});
   if(window.uses)return;
   window.uses=0;window.keep=true;
   G.events.on('abilityUse',()=>uses++);
   const move=G.updatePlayer;G.updatePlayer=dt=>{if(keep)G.state.player.damageTaken=0;move(dt);};
   // Independent check: live element boxes against the drawn sprite box.
   window.watch=()=>({frames:0,overlapFrames:0,opaqueFrames:0,wrong:0,most:{},clear:0});
   window.seen=watch();window.now={};
   const hud=G.ui.drawHUD;G.ui.drawHUD=cam=>{
    const view=document.getElementById('game').getBoundingClientRect(),k=view.width/G.W,e=boss;
    const live=G.state.mapId==='godTrial'&&G.state.enemies.includes(e)&&e.bossEngaged&&!e.dead;
    const m=G.spriteMetrics(e.def.sprite),x=e.x+(e.hitKickX||0)-cam.x,y=e.y+(e.hitKickY||0)-cam.y;
    let any=false,opaque=false,wrong=false;now={};
    for(const id of ['btn-a','btn-b','btn-c','btn-swap','btn-ultimate']){
     const el=document.getElementById(id),b=el.getBoundingClientRect(),css=getComputedStyle(el);
     if(!b.width||css.visibility==='hidden')continue;
     const w=Math.min(x+m.w/2,(b.right-view.left)/k)-Math.max(x-m.w/2,(b.left-view.left)/k);
     const h=Math.min(y,(b.bottom-view.top)/k)-Math.max(y-m.h,(b.top-view.top)/k);
     const part=live&&w>0&&h>0?w*h/(m.w*m.h):0,faded=/opacity\((25%|0\.25)\)/.test(css.filter);
     now[id]={part,faded};
     if(part){any=true;seen.most[id]=Math.max(seen.most[id]||0,Math.round(part*100));if(!faded)opaque=true;}
     // Half a pixel at an edge can round either way.
     if((part&&!faded&&Math.min(w,h)>1)||(!live||w<-1||h<-1)&&faded)wrong=true;
    }
    seen.frames++;if(any)seen.overlapFrames++;else seen.clear++;if(opaque)seen.opaqueFrames++;if(wrong)seen.wrong++;
    hud(cam);
   };
  });
 }

 async function touchPhone(width,height){
  const o=await open({viewport:{width,height},hasTouch:true,...(engine==='chromium'?{isMobile:true}:{})});
  const {page,context,errors,drain}=o;let f=o.frame();
  const shot=n=>page.screenshot({path:path.join(out,`${label}-${width}x${height}-${n}.png`)});
  const result={size:width+'x'+height,phases:{}};
  await checkpoint(f);await drain();
  // Page coordinates also work inside the Arcade frame.
  const center=async sel=>{const b=await f.locator(sel).boundingBox();return {x:b.x+b.width/2,y:b.y+b.height/2};};
  const joy=await center('#joy-zone');let held=false;
  const release=async()=>{if(held){await page.mouse.up();held=false;}};
  // Hold the real joystick. Meridian follows by herself.
  async function steer(x,y,done,ms=14000){
   const end=Date.now()+ms;
   while(Date.now()<end){
    const s=await f.evaluate(()=>({x:G.state.player.x,y:G.state.player.y,talk:!!G.ui.dialogueOpen,covered:Object.values(now).reduce((n,b)=>n+b.part,0)}));
    if(s.talk){await release();await drain();continue;}
    if(done(s)){await release();return s;}
    const dx=x-s.x,dy=y-s.y,d=Math.hypot(dx,dy);
    if(d<6)await release();
    else{if(!held){await page.mouse.move(joy.x,joy.y);await page.mouse.down();held=true;}await page.mouse.move(joy.x+dx/d*40,joy.y+dy/d*40);}
    await page.waitForTimeout(25);
   }
   await release();return null;
  }
  // Freeze simulation only; the original renderer keeps drawing.
  const freeze=on=>f.evaluate(on=>{G.state.hitStop=on?1e6:0;},on);
  const reset=()=>f.evaluate(()=>{seen=watch();});
  // Where could this screen hide her most at the southeast camera stop? A wide
  // phone may keep every button in the empty margin beside the picture.
  const best=await f.evaluate(()=>{
   const v=document.getElementById('game').getBoundingClientRect(),k=v.width/G.W,m=G.spriteMetrics(boss.def.sprite);
   const cx=G.state.mapW*G.TILE-G.W,cy=G.state.mapH*G.TILE-G.H,boxes=['a','b','c','swap'].map(id=>document.getElementById('btn-'+id).getBoundingClientRect());
   let best={part:0,x:424,y:238};
   for(let x=330;x<=424;x+=2)for(let y=130;y<=250;y+=2){let part=0;for(const b of boxes){
    const w=Math.min(x-cx+m.w/2,(b.right-v.left)/k)-Math.max(x-cx-m.w/2,(b.left-v.left)/k),h=Math.min(y-cy,(b.bottom-v.top)/k)-Math.max(y-cy-m.h,(b.top-v.top)/k);
    if(w>0&&h>0)part+=w*h/(m.w*m.h);
   }if(part>best.part)best={part,x,y};}
   return best;
  });
  const clear=best.part<.03,share=best.part*.4;
  result.mostPossible=Math.round(best.part*100)+'%';

  for(const phase of [2,3]){
   await f.evaluate(phase=>{boss.hp=Math.min(boss.hp,boss.def.hp*(phase===2?.6:.3));},phase);
   for(let i=0;i<80&&await f.evaluate(p=>boss.bossPhase<p,phase);i++){await drain();await page.waitForTimeout(100);}
   assert.equal(await f.evaluate(()=>boss.bossPhase),phase);
   await reset();
   let met=null;
   // She pauses for each phrase and circles up close. Keep moving near the wall.
   for(let i=0;i<(clear?3:24)&&!met;i++)met=await steer(...[[424,248],[424,195],[385,250],[428,225]][i%4],s=>!clear&&s.covered>share,5000);
   assert.ok(met||clear,`Meridian should chase Patchling behind the buttons in phase ${phase} `+JSON.stringify(await f.evaluate(()=>({seen,boss:[boss.x,boss.y,boss.hp,boss.bossRecoverT,boss.bossIntroT,boss.bossPhase],player:[G.state.player.x,G.state.player.y],vec:G.input.vec,ko:G.state.knockout,hitStop:G.state.hitStop,time:G.state.time}))));
   await freeze(true);await page.waitForTimeout(120);await shot('phase'+phase);
   result.phases[phase]=await f.evaluate(()=>({...seen,at:{boss:[Math.round(boss.x),Math.round(boss.y)],player:[Math.round(G.state.player.x),Math.round(G.state.player.y)]},now:Object.fromEntries(Object.entries(now).filter(([,b])=>b.part).map(([k,b])=>[k,`${Math.round(b.part*100)}%${b.faded?' see-through':' opaque'}`]))}));
   await freeze(false);
  }

  // Pose one repeatable east-wall overlap, frozen, for the input and edge checks.
  const pose=async()=>{await freeze(true);await f.evaluate(({x,y})=>{Object.assign(G.state.player,{x:x-20,y:250});Object.assign(boss,{x,y,hitKickX:0,hitKickY:0});G.state.shake=0;G.state.cameraKickX=G.state.cameraKickY=0;},best);await page.waitForTimeout(120);};
  await pose();await shot('posed');
  result.posed=await f.evaluate(()=>Object.fromEntries(Object.entries(now).filter(([,b])=>b.part).map(([k,b])=>[k,`${Math.round(b.part*100)}%${b.faded?' see-through':' opaque'}`])));
  assert.ok(clear||Object.keys(result.posed).length,'posed Meridian is behind a button');
  // Every control still owns its own touch point.
  for(const id of ['btn-a','btn-b','btn-c','btn-swap'])assert.equal(await f.evaluate(id=>{const b=document.getElementById(id).getBoundingClientRect(),e=document.elementFromPoint(b.x+b.width/2,b.y+b.height/2);return e?.closest('button')?.id;},id),id);
  const before=await f.evaluate(()=>uses);
  for(let i=0;i<4&&await f.evaluate(n=>uses===n,before);i++){await f.locator('#btn-a').tap();await freeze(false);await page.waitForTimeout(300);await drain();await pose();}
  assert.ok(await f.evaluate(()=>uses)>before,'A still acts while Meridian overlaps');
  // Hold B for Quick Mix, choose an art, and return.
  await freeze(false);const b=await center('#btn-b');await page.mouse.move(b.x,b.y);await page.mouse.down();
  await f.waitForFunction(()=>G.ui.artMixerOpen);await page.mouse.up();await shot('quick-mix');
  const art=f.locator('[data-quick-art]:not(.equipped)').first();
  // The smallest phone inside Arcade leaves the list only a sliver tall. That
  // layout is older than this check, so record it and return with the X.
  const sliver=await art.evaluate(e=>e.parentElement.clientHeight<24);
  let chosen=await art.getAttribute('data-quick-art');
  if(sliver){await f.locator('[data-mix-close]').tap();chosen=await f.evaluate(()=>G.getLoadout('nobody')[1]);}
  // Tap the part of the card a player can see, without scrolling it first.
  else{const card=await art.boundingBox();await page.touchscreen.tap(card.x+card.width/2,card.y+22);}
  await f.waitForFunction(()=>!G.ui.artMixerOpen);
  assert.equal(await f.evaluate(()=>G.getLoadout(G.state.formId)[1]),chosen,'Quick Mix equips the chosen art');
  await drain();
  const form=await f.evaluate(()=>G.state.formId);await f.locator('#btn-swap').tap();
  await f.waitForFunction(form=>G.state.formId!==form,form);await drain();
  result.input={action:true,quickMix:sliver?'opens and closes; list too short to choose':chosen,swap:true};

  // Rotate while overlapping. Boxes must be measured again both ways.
  await pose();await reset();
  await page.setViewportSize({width:height,height:width});await page.waitForTimeout(300);await reset();await page.waitForTimeout(200);
  result.portrait=await f.evaluate(()=>({wrong:seen.wrong,covered:seen.overlapFrames,faded:Object.values(now).filter(b=>b.faded).length}));await shot('portrait');
  await page.setViewportSize({width,height});await page.waitForTimeout(300);await reset();await page.waitForTimeout(200);
  result.rotatedBack=await f.evaluate(()=>({wrong:seen.wrong,covered:seen.overlapFrames,opaque:seen.opaqueFrames}));

  // A charged legend adds a fifth button after the last resize.
  await f.evaluate(()=>{G.state.legends.ranks[G.state.formId]=3;G.state.legends.charge[G.state.formId]=100;});
  await freeze(false);await page.waitForTimeout(150);await drain();await pose();
  if(!clear)await f.evaluate(()=>{const v=document.getElementById('game').getBoundingClientRect(),b=document.getElementById('btn-ultimate').getBoundingClientRect(),k=v.width/G.W;Object.assign(boss,{x:G.lastCam.x+(b.left+b.width/2-v.left)/k,y:G.lastCam.y+(b.bottom-v.top)/k});});
  await page.waitForTimeout(120);await shot('legend');
  result.legend=await f.evaluate(()=>({shown:document.getElementById('btn-ultimate').getBoundingClientRect().width>0,...now['btn-ultimate']}));
  await f.evaluate(()=>{G.state.legends.ranks[G.state.formId]=0;G.state.legends.charge[G.state.formId]=0;});

  // Leaving during an overlap gives the next place ordinary buttons.
  const filters=()=>f.evaluate(()=>[...document.querySelectorAll('.abtn')].map(e=>getComputedStyle(e).filter));
  await pose();await freeze(false);await f.evaluate(()=>G.world.load('overworld',{x:110,y:2}));await page.waitForTimeout(250);
  result.left=await filters();
  // Re-enter, then win with an actual last hit during an overlap.
  await checkpoint(f);await page.waitForTimeout(200);await drain();
  for(let i=0;i<80&&!await f.evaluate(()=>boss.bossEngaged&&!G.state.bossCutscene);i++){await drain();await page.waitForTimeout(100);}
  await f.evaluate(()=>{if(boss.ward)boss.ward.hp=0;boss.bossPhase=3;boss.hp=1;});
  for(let i=0;i<25&&!await f.evaluate(()=>boss.dead);i++){
   await drain();await pose();
   await f.evaluate(()=>{Object.assign(G.state.player,{x:boss.x-12,y:boss.y+2,cooldowns:{},dir:{x:1,y:0}});});
   const a=await center('#btn-a');await page.touchscreen.tap(a.x,a.y);await freeze(false);await page.waitForTimeout(200);
  }
  assert.equal(await f.evaluate(()=>boss.dead),true,'the last hit lands '+JSON.stringify(await f.evaluate(()=>({hp:boss.hp,ward:boss.ward,uses,form:G.state.formId,loadout:G.getLoadout(G.state.formId),near:G.state.enemies.filter(e=>!e.dead).map(e=>[e.id,Math.round(e.x),Math.round(e.y),e.hp])}))));
  await page.waitForTimeout(150);result.defeated=await filters();await shot('defeated');
  await page.waitForTimeout(600);await drain();
  const gift=await f.evaluate(()=>{const r=G.groundRewardsHere().find(r=>r.item==='god-spark');return r&&{x:r.x,y:r.y};});
  assert.ok(gift,'the Spark waits on the ground');
  // Step away, then walk back over it with the joystick.
  await f.evaluate(g=>{Object.assign(G.state.player,G.world.safeArrival(g.x-40,g.y));},gift);
  const end=Date.now()+9000;
  while(Date.now()<end&&!await f.evaluate(()=>G.state.items.includes('god-spark')))await steer(gift.x,gift.y,s=>Math.hypot(s.x-gift.x,s.y-gift.y)<6,2500);
  await drain();
  result.reward=await f.evaluate(()=>({spark:G.state.items.includes('god-spark'),map:G.state.mapId,stars:G.state.stars}));
  if(!result.reward.spark)await shot('no-spark');
  assert.equal(result.reward.spark,true,'Meridian gives the Spark once '+JSON.stringify(await f.evaluate(gift=>({gift,rewards:G.state.groundRewards,player:[G.state.player.x,G.state.player.y],talk:!!G.ui.dialogueOpen,ending:!!G.storyEndingOpen,time:G.state.time,hitStop:G.state.hitStop}),gift)));

  // The reward and Quick Mix choice return after closing and reopening.
  await f.evaluate(()=>G.saveGame());
  await page.reload();await o.enter();f=o.frame();
  result.reopened=await f.evaluate(()=>({sparks:G.state.items.filter(i=>i==='god-spark').length,art:G.getLoadout('nobody')[1],stars:G.state.stars,filters:[...document.querySelectorAll('.abtn')].map(e=>getComputedStyle(e).filter)}));
  result.offline=o.offline;
  assert.equal(result.reopened.sparks,1);assert.equal(result.reopened.art,chosen);
  // Supplied lessons receive their stars when the save is next opened.
  assert.ok(result.reopened.stars>=result.reward.stars);
  assert.deepEqual(errors,[]);
  if(!baseline){
   for(const p of [2,3]){assert.ok(clear||result.phases[p].overlapFrames>0);assert.equal(result.phases[p].wrong,0,JSON.stringify(result));}
   assert.equal(result.portrait.wrong,0);assert.equal(result.rotatedBack.wrong,0);assert.ok(clear||result.rotatedBack.covered>0);
   for(const list of [result.left,result.defeated,result.reopened.filters])assert.ok(list.every(v=>v==='none'),JSON.stringify(list));
   if(result.legend.shown&&result.legend.part>.05)assert.equal(result.legend.faded,true,'the legend button is see-through too');
  }
  await context.close();return result;
 }

 async function keyboard(){
  const {context,page,errors,drain,frame}=await open({viewport:{width:1280,height:720}}),f=frame();
  await checkpoint(f);await drain();
  for(let i=0;i<80&&!await f.evaluate(()=>boss.bossEngaged&&!G.state.bossCutscene);i++){await drain();await page.waitForTimeout(100);}
  const x=await f.evaluate(()=>G.state.player.x);await page.keyboard.down('ArrowLeft');await page.waitForTimeout(400);await page.keyboard.up('ArrowLeft');
  await drain();const n=await f.evaluate(()=>uses);
  for(let i=0;i<6&&await f.evaluate(n=>uses===n,n);i++){await page.keyboard.press('j');await page.waitForTimeout(200);await drain();}
  const got=await f.evaluate(()=>({x:G.state.player.x,uses,touch:getComputedStyle(document.getElementById('touch-ui')).display,styled:[...document.querySelectorAll('.abtn')].some(e=>e.style.filter)}));
  assert.ok(Math.abs(got.x-x)>4,'arrows move Patchling');assert.ok(got.uses>n,'J acts');assert.equal(got.touch,'none');assert.equal(got.styled,false);assert.deepEqual(errors,[]);
  await context.close();return {moved:true,acted:true,touchControls:got.touch};
 }
})().catch(e=>{console.error(e);process.exitCode=1;});
