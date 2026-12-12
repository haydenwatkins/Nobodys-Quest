'use strict';
const fleece='#ffefc7',shade='#eab89c',mint='#9ffbe1';
function lamb(t,ram=false,expression=''){
  const puff=sin(t*2.8)*2;
  for(const x of [-29,25]){
    oval(x,34+puff,10,17,'#634263',ink,4);
    oval(x,45+puff,10,7,'#452b51');
  }
  for(let pass=0;pass<2;pass++){
    for(let i=0;i<10;i++){
      const a=i*TAU/10;
      oval(cos(a)*41,sin(a)*28+puff,21,22,pass?(i<5?shade:fleece):ink,pass?null:ink,9);
    }
    oval(0,puff,49,34,fleece);
  }
  for(const d of [-1,1])local(0,0,1,()=>{
    ctx.scale(d,1);
    shape('M29 -6 Q78 -23 65 2 Q51 18 30 7Z','#c67a7b',ink,4);
    if(ram){
      oval(42,-15,25,29,'#b55d50',ink,4);
      line('M23 -29 C68 -80 86 19 42 4 C19 -6 59 -30 52 -8',gold,10);
      line('M30 -37 L35 -30 M48 -45 L47 -35 M64 -34 L55 -29 M70 -16 L60 -15 M63 0 L56 -6','#b85b4c',2.6);
    }
  });
  const sniff=expression==='sniff', sneeze=expression==='sneeze';
  local(sniff?sin(t*35)*2:0,sniff?-6:sneeze?8:0,1,()=>{
    oval(0,1,39,35,'#6f4663',ink,4);
    for(const d of [-1,1]){
      if(sniff||sneeze||sin(t*1.65)>.99)line('M'+(d*16-6)+' -2 q6 6 12 0',ink,4);
      else{
        oval(d*16,-2,6,9,ink);oval(d*16+2,-6,2.6,3,'white');
        if(ram&&expression==='meadow')oval(d*19,8,3,5,'#8fe9ff');
      }
      oval(d*26,10,7,4,'#e77980');
    }
    oval(0,15,17,11,'#eda89c');oval(0,11,6,4,ink);
    if(sneeze)oval(0,23,10,10,ink);
    else line('M-6 17 Q0 24 6 17',ink,2);
    for(let i=-1;i<=1;i++)oval(i*17,-30+Math.abs(i)*4,14,13,fleece);
    line('M-10 -31 q14 -20 19 -4 q0 10 -9 6','#d68780',3);

  });
  oval(0,36,8,8,gold,ink,2);oval(0,39,3,2,ink);
}
function pip(t){
  for(const x of [-10,10])oval(x,-6,9,7,ink);
  oval(0,-27,21,21,'#df7049',ink,4);
  line('M-14 -29 Q0 -24 16 -30',gold,5);
  oval(0,-55,29,27,'#f5bd8a',ink,4);
  shape('M-27 -50 Q-18 -50 -15 -67 Q-4 -55 6 -65 Q20 -53 29 -68 Q20 -93 -19 -75Z','#89424a',ink,3);
  for(const x of [-7,14])oval(x,-51,3,5,ink);
  line('M0 -41 Q5 -35 11 -42',ink,3);
  shape('M-32 -65 Q-31 -100 4 -92 Q31 -90 32 -71 L39 -68 L-34 -60Z','#b94959',ink,4);
  line('M-33 -63 L37 -69',gold,6);oval(-14,-92,9,9,gold,ink,3);
  line('M18 -28 L29 '+(-45+7*sin(t*5)),ink,11);
  oval(29,-45+7*sin(t*5),7,7,'#ffb58b',ink,2);
}
function kite(t,open){
  local(0,0,1,()=>{
    const sway=sin(t*5)*7;
    shape('M-10 -11 Q-71 6 -88 '+(-50+sway)+' Q-46 -26 -9 -32Z','#d9673c',ink,4);
    shape('M-82 '+(-45+sway)+' L-55 -32 L-64 -27 L-51 -22 L-67 -19Z',cream);
    if(open)for(const side of [-1,1])local(0,-16,1,()=>{
      ctx.scale(side,1);
      shape('M4 -4 Q45 -18 85 -51 L71 -11 L50 8 L16 16Z',gradient(-53,66,'#a0f9d7','#48bdc5','#3771a2'),ink,4);
      line('M5 0 L79 -44 M13 6 L67 -10 M12 5 L47 5',cream,2);sparkle(56,-24,.67);
    },.08*sin(t*5));
    oval(0,-17,23,21,'#e66c40',ink,3);oval(10,-15,12,15,cream);
    shape('M-26 -33 L-35 -83 L-9 -69 Q2 -75 17 -67 L35 -86 L28 -43 Q32 -9 0 -19 Q-21 -19 -26 -33Z',gradient(-80,55,'#ffce64','#ee7343'),ink,4);
    shape('M-26 -73 L-17 -56 L-8 -61Z M27 -74 L21 -56 L14 -59Z','#c54559');
    shape('M-25 -46 Q-9 -46 5 -34 Q17 -44 30 -42 Q25 -14 0 -20 Q-21 -20 -25 -46Z',cream);
    oval(-5,-45,4,6,ink);oval(21,-45,4,6,ink);oval(12,-33,5,3,ink);
    oval(-16,-38,5,3,'#fa8a80');line('M-15 -19 Q-3 -13 18 -19',mint,6);
    sparkle(-18,-57,.55);
  });
}
function brooch(name){
  oval(0,0,24,26,'#683450',ink,4);oval(0,0,20,22,'#372e65',gold,3);
  if(name==='Peach'){
    oval(0,3,13,12,'#ff876b');oval(4,-9,8,4,mint);line('M-5 -4 Q1 0 -1 9','#cb4455',2);
  }else if(name==='Seashell'){
    shape('M0 14 Q-24 -10 -7 -11 Q0 -20 8 -11 Q24 -7 0 14',mint);
    line('M-7 -9 L0 11 L7 -9 M0 -12 V10','#419eac',2);
  }else{oval(0,0,13,14,gold);oval(6,-5,12,13,'#372e65');sparkle(7,-2,.55)}
  sparkle(-15,-15,.46);
}
function bloom(f,t){
  const h=565-f.top;
  const wind=ctx.createLinearGradient(0,0,0,-h);
  wind.addColorStop(0,'#80ffe477');wind.addColorStop(1,'#80ffe400');
  rect(-84,-h,168,h,wind);
  for(let i=0;i<16;i++){
    const p=(seed(i)+t*.57)%1,x=sin(i*51+p*3)*74;
    ctx.save();ctx.globalAlpha=sin(PI*p);
    local(x,-h*p,1,()=>line('M-6 3 L0 -2 L6 3',mint,3));
    ctx.restore();
  }
  for(let d=-1;d<=1;d++){
    local(d*42,-14+Math.abs(d)*7,1,()=>{
      for(let i=-2;i<=2;i++)local(0,0,1,()=>oval(0,-23,10,25,'#5bd8b4',ink,3),i*.67);
      oval(0,-4,17,12,'#fff6ab',ink,3);glow(0,-20,55,'#98ffb877');
    });
  }
}
function grass(x,y,w,id){
  local(x,y,1,()=>{
    shape('M'+(-w/2)+' 1 Q0 192 '+(w/2)+' 1Z',gradient(0,90,'#6d4764','#302b54'),ink,4);
    for(let i=0;i<13;i++){
      const dx=(i/12-.5)*(w-18);
      oval(dx,9,w/16,15+seed(i*id)*10,'#286262');
      oval(dx,0,w/16,10+seed(i*id)*6,'#72c389');
      oval(dx,-5,w/16,5,'#d8e887');
      if(i%4===1){
        const h=27+seed(i+id)*30;
        line('M'+dx+' 16 q-10 23 3 '+h,'#428071',4);
        sparkle(dx+2,h+16,.45,gold);
      }
    }
  });
}
function dandelion(t){
  line('M0 0 Q-22 -40 0 -87','#276756',6);
  line('M0 0 Q-22 -40 0 -87',mint,3);
  glow(0,-87,41,'#ffe78dbb');
  for(let j=0;j<17;j++)local(0,-87,1,()=>{
    line('M0 0 V-24',cream,1.5);oval(0,-24,5,4,'#fff9da');
  },j*TAU/17+t*.12);
  oval(0,-87,8,8,gold);
}
function hillside(t,cam){
  const path=new Path2D();path.moveTo(0,720);
  for(let i=0;i<=width+30;i+=20)path.lineTo(i,517+sin((i+cam*.53)/87)*28+cos((i+cam*.53)/157)*39);
  path.lineTo(width+50,720);fill(path,'#345068');
  for(let i=0;i<Math.ceil(width/59)+3;i++){
    const off=cam*.65,k=i+Math.floor(off/59),x=i*59-off%59;
    local(x,549,1+seed(k),()=>{
      const y=-31-seed(2*k)*22;
      rect(-4,y,8,60,'#213651');oval(0,y,25,28,'#244860');
      oval(-6,y-9,18,19,'#316176');oval(-11,y-16,9,7,'#4a8383');
    });
  }
  rect(0,564,width,160,gradient(564,160,'#c5886c','#854860','#2d254e'));
  rect(0,556,width,13,'#9bd480');rect(0,554,width,6,'#ffe398');
  for(let i=0;i<width/29+3;i++){
    const k=i+Math.floor(cam/29),x=i*29-cam%29;
    oval(x,572,19,9+seed(k)*14,'#458371');oval(x,567,18,8,'#7ebb74');
    if(seed(k)>.53){
      line('M'+x+' 560 q-5 -11 2 -25','#307766',4);oval(x+3,535,6,5,k%2?gold:'#ff9674');
    }
    const h=seed(k+11)*36;
    oval(x,628+h,10,6,'#b87371');
    oval(x,718,51,26+h,'#171c40');
    sparkle(x,706-h,.27,seed(k)>.6?gold:mint);
  }
}
function sign(x,y,dir){
  local(x,y,1,()=>{
    ctx.scale(dir,1);
    shape('M-22 -13 H4 V-24 L30 0 L4 24 V13 H-22Z',gold,ink,4);
  });
}
function drawMeadow(){
  const g=game,t=clock;
  const zoom=portrait?Math.min(.91,width/675):1;
  const span=width/zoom;
  const cam=clamp(g.x-span*(portrait?.42:.36),-55,4330-span);
  coast(cam*.61,0);hillside(t,cam*zoom);
  const at=(x,y,k,fn,r)=>local((x-cam)*zoom,565+(y-565)*zoom,k*zoom,fn,r);
  at(245,560,.91,()=>pip(t));
  at(329,547,.32,()=>dragon(t,false,false));
  if(g.form==='Patchling'){
    const a=ease(g.t/1.3);
    at(362+a*239,477-274*sin(a*2.5),1,()=>{
      glow(0,0,82,'#fff498cc');sparkle(0,0,2.45);
    });
    at(450,487+sin(t*3)*8,1,()=>{
      glow(0,0,75,'#5ffff6aa');
      shape('M-15 30 Q-47 -12 23 -46 Q43 23 -15 30Z',mint,ink,4);
      line('M-24 45 L19 -35',cream,5);
      line('M-10 20 L-10 -5 M0 5 L24 -5',cream,3);
    });
  }
  for(const f of g.flowers)if(f.x>cam-120&&f.x<cam+span+120)at(f.x,565,1,()=>bloom(f,t));
  for(const p of g.platforms)if(p.x>cam-200&&p.x<cam+span+200)grass((p.x-cam)*zoom,565+(p.y-565)*zoom,p.w*zoom,p.x);
  at(4000,203,1.72,()=>lamb(t,true,g.phase));
  if(g.phase==='meadow'||g.phase==='tickle')at(3834,302,.8,()=>dandelion(t));
  const launch=g.phase==='spark'?ease(g.age/.87):0;
  const retrieve=g.phase==='soar'?ease(g.age/1.15):g.phase==='spark'?1:0;
  if(launch)at(3880,440,.67*launch,()=>dragon(t,true,false));
  const lightX=4000-220*retrieve+85*launch;
  const lightY=103-16*retrieve+350*launch;
  at(lightX,lightY,1,()=>{
    glow(0,0,72,'#ffe078b0');
    sparkle(0,0,2.1+.25*sin(t*5));
  });
  for(const l of g.lambs)if(!g.flock.includes(l))at(l.x,l.y+sin(t*4)*3,.64,()=>lamb(t));
  for(const p of g.treasures)if(!g.pins.includes(p))at(p.x,p.y+sin(t*3)*4,1,()=>{
    glow(0,0,56,'#ffd48b77');brooch(p.name);
  });
  for(const [i,l]of followers.entries())at(l.x,l.y+sin(t*5+i)*6,.52,()=>lamb(t+i));
  const target=nextStop(g);
  if(g.form==='Kitefox'&&g.phase==='meadow'){
    const screen=(target.x-cam)*zoom;
    if(screen<50||screen>width-50)sign(screen<50?42:width-42,portrait?310:355,screen<50?-1:1);
    else if(target.returning)sign(screen,565-120*zoom,-1);
    else at(target.x,target.y-69,1,()=>sparkle(0,sin(t*4)*5,1.1));
  }
  const heroX=(g.x-cam)*zoom,heroY=565+(g.y-565)*zoom;
  if(g.grounded)oval(heroX,heroY+3,33*zoom,6*zoom,'#20234c55');
  const hop=g.walking&&g.grounded?Math.abs(sin(t*13))*7:0;
  at(g.x,g.y-hop,1,()=>{
    ctx.scale(g.dir,1);
    if(g.form==='Patchling')local(0,-12,1,()=>patchling(t));
    else kite(t,g.spread);
  });
  if(g.phase!=='meadow'){
    const sneeze=g.phase==='sneeze'||g.phase==='soar';
    if(g.phase==='sniff'){
      const n=ease(g.age/.64);
      at(3834+95*n,302-10*n,.84,()=>dandelion(t),n*(1+.15*sin(t*25)));
    }
    if(sneeze)for(let i=0;i<38;i++){
      const q=(seed(i)+g.age*.95)%1;
      at(3990-230*q,233+sin(i*7)*q*150,.67,()=>sparkle(0,0,1.2));
    }
  }
  if(transform>0){
    const r=1-transform;
    for(let i=0;i<21;i++){
      const a=i*TAU/21+r*2;
      sparkle(heroX+cos(a)*r*144,heroY-38+sin(a)*r*144,1.6*transform,i%2?mint:gold);
    }
    glow(heroX,heroY-40,125*transform,'#fff8b6da');
  }
}
function coverArt(){
  coast(0,1);
  const cx=width*(portrait?.51:.735),cy=portrait?446:355;
  const scale=Math.min(1.55,width/(portrait?470:950));
  local(cx,cy,scale,()=>{
    for(let i=0;i<29;i++)sparkle(-168-i*7,16+sin(i*.25+clock*3)*19,1-i/29,i%3?cream:mint);
    local(0,sin(clock*3)*5,1,()=>dragon(clock,true),-.17);
    local(-142,-103+cos(clock*3)*6,.62,()=>lamb(clock),-.2);
    local(125,57+sin(clock*3)*4,.51,()=>lamb(clock),.17);
    local(-137,85+sin(clock*3)*6,.42,()=>lamb(clock+.5),.16);
  });
}
