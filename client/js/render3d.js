/* render3d.js - aus der Einzeldatei extrahiert (Architektur-Trennung). */
/* ===== public/js/render3d.js ===== */
/* BRAWL ARENA - 3D-Renderer (Three.js, lokal gebündelt)
   Zeichnet dieselbe Spielwelt/Simulation in 3D: Karten mit Mauern &
   Büschen, Cartoon-Figuren mit Körperteilen, Waffen, Projektile,
   Juwelen, Tresore, Giftzonen, Gas, Partikel & Schatten.
   Der 2D-Modus (render.js) bleibt unverändert verfügbar. */
(function(global){
  'use strict';
  var C = global.BrawlCore;
  var R3 = {
    renderer:null, scene:null, camera:null, canvas:null,
    envGroup:null, envKey:'', chars:{}, charSig:'',
    gemMeshes:{}, safeGroups:[], zoneMeshes:[], meteorMeshes:[],
    projPool:[], particlePool:[], fxPool:[],
    enabled:false, quality:'high', shake:0, t:0,
    particleGeo:null, projGeo:null
  };
  var MAT = function(col,rough,emissive){ return new THREE.MeshStandardMaterial({ color:col, roughness:rough===undefined?0.75:rough, metalness:0.05, emissive:col, emissiveIntensity:emissive||0 }); };
  function std(col,rough){ return MAT(col,rough); }
  function mesh(geo,mat,x,y,z){ var m=new THREE.Mesh(geo,mat); m.position.set(x||0,y||0,z||0); m.castShadow=true; m.receiveShadow=true; return m; }
  function box(w,h,d,mat,x,y,z){ return mesh(new THREE.BoxGeometry(w,h,d),mat,x,y,z); }
  function sph(r,mat,x,y,z,sx,sy,sz){ var m=mesh(new THREE.SphereGeometry(r,20,16),mat,x,y,z); if(sx)m.scale.set(sx,sy||1,sz||1); return m; }
  function cyl(rt,rb,h,mat,x,y,z,seg){ return mesh(new THREE.CylinderGeometry(rt,rb,h,seg||14),mat,x,y,z); }

  function groundTexture(map){
    var cv=document.createElement('canvas'); cv.width=768; cv.height=480;
    var g=cv.getContext('2d'), T=24;
    for(var y=0;y<C.ROWS;y++) for(var x=0;x<C.COLS;x++){
      var t=map.grid[y][x];
      g.fillStyle=((x+y)%2===0)?map.colors.floorA:map.colors.floorB;
      g.fillRect(x*T,y*T,T,T);
      if(t==='~'){ g.fillStyle=map.colors.water; g.beginPath(); g.ellipse(x*T+12,y*T+12,11,8,0,0,7); g.fill(); }
      else if(t==='^'){ g.fillStyle='#ff6b00'; g.fillRect(x*T+1,y*T+1,T-2,T-2); g.fillStyle='#ffb703'; g.beginPath(); g.ellipse(x*T+12,y*T+14,7,4,0,0,7); g.fill(); }
      else if(t==='B'){ g.fillStyle='rgba(0,0,0,0.14)'; g.fillRect(x*T,y*T,T,T); }
      else if(t==='#'){ g.fillStyle='rgba(0,0,0,0.22)'; g.fillRect(x*T,y*T,T,T); }
      var h=Math.sin(x*127.1+y*311.7+map.seed)*43758.545; h=h-Math.floor(h);
      if(t==='.'&&h>0.86){ g.fillStyle='rgba(255,255,255,0.35)'; g.beginPath(); g.arc(x*T+8+h*8,y*T+10+h*6,2.5,0,7); g.fill(); }
      if(t==='.'&&h<0.07){ g.fillStyle='rgba(0,0,0,0.20)'; g.beginPath(); g.ellipse(x*T+12,y*T+18,6,2.5,0,0,7); g.fill(); }
    }
    var tex=new THREE.CanvasTexture(cv); tex.anisotropy=4;
    return tex;
  }
  function buildEnvironment(state){
    var map=C.mapById(state.mapId), cols=map.colors;
    var grp=new THREE.Group();
    var ground=new THREE.Mesh(new THREE.PlaneGeometry(C.WORLD_W,C.WORLD_H), new THREE.MeshStandardMaterial({ map:groundTexture(map), roughness:0.95 }));
    ground.rotation.x=-Math.PI/2; ground.position.set(C.WORLD_W/2,0,C.WORLD_H/2); ground.receiveShadow=true; grp.add(ground);
    var walls=[]; var bushes=[];
    for(var y=0;y<C.ROWS;y++) for(var x=0;x<C.COLS;x++){
      var t=map.grid[y][x];
      if(t==='#') walls.push([x,y]); else if(t==='B') bushes.push([x,y]);
    }
    var wallGeo=new THREE.BoxGeometry(C.TILE-2,36,C.TILE-2);
    var wallInst=new THREE.InstancedMesh(wallGeo,std(cols.wall,0.9),walls.length);
    var topInst=new THREE.InstancedMesh(new THREE.BoxGeometry(C.TILE-2,8,C.TILE-2),std(cols.wallTop,0.85),walls.length);
    var mtx=new THREE.Matrix4();
    walls.forEach(function(w,i){
      mtx.makeTranslation(w[0]*C.TILE+C.TILE/2,18,w[1]*C.TILE+C.TILE/2); wallInst.setMatrixAt(i,mtx);
      mtx.makeTranslation(w[0]*C.TILE+C.TILE/2,39,w[1]*C.TILE+C.TILE/2); topInst.setMatrixAt(i,mtx);
    });
    wallInst.castShadow=wallInst.receiveShadow=true; topInst.castShadow=true;
    grp.add(wallInst); grp.add(topInst);
    var bushInst=new THREE.InstancedMesh(new THREE.SphereGeometry(17,12,9),std(cols.bush,0.95),bushes.length*3);
    var idx=0; var q=new THREE.Quaternion(); var sc=new THREE.Vector3(), pv=new THREE.Vector3();
    bushes.forEach(function(b){
      [[-12,10,12],[10,14,8],[0,8,-11]].forEach(function(o,j){
        var s=0.85+((b[0]*7+b[1]*13+j*5)%10)/22;
        pv.set(b[0]*C.TILE+C.TILE/2+o[0],o[1]+4,b[1]*C.TILE+C.TILE/2+o[2]); sc.set(s,s*0.85,s);
        mtx.compose(pv,q,sc); bushInst.setMatrixAt(idx++,mtx);
      });
    });
    bushInst.castShadow=true; bushInst.receiveShadow=true; grp.add(bushInst);
    for(var y2=0;y2<C.ROWS;y2++) for(var x2=0;x2<C.COLS;x2++){
      var tt=map.grid[y2][x2];
      if(tt==='~'){ var w=box(C.TILE-6,4,C.TILE-6,new THREE.MeshStandardMaterial({color:cols.water,roughness:0.25,transparent:true,opacity:0.9,emissive:cols.water,emissiveIntensity:0.12}),x2*C.TILE+24,2,y2*C.TILE+24); w.castShadow=false; grp.add(w); }
      else if(tt==='^'){ var l=box(C.TILE-6,5,C.TILE-6,new THREE.MeshStandardMaterial({color:'#ff6b00',roughness:0.4,emissive:'#ff5500',emissiveIntensity:0.55}),x2*C.TILE+24,2,y2*C.TILE+24); l.castShadow=false; l.userData.lava=true; grp.add(l); }
    }
    var rnd=C.mulberry(map.seed*7+3);
    for(var di=0;di<14;di++){
      var dx=60+rnd()*(C.WORLD_W-120), dy=60+rnd()*(C.WORLD_H-120);
      if(C.tileAt(map.grid,dx,dy)!=='.') continue;
      var dg=new THREE.Group(); dg.position.set(dx,0,dy);
      if(map.decor==='tree'){ dg.add(cyl(3,5,26,std('#7a5230',0.9),0,13,0)); dg.add(sph(17,std(cols.bush,0.95),0,38,0)); dg.add(sph(12,std(cols.bushHi,0.95),10,30,6)); }
      else if(map.decor==='cactus'){ var cm=std('#2d6a4f',0.8); dg.add(cyl(5,6,30,cm,0,15,0)); dg.add(cyl(3,3,12,cm,-10,18,0)); dg.add(cyl(3,3,10,cm,10,22,0)); }
      else if(map.decor==='crystal'){ var crm=new THREE.MeshStandardMaterial({color:cols.decor,roughness:0.2,emissive:cols.decor,emissiveIntensity:0.35,transparent:true,opacity:0.92}); var cc=mesh(new THREE.ConeGeometry(10,34,5),crm,0,17,0); cc.rotation.z=0.2; dg.add(cc); var cc2=mesh(new THREE.ConeGeometry(7,22,5),crm,12,11,5); dg.add(cc2); }
      else if(map.decor==='lamp'){ dg.add(cyl(2,2,30,std('#22223b',0.6),0,15,0)); var bulb=sph(6,new THREE.MeshStandardMaterial({color:'#ffd166',emissive:'#ffb703',emissiveIntensity:1.2}),0,32,0); bulb.castShadow=false; dg.add(bulb); }
      else if(map.decor==='forge'){ dg.add(box(16,12,16,std('#5b4636',0.9),0,6,0)); dg.add(sph(4,new THREE.MeshStandardMaterial({color:'#ff8500',emissive:'#ff5500',emissiveIntensity:1}),0,14,0)); }
      else { dg.add(sph(13,std(cols.bush,0.95),0,16,0)); }
      grp.add(dg);
    }
    R3.safeGroups=[];
    (state.safes||[]).forEach(function(s){
      var sg=new THREE.Group(); sg.position.set(s.x,0,s.y);
      var gold=std('#d9a514',0.35); gold.metalness=0.55;
      sg.add(box(96,72,96,gold,0,36,0));
      sg.add(box(104,16,104,std(cols.wallTop,0.5),0,76,0));
      var wheel=mesh(new THREE.TorusGeometry(20,5,10,24),std('#8a6d1d',0.4),0,38,50); sg.add(wheel);
      sg.add(cyl(7,7,12,std('#5c470e',0.4),0,38,52));
      var handle=box(30,6,6,std('#5c470e',0.4),0,38,54); sg.add(handle);
      var trimCol=s.team===0?'#3a86ff':'#ff006e';
      var trim=box(100,10,100,MAT(trimCol,0.5),0,8,0); sg.add(trim);
      sg.userData.safe=s; R3.safeGroups.push(sg); grp.add(sg);
    });
    if(state.mode==='gems'){
      var mine=new THREE.Group(); mine.position.set(C.WORLD_W/2,0,C.WORLD_H/2);
      mine.add(box(84,44,84,std('#6d597a',0.85),0,22,0));
      var crys=mesh(new THREE.OctahedronGeometry(20),new THREE.MeshStandardMaterial({color:'#4cc9f0',roughness:0.15,emissive:'#4cc9f0',emissiveIntensity:0.8,transparent:true,opacity:0.95}),0,66,0);
      crys.userData.crystal=true; mine.add(crys); grp.add(mine); R3.mineCrystal=crys;
    }
    return { grp:grp, map:map };
  }

  var SKIN_TONES={blaze:0xffb07a,frost:0xffe3cf,shadow:0xe8b08a,rocket:0x9c6644,thunder:0xffd9a8,bruno:0xf2a65a,nova:0xf7c8a0,viper:0xa96f45,boulder:0xa89a8c,pixie:0xffe0d1,hawk:0xe8a06a,turbo:0xffd2a8,ivy:0xffd9b0,pingo:0xffe9d6,rex:0xb5d97a};
  function nameSprite(p){
    var cv=document.createElement('canvas'); cv.width=256; cv.height=64;
    var tex=new THREE.CanvasTexture(cv);
    var sp=new THREE.Sprite(new THREE.SpriteMaterial({map:tex,transparent:true,depthTest:false}));
    sp.scale.set(118,29,1); sp.position.y=150; sp.renderOrder=10;
    sp.userData={cv:cv,tex:tex,sig:''};
    return sp;
  }
  function drawName(sp,p,state){
    var sig=p.id+'|'+p.name+'|'+Math.ceil(p.hp)+'|'+p.maxHp+'|'+(p.gems||0)+'|'+(p.cubes||0)+'|'+p.alive;
    if(sp.userData.sig===sig) return; sp.userData.sig=sig;
    var g=sp.userData.cv.getContext('2d'); g.clearRect(0,0,256,64);
    g.font='bold 25px Arial'; g.textAlign='center';
    g.lineWidth=6; g.strokeStyle='rgba(0,0,0,0.65)'; g.strokeText(p.name,128,26);
    g.fillStyle='#ffffff'; g.fillText(p.name,128,26);
    var frac=Math.max(0,p.hp/p.maxHp);
    g.fillStyle='rgba(0,0,0,0.6)'; g.beginPath(); g.rect(48,36,160,15); g.fill();
    g.fillStyle=!p.alive?'#666':(frac>0.45?'#52d273':(frac>0.22?'#ffb703':'#ef476f'));
    if(frac>0){ g.beginPath(); g.rect(50,38,156*frac,11); g.fill(); }
    if(p.gems>0&&state.mode==='gems'){ g.font='bold 20px Arial'; g.fillStyle='#4cc9f0'; g.fillText('◆×'+p.gems,128,62); }
    if(p.cubes>0&&state.mode==='showdown'){ g.font='bold 19px Arial'; g.fillStyle='#ffd23f'; g.fillText('⬢×'+p.cubes,128,62); }
    sp.userData.tex.needsUpdate=true;
  }
  function buildWeapon(bid,cols){
    var g=new THREE.Group(); var main=cols.main, dark=cols.dark, acc=cols.acc;
    function barrel(len,r,col){ var m=cyl(r,r,len,std(col,0.4),0,0,len/2); m.rotation.x=Math.PI/2; return m; }
    switch(bid){
      case 'blaze': g.add(box(14,12,34,std('#8a5a2b',0.8),0,0,4)); g.add(barrel(46,5,'#2b2440')); g.add(box(10,10,10,std(acc,0.5),0,1,44)); break;
      case 'frost': g.add(box(12,14,26,std('#dbeafe',0.5),0,0,2)); [[0,2,10],[-7,-3,4],[7,-3,4]].forEach(function(o){ var c=mesh(new THREE.ConeGeometry(6,26,5),new THREE.MeshStandardMaterial({color:'#9be8ff',emissive:'#4cc9f0',emissiveIntensity:0.7,roughness:0.2}),o[0],o[1],26+o[2]); c.rotation.x=Math.PI/2.4; g.add(c); }); break;
      case 'shadow': { var holder=box(8,8,16,std('#3a2d5e',0.6),0,0,6); g.add(holder);
        var bl=mesh(new THREE.ConeGeometry(6,42,4),std('#e6edf7',0.25),0,0,32); bl.rotation.x=Math.PI/2; bl.scale.y=1; bl.scale.x=0.45; g.add(bl); break; }
      case 'rocket': { var tube=cyl(13,13,58,std('#c0392b',0.45),0,0,10); tube.rotation.x=Math.PI/2; g.add(tube);
        var nose=mesh(new THREE.ConeGeometry(11,24,12),std('#ff4757',0.4),0,0,48); nose.rotation.x=Math.PI/2; g.add(nose);
        g.add(box(8,16,10,std('#ffd166',0.4),0,14,2)); break; }
      case 'thunder': g.add(box(13,13,36,std('#f7b731',0.45),0,0,6)); g.add(barrel(30,3.5,'#ffe45e')); g.add(box(5,22,5,std('#ffe45e',0.3),0,0,40)); break;
      case 'bruno': g.add(sph(17,std('#c9853f',0.8),0,0,16)); g.add(box(14,14,12,std('#243b8f',0.7),0,0,-2)); break;
      case 'nova': { var st=cyl(3,3,52,std('#4a3566',0.6),0,0,12); st.rotation.x=Math.PI/2; g.add(st);
        g.add(sph(11,new THREE.MeshStandardMaterial({color:acc,emissive:acc,emissiveIntensity:0.9,roughness:0.2}),0,6,40)); break; }
      case 'viper': g.add(box(9,9,34,std('#5b3a1e',0.8),0,0,8)); var bow=mesh(new THREE.TorusGeometry(22,3,8,16,Math.PI),std('#3d6b35',0.7),0,0,28); bow.rotation.set(0,0,-Math.PI/2); bow.rotation.y=Math.PI/2; g.add(bow); g.add(sph(5,std('#7bf1a8',0.3),0,0,20)); break;
      case 'boulder': { var hd=cyl(4,4,40,std('#7f5539',0.8),0,0,12); hd.rotation.x=Math.PI/2; g.add(hd);
        var rock=mesh(new THREE.DodecahedronGeometry(17),std('#9a8a7a',0.95),0,4,38); g.add(rock); break; }
      case 'pixie': { var wd=cyl(2.5,2.5,42,std('#c9184a',0.6),0,0,14); wd.rotation.x=Math.PI/2; g.add(wd);
        var star=mesh(new THREE.OctahedronGeometry(12),new THREE.MeshStandardMaterial({color:'#ffd60a',emissive:'#ffb703',emissiveIntensity:0.9,roughness:0.25}),0,4,38); star.scale.set(1,1.3,0.4); g.add(star); break; }
      case 'hawk': g.add(box(11,12,30,std('#6b4a2a',0.8),0,-2,0)); g.add(barrel(64,3,'#3d405b')); var sc=cyl(4,4,18,std('#22223b',0.4),0,9,16); sc.rotation.x=Math.PI/2; g.add(sc); break;
      case 'turbo': [-0.5,0,0.5].forEach(function(a){ var bl=mesh(new THREE.ConeGeometry(6,40,4),std('#d9f4ff',0.3),Math.sin(a)*22,Math.cos(a)*6-2,24); bl.rotation.x=Math.PI/2; bl.rotation.z=-a; bl.scale.x=0.4; g.add(bl); }); g.add(sph(6,std('#ff006e',0.5),0,0,10)); break;
      case 'ivy': { var st2=cyl(3,3,44,std('#5b3a1e',0.8),0,0,14); st2.rotation.x=Math.PI/2; g.add(st2);
        g.add(sph(11,new THREE.MeshStandardMaterial({color:'#ffb703',emissive:'#ff9f1c',emissiveIntensity:0.5,roughness:0.4}),0,3,38));
        for(var fi3=0;fi3<5;fi3++){ var pa=fi3/5*Math.PI*2; var pet=mesh(new THREE.SphereGeometry(6,10,8),std('#ff8fab',0.6),Math.cos(pa)*12,3+Math.sin(pa)*10,38); pet.scale.set(1,0.7,0.4); g.add(pet); } break; }
      case 'pingo': { var tube2=cyl(9,9,40,std('#35507a',0.6),0,0,10); tube2.rotation.x=Math.PI/2; g.add(tube2);
        g.add(sph(10,std('#eafcff',0.35),0,0,32)); g.add(sph(6,std('#ffffff',0.3),0,0,38)); break; }
      case 'rex': g.add(sph(16,std('#d9ed92',0.8),0,0,18)); g.add(box(10,10,14,std('#4d7c0f',0.8),0,0,-2));
        [-14,0,14].forEach(function(o){ var th=mesh(new THREE.ConeGeometry(3.5,10,4),std('#ffffff',0.4),o,-4,30); th.rotation.x=Math.PI; g.add(th); }); break;
      default: g.add(barrel(36,4,'#2b2440'));
    }
    return g;
  }
  function buildCharacter(p,state){
    var b=C.brawlerById(p.brawler);
    var cols={ main:(p.skin&&p.skin.primary)||b.color, dark:(p.skin&&p.skin.dark)||b.dark, acc:(p.skin&&p.skin.accent)||b.accent };
    var skinCol=SKIN_TONES[b.id]||0xffb07a;
    var g=new THREE.Group();
    var mats=[];
    function M(col,rough){ var m=std(col,rough===undefined?0.8:rough); mats.push(m); return m; }
    var mainM=M(cols.main,0.7), darkM=M(cols.dark,0.8), accM=M(cols.acc,0.5);
    var skinM=M(skinCol,0.65), shoeM=M('#26264d',0.7);
    var scaleF=(p.radius||22)/22;
    function leg(side){
      var piv=new THREE.Group(); piv.position.set(side*13,42,0);
      var l=cyl(6.5,5.5,36,darkM,0,-18,0); piv.add(l);
      var boot=box(13,8,22,shoeM,0,-38,5); piv.add(boot);
      var sole=box(13,3,22,accM,0,-42,5); piv.add(sole);
      g.add(piv); return piv;
    }
    var legL=leg(-1), legR=leg(1);
    var torso;
    var torsoMat=(b.id==='bruno')?skinM:mainM;
    if(b.id==='boulder'){ torso=mesh(new THREE.DodecahedronGeometry(30),M('#9a8a7a',0.95),0,66,0); torso.scale.set(1.05,1.15,0.9); }
    else { torso=cyl(21,28,52,torsoMat,0,66,0,18); }
    torso.castShadow=true; g.add(torso);
    var belly=sph(23,b.id==='boulder'?M('#8a7a68',0.95):torsoMat,0,58,4); belly.scale.set(1,0.95,0.9); if(b.id!=='boulder')g.add(belly);
    if(b.id==='bruno'){
      var belt=mesh(new THREE.TorusGeometry(25,4.5,10,22),M('#ffd60a',0.35),0,47,0); belt.rotation.x=Math.PI/2; belt.scale.z=0.9; g.add(belt);
      var star=mesh(new THREE.OctahedronGeometry(7),M('#e63946',0.4),0,46,27); star.scale.set(1,1,0.4); g.add(star);
      var strap1=box(10,34,5,M('#2456c8',0.7),-15,84,16); strap1.rotation.z=0.25; g.add(strap1);
      var strap2=box(10,34,5,M('#2456c8',0.7),15,84,16); strap2.rotation.z=-0.25; g.add(strap2);
    } else {
      var belt2=box(46,11,40,M('#33241f',0.7),0,44,0); g.add(belt2);
      g.add(box(13,9,4,M('#ffd60a',0.35),0,44,21));
      if(b.id==='pixie'){ var heart=sph(7,M('#ffffff',0.4),0,70,24); heart.scale.set(1,0.9,0.35); g.add(heart); }
      else if(b.id==='viper'){ for(var vi=0;vi<3;vi++) g.add(sph(4,M('#7bf1a8',0.3),-12+vi*12,58+vi*6,24)); }
      else if(b.id==='hawk'){ var scarf=mesh(new THREE.ConeGeometry(12,26,4),accM,6,72,18); scarf.rotation.x=Math.PI; g.add(scarf); }
      else if(b.id==='shadow'){ var sash=box(9,44,5,accM,0,68,24); sash.rotation.z=0.7; g.add(sash); }
      else if(b.id==='turbo'){ g.add(box(9,44,5,M('#ffffff',0.5),0,68,23)); }
      else { g.add(sph(6,accM,0,72,24)); }
    }
    if(b.id==='pixie'){
      [-1,1].forEach(function(s){
        var w=new THREE.Group(); w.position.set(s*16,82,-14);
        var wm=new THREE.MeshStandardMaterial({color:'#ffffff',transparent:true,opacity:0.88,roughness:0.4,side:THREE.DoubleSide});
        var wing=mesh(new THREE.SphereGeometry(26,14,10),wm,s*20,4,-6); wing.scale.set(1.15,0.62,0.16); wing.rotation.z=s*0.5; wing.castShadow=false; w.add(wing);
        var wing2=mesh(new THREE.SphereGeometry(19,14,10),wm,s*15,-12,-8); wing2.scale.set(1.0,0.55,0.16); wing2.rotation.z=s*0.9; wing2.castShadow=false; w.add(wing2);
        g.add(w);
      });
    }
    if(b.id==='rocket'){
      [-1,1].forEach(function(s){ var tank=cyl(7,7,40,M('#8d99ae',0.4),s*17,72,-24); g.add(tank);
        var noz=mesh(new THREE.ConeGeometry(6,12,10),M('#ff8500',0.5),s*17,48,-24); noz.rotation.x=Math.PI; g.add(noz); });
    }
    if(b.id==='shadow'){ var cape=box(46,64,6,M('#23273a',0.9),0,62,-20); cape.rotation.x=0.12; g.add(cape); }
    function arm(side,big){
      var piv=new THREE.Group(); piv.position.set(side*(big?34:27),86,4);
      var a=cyl(big?10:7,big?9:6,38,big?skinM:mainM,0,-17,0); piv.add(a);
      var hand=sph(big?11:7,skinM,0,-38,0); piv.add(hand);
      g.add(piv); return piv;
    }
    var big=b.id==='bruno';
    var armL=arm(-1,big), armR=arm(1,big);
    if(big){ [-1,1].forEach(function(s){ var wb=mesh(new THREE.TorusGeometry(10,4,8,16),M('#2456c8',0.6),s*36,68,4); wb.rotation.x=Math.PI/2; g.add(wb); }); }
    var head=new THREE.Group(); head.position.set(0,104,2); g.add(head);
    var headMesh;
    if(b.id==='boulder'){ headMesh=mesh(new THREE.DodecahedronGeometry(25),M('#a89a8c',0.95),0,0,0); headMesh.scale.set(1,0.95,0.95); }
    else headMesh=sph(24,skinM,0,0,0);
    head.add(headMesh);
    var eyeY=2;
    [-1,1].forEach(function(s){
      var w=sph(5.2,M('#ffffff',0.25),s*9,eyeY,21); w.scale.set(1,1.15,0.45); head.add(w);
      var pupilCol=b.id==='shadow'?'#c084fc':(b.id==='boulder'?'#ffb703':'#241a35');
      head.add(sph(2.6,M(pupilCol,0.3),s*9,eyeY,24.5));
      var brow=box(11,2.6,2,M('#3a2418',0.8),s*9,eyeY+9,22);
      var angry=(big||b.id==='shadow'||b.id==='hawk'||b.id==='boulder');
      brow.rotation.z=s*(angry?-0.38:0.12); head.add(brow);
    });
    if(big){ var grin=box(16,7,3,M('#ffffff',0.4),0,-11,22); head.add(grin); }
    else if(b.id==='boulder'){ var cm=box(13,2.5,2,M('#5e5040',0.9),0,-10,23); cm.rotation.z=0.12; head.add(cm); }
    else { var mouth=mesh(new THREE.TorusGeometry(7,1.8,8,14,Math.PI),M('#7a2d2d',0.6),0,-7,22.5); mouth.rotation.z=Math.PI; head.add(mouth); }
    if(b.id==='pixie'||b.id==='frost'||b.id==='nova'||b.id==='thunder'){
      [-1,1].forEach(function(s){ var ch=sph(4.5,new THREE.MeshStandardMaterial({color:'#ff8fab',transparent:true,opacity:0.55,roughness:0.8}),s*16,-6,17); ch.scale.set(1,0.7,0.4); ch.castShadow=false; head.add(ch); });
    }
    var hairY=16;
    switch(b.id){
      case 'blaze': [[-13,0],[-5,5],[4,6],[13,-1]].forEach(function(o,i){ var f=mesh(new THREE.ConeGeometry(8,26-(i%2)*5,7),M(i%2?'#ffd23f':'#ff6b35',0.6),o[0],hairY+9+o[1],-2); f.rotation.z=(i-1.5)*0.22; head.add(f); }); break;
      case 'frost': [-1,1].forEach(function(s){ var side=box(9,38,9,M('#eafcff',0.7),s*23,-8,-2); head.add(side); });
        var ftop=sph(24,M('#eafcff',0.7),0,7,-5); ftop.scale.set(1.02,0.62,1.02); head.add(ftop);
        [[-12],[0],[12]].forEach(function(o){ var cr=mesh(new THREE.ConeGeometry(5,17,5),M('#7fd1f0',0.25),o[0],28,4); cr.rotation.x=-0.25; head.add(cr); }); break;
      case 'shadow': { var hood=mesh(new THREE.ConeGeometry(31,44,18,1,true),M('#2e3350',0.9),0,10,-4); hood.material.side=THREE.DoubleSide; head.add(hood);
        var tip=mesh(new THREE.ConeGeometry(8,20,8),M('#2e3350',0.9),-14,30,-4); tip.rotation.z=0.7; head.add(tip); break; }
      case 'rocket': [[-13],[-4],[6],[15]].forEach(function(o,i){ var sp=mesh(new THREE.ConeGeometry(6,20,6),M('#d62828',0.65),o[0],hairY+8,-2); sp.rotation.z=(i-1.5)*0.25; head.add(sp); });
        [-1,1].forEach(function(s){ var gg=mesh(new THREE.TorusGeometry(7,2.4,8,16),M('#2b2440',0.4),s*9,13,20); head.add(gg); }); break;
      case 'thunder': [[-16],[-8],[0],[8],[16]].forEach(function(o,i){ var sp=mesh(new THREE.ConeGeometry(6,22,6),M('#ffd60a',0.6),o[0],hairY+8,-2); sp.rotation.z=(i-2)*0.18; head.add(sp); }); break;
      case 'ivy': [[-16,10],[-6,22],[6,24],[16,12]].forEach(function(o){ var lf=mesh(new THREE.ConeGeometry(6,20,5),M('#40916c',0.75),o[0],18+o[1]*0.3,-2); lf.rotation.z=o[0]*0.03; lf.rotation.x=-0.3; head.add(lf); });
        head.add(sph(6,M('#ffb703',0.4),14,24,8)); break;
      case 'pingo': { var pcap=mesh(new THREE.SphereGeometry(24.6,22,14,0,Math.PI*2,0,Math.PI*0.55),M('#22304a',0.85),0,1,0); head.add(pcap);
        var pface=sph(15,M('#ffffff',0.6),0,-3,14); pface.scale.set(1.05,0.9,0.7); head.add(pface);
        var beak=mesh(new THREE.ConeGeometry(5,13,6),M('#ff9f1c',0.5),0,-8,26); beak.rotation.x=Math.PI/2; head.add(beak); break; }
      case 'rex': [[-16],[-5],[6],[17]].forEach(function(o,i){ var rsp=mesh(new THREE.ConeGeometry(6,18,5),M('#ffd60a',0.6),o[0],24,-3); rsp.rotation.z=(i-1.5)*0.18; head.add(rsp); });
        var snout=sph(13,M('#a7c957',0.8),0,-8,15); snout.scale.set(1.15,0.75,0.9); head.add(snout);
        [-10,0,10].forEach(function(o){ var th2=mesh(new THREE.ConeGeometry(2.6,8,4),M('#ffffff',0.4),o,-13,24); th2.rotation.x=Math.PI; head.add(th2); }); break;
      case 'bruno': { var mask=mesh(new THREE.SphereGeometry(24.6,22,14,0,Math.PI*2,0,Math.PI*0.62),M('#2456c8',0.6),0,0,0); head.add(mask);
        var band=mesh(new THREE.TorusGeometry(23,3.4,8,24),M('#e63946',0.6),0,-4,0); band.rotation.x=Math.PI/2-0.35; head.add(band);
        head.add(sph(4,M('#ffd60a',0.4),0,19,19));
        var knot=sph(6,M('#e63946',0.6),0,27,-4); head.add(knot); break; }
      case 'nova': [-1,1].forEach(function(s){ head.add(box(10,32,10,M('#7b2cbf',0.75),s*22,-6,-2)); });
        var hat=new THREE.Group(); hat.position.set(10,26,0); hat.rotation.z=-0.3;
        hat.add(mesh(new THREE.ConeGeometry(13,30,14),M('#3c096c',0.75),0,10,0));
        hat.add(cyl(21,21,3,M('#c77dff',0.6),0,-3,0)); head.add(hat);
        var orb=sph(7,new THREE.MeshStandardMaterial({color:b.accent,emissive:b.accent,emissiveIntensity:1,roughness:0.2}),-30,16,8); orb.userData.floatOrb=true; head.add(orb); break;
      case 'viper': { var hood2=mesh(new THREE.SphereGeometry(27,20,14,0,Math.PI*2,0,Math.PI*0.72),M('#2d6a4f',0.8),0,2,-4); head.add(hood2);
        var snakeBody=mesh(new THREE.TorusGeometry(9,3.4,8,14,Math.PI*1.3),M('#06d6a0',0.6),12,24,-2); snakeBody.rotation.z=0.6; head.add(snakeBody);
        head.add(sph(5,M('#06d6a0',0.6),20,30,0));
        var tongue=box(2,2,8,M('#ef476f',0.5),22,29,7); head.add(tongue); break; }
      case 'boulder': [[-14],[-4],[8],[16]].forEach(function(o,i){ var rk=mesh(new THREE.DodecahedronGeometry(8),M('#8a7a68',0.95),o[0],20,-2); rk.rotation.set(i,i*2,0); head.add(rk); });
        head.add(sph(5,M('#5a8a4a',0.9),10,17,14)); break;
      case 'pixie': [-1,1].forEach(function(s){ head.add(sph(10,M('#ff8fab',0.7),s*18,17,-2)); head.add(sph(4,M('#ffd60a',0.4),s*18,19,7)); });
        var ptop=sph(23,M('#ff8fab',0.7),0,9,-6); ptop.scale.set(1.02,0.55,1.02); head.add(ptop); break;
      case 'hawk': { var cap=mesh(new THREE.SphereGeometry(24.6,22,14,0,Math.PI*2,0,Math.PI*0.52),M('#e76f51',0.7),0,1,0); head.add(cap);
        [[-12],[-4],[5],[13]].forEach(function(o,i){ var fe=mesh(new THREE.ConeGeometry(4,20,5),M('#f4a261',0.7),o[0],26,-4); fe.rotation.z=(i-1.5)*0.2; fe.rotation.x=-0.35; head.add(fe); });
        var brim=box(22,3,12,M('#bc6c25',0.7),0,9,26); head.add(brim); break; }
      case 'turbo': { var fin=box(4,20,26,M(cols.acc,0.55),0,27,-2); fin.rotation.x=-0.18; head.add(fin);
        var fin2=box(4,13,18,M('#00bbf9',0.55),0,23,-13); fin2.rotation.x=-0.5; head.add(fin2); break; }
    }
    var weapon=buildWeapon(b.id,cols);
    weapon.position.set(30,58,26); g.add(weapon);
    var ringCol=state.mode==='showdown'?0xc084fc:(p.team===0?0x3a86ff:0xff006e);
    var ring=mesh(new THREE.TorusGeometry(30,2.6,8,28),new THREE.MeshBasicMaterial({color:ringCol}),0,3,0);
    ring.rotation.x=Math.PI/2; ring.castShadow=false; g.add(ring);
    var sprite=nameSprite(p); g.add(sprite);
    var sf3=scaleF*0.92; g.scale.set(sf3,sf3,sf3);
    var rec={g:g,head:head,legL:legL,legR:legR,armL:armL,armR:armR,weapon:weapon,sprite:sprite,mats:mats,brawler:b.id,ring:ring};
    return rec;
  }
  function charSignature(state){
    var s=state.mapId+'|'+state.mode+'|';
    (state.players||[]).forEach(function(p){ s+=p.id+':'+p.brawler+':'+((p.skin&&p.skin.primary)||'')+','; });
    return s;
  }
  function rebuild(state){
    if(R3.envGroup){ R3.scene.remove(R3.envGroup); }
    Object.keys(R3.chars).forEach(function(k){ R3.scene.remove(R3.chars[k].g); });
    R3.chars={}; R3.gemMeshes={};
    var built=buildEnvironment(state);
    R3.envGroup=built.grp; R3.scene.add(built.grp);
    (state.players||[]).forEach(function(p){
      var rec=buildCharacter(p,state); rec.pid=p.id;
      R3.chars[p.id]=rec; R3.scene.add(rec.g);
    });
    R3.charSig=charSignature(state);
    R3.envKey=state.mapId+'|'+state.mode;
  }

  function ensurePools(){
    if(R3.projPool.length) return;
    R3.projGeo=new THREE.SphereGeometry(7,12,10);
    R3.particleGeo=new THREE.SphereGeometry(3.2,7,6);
    for(var i=0;i<70;i++){ var m=new THREE.Mesh(R3.projGeo,new THREE.MeshBasicMaterial({color:0xffffff})); m.visible=false; R3.scene.add(m); R3.projPool.push(m); }
    for(var j=0;j<220;j++){ var pm=new THREE.Mesh(R3.particleGeo,new THREE.MeshBasicMaterial({color:0xffffff,transparent:true})); pm.visible=false; pm.userData={vel:new THREE.Vector3(),life:0,max:1}; R3.scene.add(pm); R3.particlePool.push(pm); }
    for(var k=0;k<16;k++){ var fm=new THREE.Mesh(new THREE.CylinderGeometry(3,3,1,8),new THREE.MeshBasicMaterial({color:0xffe45e,transparent:true})); fm.visible=false; fm.userData={life:0,max:0.35}; R3.scene.add(fm); R3.fxPool.push(fm); }
  }
  var _up=new THREE.Vector3(0,1,0), _dir=new THREE.Vector3(), _mid=new THREE.Vector3();
  function beamFX(x1,y1,z1,x2,y2,z2,col,radius,life){
    var mesh=null;
    for(var i=0;i<R3.fxPool.length;i++){ if(!R3.fxPool[i].visible){ mesh=R3.fxPool[i]; break; } }
    if(!mesh) return;
    _dir.set(x2-x1,y2-y1,z2-z1); var len=_dir.length()||1; _dir.normalize();
    mesh.position.set((x1+x2)/2,(y1+y2)/2,(z1+z2)/2);
    mesh.scale.set(radius,len,radius);
    mesh.quaternion.setFromUnitVectors(_up,_dir);
    mesh.material.color.set(col); mesh.material.opacity=1;
    mesh.userData.life=life||0.35; mesh.userData.max=life||0.35; mesh.visible=true;
  }
  function burst(x,y,z,col,n,speed,life,size){
    var spawned=0;
    for(var i=0;i<R3.particlePool.length&&spawned<n;i++){
      var m=R3.particlePool[i]; if(m.visible) continue;
      var a=Math.random()*Math.PI*2, e=Math.random()*0.9-0.1, s=speed*(0.3+Math.random()*0.7);
      m.position.set(x,y,z);
      m.userData.vel.set(Math.cos(a)*s*Math.cos(e),Math.sin(e)*s+120,Math.sin(a)*s*Math.cos(e));
      m.material.color.set(col); m.material.opacity=1;
      var sc=(size||1)*(0.6+Math.random()); m.scale.set(sc,sc,sc);
      m.userData.life=0; m.userData.max=life*(0.6+Math.random()*0.7);
      m.visible=true; spawned++;
    }
  }
  var ringFXList=[];
  function ringFX(x,z,col,maxR,life){
    var m=new THREE.Mesh(new THREE.TorusGeometry(1,0.06,8,32),new THREE.MeshBasicMaterial({color:col,transparent:true}));
    m.rotation.x=Math.PI/2; m.position.set(x,6,z); m.userData={t:0,life:life||0.45,maxR:maxR||120};
    R3.scene.add(m); ringFXList.push(m);
  }
  function handleEvent(e,state,localId){
    if(!R3.enabled||!R3.scene) return;
    var lp=null; (state&&state.players||[]).forEach(function(p){ if(p.id===localId) lp=p; });
    function near(x,y,r){ return !lp||Math.hypot(lp.x-x,lp.y-y)<(r||900); }
    switch(e.type){
      case 'explosion': burst(e.x,26,e.y,'#ff9f2e',26,320,0.6,1.5); burst(e.x,30,e.y,'#ffd60a',12,200,0.4,1);
        ringFX(e.x,e.y,e.color||'#ff9f2e',e.radius||90,0.4);
        if(lp&&Math.hypot(lp.x-e.x,lp.y-e.y)<420){ R3.shake=Math.min(14,(420-Math.hypot(lp.x-e.x,lp.y-e.y))/26+4); } break;
      case 'hit': burst(e.x,86,e.y,e.color||'#ffffff',e.crit?10:5,210,0.35,1); break;
      case 'kill': burst(e.x,60,e.y,'#ff6b35',26,340,0.7,1.5); ringFX(e.x,e.y,'#ff006e',95,0.45); break;
      case 'shoot': if(near(e.x,e.y,700)) burst(e.x+Math.cos(e.angle||0)*44,58,e.y+Math.sin(e.angle||0)*44,'#ffe45e',3,120,0.16,0.7); break;
      case 'super': ringFX(e.x,e.y,'#ffd60a',135,0.5); burst(e.x,70,e.y,'#ffd60a',16,260,0.5,1); break;
      case 'pickup': burst(e.x,50,e.y,e.kind==='gem'?'#4cc9f0':'#ffb703',12,180,0.45,0.9); break;
      case 'heal': burst(e.x,70,e.y,'#52d273',8,120,0.5,0.9); break;
      case 'regen': burst(e.x,80,e.y,'#52d273',3,70,0.5,0.7); break;
      case 'healBurst': ringFX(e.x,e.y,'#52d273',290,0.55); break;
      case 'freezeNova': ringFX(e.x,e.y,'#9be8ff',225,0.5); burst(e.x,60,e.y,'#9be8ff',22,300,0.5,1.1); break;
      case 'slam': ringFX(e.x,e.y,'#b5e48c',165,0.45); break;
      case 'beam': beamFX(e.x1,86,e.y1,e.x2,86,e.y2,e.color||'#ffd6a5',5,0.35); break;
      case 'lightning': beamFX(e.x1,340,e.y1,e.x,40,e.y,'#ffe45e',4,0.3); burst(e.x,46,e.y,'#ffe45e',14,240,0.4,1); break;
      case 'safeHit': burst(e.x,50,e.y,'#ffd166',6,200,0.3,0.9); break;
      case 'safeDestroyed': burst(e.x,60,e.y,'#ffd166',42,420,0.9,1.6); ringFX(e.x,e.y,'#ffd60a',220,0.7); break;
      case 'respawn': ringFX(e.x,e.y,'#52d273',75,0.45); break;
      case 'gemSpawn': burst(e.x,60,e.y,'#4cc9f0',14,170,0.6,1); break;
    }
  }

  function init(canvas){
    if(R3.renderer) return true;
    if(typeof THREE==='undefined'){ return false; }
    try{
      R3.renderer=new THREE.WebGLRenderer({canvas:canvas,antialias:true});
    }catch(e){ return false; }
    R3.canvas=canvas;
    R3.renderer.shadowMap.enabled=true; R3.renderer.shadowMap.type=THREE.PCFSoftShadowMap;
    R3.renderer.toneMappingExposure=1.0;
    R3.scene=new THREE.Scene();
    R3.camera=new THREE.PerspectiveCamera(52,1,1,6000);
    R3.scene.add(new THREE.HemisphereLight(0xdfeaff,0x3a4a2a,0.5));
    var sun=new THREE.DirectionalLight(0xfff2d8,0.82);
    sun.castShadow=true;
    sun.shadow.mapSize.set(2048,2048);
    sun.shadow.camera.left=-520; sun.shadow.camera.right=520; sun.shadow.camera.top=520; sun.shadow.camera.bottom=-520;
    sun.shadow.camera.far=2600; sun.shadow.bias=-0.0004;
    R3.sun=sun; R3.scene.add(sun); R3.scene.add(sun.target);
    var fill=new THREE.DirectionalLight(0xbfd9ff,0.18); fill.position.set(-400,500,-300); R3.scene.add(fill);
    R3.gasMesh=new THREE.Mesh(new THREE.CylinderGeometry(1,1,170,48,1,true),new THREE.MeshBasicMaterial({color:0xb5179e,transparent:true,opacity:0.32,side:THREE.DoubleSide,depthWrite:false}));
    R3.gasMesh.position.set(C.WORLD_W/2,85,C.WORLD_H/2); R3.gasMesh.visible=false; R3.scene.add(R3.gasMesh);
    ensurePools();
    R3.enabled=true;
    return true;
  }
  function disposeGroup(){
    R3.envKey=''; R3.charSig='';
    if(R3.envGroup){ R3.scene.remove(R3.envGroup); R3.envGroup=null; }
    Object.keys(R3.chars).forEach(function(k){ R3.scene.remove(R3.chars[k].g); }); R3.chars={};
    R3.safeGroups=[]; R3.gemMeshes={};
  }
  function setQuality(q){
    R3.quality=q;
    if(!R3.renderer) return;
    if(q==='low'){ R3.renderer.shadowMap.enabled=false; R3.renderer.setPixelRatio(1); }
    else { R3.renderer.shadowMap.enabled=true; R3.renderer.setPixelRatio(Math.min(2,window.devicePixelRatio||1)); }
    R3.scene.traverse(function(o){ if(o.material) o.material.needsUpdate=true; });
  }
  function render(view){
    if(!R3.renderer||!R3.enabled) return false;
    var state=view.state; if(!state||!state.players) return false;
    var W=view.W,H=view.H;
    if(R3.canvas.width!==Math.round(W*(view.dpr||1))||R3.canvas.clientWidth!==W){
      R3.renderer.setSize(W,H,false); R3.camera.aspect=W/H; R3.camera.updateProjectionMatrix();
    }
    var sig=charSignature(state);
    if(sig!==R3.charSig){ rebuild(state); }
    R3.t=view.time||0;
    R3.scene.background=new THREE.Color(state.mode==='showdown'&&state.gas&&state.gas.active?0x3a2545:0x87b5d9);
    R3.scene.fog=new THREE.Fog(state.mode==='showdown'&&state.gas&&state.gas.active?0x5a2a6e:0x9fc3e8,1400,3400);
    var lp=null; state.players.forEach(function(p){ if(p.id===view.localId) lp=p; });
    var focus=lp?{x:lp.x,y:lp.y}:null;
    if(!lp&&state.players.length){ focus=state.players[0]; }
    if(!focus) focus={x:C.WORLD_W/2,y:C.WORLD_H/2};
    var aimX=0,aimY=0;
    if(lp){ aimX=Math.cos(lp.aimAngle||0); aimY=Math.sin(lp.aimAngle||0); }
    var camTX=focus.x+aimX*70, camTZ=focus.y+aimY*70;
    R3.camX=(R3.camX===undefined?camTX:R3.camX+(camTX-R3.camX)*0.14);
    R3.camZ=(R3.camZ===undefined?camTZ:R3.camZ+(camTZ-R3.camZ)*0.14);
    var dist=690, height=840;
    var aspectNow=W/Math.max(1,H);
    if(aspectNow<1){ var pf=1+(1-aspectNow)*0.85; dist*=pf; height*=pf; } // Hochformat: Kamera noch weiter raus
    var shX=0,shZ=0;
    if(R3.shake>0.2){ shX=(Math.random()-0.5)*R3.shake; shZ=(Math.random()-0.5)*R3.shake; R3.shake*=0.86; } else R3.shake=0;
    R3.camera.position.set(R3.camX+shX,height,R3.camZ+dist+shZ);
    R3.camera.lookAt(R3.camX,30,R3.camZ-40);
    if(R3.sun){
      R3.sun.position.set(R3.camX+420,760,R3.camZ-260);
      R3.sun.target.position.set(R3.camX,0,R3.camZ);
      R3.sun.target.updateMatrixWorld();
    }
    state.players.forEach(function(p){
      var rec=R3.chars[p.id]; if(!rec) return;
      var g=rec.g;
      g.position.set(p.x, p.moving?Math.abs(Math.sin(p.walkPhase||0))*3.2:Math.sin(R3.t*2+p.x*0.01)*0.8, p.y);
      var targetRot=Math.atan2(Math.cos(p.aimAngle||0),Math.sin(p.aimAngle||0));
      g.rotation.y=targetRot;
      var sw=p.moving?Math.sin(p.walkPhase||0)*0.65:0;
      rec.legL.rotation.x=sw; rec.legR.rotation.x=-sw;
      rec.armL.rotation.x=p.moving?-sw*0.7:Math.sin(R3.t*1.8+p.x)*0.05;
      rec.armR.rotation.x=-1.25+(p.moving?Math.sin(p.walkPhase||0)*0.06:0);
      if(rec.weapon) rec.weapon.position.y=58+Math.sin(R3.t*3+p.x*0.05)*1.2;
      var alpha=(p.invisT>0)?0.38:(p.hidden?0.55:1);
      var dead=!p.alive;
      g.visible=!dead;
      if(!dead){
        rec.mats.forEach(function(m){ m.transparent=alpha<1; m.opacity=alpha;
          if(m.emissive){ if(p.freezeT>0){ m.emissive.setHex(0x3a7bd5); m.emissiveIntensity=0.35; }
            else if(p.burnT>0){ m.emissive.setHex(0xff5500); m.emissiveIntensity=0.22; }
            else if(p.poisonT>0){ m.emissive.setHex(0x1d9e57); m.emissiveIntensity=0.22; }
            else { m.emissiveIntensity=0; } } });
        drawName(rec.sprite,p,state);
        rec.ring.material.color.setHex(state.mode==='showdown'?0xc084fc:(p.team===0?0x3a86ff:0xff006e));
        var pul=1+Math.sin(R3.t*5)*0.04; rec.ring.scale.set(pul,pul,1);
      }
      if(!dead&&p.superCharge>=100&&rec.head){ rec.head.position.y=104+Math.sin(R3.t*6)*1.5; }
    });
    var projs=state.projectiles||[];
    for(var i=0;i<R3.projPool.length;i++){
      var pm=R3.projPool[i];
      if(i<projs.length){
        var pr=projs[i];
        pm.visible=true; pm.position.set(pr.x,58,pr.y);
        var sc2=(pr.size||8)/7*(pr.big?1.35:1); pm.scale.set(sc2,sc2,sc2);
        pm.material.color.set(pr.color||'#ffffff');
      } else pm.visible=false;
    }
    var seenGems={};
    (state.gems||[]).forEach(function(gem){
      seenGems[gem.id]=1;
      var m=R3.gemMeshes[gem.id];
      if(!m||m.userData.cube!==!!gem.cube){
        if(m){ R3.scene.remove(m); }
        if(gem.cube){ m=mesh(new THREE.BoxGeometry(30,30,30),new THREE.MeshStandardMaterial({color:'#ffb703',emissive:'#ff9500',emissiveIntensity:0.5,roughness:0.35}),gem.x,30,gem.y); }
        else { m=mesh(new THREE.OctahedronGeometry(17),new THREE.MeshStandardMaterial({color:'#4cc9f0',emissive:'#2a9df4',emissiveIntensity:0.85,roughness:0.15,transparent:true,opacity:0.95}),gem.x,34,gem.y); }
        m.userData.cube=!!gem.cube; m.castShadow=false;
        R3.scene.add(m); R3.gemMeshes[gem.id]=m;
      }
      m.position.y=(gem.cube?26:32)+Math.sin(R3.t*3.4+gem.x*0.05)*4;
      m.rotation.y=R3.t*2.2+gem.x*0.01; m.rotation.x=gem.cube?0.4:0.2;
    });
    Object.keys(R3.gemMeshes).forEach(function(k){ if(!seenGems[k]){ R3.scene.remove(R3.gemMeshes[k]); delete R3.gemMeshes[k]; } });
    R3.safeGroups.forEach(function(sg){ var s=sg.userData.safe; if(s){ sg.visible=s.alive; var sc3=s.alive?1:0.6; sg.scale.set(sc3,sc3,sc3); } });
    if(R3.mineCrystal){ R3.mineCrystal.rotation.y=R3.t*1.4; R3.mineCrystal.position.y=66+Math.sin(R3.t*2.4)*4; }
    var zones=state.zones||[];
    for(var zi=0;zi<4;zi++){
      var zm=R3.zoneMeshes[zi];
      if(zi<zones.length){
        if(!zm){ zm=new THREE.Mesh(new THREE.CylinderGeometry(1,1,52,28),new THREE.MeshBasicMaterial({color:'#57d977',transparent:true,opacity:0.26,depthWrite:false})); zm.position.y=26; R3.zoneMeshes[zi]=zm; R3.scene.add(zm); }
        zm.visible=true; zm.position.x=zones[zi].x; zm.position.z=zones[zi].y; zm.scale.set(zones[zi].radius,1,zones[zi].radius);
      } else if(zm) zm.visible=false;
    }
    var pends=(state.pending||[]).filter(function(x){return x.type==='meteor';});
    for(var mi=0;mi<5;mi++){
      var mm=R3.meteorMeshes[mi];
      if(mi<pends.length){
        if(!mm){ mm=new THREE.Group();
          var ringM=new THREE.Mesh(new THREE.TorusGeometry(1,0.05,8,36),new THREE.MeshBasicMaterial({color:'#ff5a28',transparent:true,opacity:0.9})); ringM.rotation.x=Math.PI/2; ringM.userData.isRing=true; mm.add(ringM);
          var met=mesh(new THREE.SphereGeometry(16,12,10),new THREE.MeshBasicMaterial({color:'#ff8c42'}),0,0,0); met.userData.isMeteor=true; mm.add(met);
          R3.meteorMeshes[mi]=mm; R3.scene.add(mm); }
        mm.visible=true; mm.position.set(pends[mi].x,4,pends[mi].y);
        mm.children.forEach(function(ch){ if(ch.userData.isRing){ var rr3=(pends[mi].radius||90)*(1+Math.sin(R3.t*12)*0.05); ch.scale.set(rr3,rr3,1); }
          else { var fall=clamp(1-(pends[mi].t||0.5),0,1); ch.position.y=330*(1-fall)+30; } });
      } else if(mm) mm.visible=false;
    }
    if(R3.gasMesh){
      var gasOn=state.mode==='showdown'&&state.gas&&state.gas.active;
      R3.gasMesh.visible=!!gasOn;
      if(gasOn){ var gr=state.gas.radius; R3.gasMesh.scale.set(gr,1,gr); R3.gasMesh.material.opacity=0.26+Math.sin(R3.t*2)*0.06; }
    }
    var dt=0.016;
    R3.particlePool.forEach(function(m){
      if(!m.visible) return;
      m.userData.life+=dt;
      if(m.userData.life>=m.userData.max){ m.visible=false; return; }
      m.userData.vel.y-=340*dt;
      m.position.addScaledVector(m.userData.vel,dt);
      if(m.position.y<4){ m.position.y=4; m.userData.vel.y*=-0.35; }
      m.material.opacity=1-(m.userData.life/m.userData.max);
    });
    R3.fxPool.forEach(function(m){
      if(!m.visible) return;
      m.userData.life-=dt;
      if(m.userData.life<=0){ m.visible=false; return; }
      m.material.opacity=Math.max(0,m.userData.life/m.userData.max);
    });
    for(var ri=ringFXList.length-1;ri>=0;ri--){
      var rm=ringFXList[ri]; rm.userData.t+=dt;
      var kk=rm.userData.t/rm.userData.life;
      if(kk>=1){ R3.scene.remove(rm); ringFXList.splice(ri,1); continue; }
      var rad=8+rm.userData.maxR*kk; rm.scale.set(rad,rad,1); rm.material.opacity=1-kk;
    }
    R3.renderer.render(R3.scene,R3.camera);
    return true;
  }
  function clamp(v,a,b){ return v<a?a:(v>b?b:v); }

  global.BrawlRender3D={ init:init, render:render, handleEvent:handleEvent, setQuality:setQuality, dispose:disposeGroup, state:R3 };
})(window);
