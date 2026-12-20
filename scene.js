'use strict';
const $=id=>document.getElementById(id);
const canvas=$('world'),ctx=canvas.getContext('2d',{alpha:false});
const card=$('card'),music=new MusicPlayer();
const media=matchMedia('(prefers-reduced-motion: reduce)');
let reduced=media.matches;
let width,height,ratio,layout,back,portrait,letter,background,avatar,motion;
let time=0,idle=0,depth=0,strength=.51,prev=0,remember=.51;
let snow=[],lights=[],pairs=[],snapUrl='';
const mouse={x:0,y:0},target={x:0,y:0};
function getArt(name,ext='png'){
  const img=new Image();img.src='./'+name+'.'+ext;
  return img.decode().then(()=>img);
}
function composition(w,h){
  if(w/h<.96){
    const side=Math.min(1.164*w,.573*h),tw=Math.min(w*.86,h*.445);
    return {stacked:true,x:w*.543-side*.5,y:.375*h-side*.5,side,tx:w*.5,ty:.788*h,tw};
  }
  const span=Math.min(w,1.98*h),side=Math.min(w*.656,h*.969);
  const x=w*.5+span*.235-side*.5,y=h*.548-side*.5;
  const tw=Math.min(span*.432,.736*h),tx=w*.5-span*.245;
  return {stacked:false,x,y,side,tx,ty:.496*h,tw};
}
function resize(){
  width=Math.max(1,card.clientWidth);height=Math.max(1,card.clientHeight);
  ratio=Math.min(2.5,Math.max(1,window.devicePixelRatio||1),Math.sqrt(3940000/(width*height)));
  canvas.width=Math.round(width*ratio);canvas.height=Math.round(height*ratio);
  layout=composition(width,height);
  layout.start=0;
  layout.end=$('music').getBoundingClientRect().left;
  back=surface(canvas.width,canvas.height);
  for(const c of [ctx,back]){
    c.setTransform(ratio,0,0,ratio,0,0);
    c.imageSmoothingEnabled=true;
    c.imageSmoothingQuality=c===ctx?'low':'high';
  }
  portrait.updateLayout(layout);
  lights=[];
  landscape(back,layout);
  const rand=seed(2718),n=limit(Math.round(width*height/2120),162,970);
  snow=Array.from({length:n},(_,i)=>{
    const fg=rand(),kind=i%57===5?3:fg>.955?2:fg>.78?1:0;
    const z=rand();
    let r=kind===3?6+z*7:kind===2?4+z*8:kind===1?1.1+z*1.5:.38+z*1.04;
    if(layout.stacked)r*=.77;
    return {kind,i,x:rand()*width,y:rand()*height,r,
      far:kind===0?rand()<.73:kind===1?rand()<.3:kind===3,
      f:rand()*.72+.29,phase:rand()*TAU,angle:rand()*TAU,
      speed:(z*.86+.41)*[18,35,42,30][kind],wind:4+rand()*12,
      a:(.32+.68*rand())*[.79,.8,.36,.39][kind]};
  });
  render(0);
}
function landscape(c,L){
  const {x,y,side,tx,ty,tw,stacked}=L;
  c.drawImage(background,0,0,width,height);
  // Translucent plum shadows support the ivory lettering and the warm key light.
  const veil=c.createLinearGradient(0,0,0,height);
  veil.addColorStop(0,'rgba(23,7,21,.32)');veil.addColorStop(.38,'rgba(48,15,29,.08)');
  veil.addColorStop(.74,'rgba(38,13,29,.21)');veil.addColorStop(1,'rgba(28,5,21,.34)');
  c.fillStyle=veil;c.fillRect(0,0,width,height);
  const ink=c.createRadialGradient(tx,ty,0,tx,ty,tw*.78);
  ink.addColorStop(0,'#210d1c8f');ink.addColorStop(1,'#2d101d00');
  c.fillStyle=ink;c.fillRect(0,0,width,height);
  c.save();c.globalCompositeOperation='screen';
  glow(c,x+.16*side,y+.37*side,side*.59,'254,152,80',.4);
  glow(c,x+.29*side,y+.62*side,side*.304,'254,169,107',.35);
  const rand=seed(1423);
  // Loose patches of lamp light, with no visible landscape.
  for(let i=0;i<(stacked?33:75);i++){
    const x=rand()>.49?rand()**2*.33*width:width-rand()**1.7*width*.29;
    const y=height*rand(),r=(2+rand()**2*19)*(stacked?.68:1);
    const col=rand()<.55?honey:cream;
    const a=rand()*.15+.025;
    glow(c,x,y,r*2.35,col,a);
    c.fillStyle='rgba('+col+','+(a*.49)+')';
    c.beginPath();c.arc(x,y,r*.76,0,TAU);c.fill();
    if(i%3===0)lights.push({x,y,r:r*1.75,a:a*1.57,t:rand()*TAU});
  }
  for(let i=0;i<(stacked?125:320);i++){
    const x=rand()*width,y=rand()*height,r=.24+rand()**4*1.22;
    c.globalAlpha=.13+rand()*.48;
    c.fillStyle='#ffe5b7';c.beginPath();c.arc(x,y,r,0,TAU);c.fill();
    if(r>1.01)glow(c,x,y,r*6,cream,.52);
  }
  c.restore();
  // The evergreen is part of the card, so the saved image keeps the same trim.
  const w=stacked?Math.min(.638*width,.291*height):Math.min(width*.39,.548*height);
  const h=w*holly.height/holly.width;
  const ox=-.016*w,oy=height-h+.011*h;
  c.drawImage(holly,ox,oy,w,h);
  for(const [u,v,r] of [[.037,.476,.076],[.27,.797,.087],[.444,.923,.069],[.144,.822,.044]]){
    lights.push({x:ox+w*u,y:oy+h*v,r:w*r,a:.81,t:u*41});
  }
  heading(c,L);
}
function heading(c,L){
  const {tw,tx,ty}=L;
  c.save();c.globalCompositeOperation='screen';
  c.drawImage(letter,tx-tw/2,ty-tw/3,tw,tw*2/3);
  c.restore();
}
function ambience(c,t){
  c.save();c.globalCompositeOperation='screen';
  for(const p of lights){
    glow(c,p.x,p.y,p.r,honey,p.a*(.65+.35*Math.sin(t*.65+p.t)));
  }
  const {tx,ty,tw}=layout,m=.55+.38*Math.cos(t*.811);
  glint(c,tx-.314*tw,ty-.008*tw,tw*.015*(.79+m),cream,.72);
  glint(c,tx+.358*tw,ty+.075*tw,tw*.013*(1.52-m),cream,.76);
  c.restore();
}
// The hanging ornaments share the lighting of the evergreen without adding a UI layer.
function metal(c,x0,y0,x1,y1) {
  const edge=c.createLinearGradient(x0,y0,x1,y1);
  ['#a15a2e','#f3bd72','#fff7cf','#d3984e','#a26330','#ffdb89','#fff2bd'].forEach((s,i)=>edge.addColorStop(i/6,s));
  return edge;
}
function goldStar(c,r,t){
  const pts=Array.from({length:10},(_,i)=>{
    const a=i*Math.PI/5,d=i%2?r*.435:r;
    return [Math.sin(a)*d,-Math.cos(a)*d];
  });
  const bright=metal(c,-r,-r,r,r),dim=metal(c,r*.7,-r*.3,-r*.9,r*.8);
  c.save();
  glow(c,0,0,r*2.56,honey,.41+.09*Math.cos(t));
  c.lineWidth=.56;
  for(let i=0;i<10;i++){
    const a=pts[i],b=pts[(i+1)%10];
    c.beginPath();c.moveTo(...a);c.lineTo(...b);c.lineTo(0,0);c.closePath();
    c.strokeStyle=c.fillStyle=(i%2)?dim:bright;c.fill();c.stroke();
    c.fillStyle='rgba(78,27,14,'+([.35,.05,.04,.31,.65,.08,.33,0,0,.06][i])+')';c.fill();
  }
  c.beginPath();pts.forEach(p=>c.lineTo(...p));c.closePath();
  c.strokeStyle=bright;c.lineWidth=.95;c.stroke();
  glint(c,-r*.33,-r*.31,r*(.19+.21*(.5+.5*Math.sin(t))**6),ivory,.93,.2);
  c.restore();
}
function bauble(c,r,t) {
  c.save();c.scale(r,r);
  const rim=metal(c,-.27,-1,.27,-1);
  c.fillStyle=rim;c.strokeStyle=rim;c.lineWidth=.049;
  c.beginPath();c.arc(0,-1.24,.123,0,TAU);c.stroke();
  c.fillRect(-.236,-1.17,.472,.24);
  const ball=c.createRadialGradient(-.47,-.54,.05,-.06,-.17,1.22);
  for(const [v,s] of [[0,'#f28251'],[.19,'#b92c2b'],[.55,'#860823'],[.8,'#3f0018'],[.92,'#650e1d'],[1,'#ef9049']])ball.addColorStop(v,s);
  c.beginPath();c.arc(0,0,1,0,TAU);c.fillStyle=ball;c.fill();
  c.strokeStyle=metal(c,-1,-1,1,.52);c.lineWidth=.029;c.stroke();c.clip();
  c.globalAlpha=.86;
  for(const y of [-.23,.41]){
    c.beginPath();c.moveTo(-1,y-.12);c.quadraticCurveTo(0,y+.23,1,y-.12);c.stroke();
  }
  glint(c,0,.075,.268,cream,.89);
  for(const j of [-1,1])glint(c,j*.672,.032,.11,cream,.94);
  c.globalAlpha=1;
  glint(c,-.49,-.59,.21+.09*Math.cos(t),ivory,.93,.23);
  c.restore();
}
function pendants(c,L,t) {
  const {stacked,tx,ty,tw}=L;
  const edge=ty-.23*tw;
  let group;
  if(stacked){
    // Leave the mobile controls clear of the hanging ornament.
    const {start,end}=L;
    if(end-start<41||L.y<58)return;
    const r=Math.min(15,.034*width);
    group=[[(start+end)/2,Math.min(L.y-.1*r,height*.085),r,0]];
  }else{
    const r=Math.min(31,.051*tw,.034*height);
    const offset=Math.max(0,L.start+10+r*.704-(tx-.133*tw));
    if(offset>.16*tw){
      const center=Math.max(tx,L.start+10+r);
      if(center+r>=Math.min(L.end,L.x+.245*L.side))return;
      group=[[center,.58*edge,r,0]];
    }else{
      group=[
        [tx-.133*tw+offset,.415*edge,r*.704,1],
        [tx+offset,.628*edge,r,0],
        [tx+.126*tw+offset,.285*edge,r*.42,2]
      ];
    }
  }
  for(const [x,y,r,kind] of group) {
    const phi=t*(.78+.125*kind)+kind*2.23;
    const hook=y-r*(kind===1?1.37:1);
    c.save();c.translate(x,0);c.rotate(.016*Math.sin(phi)+mouse.x*.015);
    const cord=c.createLinearGradient(0,0,0,hook);
    cord.addColorStop(0,'#c9954e55');cord.addColorStop(.49,'#ffdfa8aa');cord.addColorStop(1,'#e0b467db');
    c.strokeStyle=cord;c.lineWidth=.88;
    c.beginPath();c.moveTo(0,-1);c.lineTo(0,hook+.8);c.stroke();
    c.fillStyle='#ffda95';
    for(const u of [.41,.81,.88]){
      c.beginPath();c.arc(0,u*hook,(u===.81?.074:.047)*r,0,TAU);c.fill();
    }
    c.translate(0,y);
    if(kind===0)goldStar(c,r,phi);
    else if(kind===1)bauble(c,r,phi);
    else glint(c,0,0,r,cream,.97);
    c.restore();
  }
}

