'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs');
const {chromium}=require(require.resolve('playwright',{paths:[process.env.CODEX_PRIMARY_RUNTIME_NODE_MODULES||'node_modules']}));
const url=process.argv[2]||'http://127.0.0.1:8039/flight/';
const out=process.argv[3]||'/tmp/thimble-review';
fs.mkdirSync(out,{recursive:true});
async function trip(browser,width,height){
  const tv=width===1280,tablet=height>width;
  const page=await browser.newPage({viewport:{width,height},hasTouch:!tv,reducedMotion:tablet?'reduce':'no-preference'});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('response',r=>{if(r.status()>=400)errors.push(r.url())});
  await page.addInitScript(tablet=>{
    if(tablet){
    localStorage.setItem('nobodys-quest-active-slot','2');
    localStorage.setItem('nobodys-quest-save-v2-slot-2',JSON.stringify({delivery:{keeper:true,parcels:['present']},town:{requests:[]}}));
    }
    window.beforeStorage=JSON.stringify(localStorage);
  },tablet);
  if(tv)await page.addInitScript(()=>{
    window.pad={buttons:Array.from({length:12},()=>({pressed:false})),axes:[0,0]};
    Object.defineProperty(navigator,'getGamepads',{value:()=>[window.pad]});
  });
  const press=async index=>{
    await page.evaluate(i=>window.pad.buttons[i].pressed=true,index);
    await page.waitForTimeout(220);
    await page.evaluate(i=>window.pad.buttons[i].pressed=false,index);
    await page.waitForTimeout(220);
  };
  const shot=stage=>page.screenshot({path:out+'/'+width+'-'+stage+'.png'});
  const response=await page.goto(url);
  assert.equal(response.status(),200);
  await page.evaluate(()=>document.fonts.ready);
  const saves=()=>page.evaluate(()=>JSON.stringify(localStorage));
  const before=await page.evaluate(()=>window.beforeStorage);
  assert.match(await page.title(),/Thimble’s First Flight/);
  assert.match(await page.locator('body').innerText(),tablet?/Adventure 2/:/sample/i);
  if(tv){
    await page.evaluate(()=>window.pad.buttons[0].pressed=true);
    // Measure Patchling’s turquoise scarf on the painted canvas across the handoff.
    const scarfHeight=()=>page.locator('canvas').evaluate(canvas=>{
      const {width,height}=canvas;
      const pixels=canvas.getContext('2d').getImageData(0,0,width,height).data;
      const rows=[];
      for(let i=0;i<pixels.length;i+=4){
        if(pixels[i]===59&&pixels[i+1]===185&&pixels[i+2]===180)rows.push(Math.floor(i/4/width));
      }
      return rows.reduce((a,b)=>a+b,0)/rows.length/height;
    });
    await page.waitForTimeout(1850);
    assert.ok(await scarfHeight()>.55,'held launch must leave Thimble gliding');
    await shot('held-launch');
    assert.match(await page.locator('#hint').innerText(),/Hold A/);
    await page.evaluate(()=>window.pad.buttons[0].pressed=false);
    await page.waitForTimeout(250);
    await page.evaluate(()=>window.pad.buttons[0].pressed=true);
    await page.waitForTimeout(1800);
    assert.ok(await scarfHeight()<.4,'fresh controller press must lift Thimble');
    await shot('fresh-climb');
    await page.reload();await page.evaluate(()=>document.fonts.ready);
  }
  await shot('cover');
  if(tv)await press(0);else await page.locator('#launch').tap();
  assert.ok(await page.locator('#hud').isVisible());
  if(tv)await press(9);else await page.locator('#pause').tap();
  assert.equal(await page.locator('#again').innerText(),'Resume');
  await shot('pause');
  if(tv)await press(0);else await page.locator('#again').tap();
  assert.ok(await page.locator('#hud').isVisible());
  const cdp=await page.context().newCDPSession(page);
  let held=false;
  async function lift(on){
    if(held===on)return;
    held=on;
    if(tv)await page.evaluate(on=>window.pad.buttons[0].pressed=on,on);
    else await cdp.send('Input.dispatchTouchEvent',{type:on?'touchStart':'touchEnd',touchPoints:on?[{x:110,y:240,id:3}]:[]});
  }
  if(tablet)await lift(true);
  for(let i=0;i<15;i++){
    if(!tablet)await lift(i%2===1);
    await page.waitForTimeout(1000);
    if([2,8,13].includes(i))await shot('flying-'+i);
  }
  await page.locator('#again').waitFor({timeout:30000});
  await lift(false);
  await shot('end');
  const message=await page.locator('#message').innerText();
  assert.match(message,tablet?/all the way home/:/caught [1-9]/);
  assert.equal(await page.locator('#again').innerText(),'Fly again');
  if(tv)await press(0);else await page.locator('#again').tap();
  assert.equal(await page.locator('#lights').innerText(),'✦ 0');
  assert.equal(await saves(),before);
  assert.deepEqual(errors,[]);
  console.log('PASS',width,message);
  await page.close();
}
(async()=>{
  const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']});
  try{
    const saved=await browser.newPage();
    await saved.goto(url);
    for(const [complete,expected] of [['false',/Sample/],[true,/Adventure 1/]]){
      await saved.evaluate(complete=>localStorage.setItem('nobodys-quest-save-v2-slot-1',JSON.stringify({delivery:{complete}})),complete);
      await saved.reload();
      assert.match(await saved.locator('#from').innerText(),expected);
    }
    await saved.keyboard.press('Space');
    assert.match(await saved.locator('#hint').innerText(),/Space/);
    await saved.close();
    for(const [w,h] of process.argv.includes('--tv')?[[1280,720]]:[[667,375],[768,1024],[1280,720]])await trip(browser,w,h)}
  finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
