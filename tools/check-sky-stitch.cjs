'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs');
const {chromium}=require(require.resolve('playwright',{paths:[process.env.CODEX_PRIMARY_RUNTIME_NODE_MODULES||'node_modules']}));
const url=process.argv[2]||'http://127.0.0.1:8039/sky/',out=process.argv[3]||'/tmp/sky';
fs.mkdirSync(out,{recursive:true});
async function run(browser,mode){
  const tv=mode==='tv',tablet=mode==='tablet';
  const page=await browser.newPage({viewport:tv?{width:1280,height:720}:tablet?{width:768,height:1024}:{width:667,height:375},hasTouch:!tv});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('response',r=>{if(r.status()>=400)errors.push(r.url())});
  const shot=id=>page.screenshot({path:out+'/'+mode+'-'+id+'.png'});
  const keyboard=mode==='keyboard',controller=mode==='pad',touch=!tv&&!keyboard&&!controller;
  if(controller)await page.addInitScript(()=>{
    window.pad={buttons:Array.from({length:16},()=>({pressed:false})),axes:[0,0]};
    Object.defineProperty(navigator,'getGamepads',{value:()=>[window.pad]});
  });
  const cdp=await page.context().newCDPSession(page);
  const wait=ms=>page.waitForTimeout(ms);
  const cue=pattern=>page.locator('#task').filter({hasText:pattern}).waitFor({timeout:60000});
  let active=[],oldKeys=[];
  async function hold(...ids){
    if(tv||controller){
      await page.evaluate(({ids,tv})=>{
        const a=[ids.includes('right')?1:ids.includes('left')?-1:0,0,0,0],b=Array(16).fill(0);
        b[3]=+ids.includes('mute');b[0]=+ids.includes('lift');b[9]=+ids.includes('pause');
        if(tv)window.__nqTvPad(JSON.stringify({t:'s',a,b}));
        else{window.pad.axes=a;window.pad.buttons=b.map(v=>({pressed:!!v}))}
      },{ids,tv});
    }else if(keyboard){
      const keys=ids.map(id=>({right:'ArrowRight',lift:'Space',mute:'KeyM',pause:'Escape'})[id]);
      for(const key of oldKeys)if(!keys.includes(key))await page.keyboard.up(key);
      for(const key of keys)if(!oldKeys.includes(key))await page.keyboard.down(key);
      oldKeys=keys;
    }else{
      if(!ids.length){
        await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});active=[];
      }
      for(const id of ids){
        if(active.some(p=>p.name===id))continue;
        const {x,y,width,height}=await page.locator('#'+id).boundingBox();
        active.push({name:id,x:x+width/2,y:y+height/2,id:active.length});
        await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:active.map(({name,...p})=>p)});
      }
    }
    await wait(190);
  }
  async function tap(id){
    if(touch)await page.locator('#'+id).tap();
    else {await hold(['pause','mute'].includes(id)?id:'lift');await hold()}
  }
  const response=await page.goto(url);
  assert.equal(response.status(),200);
  await page.evaluate(()=>document.fonts.ready);
  const saves=()=>page.evaluate(()=>JSON.stringify(localStorage));
  const before=await saves();
  if(tv)await page.evaluate(()=>window.__nqTvPad(JSON.stringify({t:'c',id:'TV'})));
  await shot('00-cover');await tap('start');await cue(/feather/i);
  await shot('01-pip');
  for(const state of ['false','true']){
    await tap('mute');
    assert.equal(await page.locator('#mute').getAttribute('aria-pressed'),state);
  }
  await tap('pause');await page.locator('#go').waitFor();await shot('02-rest');
  await tap('go');await cue(/feather/i);
  await hold('right');await cue(/Kitefox/);await hold('right','lift');await shot('03-coat');
  for(let n=1;n<=3;n++){
    await page.locator('#count').filter({hasText:'Lambs '+n}).waitFor({timeout:45000});
    await wait(550);await shot('0'+(n+3)+'-lamb');
  }
  await cue(/tickle/i);await wait(600);await shot('07-ram');
  await hold();await hold('lift');await cue(/sneeze/i);await shot('08-sniff');
  await cue(/up we go/i);await wait(420);await shot('09-soar');
  await cue(/fly home/i);await wait(1150);await shot('10-spark');
  await hold();await tap('lift');await cue(/climb/);
  if(tablet)await hold('lift');
  await wait(1750);await shot('11-launch');if(!tablet)await hold('lift');await wait(1400);
  await shot('12-high');
  if(!tablet){
    for(let i=0;i<6;i++){await hold();await wait(1230);await hold('lift');await wait(760)}
  }
  if(!tablet){
    await hold();await tap('pause');await page.locator('#go').waitFor();
    assert.match(await page.locator('#card p').innerText(),/Let go to glide/);
    await shot('12-rest');await tap('go');
  }
  await page.locator('#go').waitFor({timeout:60000});if(tablet)await hold();await shot('13-home');
  const result=await page.locator('#card p').innerText();
  assert.match(result,/Thimble/);
  if(tablet)assert.match(result,/✦ 0 /);
  else assert.doesNotMatch(result,/✦ 0 /);
  await tap('go');await cue(/feather/);await shot('14-replay');
  assert.equal(await saves(),before);assert.deepEqual(errors,[]);
  console.log('PASS',mode,result);
  await page.close();
}
(async()=>{
 const modes=['phone','tv','tablet','keyboard','pad'];
 const selected=process.argv.slice(4);
 for(const mode of selected)assert.ok(modes.includes(mode),'Unknown mode '+mode);
 const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']});
 try{for(const m of selected.length?selected:modes)await run(browser,m)}
 finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