const crystal=new Path2D();
for(let i=0;i<6;i++){
  const a=i*TAU/6;
  const line=(x,y)=>crystal.lineTo(x*Math.cos(a)-y*Math.sin(a),x*Math.sin(a)+y*Math.cos(a));
  crystal.moveTo(0,0);line(0,-1);
  line(0,-.67);line(.245,-.866);line(0,-.67);line(-.245,-.866);
  line(0,-.67);line(0,-.414);line(.19,-.52);line(0,-.414);line(-.19,-.52);
}
function iceCrystal(c,x,y,r,rot){
  c.save();c.translate(x,y);c.rotate(rot);c.scale(r,r);
  c.strokeStyle='#fff9ee';c.lineCap='round';c.lineWidth=.088;c.stroke(crystal);c.restore();
}
function weather(c,t,dt,far){
  const n=Math.floor(snow.length*strength);
  if(!n)return;
  const wind=Math.sin(t*.38)*5-4;
  const step=reduced?0:dt;
  const L=layout;
  c.save();c.fillStyle='#fff8f1';
  for(let i=0;i<n;i++){
    const p=snow[i];if(p.far!==far)continue;
    const fall=step*(p.speed+strength*7);
    p.y+=fall;
    p.x+=step*(wind+p.wind*Math.sin(p.f*t+p.phase));
    if(p.y>height+19){p.y-=height+40;p.x=Math.random()*width}
    if(p.x<-20)p.x+=width+40;if(p.x>width+20)p.x-=width+40;
    if(p.kind<2 && depth>0 && motion.phase===0 && !reduced && portrait.pose && portrait.land(p,fall)){
      p.y=-10;p.x=Math.random()*width;continue;
    }
    const x=p.x,y=p.y,r=p.r;
    const face=(x-L.x-L.side*.439)**2+(y-L.y-L.side*.492)**2<.052*L.side**2;
    c.globalAlpha=p.a*(.82+.18*Math.sin(t*p.f+p.phase))*(face?.115:1);
    if(p.kind===2)glow(c,x,y,r*1.85,ivory,.81);
    else if(p.kind===3)iceCrystal(c,x,y,r,t*.25+p.angle);
    else{
      if(p.kind===1)glow(c,x,y,r*3,ivory,.29);
      c.beginPath();c.arc(x,y,r,0,TAU);c.fill();
    }
  }
  c.restore();
}

