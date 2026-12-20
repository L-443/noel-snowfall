'use strict';
const TAU=2*Math.PI, S=1254;
const limit=(v,l=0,h=1)=>Math.max(l,Math.min(h,v));
const smooth=v=>{v=limit(v);return v*v*(3-2*v)};
const mix=(a,b,k)=>a+(b-a)*k;
function seed(n){
  return ()=>{n=(Math.imul(n,1664525)+1013904223)>>>0;return n/4294967296};
}
function surface(w,h=w,read=false){
  const el=document.createElement('canvas');
  el.width=Math.max(1,Math.round(w));el.height=Math.max(1,Math.round(h));
  return el.getContext('2d',{willReadFrequently:read});
}
const cream='255,231,180',ivory='255,246,221',honey='255,159,85';
const glows=new Map();
function glow(c,x,y,r,color,a=1){
  if(r<.08 || a<=.001) return;
  if(!glows.has(color)){
    const g=surface(128);
    const grad=g.createRadialGradient(64,64,0,64,64,64);
    for(const [d,k] of [[0,1],[.09,.78],[.24,.45],[.53,.135],[.8,.035],[1,0]])grad.addColorStop(d,'rgba('+color+','+k+')');
    g.fillStyle=grad;g.fillRect(0,0,128,128);glows.set(color,g.canvas);
  }
  const old=c.globalAlpha;c.globalAlpha=limit(a*old);
  c.drawImage(glows.get(color),x-r,y-r,r*2,r*2);
  c.globalAlpha=old;
}
function glint(c,x,y,r,color=ivory,a=1,angle=0){
  if(r<.18 || a<.01)return;
  c.save();c.translate(x,y);c.rotate(angle);c.globalAlpha*=limit(a);
  glow(c,0,0,r*2.35,color,.48);
  c.fillStyle='rgb('+color+')';c.beginPath();c.moveTo(0,-r*1.22);
  c.quadraticCurveTo(.04*r,-.08*r,r,0);
  c.quadraticCurveTo(.07*r,.06*r,0,r*1.22);
  c.quadraticCurveTo(-.07*r,.06*r,-r,0);
  c.quadraticCurveTo(-.05*r,-.06*r,0,-r*1.22);c.fill();c.restore();
}
function trace(points,x){
  if(x<=points[0][0])return points[0][1];
  for(let i=1;i<points.length;i++){
    const [a,b]=points[i-1],[u,v]=points[i];
    if(x<=u)return mix(b,v,(x-a)/(u-a));
  }
  return points[points.length-1][1];
}
// The first number is the height available to the layer, the second is how
// much powder can cling below the ridge. The pairs describe the supporting curves.
const hairContours=[
  [29,42,[[348,142],[384,115],[413,103],[448,85],[492,68],[530,58],[569,56],[603,54],[633,50],[665,47],[701,48],[725,55],[759,78],[785,104]]],
  [13,12,[[218,158],[232,173],[249,181],[270,187],[294,185],[318,175],[350,165]]],
  [12,22,[[778,120],[807,117],[833,122],[855,130],[887,151],[910,180]]],
  [7,5,[[124,338],[151,351],[174,350],[208,342],[241,329]]],
  [7,7,[[945,274],[974,290],[1000,295],[1026,296],[1048,288]]],
  [8,13,[[179,474],[200,474],[239,469],[281,456]]]
];
const coatContours=[
  [24,47,[[841,730],[876,714],[897,706],[922,698],[965,690],[996,688],[1021,688],[1040,695]]],
  [12,18,[[1037,722],[1057,719],[1077,719],[1095,724]]],
  [31,63,[[209,1155],[243,1127],[291,1102],[319,1090],[357,1078],[390,1069],[439,1062],[465,1059],[509,1048],[568,1030]]],
  [16,36,[[472,1058],[529,1043],[580,1025],[655,1000],[722,980],[775,965]]],
  [12,24,[[844,953],[887,946],[958,937],[1016,932],[1082,930],[1143,938],[1190,950]]]
];
// Build a deterministic cross-section through each bank. Small overlapping domes
// start at different times, and grains below them remain on the same fibres.
class SnowBank {
  constructor([height,apron,curve],index){
    this.height=height;this.curve=curve;
    const rand=seed(index*1173+53111);
    this.x0=curve[0][0];this.x1=curve[curve.length-1][0];
    const n=this.n=this.x1-this.x0+1;
    const ys=curve.map(p=>p[1]);
    this.y0=Math.floor(Math.min(...ys)-height*1.75-10);
    this.context=surface(n+12,Math.max(...ys)-this.y0+height+apron+18);
    this.layer=this.context.createImageData(this.context.canvas.width,this.context.canvas.height);
    this.foot=new Float32Array(n);this.top=new Float32Array(n);this.bottom=new Float32Array(n);
    this.ridge=new Float32Array(n);this.noise=new Float32Array(n);
    this.hills=[];this.dust=[];
    this.cap=new Float32Array(n).fill(1);
    this.level=new Float32Array(n);
    this.refill=0;this.healing=false;this.dirty=false;
    const step=limit(height*.84,9,31);
    for(let i=0;i<n;i+=step){
      this.hills.push([i+rand()*step,step*(.68+rand()*.94),.58+rand()*.62,rand()*.31]);
    }
    for(let i=0;i<n;i++){
      this.foot[i]=trace(curve,this.x0+i);
      this.noise[i]=(rand()-.5)*1.82;
      this.ridge[i]=.46*Math.sin(i*.13)+.33*Math.sin(i*.51)+.18*Math.cos(i*.041+index);
    }
    for(let i=0;i<n*1.12;i++){
      const u=rand()*(n-1)|0,down=rand()**2;
      const size=(.34+rand()**3*1.51)*(1-.43*down);
      this.dust.push([u,this.foot[u]-this.y0+1+down*apron,size,rand()*.81+down*.18,rand()*.48+.42]);
    }
  }
  // Each column retains its own maximum snow depth after a brush stroke.
  brush(x,y,r,loose,reduced){
    const left=Math.max(0,Math.floor(x-this.x0-r)),right=Math.min(this.n-1,Math.ceil(x-this.x0+r));
    let cleared=false;
    for(let i=left;i<=right;i++){
      const xx=this.x0+i;
      const dy=y-limit(y,this.top[i],this.bottom[i]+5);
      const d=Math.hypot(xx-x,dy*1.12);
      if(d>=r || this.level[i]<=0)continue;
      const pressure=1-smooth((d/r-.56)/.44);
      const k=this.level[i];
      const after=k*(1-pressure);
      if(k-after<.001)continue;
      this.cap[i]=after;
      if(this.bottom[i]-this.top[i]>.22 && pressure>.18){
        cleared=true;
        if(!reduced && i%5===0 && loose.length<110){
          loose.push({x:xx,y:this.top[i]+Math.random()*(this.bottom[i]-this.top[i]),
             vx:(xx-x)*.79+Math.random()*40-20,vy:-Math.random()*65-7,
             r:Math.random()*2.7+1.08,t:0,max:.49+Math.random()*.62});
        }
      }
      this.healing=this.dirty=true;
    }
    return cleared;
  }
  heal(add){
    if(!this.healing||add<=0)return;
    this.refill+=add;
    if(this.refill<1/110)return;
    this.healing=false;
    for(let i=0;i<this.n;i++){
      if(this.cap[i]===1)continue;
      this.cap[i]=Math.min(1,this.cap[i]+this.refill);
      if(this.cap[i]<1)this.healing=true;
    }
    this.dirty=true;this.refill=0;
  }
  build(depth){
    this.dirty=false;
    const {n,foot,top,bottom,height,noise,ridge,layer,context:c}=this;
    const data=layer.data;
    data.fill(0);
    for(let i=0;i<n;i++){
      const k=this.level[i]=Math.min(depth,this.cap[i]);
      const end=Math.sin(i*Math.PI/(n-1))**.62;
      let h=0;
      for(const [x,r,m,delay] of this.hills){
        const progress=limit((k-delay)/(1-delay));
        const shape=1-((i-x)/(r*(.46+progress*.54)))**2;
        if(shape>0&&progress>0){
          const v=m*shape**.56*progress**.76;
          h=Math.max(h,v)+Math.min(h,v)*.064;
        }
      }
      const pile=height*(.075*k+.89*h)*end;
      const grain=(ridge[i]*1.1+noise[i]*.68)*limit(pile*.6);
      top[i]=foot[i]-pile*.87-grain;
      bottom[i]=foot[i]+pile*(.24+.049*ridge[i])+noise[i]*limit(pile)*.77;
    }
    const width=layer.width;
    for(let i=0;i<n;i++){
      const a=top[i]-this.y0,b=bottom[i]-this.y0,d=b-a;
      if(d<.1)continue;
      const slope=(top[Math.min(n-1,i+3)]-top[Math.max(0,i-3)])/6;
      const shade=limit(3+d*.32,3,13);
      for(let y=Math.floor(a);y<=b+shade;y++){
        const j=((i+6)+width*y)*4;
        if(y>b+.5){
          data[j]=48;data[j+1]=20;data[j+2]=34;
          data[j+3]=96*limit(d/7)*Math.pow(limit(1-(y-b)/shade),2);
          continue;
        }
        const s=limit((y-a)/d);
        const ny=2*s-1,nx=-ny*slope;
        const nz=Math.sqrt(Math.max(0,1-ny*ny));
        const normal=1/Math.sqrt(1+nx*nx);
        const sun=limit((-.58*nx-.77*ny+.53*nz)*normal);
        const bounce=1-smooth((s-.56)/.5);
        // Stable grain in object space and a cooler, occluded underside.
        const rnd=((Math.imul(i+10537,y+1731)*2654435761)>>>0)/4294967296;
        const grain=(rnd-.5)*18+ridge[i]*3+(rnd>.96?16:0);
        const diffuse=limit(sun*.67+bounce*.29+.09);
        data[j]=158+104*diffuse+grain;
        data[j+1]=146+102*diffuse+grain;
        data[j+2]=172+66*diffuse+grain+9*bounce;
        data[j+3]=255*limit(d/1.55)*limit(Math.min(y-a+.9,b-y+.75));
      }
    }
    c.putImageData(layer,0,0);
    for(const [u,y,r,start,alpha] of this.dust){
      const k=this.level[u];if(k<=start)continue;
      c.globalAlpha=alpha*smooth((k-start)*12);
      c.fillStyle='#fffbf1';c.beginPath();c.arc(u+6,y,r,0,TAU);c.fill();
    }
    c.globalAlpha=1;
  }
  paint(c){
    c.drawImage(this.context.canvas,this.x0-6,this.y0);
  }
}
class SnowLayer {
  constructor(curves,pivot){
    this.banks=curves.map((curve,j)=>new SnowBank(curve,pivot+j));
    this.hits=[];this.loose=[];this.k=0;
  }
  contact(x,y,distance){
    if(!this.k)return false;
    for(const b of this.banks){
      if(x<b.x0||x>b.x1)continue;
      const index=Math.round(x-b.x0);
      if(b.level[index]<.012)continue;
      const yy=b.top[index];
      if(y>=yy && y-yy<distance+.87){
        if(this.hits.length<10)this.hits.push({x,y:yy,t:0,r:1.5+Math.random()*1.88});
        return true;
      }
    }
    return false;
  }
  brush(x,y,r,reduced){
    if(!this.k)return false;
    let cleared=false;
    for(const b of this.banks)if(b.brush(x,y,r,this.loose,reduced))cleared=true;
    this.hits=this.hits.filter(p=>Math.hypot(p.x-x,p.y-y)>r);
    return cleared;
  }
  grow(add){for(const b of this.banks)b.heal(add)}
  draw(c,amount,dt){
    const k=Math.floor(amount*110)/110;
    if(k>0)for(const b of this.banks){if(k!==this.k||b.dirty)b.build(k)}
    if(!k&&this.k)for(const b of this.banks){
      b.cap.fill(1);b.healing=false;b.refill=0;
    }
    this.k=k;
    if(k>0)for(const b of this.banks)b.paint(c);
    for(let i=this.hits.length-1;i>=0;i--){
      const p=this.hits[i];p.t+=dt;
      if(p.t>.68||!k){this.hits.splice(i,1);continue}
      glow(c,p.x,p.y,p.r*2.9,ivory,.72*(1-p.t/.68));
      glint(c,p.x,p.y,p.r*1.78,ivory,.75*(1-p.t/.68),.31);
    }
    c.save();c.fillStyle='#fffaf3';
    for(let i=this.loose.length-1;i>=0;i--){
      const p=this.loose[i];p.t+=dt;
      if(p.t>=p.max){this.loose.splice(i,1);continue}
      const f=p.t/p.max;
      c.globalAlpha=.73*(1-f*f);const x=p.x+p.vx*p.t,y=p.y+p.vy*p.t+131*p.t*p.t;
      c.beginPath();c.arc(x,y,p.r*(1-.6*f),0,TAU);c.fill();
    }
    c.restore();
  }
}
