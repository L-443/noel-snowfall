'use strict';
// The only recording is the supplied Softer Version, bundled as ordinary page data.
// No separate media host, streaming requests or service account is required.
class MusicPlayer {
  constructor(){
    const id=k=>document.getElementById(k);
    this.toggle=id('music');this.panel=id('tune');this.play=id('play');
    this.seek=id('seek');this.at=id('at');this.end=id('duration');
    this.status=id('artist');this.title=this.status.textContent;
    this.bars=this.toggle.querySelectorAll('.wave path');
    this.media=id('local-audio');
    this.position=0;this.duration=146.56;this.request=0;this.pausedByUser=false;
    this.toggle.onclick=()=>{
      if(!this.panel.hidden){this.close();return}
      this.panel.hidden=false;this.toggle.setAttribute('aria-expanded','true');
      this.startOnce();
    };
    this.play.onclick=()=>this.requested?this.pause():this.start();
    this.seek.oninput=()=>{
      this.position=Math.min(this.duration-.01,this.seek.valueAsNumber);
      if(this.native && this.media.readyState)this.media.currentTime=this.position;
      else if(this.source)this.begin();
      this.update();
    };
    this.media.onplaying=()=>{if(this.native&&this.requested)this.ready()};
    this.media.onpause=()=>{if(this.native&&this.requested)this.pause()};
    this.media.onerror=()=>{if(this.native&&this.requested)this.fail()};
    document.addEventListener('pointerdown',e=>{
      if(!this.panel.contains(e.target)&&!this.toggle.contains(e.target))this.close();
    });
    document.addEventListener('keydown',e=>{
      if(e.key==='Escape'&&!this.panel.hidden){this.close();this.toggle.focus()}
    });
    // Fetch in parallel with the card. A failed load can be retried on a later gesture.
    this.preload();
  }
  preload(){
    if(this.bytes)return Promise.resolve(this.bytes);
    if(this.loading)return this.loading;
    this.loading=new Promise(resolve=>{
      const script=document.createElement('script');
      script.async=true;
      script.src='./softer-data.js'+(this.retry?'?retry='+this.request:'');
      const done=bytes=>{
        this.bytes=bytes;this.loading=null;this.retry=!bytes;
        window.softerMP3=null;script.remove();resolve(bytes);
      };
      script.onload=()=>{
        try{
          const raw=atob(window.softerMP3);
          const bytes=new Uint8Array(raw.length);
          for(let i=0;i<bytes.length;i++)bytes[i]=raw.charCodeAt(i);
          done(bytes.length>10000?bytes:null);
        }catch{done(null)}
      };
      script.onerror=()=>done(null);
      document.head.appendChild(script);
    });
    return this.loading;
  }
  startOnce(){
    if(this.pausedByUser)return;
    if(!this.requested){this.start();return}
    if(this.source && this.ctx.state!=='running')this.ctx.resume().catch(()=>this.fail());
  }
  async start(){
    const ticket=++this.request;
    this.pausedByUser=false;this.requested=true;
    this.showState(false,'正在载入柔和版…');
    this.play.classList.add('playing');this.play.setAttribute('aria-label','暂停音乐');
    try{if(navigator.audioSession)navigator.audioSession.type='playback'}catch{}
    const AudioEngine=window.AudioContext||window.webkitAudioContext;
    if(!this.native && AudioEngine){
      try{
        // Resume in the original click, before waiting for any network or decoding.
        if(!this.ctx){
          this.ctx=new AudioEngine();
          this.volume=this.ctx.createGain();this.volume.gain.value=.76;
          this.meter=this.ctx.createAnalyser();this.meter.fftSize=256;
          this.spectrum=new Uint8Array(this.meter.frequencyBinCount);
          this.volume.connect(this.meter);this.meter.connect(this.ctx.destination);
        }
        const unlocked=this.ctx.resume().then(()=>true,()=>false);
        const ok=await Promise.race([unlocked,new Promise(res=>setTimeout(()=>res(false),1500))]);
        if(ticket!==this.request)return;
        if(!ok||this.ctx.state!=='running')throw Error('Use media playback');
        if(!this.buffer){
          const bytes=await this.preload();
          if(ticket!==this.request)return;
          if(!bytes){this.fail();return}
          if(!this.decoding){
            this.decoding=new Promise((yes,no)=>this.ctx.decodeAudioData(bytes.buffer.slice(0),yes,no));
          }
          this.buffer=await this.decoding;
          this.duration=this.buffer.duration;
        }
        if(ticket!==this.request)return;
        this.begin();this.ready();return;
      }catch{if(ticket!==this.request)return}
    }
    // Native audio handles devices without an available Web Audio output.
    this.native=true;
    try{
      const bytes=this.bytes || await this.preload();
      if(ticket!==this.request)return;
      if(!bytes){this.fail();return}
      if(!this.media.src||this.media.error){
        if(this.blob)URL.revokeObjectURL(this.blob);
        this.blob=URL.createObjectURL(new Blob([bytes],{type:'audio/mpeg'}));
        this.media.src=this.blob;this.media.volume=.76;
      }
      this.media.currentTime=this.position;
      await this.media.play();
    }catch{if(ticket===this.request)this.fail()}
  }
  begin(){
    this.stopSource();
    const source=this.ctx.createBufferSource();
    source.buffer=this.buffer;source.loop=true;source.connect(this.volume);
    this.base=this.ctx.currentTime-this.position;
    source.start(0,this.position);this.source=source;
  }
  stopSource(){
    if(this.source){this.source.stop();this.source.disconnect();this.source=null}
  }
  elapsed(){
    if(this.native)return this.media.currentTime||0;
    if(!this.source)return this.position;
    return Math.max(0,this.ctx.currentTime-this.base)%this.duration;
  }
  ready(){
    this.showState(true,this.title);
    clearInterval(this.timer);
    this.timer=setInterval(()=>this.update(),100);
    this.update();
  }
  pause(){
    this.request++;this.requested=false;this.pausedByUser=true;
    this.position=this.elapsed();this.stopSource();
    if(this.native)this.media.pause();
    clearInterval(this.timer);this.showState(false,this.title);this.update();
  }
  fail(){
    this.pause();this.pausedByUser=false;
    this.showState(false,'未能播放，点击播放键重试');
    this.panel.hidden=false;this.toggle.setAttribute('aria-expanded','true');
  }
  stamp(n){return Math.floor(n/60)+':'+String(Math.floor(n%60)).padStart(2,'0')}
  update(){
    const t=this.elapsed();
    this.at.textContent=this.stamp(t);
    this.end.textContent=this.stamp(Math.round(this.duration));
    this.seek.max=this.duration;this.seek.value=t;
    this.seek.setAttribute('aria-valuetext',this.stamp(t)+' / '+this.end.textContent);
    this.seek.style.setProperty('--played',(100*t/this.duration)+'%');
    if(this.source&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
      this.meter.getByteFrequencyData(this.spectrum);
      this.bars.forEach((bar,i)=>{
        const v=this.spectrum[[5,2,1,3,8][i]];
        bar.style.transform='scaleY('+(.32+v/210).toFixed(2)+')';
      });
    }
  }
  showState(on,status){
    this.status.textContent=status;
    this.toggle.classList.toggle('playing',on);
    this.toggle.classList.toggle('meter',on&&!this.native);
    if(!on)this.bars.forEach(bar=>bar.style.removeProperty('transform'));
    this.play.classList.toggle('playing',on);
    this.play.setAttribute('aria-label',on?'暂停音乐':'播放音乐');
  }
  close(){
    this.panel.hidden=true;this.toggle.setAttribute('aria-expanded','false');
  }
}
