/* render.js - aus der Einzeldatei extrahiert (Architektur-Trennung). */
/* ===== public/js/render.js ===== */
/* BRAWL ARENA - Renderer: 2D-Top-Down mit 3D-Anmutung, Partikeln, Schatten */
(function(global){
  'use strict';
  var C=global.BrawlCore;

  function ParticleSystem(){ this.items=[]; this.floaters=[]; this.effects=[]; }
  ParticleSystem.prototype.burst=function(x,y,color,count,speed,life,size,grav){
    for(var i=0;i<count;i++){ var a=Math.random()*Math.PI*2, s=(0.25+Math.random()*0.75)*(speed||220);
      this.items.push({x:x,y:y,vx:Math.cos(a)*s,vy:Math.sin(a)*s-(grav?60:0),t:0,life:(life||0.5)*(0.6+Math.random()*0.7),size:(size||4)*(0.5+Math.random()),color:color,grav:grav||0}); }
    if(this.items.length>900) this.items.splice(0,this.items.length-900);
  };
  ParticleSystem.prototype.floater=function(x,y,text,color){ this.floaters.push({x:x,y:y,text:text,color:color||'#fff',t:0}); if(this.floaters.length>60)this.floaters.shift(); };
  ParticleSystem.prototype.addEffect=function(e){ e.t=0; this.effects.push(e); };
  ParticleSystem.prototype.update=function(dt){
    var i;
    for(i=this.items.length-1;i>=0;i--){ var p=this.items[i]; p.t+=dt; p.x+=p.vx*dt; p.y+=p.vy*dt; p.vy+=p.grav*dt; p.vx*=0.92; p.vy*=0.985; if(p.t>=p.life)this.items.splice(i,1); }
    for(i=this.floaters.length-1;i>=0;i--){ this.floaters[i].t+=dt; this.floaters[i].y-=46*dt; if(this.floaters[i].t>1.05)this.floaters.splice(i,1); }
    for(i=this.effects.length-1;i>=0;i--){ this.effects[i].t+=dt; if(this.effects[i].t>(this.effects[i].life||0.4))this.effects.splice(i,1); }
  };
  ParticleSystem.prototype.draw=function(ctx){
    this.items.forEach(function(p){ var a=1-p.t/p.life; ctx.globalAlpha=a; ctx.fillStyle=p.color; ctx.beginPath(); ctx.arc(p.x,p.y,p.size*a+1,0,7); ctx.fill(); });
    ctx.globalAlpha=1;
    this.effects.forEach(function(e){
      var k=e.t/(e.life||0.4);
      if(e.type==='beam'){ ctx.save(); ctx.globalAlpha=1-k*0.6; ctx.strokeStyle=e.color||'#ffd6a5'; ctx.lineWidth=10*(1-k)+2; ctx.shadowColor=e.color||'#ffb'; ctx.shadowBlur=18;
        ctx.beginPath(); ctx.moveTo(e.x1,e.y1); ctx.lineTo(e.x2,e.y2); ctx.stroke(); ctx.restore(); }
      else if(e.type==='lightning'){ ctx.save(); ctx.globalAlpha=1-k*0.5; ctx.strokeStyle='#ffe45e'; ctx.lineWidth=5; ctx.shadowColor='#ffe45e'; ctx.shadowBlur=16;
        ctx.beginPath(); var sx=e.x1,sy=e.y1-160; ctx.moveTo(sx,sy); ctx.lineTo((sx+e.x)/2+(Math.random()-0.5)*40,(sy+e.y)/2); ctx.lineTo(e.x,e.y); ctx.stroke();
        ctx.beginPath(); ctx.arc(e.x,e.y,44*(1-k)+10,0,7); ctx.stroke(); ctx.restore(); }
      else if(e.type==='ring'){ ctx.save(); ctx.globalAlpha=1-k; ctx.strokeStyle=e.color||'#fff'; ctx.lineWidth=6*(1-k)+1;
        ctx.beginPath(); ctx.arc(e.x,e.y,(e.radius||120)*k+8,0,7); ctx.stroke(); ctx.restore(); }
      else if(e.type==='explosion'){ ctx.save(); ctx.globalAlpha=1-k; var g=ctx.createRadialGradient(e.x,e.y,4,e.x,e.y,(e.radius||80)*(0.4+k*0.8));
        g.addColorStop(0,'rgba(255,240,180,0.95)'); g.addColorStop(0.45,e.color||'rgba(255,140,40,0.8)'); g.addColorStop(1,'rgba(255,60,0,0)');
        ctx.fillStyle=g; ctx.beginPath(); ctx.arc(e.x,e.y,(e.radius||80)*(0.4+k*0.8),0,7); ctx.fill(); ctx.restore(); }
    });
    ctx.font='bold 19px "Baloo 2", Arial'; ctx.textAlign='center';
    this.floaters.forEach(function(f){ ctx.globalAlpha=1-f.t; ctx.lineWidth=4; ctx.strokeStyle='rgba(0,0,0,0.55)'; ctx.strokeText(f.text,f.x,f.y); ctx.fillStyle=f.color; ctx.fillText(f.text,f.x,f.y); });
    ctx.globalAlpha=1;
  };

  function hash2(x,y,seed){ var h=(x*374761393+y*668265263+seed*974711)|0; h=(h^(h>>13))*1274126177; return ((h^(h>>16))>>>0)/4294967295; }

  function drawTileDecor(ctx,map,tx,ty,cx,cy){
    var r=hash2(tx,ty,map.seed), cols=map.colors; ctx.save();
    if(map.decor==='tree'){ if(r>0.82){ ctx.fillStyle=cols.decor; ctx.beginPath(); ctx.arc(cx+18,cy+26,7,0,7); ctx.arc(cx+30,cy+22,8,0,7); ctx.fill(); } }
    else if(map.decor==='cactus'){ if(r>0.9){ ctx.strokeStyle='#2d6a4f'; ctx.lineWidth=5; ctx.beginPath(); ctx.moveTo(cx+24,cy+34); ctx.lineTo(cx+24,cy+12); ctx.moveTo(cx+24,cy+22); ctx.lineTo(cx+16,cy+22); ctx.lineTo(cx+16,cy+16); ctx.stroke(); } }
    else if(map.decor==='lamp'){ if(r>0.93){ ctx.fillStyle=cols.decor; ctx.shadowColor=cols.decor; ctx.shadowBlur=12; ctx.beginPath(); ctx.arc(cx+24,cy+24,4,0,7); ctx.fill(); ctx.shadowBlur=0; ctx.strokeStyle='#222'; ctx.lineWidth=2; ctx.beginPath(); ctx.moveTo(cx+24,cy+28); ctx.lineTo(cx+24,cy+40); ctx.stroke(); } }
    else if(map.decor==='crystal'){ if(r>0.88){ ctx.fillStyle=cols.decor; ctx.globalAlpha=0.8; ctx.beginPath(); ctx.moveTo(cx+20,cy+36); ctx.lineTo(cx+26,cy+12); ctx.lineTo(cx+32,cy+36); ctx.fill(); ctx.beginPath(); ctx.moveTo(cx+28,cy+36); ctx.lineTo(cx+33,cy+20); ctx.lineTo(cx+38,cy+36); ctx.fill(); } }
    else if(map.decor==='forge'){ if(r>0.9){ ctx.fillStyle='#ff8500'; ctx.beginPath(); ctx.arc(cx+24,cy+30,3,0,7); ctx.fill(); ctx.fillStyle='#ffd60a'; ctx.beginPath(); ctx.arc(cx+24,cy+28,1.6,0,7); ctx.fill(); } }
    else { if(r>0.86){ ctx.fillStyle='#ffffff'; ctx.globalAlpha=0.7; ctx.beginPath(); ctx.arc(cx+18,cy+26,4,0,7); ctx.arc(cx+30,cy+20,3,0,7); ctx.fill(); } }
    if(r<0.06){ ctx.globalAlpha=0.5; ctx.fillStyle='#000'; ctx.beginPath(); ctx.ellipse(cx+24,cy+36,10,4,0,0,7); ctx.fill(); }
    ctx.restore(); ctx.globalAlpha=1;
  }

  function rr(ctx,x,y,w,h,r){ ctx.beginPath(); ctx.moveTo(x+r,y); ctx.arcTo(x+w,y,x+w,y+h,r); ctx.arcTo(x+w,y+h,x,y+h,r); ctx.arcTo(x,y+h,x,y,r); ctx.arcTo(x,y,x+w,y,r); ctx.closePath(); }

  /* ===== Cartoon-Figuren: Kopf, Outfit, Arme, Beine & Waffen je Kämpfer ===== */
  var SKIN_TONES={blaze:'#ffb07a',frost:'#ffe3cf',shadow:'#e8b08a',rocket:'#9c6644',thunder:'#ffd9a8',bruno:'#f2a65a',nova:'#f7c8a0',viper:'#a96f45',boulder:'#a89a8c',pixie:'#ffe0d1',hawk:'#e8a06a',turbo:'#ffd2a8',ivy:'#ffd9b0',pingo:'#ffe9d6',rex:'#b5d97a'};
  function circ(ctx,x,y,r,col){ ctx.fillStyle=col; ctx.beginPath(); ctx.arc(x,y,r,0,7); ctx.fill(); }
  function limb(ctx,x1,y1,x2,y2,w,col){ ctx.strokeStyle=col; ctx.lineWidth=w; ctx.lineCap='round'; ctx.beginPath(); ctx.moveTo(x1,y1); ctx.lineTo(x2,y2); ctx.stroke(); }
  function starPath(ctx,x,y,r,rot){ ctx.save(); ctx.translate(x,y); ctx.rotate(rot||0); ctx.beginPath();
    for(var i=0;i<10;i++){ var rr2=i%2?r*0.48:r, a=-Math.PI/2+i*Math.PI/5; var px=Math.cos(a)*rr2, py=Math.sin(a)*rr2; if(i===0)ctx.moveTo(px,py); else ctx.lineTo(px,py); }
    ctx.closePath(); ctx.restore(); }
  function boltPath(ctx,x,y,s){ ctx.beginPath(); ctx.moveTo(x+s*0.3,y-s); ctx.lineTo(x-s*0.45,y+s*0.1); ctx.lineTo(x+s*0.02,y+s*0.1); ctx.lineTo(x-s*0.3,y+s); ctx.lineTo(x+s*0.5,y-s*0.15); ctx.lineTo(x+s*0.05,y-s*0.15); ctx.closePath(); }

  function drawWeapon(ctx,b,R,cols,time){
    ctx.save(); ctx.lineJoin='round';
    var dark='#2b2440';
    function barrel(len,h,col){ ctx.fillStyle=col; rr(ctx,0,-h/2,len,h,h*0.35); ctx.fill(); }
    switch(b.id){
      case 'blaze':
        ctx.fillStyle='#8a5a2b'; rr(ctx,-R*0.55,-R*0.14,R*0.85,R*0.34,R*0.12); ctx.fill();
        barrel(R*1.75,R*0.34,dark); ctx.fillStyle='#5b4a68'; rr(ctx,R*0.45,-R*0.26,R*0.4,R*0.52,R*0.1); ctx.fill();
        ctx.fillStyle=cols.acc; rr(ctx,R*1.62,-R*0.24,R*0.22,R*0.48,R*0.08); ctx.fill(); break;
      case 'frost':
        barrel(R*1.35,R*0.4,'#dbeafe'); ctx.fillStyle=cols.main; rr(ctx,R*0.2,-R*0.3,R*0.55,R*0.6,R*0.14); ctx.fill();
        ctx.fillStyle='#bdf3ff'; [[1.35,0,0.42],[1.15,-0.3,0.3],[1.6,0.22,0.28]].forEach(function(c){ ctx.save(); ctx.translate(R*c[0],R*c[1]); ctx.rotate(0.5); ctx.fillRect(-R*c[2]*0.28,-R*c[2]*0.9,R*c[2]*0.56,R*c[2]*1.8); ctx.restore(); }); break;
      case 'shadow':
        ctx.fillStyle='#3a2d5e'; rr(ctx,-R*0.2,-R*0.13,R*0.5,R*0.26,R*0.08); ctx.fill();
        ctx.fillStyle='#e6edf7'; ctx.beginPath(); ctx.moveTo(R*0.25,-R*0.17); ctx.lineTo(R*1.25,-R*0.05); ctx.lineTo(R*0.25,R*0.17); ctx.closePath(); ctx.fill();
        ctx.strokeStyle='#8b93a7'; ctx.lineWidth=2; ctx.beginPath(); ctx.moveTo(R*0.3,0); ctx.lineTo(R*1.1,0); ctx.stroke(); break;
      case 'rocket':
        ctx.fillStyle='#c0392b'; rr(ctx,-R*0.7,-R*0.42,R*2.05,R*0.84,R*0.3); ctx.fill();
        ctx.fillStyle='#9aa5b8'; rr(ctx,R*1.15,-R*0.5,R*0.32,R,R*0.14); ctx.fill();
        ctx.fillStyle='#ffd166'; rr(ctx,R*0.1,-R*0.55,R*0.3,R*0.2,R*0.06); ctx.fill();
        ctx.fillStyle='#ff4757'; ctx.beginPath(); ctx.moveTo(R*1.42,-R*0.28); ctx.lineTo(R*1.85,0); ctx.lineTo(R*1.42,R*0.28); ctx.closePath(); ctx.fill(); break;
      case 'thunder':
        barrel(R*1.5,R*0.42,'#f7b731'); ctx.fillStyle='#2b2440'; rr(ctx,R*0.15,-R*0.1,R*0.5,R*0.3,R*0.08); ctx.fill();
        ctx.fillStyle='#ffe45e'; boltPath(ctx,R*0.55,0,R*0.3); ctx.fill();
        ctx.strokeStyle='#ffe45e'; ctx.lineWidth=R*0.13; ctx.lineCap='round';
        ctx.beginPath(); ctx.moveTo(R*1.45,-R*0.22); ctx.lineTo(R*1.85,-R*0.3); ctx.moveTo(R*1.45,R*0.22); ctx.lineTo(R*1.85,R*0.3); ctx.stroke(); break;
      case 'bruno':
        ctx.fillStyle='#243b8f'; rr(ctx,-R*0.35,-R*0.3,R*0.6,R*0.6,R*0.16); ctx.fill();
        circ(ctx,R*0.55,0,R*0.52,'#c9853f'); circ(ctx,R*0.55,0,R*0.4,'#e09a52');
        ctx.fillStyle='#8a5a2b'; [-0.22,0,0.22].forEach(function(o){ circ(ctx,R*0.85,R*o,R*0.11,'#8a5a2b'); }); break;
      case 'nova':
        limb(ctx,-R*0.4,R*0.25,R*1.35,-R*0.2,R*0.17,'#4a3566');
        ctx.save(); ctx.shadowColor=cols.acc; ctx.shadowBlur=16; circ(ctx,R*1.5,-R*0.26,R*0.34,cols.acc); ctx.shadowBlur=0;
        ctx.strokeStyle='#e0aaff'; ctx.lineWidth=2.5; ctx.beginPath(); ctx.ellipse(R*1.5,-R*0.26,R*0.48,R*0.18,-0.5,0,7); ctx.stroke(); ctx.restore(); break;
      case 'viper':
        ctx.fillStyle='#5b3a1e'; rr(ctx,-R*0.5,-R*0.13,R*1.35,R*0.3,R*0.1); ctx.fill();
        ctx.strokeStyle='#3d6b35'; ctx.lineWidth=R*0.17; ctx.lineCap='round';
        ctx.beginPath(); ctx.moveTo(R*1.15,-R*0.62); ctx.quadraticCurveTo(R*1.55,0,R*1.15,R*0.62); ctx.stroke();
        circ(ctx,R*0.85,0,R*0.17,'#7bf1a8'); break;
      case 'boulder':
        limb(ctx,-R*0.3,R*0.3,R*0.95,-R*0.25,R*0.24,'#7f5539');
        ctx.fillStyle='#9a8a7a'; ctx.beginPath();
        ctx.moveTo(R*0.95,-R*0.75); ctx.lineTo(R*1.6,-R*0.55); ctx.lineTo(R*1.75,R*0.05); ctx.lineTo(R*1.3,R*0.45); ctx.lineTo(R*0.85,R*0.15); ctx.closePath(); ctx.fill();
        ctx.strokeStyle='#6e5f4f'; ctx.lineWidth=2; ctx.beginPath(); ctx.moveTo(R*1.05,-R*0.55); ctx.lineTo(R*1.25,-R*0.1); ctx.lineTo(R*1.6,-R*0.2); ctx.stroke(); break;
      case 'pixie':
        limb(ctx,-R*0.35,R*0.3,R*1.15,-R*0.25,R*0.15,'#c9184a');
        ctx.save(); ctx.shadowColor='#ffd60a'; ctx.shadowBlur=12; ctx.fillStyle='#ffd60a'; starPath(ctx,R*1.4,-R*0.34,R*0.42,time*2); ctx.fill(); ctx.shadowBlur=0; ctx.restore(); break;
      case 'hawk':
        ctx.fillStyle='#6b4a2a'; rr(ctx,-R*0.75,-R*0.16,R*0.95,R*0.42,R*0.12); ctx.fill();
        barrel(R*2.3,R*0.24,'#3d405b'); ctx.fillStyle='#84a98c'; rr(ctx,R*0.35,-R*0.34,R*0.65,R*0.3,R*0.08); ctx.fill();
        ctx.fillStyle='#22223b'; circ(ctx,R*0.62,-R*0.3,R*0.15,'#22223b'); circ(ctx,R*0.62,-R*0.3,R*0.08,'#90e0ef');
        ctx.fillStyle='#2b2440'; rr(ctx,R*2.15,-R*0.18,R*0.3,R*0.36,R*0.06); ctx.fill(); break;
      case 'turbo':
        ctx.fillStyle='#ff006e'; circ(ctx,0,0,R*0.24,'#ff006e');
        [-0.5,0,0.5].forEach(function(a){ ctx.save(); ctx.rotate(a); ctx.fillStyle='#d9f4ff';
          ctx.beginPath(); ctx.moveTo(R*0.1,-R*0.13); ctx.quadraticCurveTo(R*0.85,-R*0.22,R*1.12,0); ctx.quadraticCurveTo(R*0.85,R*0.1,R*0.1,R*0.13); ctx.closePath(); ctx.fill(); ctx.restore(); }); break;
      case 'ivy':
        limb(ctx,-R*0.3,R*0.3,R*1.1,-R*0.2,R*0.16,'#5b3a1e');
        ctx.fillStyle='#ffb703'; circ(ctx,R*1.3,-R*0.28,R*0.3,'#ffb703');
        ctx.fillStyle='#ff8fab'; for(var fi=0;fi<5;fi++){ var fa=fi/5*Math.PI*2+time; ctx.beginPath(); ctx.ellipse(R*1.3+Math.cos(fa)*R*0.34,-R*0.28+Math.sin(fa)*R*0.34,R*0.17,R*0.11,fa,0,7); ctx.fill(); }
        ctx.fillStyle='#fff3b0'; circ(ctx,R*1.3,-R*0.28,R*0.13,'#fff3b0'); break;
      case 'pingo':
        ctx.fillStyle='#35507a'; rr(ctx,-R*0.2,-R*0.22,R*0.9,R*0.44,R*0.16); ctx.fill();
        ctx.fillStyle='#eafcff'; circ(ctx,R*0.85,0,R*0.34,'#eafcff'); circ(ctx,R*0.85,0,R*0.2,'#ffffff'); break;
      case 'rex':
        ctx.fillStyle='#d9ed92'; ctx.beginPath(); ctx.arc(R*0.4,0,R*0.42,0,7); ctx.fill();
        ctx.fillStyle='#ffffff'; [-0.18,0,0.18].forEach(function(o){ ctx.beginPath(); ctx.moveTo(R*0.62,R*o*1.4); ctx.lineTo(R*0.95,R*o*1.4); ctx.lineTo(R*0.78,R*o*1.4+R*0.16); ctx.closePath(); ctx.fill(); });
        ctx.fillStyle='#4d7c0f'; rr(ctx,-R*0.3,-R*0.24,R*0.5,R*0.48,R*0.12); ctx.fill(); break;
      default: barrel(R*1.4,R*0.3,dark);
    }
    ctx.restore();
  }

  function drawCharacter(ctx,p,b,cols,time){
    var R=p.radius, aim=p.aimAngle||0;
    var ax=Math.cos(aim), ay=Math.sin(aim), px2=-ay, py2=ax;
    var skin=SKIN_TONES[b.id]||'#ffb07a';
    var step=p.moving?Math.sin(p.walkPhase||0):0, step2=p.moving?Math.sin((p.walkPhase||0)+Math.PI):0;
    var bob=p.moving?Math.abs(Math.sin(p.walkPhase||0))*R*0.07:Math.sin(time*2.2+(p.x||0))*R*0.02;
    ctx.save(); ctx.translate(0,-bob);
    var hr=R*0.74, hx=ax*R*0.10, hy=-R*0.66+ay*R*0.05;
    if(b.id==='pixie'){ ctx.fillStyle='rgba(255,255,255,0.92)';
      [-1,1].forEach(function(s){ ctx.save(); ctx.translate(s*R*0.62,R*0.05); ctx.rotate(s*(-0.55+Math.sin(time*6)*0.10));
        ctx.beginPath(); ctx.ellipse(s*R*0.5,0,R*0.62,R*0.3,s*0.25,0,7); ctx.fill();
        ctx.beginPath(); ctx.ellipse(s*R*0.42,R*0.28,R*0.45,R*0.22,s*0.35,0,7); ctx.fill(); ctx.restore(); }); }
    if(b.id==='rocket'){ ctx.fillStyle='#8d99ae'; rr(ctx,-R*1.02,-R*0.28,R*0.34,R*0.95,R*0.12); ctx.fill(); rr(ctx,R*0.68,-R*0.28,R*0.34,R*0.95,R*0.12); ctx.fill();
      ctx.fillStyle='#ff8500'; ctx.beginPath(); ctx.arc(-R*0.85,R*0.72,R*0.13+Math.sin(time*18)*2,0,7); ctx.arc(R*0.85,R*0.72,R*0.13+Math.cos(time*18)*2,0,7); ctx.fill(); }
    if(b.id==='shadow'){ ctx.fillStyle='#23273a'; ctx.beginPath(); ctx.moveTo(-R*0.62,-R*0.5); ctx.quadraticCurveTo(0,R*1.25,R*0.62,-R*0.5); ctx.quadraticCurveTo(0,-R*0.25,-R*0.62,-R*0.5); ctx.fill(); }
    if(b.id==='nova'){ ctx.save(); ctx.shadowColor=cols.acc; ctx.shadowBlur=14; circ(ctx,R*1.05,-R*1.25+Math.sin(time*3)*R*0.05,R*0.19,cols.acc); ctx.shadowBlur=0; ctx.restore(); }
    [-1,1].forEach(function(s){
      var st=s<0?step:step2;
      var fx=s*R*0.40+(p.moving?Math.cos(p.moveAngle||0)*st*R*0.10:0), fy=R*1.18+(p.moving?Math.sin(p.moveAngle||0)*st*R*0.16:Math.abs(s)*0);
      limb(ctx,s*R*0.36,R*0.72,fx,fy-R*0.12,R*0.34,cols.dark);
      ctx.fillStyle='#26264d'; ctx.beginPath(); ctx.ellipse(fx,fy,R*0.30,R*0.20,0,0,7); ctx.fill();
      ctx.fillStyle=cols.acc; ctx.beginPath(); ctx.ellipse(fx,fy+R*0.10,R*0.28,R*0.10,0,0,Math.PI); ctx.fill();
    });
    var backSide = ax>=0?-1:1;
    var shX=backSide*R*0.72, shY=R*0.02;
    var handX=backSide*R*0.98+ (p.moving?Math.sin(p.walkPhase||0)*R*0.07:0), handY=R*0.62;
    if(b.id==='bruno'){ circ(ctx,shX,shY,R*0.40,skin); limb(ctx,shX,shY,handX,handY,R*0.5,skin); circ(ctx,handX,handY,R*0.24,skin); }
    else { limb(ctx,shX,shY,handX,handY,R*0.34,skin); circ(ctx,handX,handY,R*0.17,skin); }
    var torsoG=ctx.createLinearGradient(0,-R*0.55,0,R*1.05);
    var torsoMain = b.id==='bruno'?skin:cols.main;
    torsoG.addColorStop(0,torsoMain); torsoG.addColorStop(1,cols.dark);
    ctx.fillStyle=torsoG;
    ctx.beginPath();
    ctx.moveTo(-R*0.78,-R*0.42);
    ctx.quadraticCurveTo(-R*0.95,R*0.35,-R*0.72,R*0.82);
    ctx.quadraticCurveTo(0,R*1.08,R*0.72,R*0.82);
    ctx.quadraticCurveTo(R*0.95,R*0.35,R*0.78,-R*0.42);
    ctx.quadraticCurveTo(0,-R*0.68,-R*0.78,-R*0.42);
    ctx.closePath(); ctx.fill();
    ctx.lineWidth=R*0.09; ctx.strokeStyle='rgba(35,25,55,0.55)'; ctx.stroke();
    ctx.save();
    if(b.id==='bruno'){
      ctx.fillStyle='#2456c8'; ctx.beginPath(); ctx.moveTo(-R*0.62,-R*0.5); ctx.lineTo(-R*0.3,-R*0.5); ctx.lineTo(-R*0.42,R*0.05); ctx.lineTo(-R*0.66,R*0.05); ctx.closePath();
      ctx.moveTo(R*0.62,-R*0.5); ctx.lineTo(R*0.3,-R*0.5); ctx.lineTo(R*0.42,R*0.05); ctx.lineTo(R*0.66,R*0.05); ctx.closePath(); ctx.fill();
      ctx.strokeStyle='rgba(140,70,20,0.6)'; ctx.lineWidth=2.5;
      ctx.beginPath(); ctx.arc(-R*0.3,R*0.12,R*0.2,0.3,2.4); ctx.stroke(); ctx.beginPath(); ctx.arc(R*0.3,R*0.12,R*0.2,0.7,2.9); ctx.stroke();
      ctx.fillStyle='#a4133c'; rr(ctx,-R*0.74,R*0.68,R*1.48,R*0.3,R*0.1); ctx.fill();
      ctx.fillStyle='#ffd60a'; circ(ctx,0,R*0.83,R*0.21,'#ffd60a'); ctx.fillStyle='#a4133c'; starPath(ctx,0,R*0.83,R*0.13,0); ctx.fill();
    } else if(b.id==='boulder'){
      ctx.strokeStyle='rgba(70,55,40,0.75)'; ctx.lineWidth=2.5;
      ctx.beginPath(); ctx.moveTo(-R*0.4,-R*0.2); ctx.lineTo(-R*0.15,R*0.2); ctx.lineTo(-R*0.35,R*0.55);
      ctx.moveTo(R*0.35,-R*0.3); ctx.lineTo(R*0.15,R*0.15); ctx.lineTo(R*0.4,R*0.5); ctx.stroke();
      circ(ctx,-R*0.45,-R*0.28,R*0.13,'#5a8a4a'); circ(ctx,R*0.5,R*0.1,R*0.1,'#5a8a4a');
    } else if(b.id==='pixie'){
      ctx.fillStyle='rgba(255,255,255,0.85)'; ctx.beginPath(); ctx.moveTo(-R*0.3,-R*0.48); ctx.lineTo(R*0.3,-R*0.48); ctx.lineTo(R*0.18,-R*0.2); ctx.lineTo(-R*0.18,-R*0.2); ctx.closePath(); ctx.fill();
      ctx.fillStyle='#fff'; ctx.save(); ctx.translate(0,R*0.42); ctx.scale(1,0.92);
      ctx.beginPath(); ctx.moveTo(0,R*0.2); ctx.bezierCurveTo(-R*0.34,-R*0.05,-R*0.18,-R*0.3,0,-R*0.12); ctx.bezierCurveTo(R*0.18,-R*0.3,R*0.34,-R*0.05,0,R*0.2); ctx.fill(); ctx.restore();
    } else if(b.id==='shadow'){
      ctx.strokeStyle=cols.acc; ctx.lineWidth=R*0.13; ctx.beginPath(); ctx.moveTo(-R*0.55,-R*0.35); ctx.lineTo(R*0.45,R*0.55); ctx.stroke();
      ctx.strokeStyle='rgba(255,255,255,0.25)'; ctx.lineWidth=2; ctx.beginPath(); ctx.moveTo(R*0.5,-R*0.4); ctx.lineTo(-R*0.4,R*0.5); ctx.stroke();
    } else if(b.id==='viper'){
      ctx.strokeStyle='#2d5a3d'; ctx.lineWidth=R*0.26; ctx.beginPath(); ctx.moveTo(-R*0.55,-R*0.35); ctx.lineTo(R*0.5,R*0.6); ctx.stroke();
      [-0.3,0,0.3].forEach(function(o){ circ(ctx,R*o*1.3,R*o*1.5,R*0.09,'#7bf1a8'); });
    } else if(b.id==='pingo'){ // weißer Pinguin-Bauch + orange-Füße-Anmutung am Gürtel
      ctx.fillStyle='#ffffff'; ctx.beginPath(); ctx.ellipse(0,R*0.38,R*0.42,R*0.48,0,0,7); ctx.fill();
      ctx.fillStyle='#ff9f1c'; ctx.beginPath(); ctx.ellipse(-R*0.3,R*0.8,R*0.16,R*0.07,0,0,7); ctx.ellipse(R*0.3,R*0.8,R*0.16,R*0.07,0,0,7); ctx.fill();
    } else if(b.id==='ivy'){ // Blätter-Verschluss
      ctx.fillStyle='#2d6a4f'; [-0.3,0,0.3].forEach(function(o){ ctx.save(); ctx.translate(R*o,R*0.18); ctx.rotate(o*2); ctx.beginPath(); ctx.ellipse(0,0,R*0.13,R*0.22,0,0,7); ctx.fill(); ctx.restore(); });
    } else if(b.id==='hawk'){
      ctx.fillStyle=cols.acc; ctx.beginPath(); ctx.moveTo(-R*0.34,-R*0.52); ctx.lineTo(R*0.34,-R*0.52); ctx.lineTo(R*0.14,-R*0.05); ctx.lineTo(R*0.42,R*0.45); ctx.lineTo(R*0.1,R*0.5); ctx.lineTo(-R*0.05,-R*0.08); ctx.closePath(); ctx.fill();
    } else {
      ctx.strokeStyle='rgba(30,20,50,0.55)'; ctx.lineWidth=R*0.07; ctx.beginPath(); ctx.moveTo(0,-R*0.42); ctx.lineTo(0,R*0.62); ctx.stroke();
      ctx.fillStyle=cols.acc;
      ctx.beginPath(); ctx.moveTo(-R*0.3,-R*0.5); ctx.lineTo(0,-R*0.18); ctx.lineTo(R*0.3,-R*0.5); ctx.lineTo(R*0.16,-R*0.58); ctx.lineTo(0,-R*0.34); ctx.lineTo(-R*0.16,-R*0.58); ctx.closePath(); ctx.fill();
      if(b.id==='thunder'){ ctx.fillStyle='#fff3b0'; boltPath(ctx,0,R*0.3,R*0.17); ctx.fill(); }
      else if(b.id==='blaze'){ ctx.fillStyle='#ffd23f'; ctx.beginPath(); ctx.moveTo(0,R*0.12); ctx.quadraticCurveTo(R*0.16,R*0.3,0,R*0.46); ctx.quadraticCurveTo(-R*0.16,R*0.3,0,R*0.12); ctx.fill(); }
      else if(b.id==='turbo'){ ctx.fillStyle='#fff'; ctx.fillRect(-R*0.08,-R*0.42,R*0.16,R*1.05); ctx.fillStyle='#ff006e'; ctx.beginPath(); ctx.moveTo(-R*0.5,R*0.72); ctx.lineTo(R*0.5,R*0.72); ctx.lineTo(R*0.4,R*0.9); ctx.lineTo(-R*0.4,R*0.9); ctx.closePath(); ctx.fill(); }
      else { circ(ctx,0,R*0.3,R*0.11,cols.acc); }
    }
    if(b.id!=='bruno'){
      ctx.fillStyle='#33241f'; rr(ctx,-R*0.66,R*0.72,R*1.32,R*0.24,5); ctx.fill();
      ctx.fillStyle='#ffd60a'; rr(ctx,-R*0.14,R*0.74,R*0.28,R*0.2,4); ctx.fill();
    }
    ctx.restore();
    if(b.id==='frost'||b.id==='nova'||b.id==='pixie'){
      var hc=b.id==='frost'?'#eafcff':(b.id==='nova'?'#7b2cbf':'#ff8fab');
      ctx.fillStyle=hc;
      ctx.beginPath(); ctx.ellipse(hx-hr*0.82,hy+hr*0.25,hr*0.3,hr*0.72,0.18,0,7); ctx.fill();
      ctx.beginPath(); ctx.ellipse(hx+hr*0.82,hy+hr*0.25,hr*0.3,hr*0.72,-0.18,0,7); ctx.fill();
    }
    if(b.id==='viper'){ ctx.fillStyle='#2d6a4f'; ctx.beginPath(); ctx.arc(hx,hy,hr*1.14,Math.PI*1.02,Math.PI*1.98); ctx.quadraticCurveTo(hx,hy-hr*0.4,hx-hr*1.14,hy-hr*0.15); ctx.fill(); }
    var headG=ctx.createRadialGradient(hx-hr*0.35,hy-hr*0.4,hr*0.2,hx,hy,hr*1.25);
    headG.addColorStop(0,'#ffffff'); headG.addColorStop(0.35,skin); headG.addColorStop(1,skin);
    ctx.fillStyle=headG; ctx.beginPath(); ctx.arc(hx,hy,hr,0,7); ctx.fill();
    ctx.lineWidth=R*0.07; ctx.strokeStyle='rgba(35,25,55,0.5)'; ctx.stroke();
    if(b.id==='bruno'){
      ctx.save(); ctx.beginPath(); ctx.arc(hx,hy,hr,0,7); ctx.clip();
      ctx.fillStyle='#2456c8'; ctx.fillRect(hx-hr,hy-hr,hr*2,hr*1.35);
      ctx.fillStyle='#e63946'; ctx.fillRect(hx-hr,hy+hr*0.28,hr*2,hr*0.16);
      ctx.restore();
      ctx.fillStyle='#ffd60a'; starPath(ctx,hx,hy-hr*0.62,hr*0.16,0); ctx.fill();
      circ(ctx,hx-hr*0.42,hy-hr*0.62,hr*0.07,'#ffd60a'); circ(ctx,hx+hr*0.42,hy-hr*0.62,hr*0.07,'#ffd60a');
    }
    if(b.id==='shadow'){
      ctx.fillStyle='#1c1f30'; rr(ctx,hx-hr*0.78,hy-hr*0.28,hr*1.56,hr*0.5,hr*0.22); ctx.fill();
    }
    if(b.id==='boulder'){ ctx.strokeStyle='rgba(80,65,50,0.8)'; ctx.lineWidth=2;
      ctx.beginPath(); ctx.moveTo(hx-hr*0.4,hy-hr*0.6); ctx.lineTo(hx-hr*0.15,hy-hr*0.2); ctx.lineTo(hx-hr*0.35,hy+hr*0.15);
      ctx.moveTo(hx+hr*0.45,hy-hr*0.5); ctx.lineTo(hx+hr*0.25,hy-hr*0.05); ctx.stroke();
      circ(ctx,hx+hr*0.4,hy-hr*0.65,hr*0.13,'#5a8a4a'); }
    var lookX=ax*hr*0.14, lookY=ay*hr*0.10;
    var eLx=hx-hr*0.34+lookX, eRx=hx+hr*0.34+lookX, eY=hy-hr*0.02+lookY;
    var eyeWhite=b.id==='boulder'?'#ffd60a':'#ffffff';
    ctx.fillStyle=eyeWhite;
    ctx.beginPath(); ctx.ellipse(eLx,eY,hr*0.185,hr*0.24,0,0,7); ctx.ellipse(eRx,eY,hr*0.185,hr*0.24,0,0,7); ctx.fill();
    ctx.fillStyle=b.id==='shadow'?'#c084fc':'#241a35';
    circ(ctx,eLx+ax*hr*0.06,eY+ay*hr*0.05,hr*0.10,ctx.fillStyle); circ(ctx,eRx+ax*hr*0.06,eY+ay*hr*0.05,hr*0.10,ctx.fillStyle);
    circ(ctx,eLx+ax*hr*0.06-hr*0.03,eY-hr*0.04,hr*0.035,'#ffffff'); circ(ctx,eRx+ax*hr*0.06-hr*0.03,eY-hr*0.04,hr*0.035,'#ffffff');
    ctx.strokeStyle='rgba(40,25,20,0.85)'; ctx.lineWidth=Math.max(2,hr*0.09); ctx.lineCap='round';
    var angry=(b.id==='bruno'||b.id==='shadow'||b.id==='hawk'||b.id==='boulder');
    ctx.beginPath();
    if(angry){ ctx.moveTo(eLx-hr*0.18,eY-hr*0.34); ctx.lineTo(eLx+hr*0.16,eY-hr*0.24); ctx.moveTo(eRx+hr*0.18,eY-hr*0.34); ctx.lineTo(eRx-hr*0.16,eY-hr*0.24); }
    else { ctx.moveTo(eLx-hr*0.17,eY-hr*0.30); ctx.quadraticCurveTo(eLx,eY-hr*0.40,eLx+hr*0.17,eY-hr*0.30); ctx.moveTo(eRx-hr*0.17,eY-hr*0.30); ctx.quadraticCurveTo(eRx,eY-hr*0.40,eRx+hr*0.17,eY-hr*0.30); }
    ctx.stroke();
    if(b.id==='pixie'||b.id==='frost'||b.id==='nova'||b.id==='thunder'){ ctx.fillStyle='rgba(255,120,150,0.4)';
      ctx.beginPath(); ctx.ellipse(hx-hr*0.55,hy+hr*0.28,hr*0.15,hr*0.09,0,0,7); ctx.ellipse(hx+hr*0.55,hy+hr*0.28,hr*0.15,hr*0.09,0,0,7); ctx.fill(); }
    var mX=hx+lookX*0.7, mY=hy+hr*0.42;
    if(b.id==='bruno'){ ctx.fillStyle='#ffffff'; rr(ctx,mX-hr*0.3,mY-hr*0.10,hr*0.6,hr*0.2,3); ctx.fill();
      ctx.strokeStyle='rgba(40,25,20,0.7)'; ctx.lineWidth=1.8; ctx.strokeRect(mX-hr*0.3,mY-hr*0.1,hr*0.6,hr*0.2);
      ctx.beginPath(); ctx.moveTo(mX,mY-hr*0.1); ctx.lineTo(mX,mY+hr*0.1); ctx.stroke(); }
    else if(b.id==='boulder'){ ctx.strokeStyle='rgba(80,65,50,0.8)'; ctx.lineWidth=2.5; ctx.beginPath(); ctx.moveTo(mX-hr*0.22,mY+hr*0.06); ctx.lineTo(mX+hr*0.22,mY-hr*0.02); ctx.stroke(); }
    else if(b.id==='shadow'||b.id==='viper'){ ctx.strokeStyle='rgba(40,25,20,0.8)'; ctx.lineWidth=2.5; ctx.beginPath(); ctx.moveTo(mX-hr*0.16,mY); ctx.lineTo(mX+hr*0.18,mY+hr*0.03); ctx.stroke(); }
    else { ctx.fillStyle='#7a2d2d'; ctx.beginPath(); ctx.arc(mX,mY,hr*0.17,0.08*Math.PI,0.92*Math.PI); ctx.closePath(); ctx.fill();
      ctx.fillStyle='#ff8fab'; ctx.beginPath(); ctx.ellipse(mX,mY+hr*0.07,hr*0.1,hr*0.06,0,0,7); ctx.fill(); }
    ctx.save(); ctx.translate(hx,hy);
    switch(b.id){
      case 'blaze':
        ctx.fillStyle='#ff6b35'; ctx.beginPath();
        ctx.moveTo(-hr*0.92,-hr*0.25); ctx.quadraticCurveTo(-hr*0.9,-hr*1.05,-hr*0.45,-hr*0.82);
        ctx.quadraticCurveTo(-hr*0.4,-hr*1.5,0,-hr*1.05+Math.sin(time*11)*hr*0.05);
        ctx.quadraticCurveTo(hr*0.4,-hr*1.5,hr*0.45,-hr*0.82);
        ctx.quadraticCurveTo(hr*0.9,-hr*1.05,hr*0.92,-hr*0.25);
        ctx.quadraticCurveTo(hr*0.5,-hr*0.62,0,-hr*0.55); ctx.quadraticCurveTo(-hr*0.5,-hr*0.62,-hr*0.92,-hr*0.25); ctx.fill();
        ctx.fillStyle='#ffd23f'; ctx.beginPath(); ctx.moveTo(-hr*0.35,-hr*0.62); ctx.quadraticCurveTo(0,-hr*1.25,hr*0.35,-hr*0.62); ctx.quadraticCurveTo(0,-hr*0.82,-hr*0.35,-hr*0.62); ctx.fill(); break;
      case 'frost':
        ctx.fillStyle='#eafcff'; ctx.beginPath(); ctx.arc(0,-hr*0.25,hr*0.96,Math.PI*1.08,Math.PI*1.92); ctx.quadraticCurveTo(0,-hr*0.78,-hr*0.96,-hr*0.25); ctx.fill();
        ctx.fillStyle='#7fd1f0'; ctx.beginPath(); ctx.moveTo(-hr*0.5,-hr*0.72); ctx.lineTo(-hr*0.32,-hr*1.25); ctx.lineTo(-hr*0.12,-hr*0.78); ctx.lineTo(0,-hr*1.38); ctx.lineTo(hr*0.12,-hr*0.78); ctx.lineTo(hr*0.32,-hr*1.25); ctx.lineTo(hr*0.5,-hr*0.72); ctx.quadraticCurveTo(0,-hr*0.55,-hr*0.5,-hr*0.72); ctx.fill(); break;
      case 'shadow':
        ctx.fillStyle='#2e3350'; ctx.beginPath(); ctx.arc(0,0,hr*1.08,Math.PI*0.95,Math.PI*2.05); ctx.quadraticCurveTo(hr*0.1,-hr*1.55,-hr*0.45,-hr*0.95); ctx.quadraticCurveTo(0,-hr*0.65,-hr*1.08,-hr*0.1); ctx.closePath(); ctx.fill();
        ctx.fillStyle=cols.acc; circ(ctx,-hr*0.92,-hr*0.45,hr*0.09,cols.acc); break;
      case 'rocket':
        ctx.fillStyle='#d62828'; [-0.62,-0.28,0.08,0.44].forEach(function(o,i){ ctx.beginPath(); ctx.moveTo(hr*o,-hr*0.55); ctx.lineTo(hr*(o+0.1),-hr*(1.1+((i%2)?0.12:0))); ctx.lineTo(hr*(o+0.3),-hr*0.5); ctx.closePath(); ctx.fill(); });
        ctx.strokeStyle='#2b2440'; ctx.lineWidth=hr*0.1; ctx.beginPath(); ctx.arc(-hr*0.34,-hr*0.52,hr*0.2,0,7); ctx.stroke(); ctx.beginPath(); ctx.arc(hr*0.34,-hr*0.52,hr*0.2,0,7); ctx.stroke();
        circ(ctx,-hr*0.34,-hr*0.52,hr*0.13,'rgba(150,220,255,0.75)'); circ(ctx,hr*0.34,-hr*0.52,hr*0.13,'rgba(150,220,255,0.75)'); break;
      case 'thunder':
        ctx.fillStyle='#ffd60a'; [-0.7,-0.35,0,0.35,0.7].forEach(function(o){ ctx.beginPath(); ctx.moveTo(hr*o,-hr*0.5); ctx.lineTo(hr*(o+0.12),-hr*1.22); ctx.lineTo(hr*(o+0.34),-hr*0.48); ctx.closePath(); ctx.fill(); });
        ctx.fillStyle='#fff3b0'; boltPath(ctx,hr*0.55,-hr*0.62,hr*0.16); ctx.fill(); break;
      case 'nova':
        ctx.fillStyle='#7b2cbf'; ctx.beginPath(); ctx.arc(0,-hr*0.18,hr*1.0,Math.PI*1.06,Math.PI*1.94); ctx.quadraticCurveTo(0,-hr*0.72,-hr*1.0,-hr*0.18); ctx.fill();
        ctx.save(); ctx.translate(hr*0.38,-hr*0.85); ctx.rotate(0.35);
        ctx.fillStyle='#3c096c'; ctx.beginPath(); ctx.moveTo(-hr*0.42,0); ctx.lineTo(hr*0.05,-hr*0.72); ctx.lineTo(hr*0.38,0); ctx.closePath(); ctx.fill();
        ctx.fillStyle='#c77dff'; ctx.beginPath(); ctx.ellipse(0,hr*0.05,hr*0.52,hr*0.13,0,0,7); ctx.fill(); ctx.restore(); break;
      case 'viper':
        ctx.strokeStyle='#06d6a0'; ctx.lineWidth=hr*0.18; ctx.lineCap='round';
        ctx.beginPath(); ctx.moveTo(hr*0.55,-hr*0.75); ctx.quadraticCurveTo(hr*1.05,-hr*1.15,hr*0.75,-hr*1.25); ctx.stroke();
        ctx.fillStyle='#06d6a0'; ctx.beginPath(); ctx.ellipse(hr*0.72,-hr*1.28,hr*0.17,hr*0.11,0.6,0,7); ctx.fill();
        ctx.strokeStyle='#ef476f'; ctx.lineWidth=2; ctx.beginPath(); ctx.moveTo(hr*0.82,-hr*1.22); ctx.lineTo(hr*1.0,-hr*1.1); ctx.stroke(); break;
      case 'boulder':
        ctx.fillStyle='#8a7a68'; ctx.beginPath(); ctx.moveTo(-hr*0.85,-hr*0.3); ctx.lineTo(-hr*0.5,-hr*0.95); ctx.lineTo(-hr*0.15,-hr*0.55); ctx.lineTo(hr*0.2,-hr*1.05); ctx.lineTo(hr*0.55,-hr*0.6); ctx.lineTo(hr*0.85,-hr*0.9); ctx.lineTo(hr*0.9,-hr*0.3); ctx.quadraticCurveTo(0,-hr*0.55,-hr*0.85,-hr*0.3); ctx.fill();
        circ(ctx,hr*0.3,-hr*0.72,hr*0.12,'#5a8a4a'); break;
      case 'pixie':
        ctx.fillStyle='#ff8fab'; circ(ctx,-hr*0.72,-hr*0.72,hr*0.34,'#ff8fab'); circ(ctx,hr*0.72,-hr*0.72,hr*0.34,'#ff8fab');
        ctx.fillStyle='#ff5d8f'; ctx.beginPath(); ctx.arc(0,-hr*0.32,hr*0.98,Math.PI*1.1,Math.PI*1.9); ctx.quadraticCurveTo(0,-hr*0.72,-hr*0.98,-hr*0.32); ctx.fill();
        ctx.fillStyle='#ffd60a'; starPath(ctx,-hr*0.72,-hr*0.72,hr*0.11,time); ctx.fill(); starPath(ctx,hr*0.72,-hr*0.72,hr*0.11,-time); ctx.fill(); break;
      case 'hawk':
        ctx.fillStyle='#e76f51'; ctx.beginPath(); ctx.arc(0,-hr*0.2,hr*1.0,Math.PI*1.05,Math.PI*1.95); ctx.quadraticCurveTo(0,-hr*0.7,-hr*1.0,-hr*0.2); ctx.fill();
        ctx.fillStyle='#f4a261'; [-0.5,-0.18,0.14,0.46].forEach(function(o){ ctx.save(); ctx.translate(hr*o,-hr*0.82); ctx.rotate(o*0.5); ctx.beginPath(); ctx.ellipse(0,-hr*0.18,hr*0.1,hr*0.26,0,0,7); ctx.fill(); ctx.restore(); });
        ctx.fillStyle='#bc6c25'; ctx.beginPath(); ctx.ellipse(0,-hr*0.38,hr*0.55,hr*0.12,0,0,7); ctx.fill(); break;
      case 'turbo':
        ctx.fillStyle=cols.acc; ctx.beginPath();
        ctx.moveTo(-hr*0.16,-hr*0.55); ctx.lineTo(-hr*0.05,-hr*1.45); ctx.lineTo(hr*0.22,-hr*0.95);
        ctx.lineTo(hr*0.38,-hr*1.42); ctx.lineTo(hr*0.5,-hr*0.6); ctx.quadraticCurveTo(0,-hr*0.78,-hr*0.16,-hr*0.55); ctx.fill();
        ctx.fillStyle='#90e0ef'; ctx.beginPath(); ctx.ellipse(-hr*0.95,-hr*0.05,hr*0.16,hr*0.3,-0.5,0,7); ctx.ellipse(hr*0.95,-hr*0.05,hr*0.16,hr*0.3,0.5,0,7); ctx.fill(); break;
      case 'ivy': // Blätterhaare mit Blüte
        ctx.fillStyle='#40916c'; [-0.75,-0.4,-0.05,0.32,0.68].forEach(function(o,i){ ctx.save(); ctx.translate(hr*o,-hr*0.62); ctx.rotate(o*0.9+Math.sin(time*2+i)*0.06); ctx.beginPath(); ctx.ellipse(0,-hr*0.22,hr*0.17,hr*0.34,0,0,7); ctx.fill(); ctx.restore(); });
        ctx.fillStyle='#ffb703'; circ(ctx,hr*0.55,-hr*0.72,hr*0.13,'#ffb703');
        ctx.fillStyle='#ff8fab'; for(var fi2=0;fi2<5;fi2++){ var fa2=fi2/5*Math.PI*2; ctx.beginPath(); ctx.ellipse(hr*0.55+Math.cos(fa2)*hr*0.16,-hr*0.72+Math.sin(fa2)*hr*0.16,hr*0.1,hr*0.07,fa2,0,7); ctx.fill(); } break;
      case 'pingo': // Pinguin: dunkle Kappe, weißes Gesicht, orangefarbener Schnabel
        ctx.fillStyle='#22304a'; ctx.beginPath(); ctx.arc(0,-hr*0.18,hr*1.0,Math.PI*1.02,Math.PI*1.98); ctx.quadraticCurveTo(0,-hr*0.78,-hr*1.0,-hr*0.18); ctx.fill();
        ctx.fillStyle='#ffffff'; ctx.beginPath(); ctx.ellipse(0,-hr*0.02,hr*0.62,hr*0.55,0,0,7); ctx.fill();
        ctx.fillStyle='#ff9f1c'; ctx.beginPath(); ctx.moveTo(-hr*0.17,hr*0.3); ctx.lineTo(hr*0.17,hr*0.3); ctx.lineTo(0,hr*0.52); ctx.closePath(); ctx.fill(); break;
      case 'rex': // Dino-Stacheln + Schnauze mit Zähnen
        ctx.fillStyle='#ffd60a'; [-0.62,-0.22,0.18,0.58].forEach(function(o,i){ ctx.beginPath(); ctx.moveTo(hr*o,-hr*0.55); ctx.lineTo(hr*(o+0.14),-hr*1.18); ctx.lineTo(hr*(o+0.32),-hr*0.5); ctx.closePath(); ctx.fill(); });
        ctx.fillStyle='#a7c957'; ctx.beginPath(); ctx.ellipse(0,hr*0.38,hr*0.52,hr*0.3,0,0,7); ctx.fill();
        ctx.fillStyle='#ffffff'; [-0.25,0,0.25].forEach(function(o){ ctx.beginPath(); ctx.moveTo(hr*o,hr*0.52); ctx.lineTo(hr*(o+0.12),hr*0.52); ctx.lineTo(hr*(o+0.06),hr*0.7); ctx.closePath(); ctx.fill(); });
        circ(ctx,-hr*0.16,hr*0.28,hr*0.05,'#386641'); circ(ctx,hr*0.16,hr*0.28,hr*0.05,'#386641'); break;
      case 'bruno':
        ctx.fillStyle='#e63946'; circ(ctx,0,-hr*1.02,hr*0.14,'#e63946'); break;
    }
    ctx.restore();
    var gripX=ax*R*0.82+px2*R*0.18, gripY=R*0.28+ay*R*0.42;
    var wristX=ax*R*0.55+px2*R*0.12, wristY=R*0.28+ay*R*0.28;
    if(b.id==='bruno'){ circ(ctx,ax*R*0.78,R*0.1+ay*R*0.3,R*0.38,skin); }
    else limb(ctx,wristX,wristY,gripX,gripY,R*0.32,skin);
    ctx.save(); ctx.translate(gripX,gripY); ctx.rotate(aim);
    drawWeapon(ctx,b,R,cols,time);
    ctx.restore();
    if(b.id!=='bruno') circ(ctx,gripX,gripY,R*0.17,skin);
    ctx.restore();
  }

  function drawPortrait(ctx,W,H,brawlerId,skin,time){
    var b=C.brawlerById(brawlerId);
    var cols={ main:(skin&&skin.primary)||b.color, dark:(skin&&skin.dark)||b.dark, acc:(skin&&skin.accent)||b.accent };
    ctx.clearRect(0,0,W,H);
    var R=Math.min(W,H)*0.32;
    var longWeapon={rocket:1,thunder:1,hawk:1,turbo:1,viper:1,blaze:1}[b.id];
    var cx=W*(longWeapon?0.34:0.44);
    ctx.fillStyle='rgba(0,0,0,0.18)'; ctx.beginPath(); ctx.ellipse(cx,H*0.95,R*1.15,R*0.3,0,0,7); ctx.fill();
    ctx.save(); ctx.translate(cx,H*0.53);
    drawCharacter(ctx,{x:cx,y:H*0.53,radius:R,aimAngle:0.42,moveAngle:Math.PI/2,walkPhase:0.9,moving:false},b,cols,time||0);
    ctx.restore();
  }

  // Blender-Figuren als Spiel-Sprites (Porträt-Renders, transparenter Hintergrund)
  var SPRITES={};
  try{ C.BRAWLERS.forEach(function(b){ var im=new Image(); im.src='./portraits/'+b.id+'.png'; SPRITES[b.id]=im; }); }catch(e){}
  // Blender-Karten-Texturen (Draufsicht pro Karte, aus blender/build_map_textures.py)
  var MAP_TEX={};
  try{ C.MAPS.forEach(function(m){ var im=new Image(); im.src='./maps/'+m.id+'.jpg'; MAP_TEX[m.id]=im; }); }catch(e){}
  var _lastHp={}, _hitAt={};
  // Groß gezeichnete Waffe in Zielrichtung (gut sichtbar, auch von fern)
  function drawHeldWeapon(ctx,p,b){
    var r=p.radius, main=b.color, dark=b.dark, acc=b.accent;
    var kind=({blaze:'shotgun',frost:'staff',shadow:'dagger',rocket:'rockets',thunder:'wand',bruno:'fists',nova:'orbwand',viper:'bow',boulder:'rock',pixie:'wand',hawk:'rifle',turbo:'blade',ivy:'staff',pingo:'snowball',rex:'claws'})[p.brawler]||'fists';
    ctx.save(); ctx.rotate(p.aimAngle||0);
    ctx.lineWidth=2.5; ctx.strokeStyle='rgba(20,16,10,0.6)';
    var x0=r*0.7, y0=r*0.35;
    function rect(x,y,w,h,col){ ctx.fillStyle=col; ctx.fillRect(x,y,w,h); ctx.strokeRect(x,y,w,h); }
    function circ(x,y,rr,col){ ctx.fillStyle=col; ctx.beginPath(); ctx.arc(x,y,rr,0,7); ctx.fill(); ctx.stroke(); }
    if(kind==='shotgun'){ rect(x0,y0-r*0.22,r*1.9,r*0.44,'#3a3f4a'); rect(x0+r*0.55,y0+r*0.05,r*0.55,r*0.30,acc); rect(x0-r*0.45,y0-r*0.10,r*0.5,r*0.55,'#6b4423'); }
    else if(kind==='rifle'){ rect(x0,y0-r*0.13,r*2.7,r*0.26,'#3a3f4a'); rect(x0+r*0.7,y0-r*0.42,r*0.55,r*0.22,acc); rect(x0-r*0.5,y0-r*0.08,r*0.55,r*0.4,dark); }
    else if(kind==='rockets'){ rect(x0,y0-r*0.42,r*2.3,r*0.84,main); ctx.fillStyle=acc; ctx.beginPath(); ctx.moveTo(x0+r*2.3,y0-r*0.5); ctx.lineTo(x0+r*3.1,y0); ctx.lineTo(x0+r*2.3,y0+r*0.5); ctx.closePath(); ctx.fill(); ctx.stroke(); }
    else if(kind==='staff'){ ctx.strokeStyle='#6b4423'; ctx.lineWidth=r*0.22; ctx.beginPath(); ctx.moveTo(x0-r*0.3,y0+r*0.9); ctx.lineTo(x0+r*1.2,y0-r*0.9); ctx.stroke(); ctx.strokeStyle='rgba(20,16,10,0.6)'; ctx.lineWidth=2.5; ctx.fillStyle=acc; ctx.beginPath(); ctx.moveTo(x0+r*1.55,y0-r*1.25); ctx.lineTo(x0+r*1.95,y0-r*0.85); ctx.lineTo(x0+r*1.55,y0-r*0.45); ctx.lineTo(x0+r*1.15,y0-r*0.85); ctx.closePath(); ctx.fill(); ctx.stroke(); }
    else if(kind==='orbwand'||kind==='wand'){ ctx.strokeStyle='#6b4423'; ctx.lineWidth=r*0.18; ctx.beginPath(); ctx.moveTo(x0,y0+r*0.5); ctx.lineTo(x0+r*1.15,y0-r*0.55); ctx.stroke(); circ(x0+r*1.35,y0-r*0.75,r*0.36,acc); }
    else if(kind==='dagger'||kind==='blade'){ ctx.fillStyle='#d7e3f0'; ctx.beginPath(); ctx.moveTo(x0,y0-r*0.22); ctx.lineTo(x0+r*1.7,y0); ctx.lineTo(x0,y0+r*0.22); ctx.closePath(); ctx.fill(); ctx.stroke(); rect(x0-r*0.35,y0-r*0.12,r*0.4,r*0.24,'#ffcf3f'); }
    else if(kind==='bow'){ ctx.strokeStyle=dark; ctx.lineWidth=r*0.22; ctx.beginPath(); ctx.arc(x0+r*0.7,y0,r*1.05,-0.95,0.95); ctx.stroke(); ctx.strokeStyle='rgba(240,240,220,0.9)'; ctx.lineWidth=2; ctx.beginPath(); ctx.moveTo(x0+r*0.7+Math.cos(-0.95)*r*1.05,y0+Math.sin(-0.95)*r*1.05); ctx.lineTo(x0+r*0.7+Math.cos(0.95)*r*1.05,y0+Math.sin(0.95)*r*1.05); ctx.stroke(); ctx.strokeStyle=acc; ctx.lineWidth=3; ctx.beginPath(); ctx.moveTo(x0-r*0.2,y0); ctx.lineTo(x0+r*1.7,y0); ctx.stroke(); }
    else if(kind==='snowball'){ circ(x0+r*1.15,y0,r*0.52,'#ffffff'); }
    else if(kind==='rock'){ circ(x0+r*1.1,y0-r*0.85,r*0.6,'#8a7a68'); circ(x0+r*0.85,y0-r*1.15,r*0.34,'#a08b74'); }
    else if(kind==='claws'){ ctx.fillStyle='#ffffff'; for(var ci=-1;ci<=1;ci++){ ctx.beginPath(); ctx.moveTo(x0+r*1.15,y0+ci*r*0.4); ctx.lineTo(x0+r*1.75,y0+ci*r*0.52); ctx.lineTo(x0+r*1.15,y0+ci*r*0.4+r*0.16); ctx.closePath(); ctx.fill(); ctx.stroke(); } }
    else { circ(x0+r*0.95,y0-r*0.55,r*0.44,dark); circ(x0+r*0.95,y0+r*0.75,r*0.44,dark); } // Fäuste
    ctx.restore();
  }

  function drawPlayer(ctx,p,map,time,isLocal,state){
    var b=C.brawlerById(p.brawler);
    var mainCol = (p.skin&&p.skin.primary)||b.color, darkCol=(p.skin&&p.skin.dark)||b.dark, accCol=(p.skin&&p.skin.accent)||b.accent;
    var bob = p.moving? Math.abs(Math.sin(p.walkPhase||0))*3 : Math.sin(time*2+(p.x%7))*0.8;
    var alpha=1;
    if(p.invisT>0) alpha=0.45; else if(p.hidden) alpha=0.5;
    ctx.save(); ctx.globalAlpha=alpha;
    ctx.fillStyle='rgba(0,0,0,0.28)'; ctx.beginPath(); ctx.ellipse(p.x,p.y+p.radius*1.22,p.radius*1.05,p.radius*0.44,0,0,7); ctx.fill();
    var ringCol = state.mode==='showdown' ? '#c084fc' : (p.team===0?'#3a86ff':'#ff006e');
    ctx.strokeStyle=ringCol; ctx.lineWidth=3.5; ctx.beginPath(); ctx.ellipse(p.x,p.y+p.radius*1.12,p.radius*1.08,p.radius*0.46,0,0,7); ctx.stroke();
    if(isLocal){ ctx.strokeStyle='rgba(255,255,255,'+(0.55+0.35*Math.sin(time*6))+')'; ctx.lineWidth=2.5; ctx.setLineDash([8,7]); ctx.beginPath(); ctx.arc(p.x,p.y,p.radius+11,0,7); ctx.stroke(); ctx.setLineDash([]); }

    ctx.translate(p.x,p.y);
    ctx.scale(0.9,0.9); // Figuren etwas kleiner als die Kollisionsgröße (übersichtlicheres Bild)
    var _spr = p.alive ? SPRITES[p.brawler] : null;
    if(_spr && _spr.complete && _spr.naturalWidth>0){
      // Animiertes Blender-Sprite: Lauf-Wippen/-Neigen, Squash, Rückstoß beim Feuern, Treffer-Blitz
      var _h=p.radius*5.4, _w=_h;
      var _face = Math.cos(p.aimAngle||0);
      var _flip = (_face<-0.15)?-1:1;
      var _wp=p.walkPhase||0;
      var _bobY = p.moving? -Math.abs(Math.sin(_wp))*4 : Math.sin(time*2.2+p.x*0.01)*1.2;
      var _tilt = p.moving? Math.sin(_wp)*0.11 : Math.sin(time*1.7+p.x*0.01)*0.02;
      var _squash = p.moving? 1+Math.sin(_wp*2)*0.035 : 1+Math.sin(time*2.2+p.x*0.01)*0.015;
      var _aa=p.aimAngle||0;
      var _recoil=0, _muzzle=false;
      if(state.elapsed!==undefined && p.lastFireAt!==undefined){ var _since=state.elapsed-p.lastFireAt; if(_since>=0&&_since<0.16){ _recoil=(0.16-_since)/0.16*7; _muzzle=_since<0.07; } }
      if(_lastHp[p.id]!==undefined && p.hp<_lastHp[p.id]) _hitAt[p.id]=Date.now();
      _lastHp[p.id]=p.hp;
      ctx.save(); ctx.translate(-Math.cos(_aa)*_recoil, -Math.sin(_aa)*_recoil*0.4); ctx.rotate(_tilt); ctx.scale(_flip*0.9*_squash,0.9*(2-_squash)*0.5+0.45*_squash);
      ctx.drawImage(_spr, -_w/2, -_h + p.radius*1.85 + _bobY, _w, _h);
      if(Date.now()-(_hitAt[p.id]||0)<110){ ctx.save(); ctx.globalAlpha=0.55; try{ ctx.filter='brightness(2.2) saturate(0.4)'; }catch(e){} ctx.drawImage(_spr, -_w/2, -_h + p.radius*1.85 + _bobY, _w, _h); ctx.restore(); ctx.filter='none'; }
      ctx.restore();
      if(_muzzle){
        ctx.save(); ctx.translate(Math.cos(_aa)*p.radius*1.9, -p.radius*0.4+Math.sin(_aa)*p.radius*1.9); ctx.rotate(_aa);
        var _ms=p.radius*0.55; ctx.fillStyle='rgba(255,200,60,0.95)';
        ctx.beginPath(); ctx.moveTo(_ms*1.5,0); ctx.lineTo(_ms*0.3,-_ms*0.45); ctx.lineTo(_ms*0.7,0); ctx.lineTo(_ms*0.3,_ms*0.45); ctx.closePath(); ctx.fill(); ctx.restore();
      }
      // Waffen kommen aus den Blender-Porträts (im Sprite gebacken) - BLENDER_WAFFEN_V3
      // Ziel-Richtungskeil (wohin die Figur zielt/feuert)
      ctx.save(); ctx.rotate(_aa); ctx.fillStyle='rgba(255,255,255,0.75)';
      ctx.beginPath(); ctx.moveTo(p.radius*1.55,0); ctx.lineTo(p.radius*1.15,-p.radius*0.22); ctx.lineTo(p.radius*1.15,p.radius*0.22); ctx.closePath(); ctx.fill(); ctx.restore();
    } else {
      drawCharacter(ctx,p,b,{main:mainCol,dark:darkCol,acc:accCol},time);
    }
    ctx.restore();

    if(p.freezeT>0){ ctx.fillStyle='rgba(160,225,255,0.45)'; ctx.beginPath(); ctx.arc(p.x,p.y-p.radius*0.15,p.radius*1.3,0,7); ctx.fill(); }
    else if(p.poisonT>0){ ctx.fillStyle='rgba(90,220,140,0.22)'; ctx.beginPath(); ctx.arc(p.x,p.y-p.radius*0.15,p.radius*1.25,0,7); ctx.fill(); }
    else if(p.burnT>0){ ctx.fillStyle='rgba(255,130,40,0.20)'; ctx.beginPath(); ctx.arc(p.x,p.y-p.radius*0.15,p.radius*1.25,0,7); ctx.fill(); }
    if(p.shield>0){ ctx.strokeStyle='rgba(120,220,255,'+Math.min(1,0.35+p.shield/1600)+')'; ctx.lineWidth=4; ctx.beginPath(); ctx.ellipse(p.x,p.y-p.radius*0.1,p.radius*1.35,p.radius*1.55,0,0,7); ctx.stroke(); }
    if(p.superCharge>=100){ ctx.save(); ctx.strokeStyle='rgba(255,210,63,'+(0.6+0.4*Math.sin(time*8))+')'; ctx.lineWidth=3; ctx.setLineDash([6,6]); ctx.beginPath(); ctx.ellipse(p.x,p.y-p.radius*0.1,p.radius*1.5,p.radius*1.65,time*0.4,time*3,time*3+Math.PI*2); ctx.stroke(); ctx.restore(); }
    if(p.alive){
      var w=Math.max(52,p.radius*2.1), bw=w, bx=p.x-bw/2, by=p.y - ((SPRITES[p.brawler]&&SPRITES[p.brawler].complete&&p.alive)? p.radius*5.0 : p.radius*1.98) - 10;
      ctx.fillStyle='rgba(0,0,0,0.55)'; rr(ctx,bx-2,by-2,bw+4,11,5); ctx.fill();
      var frac=Math.max(0,p.hp/p.maxHp);
      ctx.fillStyle= frac>0.45?'#52d273':(frac>0.22?'#ffb703':'#ef476f');
      if(frac>0) { rr(ctx,bx,by,bw*frac,7,4); ctx.fill(); }
      if(p.shield>0){ ctx.fillStyle='rgba(120,220,255,0.9)'; rr(ctx,bx,by-3,bw*Math.min(1,p.shield/1600),3,2); ctx.fill(); }
      ctx.font='bold 12px "Baloo 2", Arial'; ctx.textAlign='center';
      ctx.lineWidth=3.5; ctx.strokeStyle='rgba(0,0,0,0.6)'; ctx.strokeText(p.name,p.x,by-6); ctx.fillStyle='#fff'; ctx.fillText(p.name,p.x,by-6);
      if(p.gems>0 && state.mode==='gems'){ ctx.font='bold 13px Arial'; ctx.fillStyle='#4cc9f0'; ctx.shadowColor='#4cc9f0'; ctx.shadowBlur=8; ctx.fillText('◆×'+p.gems,p.x,by-24); ctx.shadowBlur=0; }
      if(p.cubes>0 && state.mode==='showdown'){ ctx.font='bold 12px Arial'; ctx.fillStyle='#ffd23f'; ctx.fillText('⬢×'+p.cubes,p.x,by-24); }
    } else if(state.mode!=='showdown' && p.respawnT>0){
      ctx.font='bold 14px Arial'; ctx.textAlign='center'; ctx.fillStyle='rgba(255,255,255,0.85)';
      ctx.fillText('Respawn '+Math.ceil(p.respawnT), p.x, p.y-p.radius*1.9);
    }
    ctx.globalAlpha=1;
  }

  /* Haupt-Zeichnung. view={state,camX,camY,zoom/W,H(canvas),particles,localId,time,showAll} */
  function draw(ctx, view){
    var state=view.state; if(!state) return;
    var map=C.mapById(state.mapId), grid=map.grid, cols=map.colors;
    var W=view.W, H=view.H, zoom=view.zoom||1;
    ctx.save();
    ctx.fillStyle=cols.floorA; ctx.fillRect(0,0,W,H);
    ctx.translate(W/2,H/2); ctx.scale(zoom,zoom); ctx.translate(-view.camX,-view.camY);
    var time=view.time||0;
    var x0=Math.max(0,Math.floor((view.camX-W/2/zoom)/C.TILE)-1), x1=Math.min(C.COLS-1,Math.ceil((view.camX+W/2/zoom)/C.TILE)+1);
    var y0=Math.max(0,Math.floor((view.camY-H/2/zoom)/C.TILE)-1), y1=Math.min(C.ROWS-1,Math.ceil((view.camY+H/2/zoom)/C.TILE)+1);
    var tx,ty,tile;
    // Blender-Arena: gerenderte Draufsicht als Boden (Wände/Büsche aus dem Grid werden obenauf gezeichnet)
    var _mapTex = MAP_TEX[state.mapId];
    var _bgReady = !!(_mapTex && _mapTex.complete && _mapTex.naturalWidth>0);
    if(_bgReady){ ctx.save(); ctx.drawImage(_mapTex,0,0,C.WORLD_W,C.WORLD_H); ctx.restore(); }
    for(ty=y0;ty<=y1;ty++) for(tx=x0;tx<=x1;tx++){
      tile=grid[ty][tx]; var cx=tx*C.TILE, cy=ty*C.TILE;
      if(!_bgReady){
        // Weicher Gras-Boden: Grundfarbe + dezente Flecken statt hartem Schachbrett
        ctx.fillStyle=cols.floorA; ctx.fillRect(cx,cy,C.TILE,C.TILE);
        if((tx+ty)%2===0){ ctx.fillStyle=cols.floorB; ctx.globalAlpha=0.28; ctx.beginPath(); ctx.ellipse(cx+24,cy+24,26,18,0,0,7); ctx.fill(); ctx.globalAlpha=1; }
        if(tile==='~'){ ctx.fillStyle=cols.water; ctx.fillRect(cx,cy,C.TILE,C.TILE); ctx.fillStyle='rgba(255,255,255,0.22)'; ctx.beginPath(); ctx.ellipse(cx+20,cy+18,13,8,0,0,7); ctx.fill();
          ctx.strokeStyle='rgba(255,255,255,0.5)'; ctx.lineWidth=2; ctx.beginPath(); ctx.arc(cx+24+Math.sin(time*2+tx)*4,cy+24,10+Math.sin(time*3+ty)*3,0.2,2.4); ctx.stroke(); }
        else if(tile==='^'){ ctx.fillStyle='#ff6b00'; ctx.fillRect(cx+2,cy+2,C.TILE-4,C.TILE-4);
          ctx.fillStyle='#ffb703'; var fl=Math.sin(time*7+tx*2+ty)*3; ctx.beginPath(); ctx.ellipse(cx+24,cy+28+fl*0.3,14,8+fl,0,0,7); ctx.fill();
          ctx.fillStyle='#ffe45e'; ctx.beginPath(); ctx.ellipse(cx+24,cy+30,7,4,0,0,7); ctx.fill(); }
        else if(tile!=='.'&&tile!=='B'&&tile!=='#') {}
        else if(tile==='.') drawTileDecor(ctx,map,tx,ty,cx,cy);
      }
    }
    if(state.mode==='gems'){
      ctx.save(); ctx.translate(C.WORLD_W/2,C.WORLD_H/2);
      ctx.fillStyle='rgba(0,0,0,0.18)'; ctx.beginPath(); ctx.ellipse(0,18,54,20,0,0,7); ctx.fill();
      ctx.fillStyle='#6d597a'; rr(ctx,-36,-26,72,50,10); ctx.fill(); ctx.fillStyle='#8a739e'; rr(ctx,-36,-26,72,16,8); ctx.fill();
      ctx.fillStyle='#4cc9f0'; ctx.shadowColor='#4cc9f0'; ctx.shadowBlur=16+Math.sin(time*4)*6;
      ctx.beginPath(); ctx.moveTo(0,-44); ctx.lineTo(14,-20); ctx.lineTo(0,-4); ctx.lineTo(-14,-20); ctx.closePath(); ctx.fill(); ctx.shadowBlur=0;
      ctx.font='bold 11px Arial'; ctx.textAlign='center'; ctx.fillStyle='#fff'; ctx.fillText('GEM-MINE',0,38); ctx.restore();
    }
    if(state.mode==='ball'){ // Tore/Linien werden immer gezeichnet (Texturen enthalten keine Tore)
      var goalY=C.WORLD_H/2-102;
      ctx.save();
      ctx.globalAlpha=0.55; ctx.strokeStyle='#ffffff'; ctx.lineWidth=4;
      ctx.beginPath(); ctx.moveTo(C.WORLD_W/2,y0*C.TILE); ctx.lineTo(C.WORLD_W/2,y1*C.TILE+C.TILE); ctx.stroke();
      ctx.beginPath(); ctx.arc(C.WORLD_W/2,C.WORLD_H/2,92,0,7); ctx.stroke(); ctx.globalAlpha=1;
      // linkes Tor (blau) + rechtes Tor (rot) mit Netz
      [[6,'#3a86ff'],[C.WORLD_W-70,'#ff006e']].forEach(function(gd){
        ctx.fillStyle='rgba(255,255,255,0.88)'; rr(ctx,gd[0],goalY,64,204,8); ctx.fill();
        ctx.strokeStyle=gd[1]; ctx.lineWidth=7; rr(ctx,gd[0]+3,goalY+3,58,198,6); ctx.stroke();
        ctx.strokeStyle='rgba(90,90,120,0.35)'; ctx.lineWidth=1.5;
        for(var gi=1;gi<6;gi++){ ctx.beginPath(); ctx.moveTo(gd[0]+gi*10,goalY+4); ctx.lineTo(gd[0]+gi*10,goalY+200); ctx.stroke(); }
        for(var gj=1;gj<10;gj++){ ctx.beginPath(); ctx.moveTo(gd[0]+4,goalY+gj*20); ctx.lineTo(gd[0]+60,goalY+gj*20); ctx.stroke(); }
      });
      ctx.restore();
    }
    if(!_bgReady) for(ty=y0;ty<=y1;ty++) for(tx=x0;tx<=x1;tx++){ if(grid[ty][tx]!=='#') continue;
      var wx=tx*C.TILE, wy=ty*C.TILE;
      ctx.fillStyle='rgba(0,0,0,0.25)'; ctx.fillRect(wx+3,wy+9,C.TILE,C.TILE);
      ctx.fillStyle=cols.wall; ctx.fillRect(wx,wy,C.TILE,C.TILE);
      ctx.fillStyle=cols.wallTop; ctx.fillRect(wx,wy,C.TILE,15);
      ctx.fillStyle='rgba(255,255,255,0.16)'; ctx.fillRect(wx,wy,C.TILE,4);
      ctx.fillStyle='rgba(0,0,0,0.18)'; ctx.fillRect(wx,wy+C.TILE-6,C.TILE,6);
      // Nur Außenkanten betonen -> Wände wirken zusammenhängend statt als Kachel-Kästchen
      ctx.strokeStyle='rgba(38,24,12,0.55)'; ctx.lineWidth=3; ctx.beginPath();
      if(tx===0||grid[ty][tx-1]!=='#'){ ctx.moveTo(wx+1,wy); ctx.lineTo(wx+1,wy+C.TILE); }
      if(tx===C.COLS-1||grid[ty][tx+1]!=='#'){ ctx.moveTo(wx+C.TILE-1,wy); ctx.lineTo(wx+C.TILE-1,wy+C.TILE); }
      if(ty===0||grid[ty-1][tx]!=='#'){ ctx.moveTo(wx,wy+1); ctx.lineTo(wx+C.TILE,wy+1); }
      if(ty===C.ROWS-1||grid[ty+1][tx]!=='#'){ ctx.moveTo(wx,wy+C.TILE-1); ctx.lineTo(wx+C.TILE,wy+C.TILE-1); }
      ctx.stroke();
    }
    (state.pending||[]).forEach(function(pd){ if(pd.type!=='meteor')return;
      ctx.save(); ctx.strokeStyle='rgba(255,80,40,'+(0.55+0.35*Math.sin(time*12))+')'; ctx.lineWidth=3;
      ctx.beginPath(); ctx.arc(pd.x,pd.y,pd.radius||90,0,7); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(pd.x-(pd.radius||90),pd.y); ctx.lineTo(pd.x+(pd.radius||90),pd.y); ctx.moveTo(pd.x,pd.y-(pd.radius||90)); ctx.lineTo(pd.x,pd.y+(pd.radius||90)); ctx.stroke();
      ctx.fillStyle='rgba(255,90,40,0.18)'; ctx.beginPath(); ctx.arc(pd.x,pd.y,pd.radius||90,0,7); ctx.fill(); ctx.restore(); });
    (state.zones||[]).forEach(function(z){ ctx.save(); ctx.fillStyle='rgba(80,220,120,0.28)'; ctx.beginPath(); ctx.arc(z.x,z.y,z.radius,0,7); ctx.fill();
      ctx.strokeStyle='rgba(80,220,120,0.7)'; ctx.lineWidth=3; ctx.stroke();
      for(var i=0;i<7;i++){ var a=time+i; ctx.fillStyle='rgba(160,255,190,0.35)'; ctx.beginPath(); ctx.arc(z.x+Math.cos(a*1.3)*z.radius*0.6,z.y+Math.sin(a)*z.radius*0.4,16+Math.sin(time*3+i)*5,0,7); ctx.fill(); } ctx.restore(); });
    (state.safes||[]).forEach(function(s){
      ctx.save(); ctx.translate(s.x,s.y);
      ctx.fillStyle='rgba(0,0,0,0.3)'; ctx.beginPath(); ctx.ellipse(0,44,66,20,0,0,7); ctx.fill();
      var gg=ctx.createLinearGradient(-52,-40,52,40); gg.addColorStop(0,'#ffd166'); gg.addColorStop(1,'#c9930a');
      ctx.fillStyle= s.alive?gg:'#555'; rr(ctx,-54,-42,108,84,14); ctx.fill();
      ctx.lineWidth=4; ctx.strokeStyle='rgba(0,0,0,0.35)'; rr(ctx,-54,-42,108,84,14); ctx.stroke();
      ctx.fillStyle=s.team===0?'#3a86ff':'#ff006e'; ctx.beginPath(); ctx.arc(0,-6,26,0,7); ctx.fill();
      ctx.strokeStyle='#fff'; ctx.lineWidth=4; ctx.beginPath(); ctx.arc(0,-6,16,0,7); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0,-22); ctx.lineTo(0,-12); ctx.moveTo(0,-6); ctx.lineTo(9,2); ctx.stroke();
      ctx.font='bold 13px Arial'; ctx.textAlign='center'; ctx.fillStyle='#fff'; ctx.fillText(s.team===0?'DEIN TRESOR':'GEGNER-TRESOR',0,58);
      var frac=Math.max(0,s.hp/s.maxHp); ctx.fillStyle='rgba(0,0,0,0.6)'; rr(ctx,-58,-66,116,12,6); ctx.fill();
      ctx.fillStyle=frac>0.4?'#52d273':'#ef476f'; if(frac>0){ rr(ctx,-56,-64,112*frac,8,4); ctx.fill(); }
      ctx.fillStyle='#fff'; ctx.font='bold 11px Arial'; ctx.fillText(Math.ceil(Math.max(0,s.hp))+' HP',0,-70);
      ctx.restore(); });
    (state.gems||[]).forEach(function(gem){
      var bob=Math.sin(time*4+gem.x)*4;
      ctx.save(); ctx.translate(gem.x,gem.y+bob);
      if(gem.cube){ ctx.fillStyle='rgba(0,0,0,0.2)'; ctx.beginPath(); ctx.ellipse(0,14-(bob),14,5,0,0,7); ctx.fill();
        ctx.fillStyle='#ffb703'; ctx.shadowColor='#ffb703'; ctx.shadowBlur=14; rr(ctx,-11,-11,22,22,5); ctx.fill(); ctx.shadowBlur=0;
        ctx.fillStyle='#fff'; ctx.font='bold 14px Arial'; ctx.textAlign='center'; ctx.fillText('⬢',0,5); }
      else { ctx.fillStyle='#4cc9f0'; ctx.shadowColor='#4cc9f0'; ctx.shadowBlur=16;
        ctx.beginPath(); ctx.moveTo(0,-18); ctx.lineTo(13,-4); ctx.lineTo(0,16); ctx.lineTo(-13,-4); ctx.closePath(); ctx.fill();
        ctx.shadowBlur=0; ctx.fillStyle='rgba(255,255,255,0.75)'; ctx.beginPath(); ctx.moveTo(0,-12); ctx.lineTo(6,-3); ctx.lineTo(0,2); ctx.lineTo(-6,-3); ctx.closePath(); ctx.fill(); }
      ctx.restore(); });
    (state.projectiles||[]).forEach(function(pr){
      ctx.save(); ctx.translate(pr.x,pr.y);
      ctx.strokeStyle=pr.color; ctx.globalAlpha=0.55; ctx.lineWidth=pr.size*0.9; ctx.lineCap='round';
      ctx.beginPath(); ctx.moveTo(-pr.vx*0.035,-pr.vy*0.035); ctx.lineTo(0,0); ctx.stroke(); ctx.globalAlpha=1;
      ctx.shadowColor=pr.color; ctx.shadowBlur=pr.big?22:12;
      ctx.fillStyle=pr.color; ctx.beginPath(); ctx.arc(0,0,pr.size*(pr.big?1+Math.sin(time*20)*0.08:1),0,7); ctx.fill();
      ctx.shadowBlur=0; ctx.fillStyle='rgba(255,255,255,0.9)'; ctx.beginPath(); ctx.arc(-pr.size*0.3,-pr.size*0.3,pr.size*0.35,0,7); ctx.fill();
      ctx.restore(); });
    var sorted=(state.players||[]).slice().sort(function(a,b){return a.y-b.y;});
    sorted.forEach(function(p){ if(p.alive||state.mode==='showdown'===false) drawPlayer(ctx,p,map,time,p.id===view.localId,state); });
    if(state.ball && state.ball.x!==undefined){
      var bl2=state.ball;
      ctx.save(); ctx.translate(bl2.x,bl2.y);
      ctx.fillStyle='rgba(0,0,0,0.28)'; ctx.beginPath(); ctx.ellipse(0,13,17,6,0,0,7); ctx.fill();
      if(bl2.ownerId){ var ow2=null; state.players.forEach(function(pp){ if(pp.id===bl2.ownerId) ow2=pp; });
        if(ow2){ ctx.strokeStyle=ow2.team===0?'#3a86ff':'#ff006e'; ctx.lineWidth=4; ctx.beginPath(); ctx.arc(0,0,22+Math.sin(time*10)*2,0,7); ctx.stroke(); } }
      ctx.fillStyle='#ffffff'; ctx.shadowColor='rgba(255,255,255,0.7)'; ctx.shadowBlur=10;
      ctx.beginPath(); ctx.arc(0,0,15,0,7); ctx.fill(); ctx.shadowBlur=0;
      ctx.fillStyle='#22223a';
      ctx.beginPath(); ctx.arc(0,0,5.5,0,7); ctx.fill();
      for(var bi=0;bi<5;bi++){ var ba=bi/5*Math.PI*2+time*0.6; ctx.beginPath(); ctx.arc(Math.cos(ba)*10,Math.sin(ba)*10,3.4,0,7); ctx.fill(); }
      ctx.strokeStyle='rgba(30,30,60,0.55)'; ctx.lineWidth=1.6; ctx.beginPath(); ctx.arc(0,0,15,0,7); ctx.stroke();
      ctx.restore();
    }
    if(!_bgReady) for(ty=y0;ty<=y1;ty++) for(tx=x0;tx<=x1;tx++){ if(grid[ty][tx]!=='B') continue;
      var bx=tx*C.TILE, by=ty*C.TILE;
      var sw=Math.sin(time*1.8+tx*1.3+ty)*1.5;
      ctx.fillStyle=cols.bush;
      rr(ctx,bx+3,by+5,C.TILE-6,C.TILE-8,16); ctx.fill();
      ctx.beginPath();
      [[10,8],[24,4],[38,8],[5,22],[43,24],[11,40],[28,43],[40,38]].forEach(function(cp){ ctx.arc(bx+cp[0]+sw*0.4,by+cp[1],10,0,7); });
      ctx.fill();
      ctx.fillStyle='rgba(0,0,0,0.16)'; ctx.beginPath(); ctx.ellipse(bx+24,by+38,17,8,0,0,7); ctx.fill();
      ctx.fillStyle=cols.bushHi;
      ctx.beginPath(); ctx.arc(bx+19+sw,by+21,9,0,7); ctx.arc(bx+33-sw,by+26,8,0,7); ctx.fill();
      ctx.fillStyle='rgba(255,255,255,0.28)'; ctx.beginPath(); ctx.arc(bx+21,by+18,3,0,7); ctx.fill();
    }
    if(view.particles) view.particles.draw(ctx);
    if(state.mode==='showdown' && state.gas && state.gas.active){
      var rd=state.gas.radius;
      ctx.save(); ctx.fillStyle='rgba(150,90,220,0.34)';
      ctx.beginPath(); ctx.rect(view.camX-W/zoom,view.camY-H/zoom,W*2/zoom,H*2/zoom); ctx.arc(C.WORLD_W/2,C.WORLD_H/2,rd,0,7,true); ctx.fill('evenodd');
      ctx.strokeStyle='#b5179e'; ctx.lineWidth=5; ctx.setLineDash([22,14]); ctx.lineDashOffset=-time*30;
      ctx.beginPath(); ctx.arc(C.WORLD_W/2,C.WORLD_H/2,rd,0,7); ctx.stroke(); ctx.restore();
    }
    ctx.strokeStyle='rgba(0,0,0,0.35)'; ctx.lineWidth=6; ctx.strokeRect(0,0,C.WORLD_W,C.WORLD_H);
    ctx.restore();
  }

  global.BrawlRender={ draw:draw, ParticleSystem:ParticleSystem, drawPortrait:drawPortrait, drawCharacter:drawCharacter };
})(window);
