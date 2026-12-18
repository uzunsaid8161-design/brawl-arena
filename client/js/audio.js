/* audio.js - aus der Einzeldatei extrahiert (Architektur-Trennung). */
/* ===== public/js/audio.js ===== */
/* BRAWL ARENA - Audio: WebAudio-Synthesizer (Musik + SFX, keine Assets nötig) */
(function(global){
  'use strict';
  function AudioEngine(){
    this.ctx=null; this.master=null; this.musicGain=null; this.sfxGain=null;
    this.volume=0.7; this.musicOn=true; this.sfxOn=true; this.musicTimer=null; this.step=0; this.nextNoteTime=0;
    this.lastPlay={};
  }
  AudioEngine.prototype.init=function(){
    if(this.ctx) { if(this.ctx.state==='suspended') this.ctx.resume(); return; }
    var AC=window.AudioContext||window.webkitAudioContext; if(!AC) return;
    this.ctx=new AC();
    this.master=this.ctx.createGain(); this.master.gain.value=this.volume; this.master.connect(this.ctx.destination);
    this.musicGain=this.ctx.createGain(); this.musicGain.gain.value=0.32; this.musicGain.connect(this.master);
    this.sfxGain=this.ctx.createGain(); this.sfxGain.gain.value=0.9; this.sfxGain.connect(this.master);
    var len=this.ctx.sampleRate*0.6, buf=this.ctx.createBuffer(1,len,this.ctx.sampleRate), d=buf.getChannelData(0);
    for(var i=0;i<len;i++) d[i]=Math.random()*2-1;
    this.noiseBuf=buf;
  };
  AudioEngine.prototype.setVolume=function(v){ this.volume=Math.max(0,Math.min(1,v)); if(this.master) this.master.gain.value=this.volume; };
  AudioEngine.prototype.tone=function(freq,dur,type,vol,when,slideTo,dest){
    if(!this.ctx) return;
    var t=when||this.ctx.currentTime, o=this.ctx.createOscillator(), g=this.ctx.createGain();
    o.type=type||'sine'; o.frequency.setValueAtTime(freq,t);
    if(slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20,slideTo),t+dur);
    g.gain.setValueAtTime(vol||0.15,t); g.gain.exponentialRampToValueAtTime(0.001,t+dur);
    o.connect(g); g.connect(dest||this.sfxGain); o.start(t); o.stop(t+dur+0.02);
  };
  AudioEngine.prototype.noise=function(dur,vol,filterFreq,when){
    if(!this.ctx||!this.noiseBuf) return;
    var t=when||this.ctx.currentTime, src=this.ctx.createBufferSource(); src.buffer=this.noiseBuf; src.loop=true;
    var f=this.ctx.createBiquadFilter(); f.type='lowpass'; f.frequency.value=filterFreq||900;
    var g=this.ctx.createGain(); g.gain.setValueAtTime(vol||0.3,t); g.gain.exponentialRampToValueAtTime(0.001,t+dur);
    src.connect(f); f.connect(g); g.connect(this.sfxGain); src.start(t); src.stop(t+dur+0.02);
  };
  AudioEngine.prototype.sfx=function(name,opt){
    if(!this.ctx||!this.sfxOn) return; opt=opt||{};
    var now=performance.now();
    var throttle = (name==='shoot'||name==='hit')?55:30;
    if(this.lastPlay[name] && now-this.lastPlay[name]<throttle) return;
    this.lastPlay[name]=now;
    var vol=opt.volume||1, base=opt.pitch||1;
    switch(name){
      case 'shoot_fire': this.tone(320*base,0.12,'square',0.10*vol,0,90); this.noise(0.08,0.08*vol,1800); break;
      case 'shoot_ice': this.tone(980*base,0.14,'sine',0.12*vol,0,1500); break;
      case 'shoot_slash': this.noise(0.09,0.14*vol,3200); this.tone(700*base,0.08,'sawtooth',0.05*vol,0,180); break;
      case 'shoot_rocket': this.noise(0.3,0.20*vol,700); this.tone(140*base,0.25,'sawtooth',0.10*vol,0,60); break;
      case 'shoot_bolt': this.tone(1400*base,0.1,'square',0.09*vol,0,2400); break;
      case 'shoot_slam': this.tone(90,0.18,'sine',0.22*vol,0,45); this.noise(0.12,0.12*vol,500); break;
      case 'shoot_plasma': this.tone(520*base,0.16,'sine',0.12*vol,0,1200); break;
      case 'shoot_poison': this.tone(420*base,0.12,'triangle',0.10*vol,0,180); break;
      case 'shoot_rock': this.tone(180*base,0.14,'triangle',0.14*vol,0,80); this.noise(0.08,0.08*vol,700); break;
      case 'shoot_heal': this.tone(880*base,0.15,'sine',0.08*vol,0,1320); break;
      case 'shoot_sniper': this.noise(0.2,0.22*vol,2600); this.tone(200*base,0.18,'square',0.10*vol,0,50); break;
      case 'shoot_blade': this.noise(0.1,0.10*vol,4200); this.tone(1100*base,0.08,'sawtooth',0.05*vol,0,400); break;
      case 'shoot_nature': this.tone(720*base,0.13,'sine',0.11*vol,0,300); this.noise(0.08,0.06*vol,1200); break;
      case 'shoot_snow': this.noise(0.12,0.12*vol,3600); this.tone(900*base,0.1,'triangle',0.07*vol,0,500); break;
      case 'shoot_bite': this.noise(0.14,0.16*vol,900); this.tone(120*base,0.16,'square',0.12*vol,0,60); break;
      case 'shoot': this.tone(600*base,0.09,'square',0.08*vol,0,200); break;
      case 'hit': this.tone(240*base,0.07,'square',0.09*vol,0,140); break;
      case 'kill': this.tone(660,0.12,'square',0.12*vol); this.tone(990,0.18,'square',0.12*vol,this.ctx.currentTime+0.09); break;
      case 'death': this.tone(400,0.3,'sawtooth',0.13*vol,0,70); break;
      case 'boom': this.noise(0.45,0.30*vol,480); this.tone(70,0.4,'sine',0.25*vol,0,35); break;
      case 'super': this.tone(300,0.25,'sawtooth',0.12*vol,0,1200); this.tone(600,0.3,'square',0.08*vol,this.ctx.currentTime+0.1,1800); break;
      case 'pickup': this.tone(1046,0.1,'sine',0.14*vol); this.tone(1568,0.16,'sine',0.14*vol,this.ctx.currentTime+0.07); break;
      case 'gem': this.tone(1318,0.12,'triangle',0.15*vol); this.tone(1975,0.2,'triangle',0.13*vol,this.ctx.currentTime+0.08); break;
      case 'heal': this.tone(784,0.18,'sine',0.10*vol,0,1175); break;
      case 'respawn': this.tone(523,0.15,'sine',0.12*vol,0,1046); break;
      case 'click': this.tone(700,0.06,'triangle',0.12*vol,0,900); break;
      case 'buy': this.tone(880,0.1,'triangle',0.14*vol); this.tone(1174,0.1,'triangle',0.14*vol,this.ctx.currentTime+0.08); this.tone(1568,0.18,'triangle',0.14*vol,this.ctx.currentTime+0.16); break;
      case 'error': this.tone(180,0.18,'square',0.12*vol,0,120); break;
      case 'countdown': this.tone(880,0.12,'square',0.12*vol); break;
      case 'go': this.tone(1320,0.3,'square',0.16*vol); break;
      case 'win': [523,659,784,1046,1318].forEach(function(f,i){ this.tone(f,0.22,'triangle',0.14*vol,this.ctx.currentTime+i*0.12); }.bind(this)); break;
      case 'lose': [440,349,293,220].forEach(function(f,i){ this.tone(f,0.25,'triangle',0.12*vol,this.ctx.currentTime+i*0.14); }.bind(this)); break;
      case 'unlock': this.tone(659,0.15,'square',0.12*vol); this.tone(987,0.15,'square',0.12*vol,this.ctx.currentTime+0.12); this.tone(1318,0.3,'square',0.12*vol,this.ctx.currentTime+0.24); break;
      case 'safeHit': this.noise(0.08,0.12*vol,1200); this.tone(320,0.07,'square',0.07*vol,0,200); break;
    }
  };
  AudioEngine.prototype.startMusic=function(){
    this.init(); if(!this.ctx||this.musicTimer) return;
    this.step=0; this.nextNoteTime=this.ctx.currentTime+0.06;
    var chords=[[261.6,329.6,392.0],[196.0,246.9,293.7],[220.0,261.6,329.6],[174.6,220.0,261.6]];
    var bass=[130.8,98.0,110.0,87.3];
    var self=this;
    this.musicTimer=setInterval(function(){
      if(!self.ctx) return;
      while(self.nextNoteTime < self.ctx.currentTime+0.18){
        if(self.musicOn){
          var bar=Math.floor(self.step/8)%4, beat=self.step%8;
          var chord=chords[bar];
          if(beat%2===0) self.tone(bass[bar],0.42,'triangle',0.16,self.nextNoteTime,null,self.musicGain);
          var note=chord[[0,1,2,1,0,2,1,2][beat]]*(beat===7?2:1);
          self.tone(note,0.20,'triangle',0.10,self.nextNoteTime,null,self.musicGain);
          if(beat===0||beat===4) self.tone(chord[0]/2,0.5,'sine',0.06,self.nextNoteTime,null,self.musicGain);
        }
        self.step++; self.nextNoteTime+=0.21;
      }
    },60);
  };
  AudioEngine.prototype.stopMusic=function(){ if(this.musicTimer){ clearInterval(this.musicTimer); this.musicTimer=null; } };
  global.BrawlAudio=new AudioEngine();
})(window);
