'use strict';
function soundtrack(){
  const score=new Audio('../flight/two-roads.mp3');
  score.volume=.58;
  let muted=false,ac,beat=-1;
  function unlock(){
    if(!ac&&window.AudioContext)ac=new AudioContext();
    if(!muted&&ac?.state==='suspended')ac.resume().catch(()=>{});
  }
  function sync(playing){
    if(!playing||muted){
      score.pause();
      ac?.suspend().catch(()=>{});
    }else{
      unlock();
      if(scene==='fly')score.play().catch(()=>{});
      else score.pause();
    }
  }
  function pluck(key,volume=.08,length=.66,delay=0,bend=0){
    if(!ac||muted)return;
    const t=ac.currentTime+delay,g=ac.createGain(),o=ac.createOscillator();
    const hz=220*2**(key/12);
    o.frequency.setValueAtTime(hz,t);
    if(bend)o.frequency.exponentialRampToValueAtTime(hz*2**(bend/12),t+length*.6);
    g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(volume,t+.016);
    g.gain.exponentialRampToValueAtTime(.0001,t+length);o.connect(g).connect(ac.destination);
    o.start(t);o.stop(t+length+.02);
  }
  function theme(time,voices){
    const n=Math.floor(time/.31);
    if(n===beat)return;
    beat=n;
    const root=[0,-5,-3,-7][(n>>3)%4];
    if(n%4===0)pluck(root-12,.08,1.7);
    if(n%2===0)pluck(root+[12,16,19,16][n%8>>1],.056,1.1);
    if(voices>=1&&n%4===2)pluck(root+7,.055,1.4);
    if(voices>=2&&n%2)pluck(root+19,.029,.49);
    if(voices>=3&&n%8<3)pluck(root+24+n%8*2,.031,.8);
  }
  function cue(event){
    if(event==='sniff')pluck(-5,.11,1.2,0,20);
    if(event==='sneeze')for(let i=0;i<8;i++)pluck(5+i*.7,.036,.7,i*.015,-26);
    const chord={form:[12,16,19,24,31],pin:[31,28,36],lamb:[19,24,28],soar:[12,16,19,24,26,31],spark:[28,31,36]}[event];
    chord?.forEach((k,i)=>pluck(k,.1,.85,i*.088));
  }
  return {unlock,sync,theme,cue,light:i=>pluck([17,21,24,26,29,33,36][i%7]),
    rewind(){score.currentTime=0;beat=-1},
    toggle(playing){muted=!muted;sync(playing);return muted}};
}
