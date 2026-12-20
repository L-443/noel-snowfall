'use strict';
// Distribute the existing portrait particles along the traced strokes. Nothing
// is painted between the strokes, so the card and distant snow show through.
class ParticleBear {
  constructor(groups){
    const random=seed(17731);
    const rows=[];
    let total=0;
    bearContours.forEach((rings,part)=>{
      const glasses=part===6||part===10;
      const weight=glasses?1.52:part===13?1.65:part===0?1:part===8?.96:1.12;
      const yy=rings[0].filter((_,i)=>i%2);
      const lo=Math.floor(Math.min(...yy)),hi=Math.ceil(Math.max(...yy));
      for(let y=lo+.5;y<hi;y++){
        const cuts=[];
        for(const pts of rings){
          for(let i=0,j=pts.length-2;i<pts.length;j=i,i+=2){
            const a=pts[i+1],b=pts[j+1];
            if((a>y)===(b>y))continue;
            cuts.push(pts[i]+(y-a)/(b-a)*(pts[j]-pts[i]));
          }
        }
        cuts.sort((a,b)=>a-b);
        for(let i=0;i+1<cuts.length;i+=2){
          const left=cuts[i],w=cuts[i+1]-left;
          if(w<=0)continue;
          total+=w*weight;
          rows.push({left,w,y,part,end:total});
        }
      }
    });
    const points=groups.flatMap(g=>g.points);
    // Permute only the references so drawing order in the fir is unchanged.
    for(let j=points.length-1;j>0;j--){
      const k=Math.floor(random()*(j+1));[points[k],points[j]]=[points[j],points[k]];
    }
    this.nodes=[];
    let row=0;
    for(let i=0;i<points.length;i++){
      const v=total*(i+random())/points.length;
      while(row<rows.length-1 && v>rows[row].end)row++;
      const {left,w,y,part}=rows[row];
      const x=left+random()*w;
      const glasses=part===6||part===10;
      const feature=part!==0;
      // Leave a fine open seam around the tie pin to separate it from the knot.
      if(part===12 && x<699 && y>769 && y<789)continue;
      const dust=random()<(feature?.07:.19);
      const spread=dust?(feature?10:18+random()**2*50):feature?1.4:3;
      const bx=x-704+spread*(random()+random()-1);
      const by=y-611+spread*(random()+random()-1);
      const relief=(1-Math.min(1,Math.abs(bx)/392)**2)*(feature?47:24);
      const z=relief+(random()-.5)*(dust?120:38);
      const r=(1.18+2.37*random()**2.1)*(feature?1.04:1)*(dust?.8:1);
      const alpha=(dust?.14+random()*.35:.42+random()*.5)*(glasses?1.12:1);
      this.nodes.push({p:points[i],bx,by,z,r,alpha,
        shine:random()<.018,star:random()<.0021,phase:random()*TAU});
    }
  }
  hit(x,y,L){
    const cx=L.stacked?580:627,cy=L.stacked?616:596;
    const scale=L.stacked?1.075:1.12;
    const a=704+(x-cx)/scale,b=611+(y-cy)/scale;
    const outer=bearContours[0][0];
    let inside=false;
    for(let i=0,j=outer.length-2;i<outer.length;j=i,i+=2){
      const u=outer[i],v=outer[i+1],dx=outer[j]-u,dy=outer[j+1]-v;
      const k=limit(((a-u)*dx+(b-v)*dy)/(dx*dx+dy*dy||1));
      if((a-u-k*dx)**2+(b-v-k*dy)**2<26**2)return true;
      if((v>b)!==(outer[j+1]>b) && a<u+(b-v)*dx/dy)inside=!inside;
    }
    return inside;
  }
  draw(c,L,time,v,reduced){
    const cx=L.stacked?580:627,cy=L.stacked?616:596;
    const scale=L.stacked?1.075:1.12;
    const lift=reduced?0:Math.sin(time*1.25)*6;
    const lean=reduced?0:.016*Math.sin(.82*time);
    const yaw=reduced?0:.092*Math.sin(.73*time+.45);
    const cyaw=Math.cos(yaw),syaw=Math.sin(yaw);
    const bright='255,255,255';
    const settled=v===1;
    const sparks=[];
    const unit=limit(735/L.side,1,1.8);
    c.save();c.translate(L.x,L.y);c.scale(L.side/S,L.side/S);
    c.globalCompositeOperation='source-over';c.fillStyle='#fff';
    for(const b of this.nodes){
      const p=b.p;
      const t=settled?1:smooth((v-p.delay)/.55);
      if(t<=0)continue;
      const drift=reduced?0:Math.sin(time*1.2+b.phase)*1.15;
      const xx=b.bx*cyaw+b.z*syaw,depth=b.z*cyaw-b.bx*syaw;
      const persp=scale/(1-depth/3100);
      const fx=cx+persp*(xx-b.by*lean+drift);
      const fy=cy+persp*(b.by+xx*lean+lift+drift*.68);
      const arc=reduced?0:4*t*(1-t);
      const x=mix(p.x,fx,t)+p.vx*arc*.78;
      const y=mix(p.y,fy,t)+p.vy*arc*.78;
      const pulse=.5+.5*Math.sin(time*2.02+b.phase);
      const radius=mix(1.48+p.light*2.5,b.r,t)*(.88+.36*pulse**4)*unit**.44;
      const a=limit(mix(.22+.6*p.light,b.alpha,t)*(.68+.4*pulse)*Math.min(1,t*20+.1)*(1-.33*arc));
      c.globalAlpha=a;
      if(radius<3.1)c.fillRect(x-radius*.5,y-radius*.5,radius,radius);
      else{c.beginPath();c.arc(x,y,radius*.514,0,TAU);c.fill()}
      if((b.shine||b.star)&&t>.5)sparks.push([x,y,radius,a*smooth(2*t-1),b.star,pulse]);
    }
    for(const [x,y,r,a,star,pulse] of sparks){
      c.globalAlpha=1;
      glow(c,x,y,r*6.9,bright,a*.56);
      if(star)glint(c,x,y,5.4+11*pulse**4,bright,a*.92,.14);
    }
    c.restore();
  }
}
