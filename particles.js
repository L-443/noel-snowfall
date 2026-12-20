'use strict';
// Portrait, translucent bear and fir share the same moving particle set.
class PortraitMorph {
  constructor(photo){
    const sample=surface(384,384,true);
    sample.drawImage(photo,0,0,384,384);
    this.mask=sample.getImageData(0,0,384,384).data;
    this.phase=0;this.dir=0;this.hold=0;
    this.maxRadius=1;this.origin={x:610,y:558};
    this.paper=surface(S);
    this.groups=[];this.form='bear';this.bear=null;
  }
  alpha(x,y){
    if(x<0||y<0||x>=S||y>=S)return 0;
    return this.mask[4*(Math.floor(y*384/S)*384+Math.floor(x*384/S))+3];
  }
  hit(x,y,L){
    if(this.phase>0){
      if(this.form==='bear' && this.bear.hit(x,y,L))return true;
      if(this.form==='bear' && this.phase>.52)return false;
      const u=x-(L.stacked?580:627);
      if(y>37&&y<1194 && Math.abs(u)<Math.max(146,.34*y+112))return true;
    }
    for(const [dx,dy] of [[0,0],[26,0],[-26,0],[0,38],[0,-26]]){
      if(this.alpha(x+dx,y+dy)>86)return true;
    }
    return false;
  }
  sample(){
    const rand=seed(92024);
    // Pearl lights, spruce, gold foil, the spiral garland and ruby ornaments.
    const tones=['#ffd49c','#9fbcac','#ffe2ac','#e6af64','#ffedcb','#ffbd60','#fff3cf','#ed3932'];
    this.groups=tones.map(color=>({color,points:[]}));
    const step=matchMedia('(pointer:coarse)').matches?7.45:5.9;
    for(let sy=0;sy<S-step;sy+=step)for(let sx=0;sx<S-step;sx+=step){
      const x=sx+rand()*step,y=sy+rand()*step;
      const j=4*(Math.floor(y*384/S)*384+Math.floor(x*384/S));
      if(this.mask[j+3]<96)continue;
      const light=(.45*this.mask[j]+.4*this.mask[j+1]+.15*this.mask[j+2])/255;
      if(rand()>.495+light)continue;
      const choice=rand();
      const group=choice<.115?0:choice<.38?1:choice<.545?2:choice<.704?3:choice<.78?4:choice<.914?5:choice<.992?6:7;
      const ribbon=group===5||group===6;
      let azimuth,rad,ty;
      if(ribbon){
        const q=rand()**.62;
        const grain=rand()+rand()-1;
        azimuth=q*TAU*4.62+grain*.038;
        rad=24+q*373+grain*32;
        ty=162+q*882+grain*31+(rand()-.5)*14;
      }else{
        const layer=Math.floor(rand()**.605*10);
        const part=rand()**.65,f=(layer+part)*.1;
        azimuth=rand()*TAU+.42*part;
        const skirt=(18+f*350)*(.66+.34*part);
        rad=skirt*(group===7?.92+rand()*.1:.18+.82*rand()**.43);
        ty=156+f*916+(rand()-.5)*27+Math.sin(azimuth*11)*9+part*10;
      }
      this.groups[group].points.push({
        x,y,light,tx:Math.cos(azimuth)*rad,tz:Math.sin(azimuth)*rad,ty,
        vx:(rand()-.5)*442+(y-610)*.24,vy:(rand()-.55)*410-(x-620)*.31,vz:(rand()-.5)*360,
        r:(1.2+rand()**2.7*2.6)*(group===7?1.83:ribbon?1.16:1),
        jitter:rand()*.074,blink:rand()*TAU,delay:0,
        lamp:rand()<(group===7?.94:ribbon?.039:.006)
      });
    }
  }
  toggle(x,y,form='bear'){
    this.hold=0;
    if(this.dir===1 || this.phase===1){this.dir=-1;return}
    if(this.phase===0){
      this.form=form;
      if(!this.groups.length)this.sample();
      if(form==='bear'&&!this.bear)this.bear=new ParticleBear(this.groups);
      this.origin={x,y};
      this.maxRadius=Math.hypot(Math.max(x,S-x),Math.max(y,S-y));
      for(const g of this.groups)for(const p of g.points)
        p.delay=Math.hypot(p.x-x,p.y-y)/this.maxRadius*.37+p.jitter;
    }
    this.dir=1;
  }
  tick(dt,reduced){
    if(this.dir){
      this.phase=limit(this.phase+this.dir*dt/(reduced?.5:this.dir===1?2.12:1.91));
      if(this.phase===1||this.phase===0){this.dir=0;this.hold=0}
    }else if(this.phase===1){
      this.hold+=dt;
      if(this.hold>=5)this.dir=-1;
    }
  }
  // An expanding dissolve starts at the point the user actually touched.
  reveal(c,reduced){
    const g=this.paper,{x,y}=this.origin;
    const r=this.phase/.37*this.maxRadius;
    g.save();
    if(reduced){
      c.globalAlpha*=1-smooth(this.phase/.52);
    }else{
      g.globalCompositeOperation='destination-out';
      const cut=g.createRadialGradient(x,y,Math.max(0,r-115),x,y,r+74);
      cut.addColorStop(0,'#fff');cut.addColorStop(1,'#fff0');
      g.fillStyle=cut;g.fillRect(0,0,S,S);
    }
    g.restore();
    c.drawImage(g.canvas,0,0);
  }
  draw(c,L,time,reduced){
    const v=this.phase;if(!v)return;
    if(this.form==='bear'){this.bear.draw(c,L,time,v,reduced);return}
    c.save();c.translate(L.x,L.y);c.scale(L.side/S,L.side/S);
    const pivot=L.stacked?580:627;
    const azimuth=time*.245+.42;
    const cs=Math.cos(azimuth),sn=Math.sin(azimuth);
    const settle=smooth((v-.39)/.57);
    if(settle>0){
      glow(c,pivot,766,514,'255,166,69',.31*settle);
      glow(c,pivot,1086,280,'255,140,77',.21*settle);
      c.save();c.translate(pivot,1120);c.scale(1,.099);
      glow(c,0,0,555,cream,.45*settle);c.restore();
    }
    const isTree=v===1;
    const lamps=[];
    const red='255,66,40';
    for(let band=0;band<this.groups.length;band++){
      const group=this.groups[band],ribbon=band===5||band===6;
      c.globalCompositeOperation=band===7?'source-over':'lighter';
      c.fillStyle=group.color;
      for(const p of group.points){
        const t=isTree?1:smooth((v-p.delay)/.55);
        if(t<.0001)continue;
        const wind=4*t*(1-t)*(reduced?.02:1);
        const rx=cs*p.tx-sn*p.tz,z=sn*p.tx+cs*p.tz;
        const perspective=1/(1-(z*t+p.vz*wind)/2410);
        const u=pivot+((p.x-pivot)*(1-t)+rx*t+p.vx*wind)*perspective;
        const w=621+((p.y-621)*(1-t)+(p.ty-621+z*.104)*t+p.vy*wind)*perspective;
        const wave=.5+.5*Math.cos(time*2.46+p.blink);
        const sparkle=.89+.63*(wave**7);
        const size=(t*p.r+(1-t)*(1.3+p.light*2.7))*perspective*sparkle;
        const opacity=limit((ribbon?.57:band===7?.85:.39)+z*.00093,.11,.95);
        c.globalAlpha=limit(Math.min(1,t*18+.14)*mix(.31+p.light*.58,opacity,t)*sparkle*(1-wind*.38));
        if(size<3.2)c.fillRect(u-size*.5,w-size*.5,size,size);
        else{c.beginPath();c.arc(u,w,size*.515,0,TAU);c.fill()}
        if(p.lamp&&t>.42&&z>-32)lamps.push([u,w,size,band,smooth((t-.42)/.58)]);
      }
    }
    c.globalCompositeOperation='source-over';
    for(const [x,y,sz,band,a] of lamps){
      c.globalAlpha=a;
      const ruby=band===7,r=limit(sz,1.5,6.7);
      glow(c,x,y,r*(ruby?5.2:6.5),ruby?red:honey,.51);
      c.fillStyle=ruby?'#ed4834':'#fff5d0';c.beginPath();c.arc(x,y,r*(ruby?.98:.63),0,TAU);c.fill();
      if(ruby)glow(c,x-r*.38,y-r*.49,r*.88,ivory,.99);
      else if(r>3.4)glint(c,x,y,r*2.68,ivory,.86,.13);
    }
    if(v>.76){
      const show=smooth((v-.76)/.24);
      c.globalAlpha=show;c.translate(pivot,130);
      glow(c,0,0,198,honey,.68);glow(c,0,0,93,cream,.57);
      goldStar(c,55*show,time);
      glint(c,-16,-14,22*(1+.22*Math.sin(time*2)),ivory,.91);
    }
    c.restore();
  }
}
