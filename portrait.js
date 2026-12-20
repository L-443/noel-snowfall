'use strict';
// The scarf hides the neck joint, so a small head tilt does not move the coat.
const seam=new Path2D('M0 950 L425 950 L485 935 C559 894 619 851 719 788 C799 742 866 710 964 692 L1254 677 L1254 1254 H0 Z');
class Portrait {
  constructor(photo) {
    this.coat=surface(S);this.head=surface(S);
    const c=this.coat,h=this.head;
    c.save();c.clip(seam);c.drawImage(photo,0,0);c.restore();
    h.drawImage(photo,0,0);
    h.save();h.translate(0,9);h.globalCompositeOperation='destination-out';h.fill(seam);h.restore();
    this.hairSnow=new SnowLayer(hairContours,23);
    this.coatSnow=new SnowLayer(coatContours,59);
    this.nextBlink=3.8;
    this.nod=-1;
    this.fade=surface(S);
  }
  local(x,y,L){
    const pose=this.pose||{...L,scale:L.side/S,tilt:0,offset:0};
    const u=(x-pose.x)/pose.scale,v=(y-pose.y)/pose.scale;
    const a=Math.cos(pose.tilt),b=Math.sin(pose.tilt);
    const hx=756+(u-756)*a+(v-788-pose.offset)*b;
    const hy=788-(u-756)*b+(v-788-pose.offset)*a;
    return {x:u,y:v,hx,hy,scale:pose.scale};
  }
  brush(p,reduced){
    const r=limit(61/p.scale,85,143);
    const head=this.hairSnow.brush(p.hx,p.hy,r,reduced);
    const coat=this.coatSnow.brush(p.x,p.y,r,reduced);
    if((head||coat)&&!reduced)this.nod=0;
    return head||coat;
  }
  grow(add){
    this.hairSnow.grow(add);this.coatSnow.grow(add);
  }
  updateLayout(L){
    const g=this.fade;g.clearRect(0,0,S,S);
    g.drawImage(this.coat.canvas,0,0);
    g.save();g.globalCompositeOperation='destination-in';
    const edgeX=L.x+L.side,edgeY=L.y+L.side;
    if(edgeX<width+L.side*.004){
      const mask=g.createLinearGradient(0,0,S,0);
      mask.addColorStop(.822,'#000');mask.addColorStop(.919,'rgba(0,0,0,.73)');mask.addColorStop(1,'transparent');
      g.fillStyle=mask;g.fillRect(0,0,S,S);
    }
    if(edgeY<height+L.side*.004 || L.stacked){
      const mask=g.createLinearGradient(0,0,0,S);
      mask.addColorStop(L.stacked?.734:.821,'#000');
      mask.addColorStop(.91,'rgba(0,0,0,.46)');mask.addColorStop(1,'transparent');
      g.fillStyle=mask;g.fillRect(0,0,S,S);
    }
    g.restore();
  }
  land(snow,delta){
    const {x,y,scale,tilt,offset}=this.pose;
    let u=(snow.x-x)/scale,v=(snow.y-y)/scale;
    if(v>1254||v<0||u<98||u>1248)return false;
    if(v<590){
      v-=offset;
      const localX=u+(v-788)*tilt,localY=v-(u-756)*tilt;
      return this.hairSnow.contact(localX,localY,delta/scale);
    }
    return this.coatSnow.contact(u,v,delta/scale);
  }
  blink(c,t){
    if(t>this.nextBlink+.235)this.nextBlink=t+3.7+Math.random()*3.7;
    const phase=t-this.nextBlink;
    if(phase<=0||phase>=.235)return;
    const k=smooth(phase<.088?phase/.088:(.235-phase)/.147);
    const lid=(x1,y1,x2,y2,x3,y3,x4,y4,h)=>{
      const d=h*k;
      c.globalAlpha=smooth(k*6);
      const tint=c.createLinearGradient(x1,548,x1,590);
      tint.addColorStop(0,'#5e302c');tint.addColorStop(.56,'#bb8070');tint.addColorStop(1,'#e0a790');
      c.beginPath();c.moveTo(x1,y1);
      c.bezierCurveTo(x2,y2-11,x3,y3-11,x4,y4);
      c.bezierCurveTo(x3,y3+d,x2,y2+d,x1,y1);c.fillStyle=tint;c.fill();
      c.beginPath();c.moveTo(x1,y1);
      c.bezierCurveTo(x2,y2-5+d,x3,y3-6+d,x4,y4);
      c.bezierCurveTo(x3,y3+2+d,x2,y2+3+d,x1,y1);
      c.fillStyle='#361618';c.fill();
    };
    c.save();
    lid(322,565,349,562,379,564,399,588,24);
    lid(480,578,517,552,569,551,622,562,34);
    c.restore();
  }
  draw(c,L,time,dt,amount,mouse,reduced,motion){
    const scale=L.side/S;
    const breath=reduced?0:Math.sin(time*1.13);
    if(this.nod>=0)this.nod+=dt;
    if(this.nod>1.13)this.nod=-1;
    const nod=this.nod<0?0:Math.sin(Math.PI*this.nod/1.13)**2;
    const x=L.x+4*mouse.x*scale,y=L.y+scale*(2.1*breath+mouse.y*2);
    const tilt=reduced?0:.0048*Math.sin(time*.73)+mouse.x*.009+mouse.y*.003-.010*nod;
    const offset=1.7*breath+2.2*mouse.y+nod*3.3;
    this.pose={x,y,scale,tilt,offset};
    const output=c;
    output.save();output.translate(x,y);output.scale(scale,scale);
    if(motion.phase>0){
      c=motion.paper;c.clearRect(0,0,S,S);c.save();
    }
    c.save();c.translate(756,788+offset);c.rotate(tilt);c.translate(-756,-788);
    c.drawImage(this.head.canvas,0,0);
    if(!reduced)this.blink(c,time);
    const pulse=(.5+.5*Math.cos(.91*time-.34))**9;
    c.globalCompositeOperation='lighter';
    glint(c,456,587,3+7*pulse,cream,.42+.26*pulse,.42);
    glow(c,557,570,8,'255,113,76',.044+.077*pulse);
    c.globalCompositeOperation='source-over';
    this.hairSnow.draw(c,amount,dt);c.restore();
    c.drawImage(this.fade.canvas,0,0);
    this.coatSnow.draw(c,amount,dt);
    if(c!==output){c.restore();motion.reveal(output,reduced)}
    output.restore();
  }
}