function friends(x,y){
  if(pairs.length>2)pairs.shift();
  pairs.push({x:x/width,y:y/height,t:0,phase:Math.random()*TAU});
}
let pendingTap=null;
function cancelTap(){
  if(pendingTap)clearTimeout(pendingTap.timer);
  pendingTap=null;
}
function singleTap(tap){
  const {p,x,y}=tap;
  if(motion.phase===0 && portrait.brush(p,reduced))return;
  friends(x,y);
}
function greet(x,y){
  // Start audio in the live user gesture, before resolving a single/double tap.
  music.startOnce();
  idle=0;motion.hold=0;
  const p=portrait.local(x,y,layout);
  const onFigure=motion.hit(p.x,p.y,layout);
  const onWords=Math.abs(x-layout.tx)<layout.tw*.478 && Math.abs(y-layout.ty)<layout.tw*.24;
  const hit=onFigure?'bear':onWords?'fir':null;
  const now=performance.now();
  if(pendingTap){
    const old=pendingTap;
    cancelTap();
    if(now-old.at<=350 && Math.hypot(x-old.x,y-old.y)<55){
      if(old.hit==='fir')motion.toggle(548,555,'fir');
      else motion.toggle(old.p.x,old.p.y,'bear');
      return;
    }
    singleTap(old);
  }
  if(!hit){singleTap({x,y,p});return}
  const tap={at:now,hit,p,x,y};
  tap.timer=setTimeout(()=>{pendingTap=null;singleTap(tap)},350);
  pendingTap=tap;
}
function floatFriends(c,dt){
  const size=limit(Math.min(width*.142,height*.084),46,76);
  const up=Math.min(size*2.03,height*.18);
  const safe=size*.56;
  for(let i=pairs.length-1;i>=0;i--){
    const p=pairs[i];p.t+=dt;
    if(p.t>2.67){pairs.splice(i,1);continue}
    for(let j=0;j<2;j++){
      const f=limit((p.t-j*.088)/(j?2.46:2.27));
      if(!f||f>=1)continue;
      const a=(j?1:-1);
      const visibility=.769*smooth(f/.127)*(1-smooth((f-.24)/.76));
      const span=size*(.17+.38*(1-(1-f)**5)+f*.49);
      const center=limit(p.x*width,span+safe,width-span-safe);
      const x=center+span*a+Math.sin(p.phase+f*5.1)*size*.072;
      const high=limit(p.y*height,safe+24,height-safe);
      const far=high<up+safe?1:-1;
      const y=high+far*up*(reduced?.24:1)*(1-(1-f)**1.26)*(j?.89:1.045)+Math.sin(f*TAU)*a*size*.071;
      const s=size*(.63+.37*smooth(f/.19))*(1-.31*f*f);
      c.save();c.translate(x,y);
      if(!reduced)c.rotate(a*(.028+.109*Math.sin(p.phase+f*4.5)));
      c.globalAlpha=visibility;
      c.drawImage(avatar[j],-s/2,-s/2,s,s);
      c.restore();
    }
  }
}
function render(dt){
  time+=dt;
  const inFlight=motion.phase>0||motion.dir!==0;
  motion.tick(dt,reduced);
  if(inFlight)idle=0;
  else idle+=dt;
  mouse.x+=(target.x-mouse.x)*(1-Math.exp(-3*dt));mouse.y+=(target.y-mouse.y)*(1-Math.exp(-3*dt));
  if(idle>5.6 && strength>0){
    const amount=dt*(.011+strength*.041);
    depth=limit(depth+amount);
    portrait.grow(amount);
  }
  const t=reduced?0:time;
  ctx.drawImage(back.canvas,0,0,width,height);
  ambience(ctx,t);
  pendants(ctx,layout,t);
  weather(ctx,t,dt,true);
  if(motion.phase<.52)portrait.draw(ctx,layout,t,dt,depth,mouse,reduced,motion);
  motion.draw(ctx,layout,t,reduced);
  weather(ctx,t,dt,false);
  floatFriends(ctx,dt);
}
function frame(now){
  requestAnimationFrame(frame);
  if(document.hidden){prev=0;return}
  if(prev && now-prev<(reduced&&!pairs.length&&!motion.dir?100:16))return;
  const dt=prev?Math.min(.7,(now-prev)/1000):.016;
  prev=now;render(dt);
}
function viewMode(enabled){
  card.classList.toggle('immersive',enabled);
  $('expand').setAttribute('aria-pressed',String(enabled));
  $('expand').setAttribute('aria-label',enabled?'退出全屏':'全屏欣赏');
}
function printCard(){
  if(!portrait||$('print').open)return;
  canvas.toBlob(result=>{
    if(!result)return;
    if(snapUrl)URL.revokeObjectURL(snapUrl);
    snapUrl=URL.createObjectURL(result);$('photo').src=snapUrl;
    $('download').href=snapUrl;
    if(!$('print').open)$('print').showModal();
  },'image/png');
}
function bind(){
  canvas.addEventListener('pointermove',ev=>{
    if(reduced||ev.pointerType==='touch')return;
    target.x=limit(ev.clientX/width*2-1,-1,1);target.y=limit(ev.clientY/height*2-1,-1,1);
  });
  canvas.addEventListener('pointerleave',()=>target.x=target.y=0);
  canvas.addEventListener('click',ev=>greet(ev.clientX,ev.clientY));
  $('save').onclick=printCard;
  $('cancel').onclick=()=>$('print').close();
  $('print').addEventListener('click',e=>{
    const box=$('print').getBoundingClientRect();
    if(e.target===$('print') && (e.clientX<box.left || e.clientX>box.right || e.clientY<box.top || e.clientY>box.bottom))e.target.close();
  });
  const adjust=$('adjust'),weatherPanel=$('weather');
  function setWeather(open){
    if(open)music.close();
    weatherPanel.hidden=!open;
    adjust.setAttribute('aria-expanded',String(open));
  }
  adjust.onclick=()=>setWeather(weatherPanel.hidden);
  document.addEventListener('pointerdown',ev=>{
    if(!weatherPanel.hidden&&!adjust.contains(ev.target)&&!weatherPanel.contains(ev.target))setWeather(false);
  });
  document.addEventListener('focusin',ev=>{
    if(!weatherPanel.hidden&&!adjust.contains(ev.target)&&!weatherPanel.contains(ev.target))setWeather(false);
    if(!$('tune').hidden&&!$('tune').contains(ev.target)&&!$('music').contains(ev.target))music.close();
  });
  document.addEventListener('keydown',ev=>{
    if(ev.key==='Escape'&&!weatherPanel.hidden){setWeather(false);adjust.focus()}
  });
  $('snow').oninput=e=>{
    strength=e.target.valueAsNumber/100;
    e.target.style.setProperty('--progress',e.target.value+'%');
    e.target.setAttribute('aria-valuetext',strength===0?'关闭':e.target.value+'%');
    $('fall').setAttribute('aria-pressed',String(strength>0));
    $('fall').setAttribute('aria-label',strength>0?'暂停落雪':'继续落雪');
    if(strength===0)depth=idle=0;
    else remember=strength;
  };
  $('fall').onclick=()=>{
    $('snow').value=strength?0:Math.round(remember*100);
    $('snow').dispatchEvent(new Event('input'));
  };
  $('snow').dispatchEvent(new Event('input'));
  $('expand').onclick=async()=>{
    if(document.fullscreenElement){await document.exitFullscreen();return}
    if(card.classList.contains('immersive')){viewMode(false);return}
    if(document.fullscreenEnabled && document.documentElement.requestFullscreen){
      try{await document.documentElement.requestFullscreen();return}catch{}
    }
    viewMode(true);
  };
  document.addEventListener('fullscreenchange',()=>viewMode(!!document.fullscreenElement));
  document.addEventListener('keydown',e=>{
    if($('print').open)return;
    if(e.key==='Escape'&&card.classList.contains('immersive'))viewMode(false);
    if((e.key==='Enter'||e.code==='Space')&&(e.target===document.body||e.target===canvas)){
      e.preventDefault();if(e.repeat)return;
      music.startOnce();cancelTap();idle=0;
      if(e.key==='Enter')motion.toggle(550,572,e.shiftKey?'fir':'bear');
      else{
        const x=(target.x+1)*width/2,y=(target.y+1)*height/2;
        singleTap({x,y,p:portrait.local(x,y,layout)});
      }
    }
  });
  media.addEventListener('change',()=>{reduced=media.matches;if(reduced)target.x=target.y=0});
  let pending;
  document.addEventListener('visibilitychange',()=>{prev=0});
  window.addEventListener('resize',()=>{
    cancelTap();cancelAnimationFrame(pending);
    pending=requestAnimationFrame(resize);
  });
}
let holly;
(async()=>{
  try{
    const [photo,words,bg,pair,foliage]=await Promise.all([
      getArt('winter'),getArt('wish'),getArt('bokeh'),getArt('twins'),getArt('holly')
    ]);
    letter=words;background=bg;holly=foliage;
    avatar=[0,1].map(i=>{
      const c=surface(176);c.imageSmoothingQuality='high';
      c.drawImage(pair,pair.width/2*i,0,pair.width/2,pair.height,0,0,176,176);return c.canvas;
    });
    portrait=new Portrait(photo);motion=new PortraitMorph(photo);
    resize();bind();card.classList.add('ready');$('loader').setAttribute('aria-hidden','true');
    requestAnimationFrame(frame);
  }catch(e){
    console.error(e);$('loader').textContent='贺卡加载失败，请重新打开页面';
  }
})();
