'use strict';
function controls(play,pause,playing,mute){
  const down=new Map();
  let tapped=false,mode='touch',tv=null,prevA=false,prevPause=false,prevMute=false;
  function select(next){
    if(mode===next)return;
    mode=next;
    document.body.classList.toggle('pad',mode==='pad');
  }
  addEventListener('pointerdown',()=>select('touch'),true);
  for(const [element,key] of [[el('left'),'left'],[el('right'),'right'],[el('lift'),'action'],[canvas,'action']]){
    element.onpointerdown=e=>{
      if(!playing()||element===canvas&&scene!=='fly')return;
      element.setPointerCapture(e.pointerId);down.set(e.pointerId,key);
      if(key==='action')tapped=true;
    };
    element.onlostpointercapture=element.onpointercancel=element.onpointerup=e=>down.delete(e.pointerId);
  }
  const mapping={ArrowLeft:'left',ArrowRight:'right',Space:'action',ArrowUp:'action',Enter:'action'};
  addEventListener('keydown',e=>{
    select('keyboard');
    if(e.code==='KeyM'){if(!e.repeat)mute();return}
    if(e.code==='Escape'){if(!e.repeat)pause();return}
    const key=mapping[e.code];
    if(!key||e.target.matches?.('button:focus-visible')&&['Space','Enter'].includes(e.code))return;
    e.preventDefault();
    if(e.repeat)return;
    if(!playing()){if(key==='action')play();return}
    down.set(e.code,key);
    if(key==='action')tapped=true;
  });
  addEventListener('keyup',e=>down.delete(e.code));
  window.__nqTvPad=raw=>{
    let message;
    try{message=JSON.parse(raw)}catch{return}
    if(message?.t==='d'){tv=null;select('touch')}
    if(message?.t==='c')select('pad');
    if(message?.t==='s'&&Array.isArray(message.b)&&Array.isArray(message.a))tv=message;
  };
  if(window.nqTvBridge?.postMessage){
    try{
      window.nqTvBridge.onmessage=e=>window.__nqTvPad(e.data);
      window.nqTvBridge.postMessage('ready');
    }catch{/* Browser controls remain available. */}
  }
  function clear(){down.clear();tapped=false}
  function sample(){
    const pad=Array.from(navigator.getGamepads?.()||[]).find(Boolean);
    const button=i=>tv?tv.b[i]>.5:!!pad?.buttons[i]?.pressed;
    const axis=tv?tv.a[0]:pad?.axes[0];
    const a=button(0)||button(12)||(tv?tv.a[1]:pad?.axes[1])<-.3;
    const start=button(9),left=button(14)||axis<-.3,right=button(15)||axis>.3;
    const y=button(3);
    if(a||start||left||right||y)select('pad');
    if(y&&!prevMute)mute();
    prevMute=y;
    if(start&&!prevPause)pause();
    else if(a&&!prevA){
      if(playing())down.set('pad','action');else play();
    }
    if(!a)down.delete('pad');
    prevA=a;prevPause=start;
    const keys=Array.from(down.values());
    const hold=tapped||keys.includes('action');
    tapped=false;
    return {mode,dir:Number(right||keys.includes('right'))-Number(left||keys.includes('left')),hold};
  }
  return {sample,clear};
}
