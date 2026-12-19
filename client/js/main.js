/* main.js - aus der Einzeldatei extrahiert (Architektur-Trennung). */
/* ===== public/js/main.js ===== */
/* BRAWL ARENA - Client: UI, Steuerung, Online-Anbindung, Offline-Engine */
(function(){
'use strict';
var C = window.BrawlCore, D = window.BrawlData, Audio8 = window.BrawlAudio;
var $ = function(id){ return document.getElementById(id); };
var $$ = function(sel,root){ return Array.prototype.slice.call((root||document).querySelectorAll(sel)); };
function clamp(v,a,b){ return v<a?a:(v>b?b:v); }
function esc(s){ return String(s==null?'':s).replace(/[&<>"']/g,function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]; }); }
function fmt(n){ return Math.round(n).toLocaleString('de-DE'); }
function mmss(s){ s=Math.max(0,Math.ceil(s)); return Math.floor(s/60)+':'+String(s%60).padStart(2,'0'); }

/* ================= PROFIL & SPEICHER ================= */
var SAVE_KEY='brawlArenaSaveV2', MISS_KEY='brawlArenaMissionsV2', TOKEN_KEY='brawlArenaTokenV1';
function starterIds(){ return C.BRAWLERS.filter(function(b){return b.starter;}).map(function(b){return b.id;}); }
function defaultProfile(){
  return { name:'Spieler', coins:1200, gems:120, trophies:0, xp:0, level:1,
    wins:0, losses:0, draws:0, kills:0, deaths:0, matches:0, totalDamage:0,
    passXp:0, passPremium:false, passClaimedFree:[], passClaimedPremium:[],
    ownedBrawlers:starterIds(), selectedBrawler:'blaze',
    skinsOwned:[], skinSelected:{}, cardsOwned:['card_std'], cardSelected:'card_std',
    emotesOwned:['wave','thumbs','fire'], modeWins:{}, buffiesOwned:[], streak:{day:0,last:''}, accountType:'gast',
    settings:{ volume:0.7, music:true, sfx:true, quality:'high', vibrate:false, graphics:'2d', debugNet:false, mobileMode:'auto' } };
}
var profile = defaultProfile();
try { var raw=localStorage.getItem(SAVE_KEY); if(raw){ var p=JSON.parse(raw); profile=Object.assign(defaultProfile(),p); profile.settings=Object.assign(defaultProfile().settings,p.settings||{}); } } catch(e){}
var missionsSave={ date:'', progress:{}, claimed:{} };
try { var mr=localStorage.getItem(MISS_KEY); if(mr) missionsSave=JSON.parse(mr); } catch(e){}
var todayStr=new Date().toISOString().slice(0,10);
if(missionsSave.date!==todayStr){ missionsSave={date:todayStr,progress:{},claimed:{}}; }
function saveProfile(){ try{ localStorage.setItem(SAVE_KEY,JSON.stringify(profile)); }catch(e){} }
function saveMissions(){ try{ localStorage.setItem(MISS_KEY,JSON.stringify(missionsSave)); }catch(e){} }
function levelFromXp(xp){ return Math.floor(Math.max(0,xp)/500)+1; }
function selectedSkinObj(brawlerId){
  var id=(profile.skinSelected||{})[brawlerId||profile.selectedBrawler];
  if(id && profile.skinsOwned.indexOf(id)>=0){ var s=D.skinById(id); if(s) return s; }
  return null;
}
function skinForPlayer(brawlerId){ var s=selectedSkinObj(brawlerId); return s?{primary:s.primary,dark:s.dark,accent:s.accent}:null; }

/* ================= AUDIO / SETTINGS ================= */
function applySettings(){
  var st=profile.settings;
  Audio8.setVolume(st.volume); Audio8.musicOn=st.music; Audio8.sfxOn=st.sfx;
  $('set-volume').value=Math.round(st.volume*100); $('set-music').checked=st.music; $('set-sfx').checked=st.sfx;
  $('set-quality').value=st.quality; $('set-vibrate').checked=st.vibrate;
  var gs=$('set-graphics'); if(gs) gs.value=st.graphics||'2d';
  var dn=$('set-debugnet'); if(dn) dn.checked=!!st.debugNet;
  var mb=$('set-mobile'); if(mb) mb.value=st.mobileMode||'auto';
  updateGraphicsUI();
  var pv=$('pause-volume'); if(pv) pv.value=Math.round(st.volume*100);
  if(st.music && Audio8.ctx) Audio8.startMusic(); else if(!st.music) Audio8.stopMusic();
}
document.addEventListener('pointerdown',function(){ Audio8.init(); if(profile.settings.music) Audio8.startMusic(); },{passive:true});
function is3DSetting(){ return profile.settings.graphics==='3d'; }
function isMobileMode(){
  var m=profile.settings.mobileMode||'auto';
  if(m==='on') return true;
  if(m==='off') return false;
  return ('ontouchstart' in window)||window.matchMedia('(pointer:coarse)').matches;
}
function updateGraphicsUI(){
  var on=is3DSetting();
  var b2=$('gfx-mode-2d'), b3=$('gfx-mode-3d');
  if(b2) b2.classList.toggle('active',!on);
  if(b3) b3.classList.toggle('active',on);
  var hb=$('btn-gfx'); if(hb){ hb.textContent=on?'2D':'3D'; hb.title=on?'Zu 2D wechseln (V)':'Zu 3D wechseln (V)'; }
}
function setGraphics(mode,announce){
  profile.settings.graphics=(mode==='3d')?'3d':'2d';
  saveProfile(); updateGraphicsUI();
  if(window.BrawlRender3D) window.BrawlRender3D.setQuality(profile.settings.quality);
  if(announce) toast(mode==='3d'?'🕹️ <b>3D-Modus</b> aktiv!':'🔲 <b>2D-Modus</b> aktiv!');
  sfx('click');
}
function sfx(name,opt){ Audio8.init(); Audio8.sfx(name,opt); }
function vibrate(pat){ if(profile.settings.vibrate && navigator.vibrate) try{navigator.vibrate(pat||30);}catch(e){} }

/* ================= TOASTS ================= */
function toast(msg,type){
  var t=document.createElement('div'); t.className='toast'+(type?' '+type:''); t.innerHTML=msg;
  $('toasts').appendChild(t); setTimeout(function(){ t.style.opacity='0'; t.style.transition='opacity .3s'; setTimeout(function(){ t.remove(); },320); },2800);
}

/* ================= NAVIGATION ================= */
var currentScreen='menu';
function showScreen(name){
  currentScreen=name;
  $$('.screen').forEach(function(s){ s.classList.toggle('active', s.id==='screen-'+name); });
  sfx('click');
  if(name==='menu') renderMenu();
  if(name==='brawlers') renderBrawlers();
  if(name==='shop') renderShop();
  if(name==='profile') renderProfile();
  if(name==='missions') renderMissions();
  if(name==='pass') renderPass();
  if(name==='lobby') renderLobby();
  refreshPortraits(document);
  if(name!=='game' && G){ stopGameLoop(); }
  if(name==='menu' && socket && socket.connected) socket.emit('profile:get');
}
document.addEventListener('click',function(e){
  var g=e.target.closest('[data-goto]'); if(g){ showScreen(g.dataset.goto); }
});
$('btn-play').addEventListener('click',function(){ showScreen('lobby'); });
$('nav-play').addEventListener('click',function(){ showScreen('lobby'); });
$('menu-profile-chip').addEventListener('click',function(){ showScreen('profile'); });

/* ================= WÄHRUNGS-ANZEIGE ================= */
function syncCurrencies(){
  $('cur-coins').textContent=fmt(profile.coins); $('cur-gems').textContent=fmt(profile.gems); $('cur-trophies').textContent=fmt(profile.trophies);
  $$('.c-coins').forEach(function(el){ el.textContent=fmt(profile.coins); });
  $$('.c-gems').forEach(function(el){ el.textContent=fmt(profile.gems); });
  var b=C.brawlerById(profile.selectedBrawler);
  $('menu-name').textContent=profile.name; $('menu-level').textContent='Level '+profile.level+' · '+b.name;
  $('menu-avatar').textContent=(profile.name||'S').slice(0,1).toUpperCase();
  $('menu-avatar').style.background='linear-gradient(135deg,'+b.color+','+b.dark+')';
  $('menu-xp').style.width=((profile.xp%500)/500*100)+'%';
  var ple=$('pass-level-menu'); if(ple) ple.textContent=Math.min(20,Math.floor((profile.passXp||0)/C.PASS_TIER_XP)+1);
  $('menu-quick-stats').innerHTML='<div class="menu-stat">🏆 <b>'+fmt(profile.trophies)+'</b> Pokale</div><div class="menu-stat">⚔️ <b>'+profile.kills+'</b> Eliminierungen</div><div class="menu-stat">🎮 <b>'+profile.matches+'</b> Matches</div><div class="menu-stat">✅ <b>'+profile.wins+'</b> Siege</div>';
}
function orbHTML(b,skin){
  return '<canvas class="brawler-portrait" width="180" height="180" data-brawler="'+esc(b.id)+'" data-primary="'+esc((skin&&skin.primary)||'')+'" data-dark="'+esc((skin&&skin.dark)||'')+'" data-accent="'+esc((skin&&skin.accent)||'')+'"></canvas>';
}
// Blender-Porträt (PNG, transparent). Gleiche CSS-Klassen wie das Canvas-Porträt -> Größen pro Kontext bleiben.
function portraitHTML(b){
  return '<img class="brawler-portrait" src="./portraits/'+esc(b.id)+'.png" alt="'+esc(b.name)+'" loading="lazy" onerror="this.style.display=\'none\'">';
}
function refreshPortraits(scope){
  $$('canvas.brawler-portrait:not([data-drawn])', scope||document).forEach(function(cv){
    cv.dataset.drawn='1';
    var skin=cv.dataset.primary?{primary:cv.dataset.primary,dark:cv.dataset.dark,accent:cv.dataset.accent}:null;
    try{ window.BrawlRender.drawPortrait(cv.getContext('2d'),180,180,cv.dataset.brawler,skin,Math.random()*6); }catch(e){}
  });
}
function renderMenu(){
  syncCurrencies();
  var heroEl=$('menu-hero');
  if(heroEl){
    var hb=C.brawlerById(profile.selectedBrawler);
    heroEl.innerHTML='<span class="xp-chip xp1">+5 XP</span><span class="xp-chip xp2">+5 XP</span><span class="xp-chip xp3">+5 XP</span><span class="xp-chip xp4">+5 XP</span>'+portraitHTML(hb)+'<div class="hero-name">'+esc(hb.name)+'</div><div class="hero-sub">'+esc(hb.title)+' · '+esc(hb.rarity)+' · 🏆 '+fmt(profile.trophies)+'</div>';
    try{ refreshPortraits(heroEl); }catch(e){}
  }
  var row=$('hero-row'); row.innerHTML='';
  var list=[C.brawlerById(profile.selectedBrawler)].concat(C.BRAWLERS.filter(function(b){return b.id!==profile.selectedBrawler && b.starter;}).slice(0,3)).concat(C.BRAWLERS.filter(function(b){return b.id!==profile.selectedBrawler && !b.starter && profile.ownedBrawlers.indexOf(b.id)>=0;}).slice(0,1));
  list.slice(0,5).forEach(function(b){
    var d=document.createElement('div'); d.className='hero-brawler';
    d.innerHTML=portraitHTML(b)+'<span>'+esc(b.name)+'</span>';
    d.addEventListener('click',function(){ selectedDetailBrawler=b.id; showScreen('brawlers'); });
    row.appendChild(d);
  });
}

/* ================= KÄMPFER ================= */
var selectedDetailBrawler=profile.selectedBrawler;
var brawlerSearch='', brawlerSort='troph';
function rarityColor(r){ return {'Selten':'#4cc9f0','Episch':'#c77dff','Legendär':'#ffd60a'}[r]||'#fff'; }
function renderBrawlers(){
  syncCurrencies();
  var grid=$('brawler-grid'); grid.innerHTML='';
  var blist=C.BRAWLERS.slice();
  if(brawlerSearch) blist=blist.filter(function(b){ return b.name.toLowerCase().indexOf(brawlerSearch)>=0 || b.title.toLowerCase().indexOf(brawlerSearch)>=0; });
  var rarOrder={'Legendär':0,'Episch':1,'Selten':2};
  if(brawlerSort==='name') blist.sort(function(a,b){ return a.name.localeCompare(b.name); });
  else if(brawlerSort==='rarity') blist.sort(function(a,b){ return ((rarOrder[a.rarity]||9)-(rarOrder[b.rarity]||9))||a.name.localeCompare(b.name); });
  else if(brawlerSort==='owned') blist.sort(function(a,b){ return ((profile.ownedBrawlers.indexOf(b.id)>=0)?1:0)-((profile.ownedBrawlers.indexOf(a.id)>=0)?1:0); });
  var cntEl=$('brawler-count'); if(cntEl) cntEl.textContent='BRAWLER ('+profile.ownedBrawlers.length+'/'+C.BRAWLERS.length+')'+(brawlerSearch?' · Suche: „'+brawlerSearch+'“':'');
  if(!blist.length) grid.innerHTML='<p class="hint">Kein Kämpfer gefunden. Suchbegriff ändern.</p>';
  blist.forEach(function(b){
    var owned=profile.ownedBrawlers.indexOf(b.id)>=0;
    var card=document.createElement('div'); card.className='brawler-card'+(b.id===selectedDetailBrawler?' selected':'')+(owned?'':' locked');
    card.innerHTML=portraitHTML(b)+'<h4>'+esc(b.name)+'</h4><div class="rar" style="color:'+rarityColor(b.rarity)+'">'+esc(b.rarity.toUpperCase())+'</div><div class="lock">'+(owned?(profile.selectedBrawler===b.id?'✓ Aktiv':'Freigeschaltet'):(b.costGems?'💎 '+b.costGems:'🪙 '+fmt(b.costCoins)))+'</div>';
    card.addEventListener('click',function(){ selectedDetailBrawler=b.id; sfx('click'); renderBrawlers(); });
    grid.appendChild(card);
  });
  var b=C.brawlerById(selectedDetailBrawler), owned=profile.ownedBrawlers.indexOf(b.id)>=0;
  function bar(label,val,max,color){ var pct=clamp(val/max*100,3,100); return '<div class="statbar"><span>'+label+'</span><div class="bar"><div style="width:'+pct+'%;background:'+color+'"></div></div><span>'+val+'</span></div>'; }
  var detail=$('brawler-detail');
  var priceBtn = owned
    ? '<button class="btn btn-play small" id="detail-select" '+(profile.selectedBrawler===b.id?'disabled':'')+'>'+(profile.selectedBrawler===b.id?'✓ Aktiv':'Auswählen')+'</button>'
    : '<button class="btn btn-play small" id="detail-buy">'+(b.costGems?'💎 '+b.costGems+' Freischalten':'🪙 '+fmt(b.costCoins)+' Freischalten')+'</button>';
  var skinsHTML=D.SKINS.filter(function(s){return s.brawlerId===b.id;}).map(function(s){
    var has=profile.skinsOwned.indexOf(s.id)>=0, active=(profile.skinSelected[b.id]===s.id);
    return '<button class="skin-chip'+(active?' active':'')+'" data-skin="'+s.id+'"><span class="mini-orb" style="background:radial-gradient(circle at 32% 28%,#fff8,'+s.primary+' 45%,'+s.dark+')"></span>'+esc(s.name.replace(b.name+' ',''))+'<span>'+(has?(active?'✓ Aktiv':'Wählen'):(s.cur==='gems'?'💎'+s.gems:'🪙'+fmt(s.price)))+'</span></button>';
  }).join('');
  detail.innerHTML=portraitHTML(b)+'<h3>'+esc(b.name)+'</h3><div class="title">'+esc(b.title)+' · '+esc(b.rarity)+'</div><p>'+esc(b.desc)+'</p>'
    +bar('Leben',b.hp,8500,'#52d273')+bar('Tempo',b.speed,330,'#4cc9f0')+bar('Reichweite',b.range,780,'#ffd60a')+bar('Schaden',b.dmg*(b.pellets||1),1600,'#ef476f')
    +'<div class="super-box"><b>✦ Super: '+esc(b.superName)+'</b><br>'+esc(b.superDesc)+'<br><span class="hint">Lädt durch Treffer. Leertaste zum Auslösen.</span></div>'
    +'<div style="text-align:center;margin-top:14px">'+priceBtn+'</div>'
    +'<h4 style="margin-top:16px;font-size:15px">Skins</h4><div class="skin-row">'+skinsHTML+'</div>';
  var selBtn=$('detail-select'); if(selBtn) selBtn.addEventListener('click',function(){ profile.selectedBrawler=b.id; saveProfile(); syncProfileToServer(); sfx('unlock'); renderBrawlers(); renderMenu(); toast('🥷 <b>'+esc(b.name)+'</b> ist jetzt aktiv!','good'); });
  var buyBtn=$('detail-buy'); if(buyBtn) buyBtn.addEventListener('click',function(){ buyItem('brawler',b.id); });
  $$('#brawler-detail [data-skin]').forEach(function(el){ el.addEventListener('click',function(){
    var s=D.skinById(el.dataset.skin);
    if(profile.skinsOwned.indexOf(s.id)>=0){ profile.skinSelected[b.id]=s.id; saveProfile(); syncProfileToServer(); sfx('click'); renderBrawlers(); toast('Skin <b>'+esc(s.name)+'</b> angelegt!','good'); }
    else buyItem('skin',s.id);
  }); });
}

/* ================= SHOP ================= */
var shopTab='brawlers';
function priceLabel(item){
  if(item.cur==='gems') return '💎 '+(item.gems||0);
  return '🪙 '+fmt(item.price||0);
}
function canAfford(item){ return item.cur==='gems' ? profile.gems>=(item.gems||0) : profile.coins>=(item.price||0); }
function itemOwned(kind,id){
  if(kind==='pass') return !!profile.passPremium;
  if(kind==='brawler') return profile.ownedBrawlers.indexOf(id)>=0;
  if(kind==='skin') return profile.skinsOwned.indexOf(id)>=0;
  if(kind==='card') return profile.cardsOwned.indexOf(id)>=0;
  if(kind==='emote') return profile.emotesOwned.indexOf(id)>=0;
  return false;
}
function buyItem(kind,id){
  var item=findItemClient(kind,id); if(!item){ toast('Artikel nicht gefunden','error'); return; }
  if(itemOwned(kind,id)){ toast('Bereits im Besitz','error'); sfx('error'); return; }
  if(socket && socket.connected && hasServerSession){
    socket.emit('shop:buy',{kind:kind,id:id},function(res){
      if(res && res.ok){ sfx('buy'); toast('🎉 Gekauft!','good'); renderShop(); renderBrawlers(); syncCurrencies(); }
      else { sfx('error'); toast('Kauf fehlgeschlagen: '+esc((res&&res.error)||'Serverfehler'),'error'); }
    });
    return;
  }
  if(!canAfford(item)){ sfx('error'); toast('Nicht genug '+ (item.cur==='gems'?'Edelsteine 💎':'Münzen 🪙')+'! Spiele Matches oder erledige Missionen.','error'); return; }
  if(item.cur==='gems') profile.gems-=item.gems; else profile.coins-=(item.price||0);
  applyPurchaseLocal(kind,id,item);
  profile.coins=Math.max(0,profile.coins); profile.gems=Math.max(0,profile.gems);
  saveProfile(); sfx('buy'); vibrate(40);
  toast('🎉 <b>'+esc(item.name||id)+'</b> gekauft!','good');
  renderShop(); renderBrawlers(); syncCurrencies();
}
function applyPurchaseLocal(kind,id,item){
  if(kind==='pass'){ profile.passPremium=true; return; }
  if(kind==='brawler') profile.ownedBrawlers.push(id);
  if(kind==='skin') profile.skinsOwned.push(id);
  if(kind==='card') profile.cardsOwned.push(id);
  if(kind==='emote') profile.emotesOwned.push(id);
  if(kind==='bundle_coins') profile.coins+=1500;
  if(kind==='bundle_gems') profile.gems+=250;
}
function findItemClient(kind,id){
  var i,item;
  if(kind==='pass') return { id:'pass', name:'Brawl Pass Premium', price:0, cur:'gems', gems:399 };
  if(kind==='brawler'){ var b=C.brawlerById(id); return (b&&b.id===id)?Object.assign({name:b.name},b,{price:b.costCoins||0,cur:b.costGems?'gems':'coins',gems:b.costGems||0}):null; }
  if(kind==='skin') return D.skinById(id);
  if(kind==='card'){ for(i=0;i<D.CARDS.length;i++) if(D.CARDS[i].id===id) return D.CARDS[i]; }
  if(kind==='emote'){ for(i=0;i<D.EMOTES.length;i++) if(D.EMOTES[i].id===id) return D.EMOTES[i]; }
  if(kind==='bundle_coins'||kind==='bundle_gems'){ for(i=0;i<D.BUNDLES.length;i++) if(D.BUNDLES[i].id===id) return D.BUNDLES[i]; }
  return null;
}
var _bSearchEl=$('brawler-search'); if(_bSearchEl)_bSearchEl.addEventListener('input',function(){ brawlerSearch=_bSearchEl.value.trim().toLowerCase(); renderBrawlers(); });
var _bSortEl=$('brawler-sort'); if(_bSortEl)_bSortEl.addEventListener('change',function(){ brawlerSort=_bSortEl.value; renderBrawlers(); });
function spinBuffie(){
  if(!socket||!socket.connected||!hasServerSession){ toast('Buffies gibt es online (Server nötig).','error'); sfx('error'); return; }
  socket.emit('buffie:spin',{},function(res){
    if(res&&res.ok){
      var r=res.reward||{}, txt='';
      if(r.type==='item'){ var it=findItemClient(r.kind,r.id); txt=(it&&it.name)||r.id; }
      else if(r.type==='coins') txt='+'+r.amount+' Münzen 🪙';
      else if(r.type==='gems') txt='+'+r.amount+' Edelsteine 💎';
      sfx('unlock'); toast('🎰 Buffie gewonnen: <b>'+esc(txt)+'</b>','good'); renderShop(); syncCurrencies();
    } else { sfx('error'); toast(esc((res&&res.error)||'Dreh fehlgeschlagen'),'error'); }
  });
}
function renderShop(){
  syncCurrencies();
  $$('#shop-tabs .tab').forEach(function(t){ t.classList.toggle('active',t.dataset.tab===shopTab); });
  var grid=$('shop-grid'); grid.innerHTML='';
  function card(html,kind,id,item,owned,selected,onSelectLabel){
    var div=document.createElement('div'); div.className='shop-item';
    var btn;
    if(owned) btn='<button class="btn '+(selected?'btn-secondary':'btn-primary')+'" data-act="select" '+(selected?'disabled':'')+'>'+(selected?'✓ Aktiv':(onSelectLabel||'Auswählen'))+'</button>';
    else btn='<button class="btn btn-play small" data-act="buy">'+priceLabel(item)+'</button>';
    div.innerHTML=html+'<div class="price">'+(owned?'Im Besitz':'')+'</div>'+btn;
    div.querySelector('[data-act="buy"]') && div.querySelector('[data-act="buy"]').addEventListener('click',function(){ buyItem(kind,id); });
    var sb=div.querySelector('[data-act="select"]'); if(sb) sb.addEventListener('click',function(){
      if(kind==='card'){ profile.cardSelected=id; }
      if(kind==='skin'){ var s=D.skinById(id); profile.skinSelected[s.brawlerId]=id; }
      if(kind==='brawler'){ profile.selectedBrawler=id; }
      saveProfile(); syncProfileToServer(); sfx('click'); renderShop(); renderBrawlers(); syncCurrencies();
    });
    grid.appendChild(div);
  }
  if(shopTab==='brawlers'){
    C.BRAWLERS.forEach(function(b){ var item=findItemClient('brawler',b.id);
      card('<div class="visual">'+portraitHTML(b)+'</div><h4>'+esc(b.name)+'</h4><p>'+esc(b.title)+' · '+esc(b.desc)+'</p>','brawler',b.id,item,itemOwned('brawler',b.id),profile.selectedBrawler===b.id); });
  } else if(shopTab==='skins'){
    D.SKINS.forEach(function(s){ var b=C.brawlerById(s.brawlerId);
      card('<div class="visual">'+orbHTML(b,s)+'</div><h4>'+esc(s.name)+'</h4><p>Neuer Look für<br>'+esc(b.name)+'</p>','skin',s.id,s,itemOwned('skin',s.id),profile.skinSelected[s.brawlerId]===s.id); });
  } else if(shopTab==='cards'){
    D.CARDS.forEach(function(c){
      card('<div class="player-card-visual" style="background:linear-gradient(135deg,'+c.c1+','+c.c2+')"><span style="font-size:22px">'+esc((c.name||'★').slice(0,1))+'</span>'+esc(c.name)+'<small>BRAWL ARENA</small></div><h4>'+esc(c.name)+'</h4><p>Spielerkarte für dein Profil</p>','card',c.id,c,itemOwned('card',c.id),profile.cardSelected===c.id); });
  } else if(shopTab==='emotes'){
    D.EMOTES.forEach(function(e){
      card('<div class="visual">'+e.symbol+'</div><h4>'+esc(e.name)+'</h4><p>Im Match mit dem Smiley-Button zeigen</p>','emote',e.id,e,itemOwned('emote',e.id),false,'Bereit'); });
  } else if(shopTab==='bundles'){
    D.BUNDLES.forEach(function(bd){
      card('<div class="visual">'+bd.icon+'</div><h4>'+esc(bd.name)+'</h4><p>'+esc(bd.desc)+'</p>','bundle_'+bd.id.split('_')[1],bd.id,bd,false,false); });
  } else if(shopTab==='buffies'){
    var bCount=(profile.buffiesOwned||[]).length;
    var bdiv=document.createElement('div'); bdiv.className='shop-item buffie-machine';
    bdiv.innerHTML='<div class="buffie-glass">🦖</div><h4>Buffie-Maschine</h4><p>Dreh für <b>1.000 🪙</b> und sammle Buffies: Skins, Karten, Emotes oder sogar einen neuen Kämpfer — oder Münzen &amp; Edelsteine als Trostpreis!</p><div class="price">Gesammelt: '+bCount+' Buffies</div><button class="btn btn-play small" id="btn-buffie-spin">🎰 Drehen (1.000 🪙)</button>'+(bCount?'<p class="hint">Deine Buffies: '+esc((profile.buffiesOwned||[]).join(', '))+'</p>':'<p class="hint">Noch keine Buffies — dreh die Maschine!</p>');
    grid.appendChild(bdiv);
    var bSpin=$('btn-buffie-spin'); if(bSpin) bSpin.addEventListener('click',spinBuffie);
  }
}
$('shop-tabs').addEventListener('click',function(e){ var t=e.target.closest('.tab'); if(t){ shopTab=t.dataset.tab; renderShop(); } });

/* ================= TAGESSERIE & NEWS (wie im Video: Kalender + News-Seite) ================= */
var STREAK_REWARDS=[{coins:100,gems:0},{coins:200,gems:5},{coins:300,gems:0},{coins:0,gems:15},{coins:500,gems:0},{coins:200,gems:25},{coins:1000,gems:50}];
function streakState(){
  profile.streak=profile.streak||{day:0,last:''};
  var s=profile.streak;
  var yest=new Date(Date.now()-86400000).toISOString().slice(0,10);
  var claimed=s.last===todayStr;
  var day=claimed?s.day:(s.last===yest?Math.min(7,(s.day||0)+1):1);
  if(day<1)day=1;
  return {day:day,claimed:claimed};
}
function openStreak(){
  var el=$('streak-overlay'); if(!el) return;
  var st=streakState();
  $('streak-cards').innerHTML=STREAK_REWARDS.map(function(rw,i){
    var d=i+1, cls=st.claimed?(d<=st.day?' done':''):(d<st.day?' done':(d===st.day?' today':''));
    var amt=(rw.coins?rw.coins+' 🪙':'')+(rw.coins&&rw.gems?' + ':'')+(rw.gems?rw.gems+' 💎':'');
    return '<div class="streak-day'+cls+'"><span class="sd-num">'+d+'</span>'+(rw.gems&&!rw.coins?'💎':'🪙')+'<br>'+amt+'</div>';
  }).join('');
  var btn=$('btn-claim-streak'); btn.disabled=st.claimed;
  btn.textContent=st.claimed?'✅ Heute schon abgeholt':'🎁 Belohnung Tag '+st.day+' abholen';
  el.classList.remove('hidden');
}
function claimStreak(){
  var st=streakState(); if(st.claimed) return;
  var rw=STREAK_REWARDS[st.day-1]||STREAK_REWARDS[0];
  profile.coins+=rw.coins; profile.gems+=rw.gems;
  profile.streak={day:st.day,last:todayStr};
  saveProfile(); syncCurrencies(); syncProfileToServer(); sfx('buy');
  toast('🎁 Tagesserie Tag '+st.day+': '+((rw.coins?'+'+rw.coins+' 🪙 ':'')+(rw.gems?'+'+rw.gems+' 💎':''))+ ' abgeholt!','good');
  openStreak(); renderMenu();
}
$('btn-streak').addEventListener('click',function(){ sfx('click'); openStreak(); });
$('btn-claim-streak').addEventListener('click',claimStreak);
$('btn-streak-close').addEventListener('click',function(){ $('streak-overlay').classList.add('hidden'); sfx('click'); });
$('btn-news').addEventListener('click',function(){ sfx('click'); $('news-overlay').classList.remove('hidden'); });
$('btn-news-close').addEventListener('click',function(){ $('news-overlay').classList.add('hidden'); sfx('click'); });

/* ================= PROFIL ================= */
function rankInfo(t){
  if(t>=6000) return {name:'LEGENDÄR',color:'#ffd60a'};
  if(t>=2500) return {name:'GOLD',color:'#ffb703'};
  if(t>=1000) return {name:'SILBER',color:'#c0d6ff'};
  if(t>=300) return {name:'BRONZE',color:'#ff9f68'};
  return {name:'STARTER',color:'#9be8ff'};
}
function renderProfile(){
  syncCurrencies();
  var b=C.brawlerById(profile.selectedBrawler);
  var cardDef=D.CARDS.filter(function(c){return c.id===profile.cardSelected;})[0]||D.CARDS[0];
  $('profile-card-panel').innerHTML='<div class="big-player-card" style="background:linear-gradient(150deg,'+cardDef.c1+','+cardDef.c2+')">'+portraitHTML(b)+'<h3>'+esc(profile.name)+'</h3><div>Level '+profile.level+' · '+esc(b.name)+'</div><div class="troph">🏆 '+fmt(profile.trophies)+' <span style="color:'+rankInfo(profile.trophies).color+'">· '+rankInfo(profile.trophies).name+'</span></div><div class="hint" style="color:#fff">XP: '+fmt(profile.xp%500)+' / 500 bis Level '+(profile.level+1)+'</div></div>'
    +'<div class="stat-grid"><div class="stat-cell"><b>'+profile.wins+'</b><span>Siege</span></div><div class="stat-cell"><b>'+profile.matches+'</b><span>Matches</span></div><div class="stat-cell"><b>'+profile.kills+'</b><span>Eliminierungen</span></div><div class="stat-cell"><b>'+profile.deaths+'</b><span>Tode</span></div><div class="stat-cell"><b>'+(profile.matches?Math.round(profile.wins/profile.matches*100):0)+'%</b><span>Siegquote</span></div><div class="stat-cell"><b>'+fmt(profile.totalDamage||0)+'</b><span>Schaden gesamt</span></div></div>';
  $('profile-stats').innerHTML='';
  (function(){
    var mw=profile.modeWins||{}, mwHtml='';
    Object.keys(C.MODES).forEach(function(k){ if(mw[k]) mwHtml+='<div class="stat-cell"><b>'+mw[k]+'</b><span>'+esc(C.MODES[k].name)+' Siege</span></div>'; });
    if(mwHtml) $('profile-stats').innerHTML='<div class="stat-grid">'+mwHtml+'</div>';
    var mg=$('mastery-grid');
    if(mg){
      var lvl=1+Math.floor((profile.kills||0)/150);
      mg.innerHTML=profile.ownedBrawlers.map(function(id){ var bb=C.brawlerById(id); return '<div class="mastery-badge" title="'+esc(bb.name)+' · Meisterung Lv '+lvl+'" style="background:radial-gradient(circle at 35% 30%,#fff8,'+bb.color+' 55%,'+bb.dark+')"><span>'+esc(bb.name.slice(0,1))+'</span><small>Lv '+lvl+'</small></div>'; }).join('');
    }
  })();
  var milestones=[0,100,300,600,1000,1500,2500,4000,6000];
  var rewardTxt=['Start','+200 🪙','+50 💎','+500 🪙','+100 💎','+1000 🪙','+150 💎','+2000 🪙','Legende 👑'];
  var nextM=null; for(var mi=0;mi<milestones.length;mi++){ if(profile.trophies<milestones[mi]){ nextM=milestones[mi]; break; } }
  var prevM=(nextM!==null&&milestones.indexOf(nextM)>0)?milestones[milestones.indexOf(nextM)-1]:0;
  var roadBar=nextM?('<div class="road-bar"><div class="road-fill" style="width:'+clamp((profile.trophies-prevM)/Math.max(1,nextM-prevM)*100,0,100)+'%"></div></div><div class="hint">Nächstes Ziel: '+fmt(nextM)+' Pokale</div>'):'<div class="hint">👑 Maximales Ziel erreicht!</div>';
  $('trophy-ladder').innerHTML='<div class="rung reached"><span>🏆 Rang: <b style="color:'+rankInfo(profile.trophies).color+'">'+rankInfo(profile.trophies).name+'</b></span><span>'+fmt(profile.trophies)+' Pokale</span></div>'+roadBar+milestones.map(function(m,i){
    var reached=profile.trophies>=m;
    var isNext = milestones.every(function(x){return profile.trophies>=x;})?false:(profile.trophies<m && (i===0||profile.trophies>=milestones[i-1]));
    return '<div class="rung'+(reached?' reached':'')+(isNext?' next':'')+'"><span>'+(reached?'✅':'🔒')+' '+fmt(m)+' Pokale</span><span>'+rewardTxt[i]+'</span></div>';
  }).join('');
  $('profile-name-input').value=profile.name;
  $('account-status').textContent = (hasServerSession && profile.accountType==='konto') ? '✅ Angemeldet als '+profile.name+' — Fortschritt wird sicher in der Server-Datenbank gespeichert.' : (hasServerSession ? '🎮 Gast-Modus: Fortschritt wird lokal und auf dem Server gesichert. Erstelle oben ein Konto, damit er dauerhaft erhalten bleibt.' : (socket&&socket.connected ? 'Verbinde als Gast…' : '⚠️ Kein Server verbunden. Spiele lokal gegen Bots oder warte, bis der Online-Server antwortet.'));
}
$('btn-save-name').addEventListener('click',function(){
  var n=$('profile-name-input').value.trim().slice(0,16); if(n.length<2){ toast('Name zu kurz','error'); return; }
  profile.name=n; saveProfile(); syncCurrencies(); renderProfile(); syncProfileToServer(); toast('Name gespeichert: <b>'+esc(n)+'</b>','good');
});
$('btn-reset-save').addEventListener('click',function(){
  if(confirm('Lokalen Fortschritt wirklich löschen?')){ profile=defaultProfile(); missionsSave={date:todayStr,progress:{},claimed:{}}; saveProfile(); saveMissions(); applySettings(); syncCurrencies(); renderMenu(); toast('Fortschritt zurückgesetzt','good'); }
});

/* ================= MISSIONEN ================= */
function missionProgress(field){ return missionsSave.progress[field]||0; }
function addMission(field,amount){
  missionsSave.progress[field]=(missionsSave.progress[field]||0)+amount; saveMissions();
}
function renderMissions(){
  syncCurrencies();
  $('missions-date').textContent='📅 '+new Date().toLocaleDateString('de-DE',{weekday:'long',day:'numeric',month:'long',year:'numeric'})+' · Neue Missionen jeden Tag um Mitternacht';
  var list=$('missions-list'); list.innerHTML='';
  D.dailyMissions(todayStr).forEach(function(m){
    var prog=Math.min(m.target, missionProgress(m.field)), done=prog>=m.target, claimed=!!missionsSave.claimed[m.id];
    var div=document.createElement('div'); div.className='mission'+(done?' done':'');
    var reward=(m.rewardCoins?'🪙 '+m.rewardCoins:'')+(m.rewardGems?' 💎 '+m.rewardGems:'');
    div.innerHTML='<div class="micon">'+m.icon+'</div><div class="mbody"><b>'+esc(m.text)+'</b><div class="mbar"><div style="width:'+(prog/m.target*100)+'%"></div></div><span class="hint">'+fmt(prog)+' / '+fmt(m.target)+' · Belohnung: '+reward+'</span></div>';
    var btn=document.createElement('button'); btn.className='btn '+(claimed?'btn-secondary':'btn-play small'); btn.style.fontSize='14px'; btn.style.padding='9px 16px';
    btn.textContent=claimed?'✓ Eingelöst':(done?'Belohnung holen':'Noch nicht geschafft'); btn.disabled=!done||claimed;
    btn.addEventListener('click',function(){
      missionsSave.claimed[m.id]=true; profile.coins+=m.rewardCoins||0; profile.gems+=m.rewardGems||0;
      saveMissions(); saveProfile(); syncCurrencies(); syncProfileToServer(); sfx('buy'); toast('🎁 Mission erfüllt! '+(m.rewardCoins?'🪙 +'+m.rewardCoins:'')+' '+(m.rewardGems?'💎 +'+m.rewardGems:''),'good'); renderMissions();
    });
    div.appendChild(btn); list.appendChild(div);
  });
}

/* ================= BRAWL PASS ================= */
function passTierNow(){ return Math.min(20,Math.floor((profile.passXp||0)/C.PASS_TIER_XP)); }
function passRewardText(r){
  var parts=[];
  if(r.coins) parts.push('🪙 '+fmt(r.coins));
  if(r.gems) parts.push('💎 '+r.gems);
  if(r.skin){ var sk=D.skinById(r.skin); parts.push('🎨 '+(sk?esc(sk.name):r.skin)); }
  return parts.join(' + ')||'—';
}
function claimPass(tier,premium){
  var def=C.PASS_TIERS[tier-1]; if(!def) return;
  function localGrant(){
    if((profile.passXp||0)<def.xp) return toast('Stufe '+tier+' noch nicht erreicht ('+fmt(def.xp)+' Pass-XP nötig)','error');
    if(premium && !profile.passPremium) return toast('🔒 Premium erforderlich — kaufe den Pass oben!','error');
    var arr=premium?(profile.passClaimedPremium=profile.passClaimedPremium||[]):(profile.passClaimedFree=profile.passClaimedFree||[]);
    if(arr.indexOf(tier)>=0) return toast('Bereits eingelöst','error');
    arr.push(tier);
    var rew=premium?def.premium:def.free;
    profile.coins+=rew.coins||0; profile.gems+=rew.gems||0;
    if(rew.skin&&profile.skinsOwned.indexOf(rew.skin)<0) profile.skinsOwned.push(rew.skin);
    saveProfile(); syncProfileToServer(); syncCurrencies(); sfx('buy');
    toast('🎫 Stufe '+tier+' eingelöst: <b>'+passRewardText(rew)+'</b>','good');
    renderPass();
  }
  if(socket && socket.connected && hasServerSession){
    socket.emit('pass:claim',{tier:tier,premium:premium},function(res){
      if(res&&res.ok){ sfx('buy'); toast('🎫 Stufe '+tier+' eingelöst: <b>'+passRewardText(res.reward||{})+'</b>','good'); renderPass(); }
      else toast('Einlösen fehlgeschlagen: '+esc((res&&res.error)||'Serverfehler'),'error');
    });
    return;
  }
  localGrant();
}
function renderPass(){
  syncCurrencies();
  var pxp=profile.passXp||0;
  var done=passTierNow();
  var inTier=pxp%C.PASS_TIER_XP;
  var premBtn = profile.passPremium
    ? '<span class="reward-chip">👑 PREMIUM AKTIV</span>'
    : '<button class="btn btn-play small" id="pass-buy-premium">👑 Premium kaufen · 💎 399</button>';
  $('pass-summary').innerHTML='<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px">'
    +'<div><b style="font-size:22px">Stufe '+Math.min(20,done+1)+' / 20</b> <span class="hint">('+fmt(pxp)+' Pass-XP gesamt · '+fmt(done)+' Stufen erreicht)</span></div><div>'+premBtn+'</div></div>'
    +'<div class="hpbar-big" style="margin-top:10px"><div style="width:'+(done>=20?100:inTier/C.PASS_TIER_XP*100)+'%"></div><span>'+fmt(inTier)+' / '+C.PASS_TIER_XP+' XP bis Stufe '+Math.min(20,done+1)+'</span></div>'
    +'<p class="hint">Pass-XP gibt es in jedem Match (wie normale XP). Online wird der Fortschritt serverseitig gezählt und gespeichert.</p>';
  var bp=$('pass-buy-premium');
  if(bp) bp.addEventListener('click',function(){ buyItem('pass','pass'); setTimeout(renderPass,350); });
  var list=$('pass-list'); list.innerHTML='';
  C.PASS_TIERS.forEach(function(def){
    var reached=pxp>=def.xp;
    var fClaimed=(profile.passClaimedFree||[]).indexOf(def.tier)>=0;
    var pClaimed=(profile.passClaimedPremium||[]).indexOf(def.tier)>=0;
    function btn(premium,claimed){
      if(claimed) return '<button class="btn btn-secondary" disabled>✓ Eingelöst</button>';
      if(!reached) return '<button class="btn btn-secondary" disabled>🔒 '+fmt(def.xp)+' XP</button>';
      if(premium && !profile.passPremium) return '<button class="btn btn-secondary" disabled>🔒 Premium</button>';
      return '<button class="btn btn-play small" data-claim="'+def.tier+'" data-premium="'+(premium?1:0)+'">🎁 Einlösen</button>';
    }
    var row=document.createElement('div'); row.className='pass-row'+(reached?' reached':'');
    row.innerHTML='<div class="pass-tier"><b>'+def.tier+'</b><span>STUFE</span></div>'
      +'<div class="pass-reward"><h5>GRATIS</h5><div class="rew">'+passRewardText(def.free)+'</div>'+btn(false,fClaimed)+'</div>'
      +'<div class="pass-reward premium"><h5>👑 PREMIUM</h5><div class="rew">'+passRewardText(def.premium)+'</div>'+btn(true,pClaimed)+'</div>';
    list.appendChild(row);
  });
  $$('#pass-list [data-claim]').forEach(function(b){ b.addEventListener('click',function(){ claimPass(parseInt(b.dataset.claim,10), b.dataset.premium==='1'); }); });
  refreshPortraits(document);
}

/* ================= EINSTELLUNGEN ================= */
function bindSetting(id,fn){ $(id).addEventListener('input',function(e){ fn(e.target); saveProfile(); applySettings(); }); }
bindSetting('set-volume',function(el){ profile.settings.volume=el.value/100; });
bindSetting('set-music',function(el){ profile.settings.music=el.checked; });
bindSetting('set-sfx',function(el){ profile.settings.sfx=el.checked; });
bindSetting('set-quality',function(el){ profile.settings.quality=el.value; });
bindSetting('set-vibrate',function(el){ profile.settings.vibrate=el.checked; });
bindSetting('set-graphics',function(el){ setGraphics(el.value,false); });
bindSetting('set-debugnet',function(el){ profile.settings.debugNet=el.checked; });
bindSetting('set-mobile',function(el){ profile.settings.mobileMode=el.value; document.body.classList.toggle('mobile-mode',isMobileMode()); });
$('gfx-mode-2d').addEventListener('click',function(){ setGraphics('2d',true); });
$('gfx-mode-3d').addEventListener('click',function(){ setGraphics('3d',true); });
$('pause-volume').addEventListener('input',function(e){ profile.settings.volume=e.target.value/100; Audio8.setVolume(profile.settings.volume); $('set-volume').value=e.target.value; saveProfile(); });

/* ================= SOCKET / ONLINE ================= */
var socket=null, hasServerSession=false, serverStats={online:0,matches:0};
var lobbySel={ mode:'team', mapId:'blender-arena' };
var onlineRoom=null, inQueue=false;
function socketUrl(){
  if(window.BRAWL_SERVER_URL) return window.BRAWL_SERVER_URL; // itch.io/CrazyGames: fester Multiplayer-Server
  if(location.protocol.indexOf('http')===0) return location.origin; // eigener Server (lokal/Deploy)
  return 'http://localhost:3000'; // Datei direkt geoeffnet
}
function connectSocket(){
  if(!window.io){ setOnlineStatus(false,'Socket.IO nicht geladen (Server-Start nötig)'); return; }
  try { socket=io(socketUrl(),{transports:['websocket','polling'],reconnectionAttempts:Infinity,reconnectionDelay:1500}); } catch(e){ setOnlineStatus(false,'Verbindung fehlgeschlagen'); return; }
  socket.on('connect',function(){
    setOnlineStatus(true,'Online · '+socket.id.slice(0,4));
    var tok=null; try{ tok=localStorage.getItem(TOKEN_KEY); }catch(e){}
    if(tok){
      socket.emit('auth:resume',{token:tok},function(res){
        if(res&&res.ok){ hasServerSession=true; try{localStorage.setItem(TOKEN_KEY,res.token);}catch(e){} applyServerProfile(res.profile,'initial'); syncProfileToServer(); toast('👋 Willkommen zurück, <b>'+esc(profile.name)+'</b>! Serverstand geladen.','good'); }
        else createGuestSession();
      });
    } else createGuestSession();
    try{
      var saved=JSON.parse(sessionStorage.getItem('brawlArenaSession')||'null');
      if(saved && saved.matchId && !G){ socket.emit('match:rejoin',saved,function(res){ if(res&&res.ok){ toast('Match wieder verbunden!','good'); startOnlineGamePending(saved.matchId,saved.playerId); } }); }
    }catch(e){}
  });
  socket.on('disconnect',function(){ setOnlineStatus(false,'Verbindung getrennt – Reconnect läuft…'); hasServerSession=false; if(G) setCenterMsg('📶 Verbindung verloren…','Reconnect läuft automatisch'); });
  socket.on('connect_error',function(){ setOnlineStatus(false,'Server nicht erreichbar (npm start nötig)'); });
  socket.on('lobby:stats',function(s){ serverStats=s; updateLobbyOnline(); broadcastTop(); });
  socket.on('queue:status',function(s){ inQueue=s.position>0; $('queue-box').classList.toggle('hidden',!inQueue); var tipEl=$('queue-tip'); if(inQueue){ var txt='Modus: '+(C.MODES[s.mode]?C.MODES[s.mode].name:''); if(s.found&&s.needed) txt+=' · Spieler gefunden: '+Math.min(s.found,s.needed)+'/'+s.needed; $('queue-info').textContent=txt; if(tipEl&&!tipEl.textContent){ var tips=['Teamwork gewinnt Spiele!','Bleib nicht in der Mitte stehen — nutze Deckung.','Sammle Power-Würfel, um stärker zu werden.','Supers sparst du dir für den richtigen Moment.','Im Busch bist du für Gegner unsichtbar.']; tipEl.textContent='TIPP: '+tips[Math.floor(Math.random()*tips.length)]; } } else { $('queue-info').textContent=''; if(tipEl) tipEl.textContent=''; } });
  socket.on('room:update',function(r){ onlineRoom=r; renderRoomBox(); });
  socket.on('room:chat',function(d){ var box=$('room-chat-log'); if(box&&d){ var div=document.createElement('div'); div.innerHTML='<b>'+esc(d.name||'Spieler')+':</b> '+esc(d.text||''); box.appendChild(div); box.scrollTop=box.scrollHeight; } });
  socket.on('room:error',function(r){ toast(esc(r.error||'Raumfehler'),'error'); sfx('error'); });
  socket.on('profile:update',function(data){
    if(!data||!data.profile) return;
    if(data.reward){ G && (G.lastReward=data.reward); applyServerProfile(data.profile,'exact'); if(G&&G.state&&G.state.finished) showResultRewards(data.reward); }
    else applyServerProfile(data.profile, hasServerSession?'exact':'initial');
    hasServerSession=true; syncCurrencies(); if(currentScreen==='profile') renderProfile(); if(currentScreen==='shop') renderShop(); if(currentScreen==='brawlers') renderBrawlers(); if(currentScreen==='pass') renderPass();
  });
  socket.on('match:start',function(data){ startOnlineGame(data); });
  socket.on('match:state',function(data){
    if(!G||G.type!=='online'||!data) return;
    var now=performance.now();
    if(G.net){
      G.net.ticks++;
      if(profile.settings.debugNet){ try{ G.net.bytes+=JSON.stringify(data).length; G.net.msgs++; }catch(e){} }
      if(now-G.net.winStart>=1000){ G.net.kbps=Math.round(G.net.bytes*8/1024); G.net.tickRate=G.net.ticks; G.net.bytes=0; G.net.msgs=0; G.net.ticks=0; G.net.winStart=now; }
    }
    if(data.v===2){
      if(data.full && data.snap){ G.rawState=data.snap; G.mapId=data.snap.mapId; G.mode=data.snap.mode; }
      else if(data.d){ applyNetDelta(data.d); }
      if(G.rawState && data.tick!==undefined) G.rawState.tick=data.tick;
      handleAck(data.ack, now);
    } else if(data.snap){
      G.rawState=data.snap; // Legacy-Vollsnapshot (Fallback)
    }
    if(!G.rawState) return;
    if(!G.vsShown && G.rawState.countdownStart>0){ G.vsShown=true; showVsSplash(G.rawState); }
    G.state=G.rawState; G.rawArrival=now;
    pushInterpSamples(G.rawState, now);
    G.pendingEvents=G.pendingEvents.concat(data.events||[]);
    if(G.rawState.finished && !G.finishedHandled){ G.finishedHandled=true; }
  });
  socket.on('match:emote',function(d){ if(G){ var lp=findLocalPlayer(G.state); if(lp){ G.particles.floater(lp.x,lp.y-40,d.symbol,'#ffd60a'); } sfx('pickup'); } });
}
function createGuestSession(){
  socket.emit('auth:guest',{name:profile.name},function(res){
    if(res&&res.ok){ hasServerSession=true; try{ if(res.token) localStorage.setItem(TOKEN_KEY,res.token); }catch(e){} applyServerProfile(res.profile,'initial'); syncProfileToServer(); }
  });
}
function applyServerProfile(p,mode){
  if(!p) return;
  var prevName=profile.name;
  if(mode==='exact' && p.name) profile.name=p.name;
  if(mode==='exact'){ profile.coins=p.coins|0; profile.gems=p.gems|0; profile.trophies=p.trophies|0; profile.xp=p.xp|0; profile.wins=p.wins|0; profile.losses=p.losses|0; profile.draws=p.draws|0; profile.kills=p.kills|0; profile.deaths=p.deaths|0; profile.matches=p.matches|0; }
  else { profile.xp=Math.max(profile.xp,p.xp|0); profile.trophies=Math.max(profile.trophies,p.trophies|0); profile.wins=Math.max(profile.wins,p.wins|0); profile.losses=Math.max(profile.losses,p.losses|0); profile.matches=Math.max(profile.matches,p.matches|0); profile.kills=Math.max(profile.kills,p.kills|0); profile.deaths=Math.max(profile.deaths,p.deaths|0); }
  profile.level=levelFromXp(profile.xp);
  if(p.accountType) profile.accountType=p.accountType; // 'gast' | 'konto'
  if(p.modeWins && typeof p.modeWins==='object') profile.modeWins=p.modeWins;
  if(p.streak && typeof p.streak==='object') profile.streak=p.streak;
  if(Array.isArray(p.buffiesOwned)) profile.buffiesOwned=p.buffiesOwned.slice();
  if(p.selectedBrawler && C.brawlerById(p.selectedBrawler).id===p.selectedBrawler && mode==='exact') profile.selectedBrawler=p.selectedBrawler;
  function union(a,b){ var out=a.slice(); (b||[]).forEach(function(x){ if(out.indexOf(x)<0) out.push(x); }); return out; }
  profile.ownedBrawlers=union(profile.ownedBrawlers,p.ownedBrawlers||[]).filter(function(x){return C.brawlerById(x).id===x;});
  profile.skinsOwned=union(profile.skinsOwned,p.skinsOwned||[]);
  profile.cardsOwned=union(profile.cardsOwned,p.cardsOwned||['card_std']);
  profile.emotesOwned=union(profile.emotesOwned,p.emotesOwned||[]);
  if(p.passXp!==undefined) profile.passXp = mode==='exact' ? (p.passXp|0) : Math.max(profile.passXp||0,p.passXp|0);
  if(mode==='exact' && p.passPremium!==undefined) profile.passPremium=!!p.passPremium;
  if(p.passClaimedFree) profile.passClaimedFree=union(profile.passClaimedFree,p.passClaimedFree);
  if(p.passClaimedPremium) profile.passClaimedPremium=union(profile.passClaimedPremium,p.passClaimedPremium);
  if(p.skinSelected) Object.assign(profile.skinSelected,p.skinSelected);
  if(mode==='exact'&&p.cardSelected&&profile.cardsOwned.indexOf(p.cardSelected)>=0) profile.cardSelected=p.cardSelected;
  if(!profile.name) profile.name=prevName||'Spieler';
  saveProfile();
}
function syncProfileToServer(){
  if(!socket||!socket.connected||!hasServerSession) return;
  socket.emit('profile:sync',{ coins:profile.coins, gems:profile.gems, trophies:profile.trophies, xp:profile.xp,
    wins:profile.wins, losses:profile.losses, draws:profile.draws, kills:profile.kills, deaths:profile.deaths, matches:profile.matches,
    ownedBrawlers:profile.ownedBrawlers, selectedBrawler:profile.selectedBrawler, skinsOwned:profile.skinsOwned, skinSelected:profile.skinSelected,
    cardsOwned:profile.cardsOwned, cardSelected:profile.cardSelected, emotesOwned:profile.emotesOwned,
    passXp:profile.passXp||0, passClaimedFree:profile.passClaimedFree||[], passClaimedPremium:profile.passClaimedPremium||[],
    modeWins:profile.modeWins||{}, buffiesOwned:profile.buffiesOwned||[], streak:profile.streak||{day:0,last:''} });
}
function setOnlineStatus(on,text){
  var dot=$('online-status').querySelector('.dot'); dot.className='dot '+(on?'on':'dot-off');
  $('online-text').textContent=text;
  $('lobby-dot').className='dot '+(on?'on':'dot-off'); updateLobbyOnline();
}
function updateLobbyOnline(){
  $('lobby-online').textContent = (socket&&socket.connected) ? (serverStats.online||1)+' online · '+(serverStats.matches||0)+' Matches' : 'Offline-Modus verfügbar';
}
function broadcastTop(){ if(socket&&socket.connected) socket.emit('profile:get'); }

$('btn-register').addEventListener('click',function(){
  var n=$('auth-name').value.trim(), pw=$('auth-pass').value;
  if(!socket||!socket.connected) return toast('Kein Server verbunden – Konto kann erst erstellt werden, wenn der Server online ist.','error');
  if(n.length<2) return toast('Bitte gib einen Namen mit mind. 2 Zeichen ein.','error');
  if(pw.length<4) return toast('Passwort muss mind. 4 Zeichen lang sein.','error');
  socket.emit('auth:register',{name:n,password:pw,profile:{coins:profile.coins,gems:profile.gems,trophies:profile.trophies,xp:profile.xp,wins:profile.wins,losses:profile.losses,draws:profile.draws,kills:profile.kills,deaths:profile.deaths,matches:profile.matches,totalDamage:profile.totalDamage||0,ownedBrawlers:profile.ownedBrawlers,selectedBrawler:profile.selectedBrawler,skinsOwned:profile.skinsOwned,skinSelected:profile.skinSelected,cardsOwned:profile.cardsOwned,cardSelected:profile.cardSelected,emotesOwned:profile.emotesOwned,passXp:profile.passXp||0,passPremium:!!profile.passPremium,passClaimedFree:profile.passClaimedFree||[],passClaimedPremium:profile.passClaimedPremium||[]}},function(res){
    if(res&&res.ok){ hasServerSession=true; try{if(res.token)localStorage.setItem(TOKEN_KEY,res.token);}catch(e){} applyServerProfile(res.profile,'exact'); profile.name=res.profile.name; saveProfile(); syncProfileToServer(); syncCurrencies(); renderProfile(); toast('✅ Konto erstellt! Fortschritt wird serverseitig gespeichert.','good'); sfx('unlock'); }
    else toast(esc((res&&res.error)||'Fehler'),'error');
  });
});
$('btn-login').addEventListener('click',function(){
  var n=$('auth-name').value.trim(), pw=$('auth-pass').value;
  if(!socket||!socket.connected) return toast('Kein Server verbunden – Anmelden geht erst, wenn der Server online ist.','error');
  if(n.length<2) return toast('Bitte gib deinen Kontonamen ein.','error');
  if(pw.length<4) return toast('Bitte gib dein Passwort (mind. 4 Zeichen) ein.','error');
  socket.emit('auth:login',{name:n,password:pw},function(res){
    if(res&&res.ok){ hasServerSession=true; try{if(res.token)localStorage.setItem(TOKEN_KEY,res.token);}catch(e){} var keepSettings=profile.settings; profile=defaultProfile(); profile.settings=keepSettings; applyServerProfile(res.profile,'exact'); saveProfile(); syncCurrencies(); renderProfile(); toast('👋 Eingeloggt als <b>'+esc(profile.name)+'</b>','good'); }
    else toast(esc((res&&res.error)||'Login fehlgeschlagen'),'error');
  });
});
$('btn-guest').addEventListener('click',function(){
  if(!socket||!socket.connected) return toast('Kein Server verbunden','error');
  socket.emit('auth:guest',{name:profile.name},function(res){ if(res&&res.ok){ hasServerSession=true; try{if(res.token)localStorage.setItem(TOKEN_KEY,res.token);}catch(e){} applyServerProfile(res.profile,'initial'); syncProfileToServer(); toast('Gast-Sitzung auf Server aktiv','good'); renderProfile(); } });
});
$('btn-logout').addEventListener('click',function(){
  if(socket&&socket.connected){ try{socket.emit('auth:logout',{},function(){});}catch(e){} try{socket.disconnect();}catch(e){} }
  hasServerSession=false;
  try{localStorage.removeItem(TOKEN_KEY);}catch(e){}
  toast('Abgemeldet. Seite lädt neu als Gast…');
  setTimeout(function(){ location.reload(); },400);
});

/* ================= LOBBY ================= */
function renderLobby(){
  syncCurrencies();
  var modes=$('mode-grid'); modes.innerHTML='';
  Object.keys(C.MODES).forEach(function(k){
    var m=C.MODES[k]; var icons={team:'⚔️',gems:'💎',showdown:'👤',heist:'🔐',ball:'⚽',duo:'👬'};
    var d=document.createElement('button'); d.className='mode-card'+(lobbySel.mode===k?' selected':'');
    d.innerHTML='<div class="micon">'+icons[k]+'</div><h4>'+esc(m.name)+'</h4><p>'+esc(m.desc)+'</p><div class="meta">'+m.players+' Spieler · '+mmss(m.duration)+'</div>';
    d.addEventListener('click',function(){ lobbySel.mode=k; sfx('click'); renderLobby(); });
    modes.appendChild(d);
  });
  var maps=$('map-grid'); maps.innerHTML='';
  C.MAPS.forEach(function(mp){
    var d=document.createElement('button'); d.className='map-card'+(lobbySel.mapId===mp.id?' selected':'');
    var swatch = mp.id==='blender-arena'
      ? '<img class="map-swatch" src="./portraits/arena-preview.jpg" alt="" loading="lazy">'
      : '<div class="map-swatch" style="background:linear-gradient(135deg,'+mp.colors.floorA+' 0 55%,'+mp.colors.wall+' 55% 72%,'+mp.colors.bush+' 72%)"></div>';
    d.innerHTML=swatch+'<h4>'+esc(mp.name)+'</h4><p>'+esc(mp.desc)+'</p>';
    d.addEventListener('click',function(){ lobbySel.mapId=mp.id; sfx('click'); renderLobby(); });
    maps.appendChild(d);
  });
  var qb=$('quick-brawlers'); qb.innerHTML='';
  C.BRAWLERS.forEach(function(b){
    var owned=profile.ownedBrawlers.indexOf(b.id)>=0;
    var btn=document.createElement('button'); btn.className='quick-b'+(profile.selectedBrawler===b.id?' selected':'')+(owned?'':' locked');
    btn.innerHTML=portraitHTML(b)+'<div>'+esc(b.name)+(owned?'':' 🔒')+'</div>';
    btn.addEventListener('click',function(){
      if(!owned){ selectedDetailBrawler=b.id; showScreen('brawlers'); return; }
      profile.selectedBrawler=b.id; saveProfile(); syncProfileToServer(); sfx('click'); renderLobby(); syncCurrencies();
    });
    qb.appendChild(btn);
  });
  renderRoomBox(); updateLobbyOnline(); updateGraphicsUI();
}
function renderRoomBox(){
  var box=$('room-box');
  if(!onlineRoom){ box.classList.add('hidden'); return; }
  box.classList.remove('hidden');
  $('room-code-label').textContent=onlineRoom.code;
  $('room-meta').textContent='· '+C.MODES[onlineRoom.mode].name+' · '+C.mapById(onlineRoom.mapId).name+' · '+(onlineRoom.fillBots?'Bots füllen auf':'Ohne Bots');
  var ul=$('room-players'); ul.innerHTML='';
  onlineRoom.players.forEach(function(p){
    var b=C.brawlerById(p.brawler); var li=document.createElement('li');
    li.innerHTML='<span>'+esc(p.name)+'</span><span style="color:'+b.color+'">'+esc(b.name)+'</span>';
    ul.appendChild(li);
  });
  var isHost=socket && onlineRoom.hostId===socket.id;
  $('btn-start-room').disabled=!isHost;
  $('btn-start-room').textContent=isHost?'▶ Match starten':'⏳ Host startet…';
}
function lobbyMeta(){
  return { mode:lobbySel.mode, mapId:lobbySel.mapId, brawler:profile.selectedBrawler, name:profile.name, skin:skinForPlayer(profile.selectedBrawler), fillBots:$('opt-fillbots').checked };
}
$('btn-quick').addEventListener('click',function(){
  if(!socket||!socket.connected){ toast('⚠️ Kein Server verbunden. Starte lokal <b>npm start</b> oder spiele offline gegen Bots.','error'); sfx('error'); return; }
  Audio8.init(); socket.emit('queue:join',lobbyMeta()); $('queue-box').classList.remove('hidden'); $('queue-info').textContent='Modus: '+C.MODES[lobbySel.mode].name+' · Suche Spieler…'; toast('🔍 Matchmaking läuft…'); sfx('click');
});
$('btn-cancel-queue').addEventListener('click',function(){ if(socket) socket.emit('queue:leave'); $('queue-box').classList.add('hidden'); });
$('btn-create-room').addEventListener('click',function(){
  if(!socket||!socket.connected) return toast('Kein Server verbunden','error');
  var m=lobbyMeta(); socket.emit('room:create',m); toast('Raum wird erstellt…');
});
$('btn-join-room').addEventListener('click',function(){
  if(!socket||!socket.connected) return toast('Kein Server verbunden','error');
  var code=$('room-code-input').value.trim().toUpperCase(); if(code.length<4) return toast('Bitte Raum-Code eingeben','error');
  var m=lobbyMeta(); m.code=code; socket.emit('room:join',m);
});
$('btn-leave-room').addEventListener('click',function(){ if(socket) socket.emit('room:leave'); onlineRoom=null; renderRoomBox(); });
$('btn-start-room').addEventListener('click',function(){ if(socket) socket.emit('room:start'); });
function sendRoomChat(){ var inp=$('room-chat-input'); if(!inp) return; var t=inp.value.trim(); if(!t||!socket||!socket.connected) return; socket.emit('room:chat',{text:t}); inp.value=''; }
var _rcSendBtn=$('btn-room-chat-send'); if(_rcSendBtn)_rcSendBtn.addEventListener('click',sendRoomChat);
var _rcInpEl=$('room-chat-input'); if(_rcInpEl)_rcInpEl.addEventListener('keydown',function(e){ if(e.key==='Enter'){ e.preventDefault(); sendRoomChat(); } });
$('btn-offline').addEventListener('click',function(){ Audio8.init(); startLocalGame(lobbySel.mode,lobbySel.mapId); });

/* ================= SPIEL-STEUERUNG ================= */
var G=null;
var INTERP_DELAY_MS=100; // Interpolation: ferne Spieler werden 100ms in der Vergangenheit gezeichnet (weich statt sprunghaft)
var canvas, ctx2d;
function initCanvas(){
  canvas=$('game-canvas'); ctx2d=canvas.getContext('2d');
  function resize(){
    var w=canvas.clientWidth||window.innerWidth, h=canvas.clientHeight||window.innerHeight;
    var dpr=Math.min(2,window.devicePixelRatio||1);
    canvas.width=Math.round(w*dpr); canvas.height=Math.round(h*dpr);
    if(G){ G.W=w; G.H=h; G.dpr=dpr; }
  }
  window.addEventListener('resize',resize);
  G && resize();
  return resize;
}
var resizeCanvasFn=null;
function makeInputState(){ return { keys:{}, mouseX:0, mouseY:0, mouseDown:false, touchFire:false, aimSet:false, specialQueued:false, touchLeft:{x:0,y:0,active:false}, touchRight:{x:0,y:0,active:false} }; }
function findLocalPlayer(state){ if(!state||!state.players||!G) return null; for(var i=0;i<state.players.length;i++) if(state.players[i].id===G.localId) return state.players[i]; return null; }
function setCenterMsg(t){ var el=$('hud-center-msg'); if(el) el.textContent=t||''; }

function startLocalGame(mode,mapId){
  stopGameLoop();
  var want=C.MODES[mode].players;
  var defs=[{id:'local',name:profile.name,brawler:profile.selectedBrawler,isBot:false,skin:skinForPlayer(profile.selectedBrawler)}];
  var usedNames=[profile.name], usedBrawlers=[profile.selectedBrawler];
  while(defs.length<want){
    var bn='', tries=0;
    do{ bn=D.BOT_NAMES[Math.floor(Math.random()*D.BOT_NAMES.length)]; tries++; }while(usedNames.indexOf(bn)>=0&&tries<20);
    usedNames.push(bn);
    var pool=C.BRAWLERS.filter(function(b){return usedBrawlers.indexOf(b.id)<0;});
    var bb=pool.length?pool[Math.floor(Math.random()*pool.length)].id:C.BRAWLERS[Math.floor(Math.random()*3)].id;
    usedBrawlers.push(bb);
    var sk=null; if(Math.random()<0.35){ var cand=D.SKINS.filter(function(s){return s.brawlerId===bb;}); if(cand.length){ var s=cand[Math.floor(Math.random()*cand.length)]; sk={primary:s.primary,dark:s.dark,accent:s.accent}; } }
    defs.push({id:'bot'+defs.length,name:bn,brawler:bb,isBot:true,skin:sk,skill:0.32+Math.random()*0.3});
  }
  var state=C.createMatch({mode:mode,mapId:mapId,players:defs,countdownStart:3});
  G={ type:'local', state:state, localId:'local', mode:mode, mapId:mapId, paused:false, finishedHandled:false,
      particles:new window.BrawlRender.ParticleSystem(), input:makeInputState(), pendingEvents:[], lastTs:0, raf:0,
      camX:C.WORLD_W/2, camY:C.WORLD_H/2, W:window.innerWidth, H:window.innerHeight, dpr:1, lastCountdown:99, hudT:0, lastReward:null, emoteIdx:0, startStats:null, gemPickups:0 };
  enterGameScreen(); bindGameInputs();
  showVsSplash(state);
  toast('🤖 Offline-Match gegen Bots gestartet');
}
function startOnlineGame(data){
  stopGameLoop();
  try{ sessionStorage.setItem('brawlArenaSession',JSON.stringify({matchId:data.matchId,playerId:data.playerId})); }catch(e){}
  G={ type:'online', state:null, localId:data.playerId, matchId:data.matchId, mode:data.mode, mapId:data.mapId, paused:false, finishedHandled:false,
      particles:new window.BrawlRender.ParticleSystem(), input:makeInputState(), pendingEvents:[], lastTs:0, raf:0,
      camX:C.WORLD_W/2, camY:C.WORLD_H/2, W:window.innerWidth, H:window.innerHeight, dpr:1, lastCountdown:99, hudT:0, lastReward:null, emoteIdx:0, gemPickups:0, lastSent:0,
      rawState:null, rawArrival:0, interp:{}, predPos:null, predBuffer:[], predAcked:0, inputSeq:0, inputTimes:{}, lastAimAngle:undefined, lastPredShotAt:0, fpsEMA:60,
      net:{pingEMA:0,corrEMA:0,bytes:0,msgs:0,ticks:0,kbps:0,tickRate:0,winStart:performance.now()} };
  enterGameScreen(); bindGameInputs();
  $('queue-box').classList.add('hidden'); onlineRoom=null;
}
function startOnlineGamePending(matchId,playerId){
  G={ type:'online', state:null, localId:playerId, matchId:matchId, mode:'team', mapId:'crossroads', paused:false, finishedHandled:false,
      particles:new window.BrawlRender.ParticleSystem(), input:makeInputState(), pendingEvents:[], lastTs:0, raf:0,
      camX:C.WORLD_W/2, camY:C.WORLD_H/2, W:window.innerWidth, H:window.innerHeight, dpr:1, lastCountdown:99, hudT:0, lastReward:null, emoteIdx:0, gemPickups:0, lastSent:0, pendingMatch:true,
      rawState:null, rawArrival:0, interp:{}, predPos:null, predBuffer:[], predAcked:0, inputSeq:0, inputTimes:{}, lastAimAngle:undefined, lastPredShotAt:0, fpsEMA:60,
      net:{pingEMA:0,corrEMA:0,bytes:0,msgs:0,ticks:0,kbps:0,tickRate:0,winStart:performance.now()} };
  enterGameScreen(); bindGameInputs();
}
function enterGameScreen(){
  $$('.screen').forEach(function(s){ s.classList.toggle('active', s.id==='screen-game'); });
  currentScreen='game';
  $('hud').classList.remove('hidden');
  $('pause-overlay').classList.add('hidden'); $('result-overlay').classList.add('hidden'); $('countdown-overlay').classList.add('hidden');
  var isTouch=isMobileMode();
  $('touch-controls').classList.toggle('hidden',!isTouch);
  document.body.classList.toggle('mobile-mode',isTouch);
  if(!canvas){ resizeCanvasFn=initCanvas(); }
  resizeCanvasFn && resizeCanvasFn();
  if(G){ var r=canvas.getBoundingClientRect(); G.W=r.width||window.innerWidth; G.H=r.height||window.innerHeight; G.dpr=Math.min(2,window.devicePixelRatio||1); }
  $('hud-mode-label').textContent=C.MODES[G.mode].name;
  $('hud-super-name').textContent='SUPER';
  updateGraphicsUI();
  setCenterMsg('');
  clearKillFeed();
  G.lastTs=performance.now();
  cancelAnimationFrame(G.raf);
  G.raf=requestAnimationFrame(gameLoop);
  Audio8.init(); if(profile.settings.music) Audio8.startMusic();
}
function stopGameLoop(){
  if(G && G.raf) cancelAnimationFrame(G.raf);
  if(G){ G=null; }
  try{ sessionStorage.removeItem('brawlArenaSession'); }catch(e){}
}
function zoomFor(){
  var w=G?G.W:window.innerWidth, h=G?G.H:window.innerHeight;
  var isTouch=('ontouchstart' in window);
  // Deutlich näher rangezoomt: nur ~750 Welt-Pixel Breite sichtbar (vorher ~1150) -
  // man sieht viel weniger von der Karte, Gegner erscheinen erst in der Nähe, Figuren wirken größer.
  var targetW=isTouch?680:760, targetH=isTouch?440:480;
  return clamp(Math.min(w/targetW,h/targetH),0.35,2.4) * (w<560?0.92:1);
}
function screenToWorld(sx,sy){
  var z=zoomFor();
  return { x:G.camX+(sx-G.W/2)/z, y:G.camY+(sy-G.H/2)/z };
}

var inputsBound=false;
function bindGameInputs(){
  if(inputsBound) return; inputsBound=true;
  document.addEventListener('keydown',function(e){
    if(!G) return;
    var k=e.key.toLowerCase();
    if([' ','arrowup','arrowdown','arrowleft','arrowright'].indexOf(k)>=0) e.preventDefault();
    G.input.keys[k]=true;
    if(k===' '||k==='e'){ G.input.specialQueued=true; }
    if(k==='escape'){ togglePause(); }
    if(k==='v'){ setGraphics(is3DSetting()?'2d':'3d',true); var c3=$('game-canvas3d'); if(c3) c3.style.display=is3DSetting()?'block':'none'; if(canvas) canvas.style.display=is3DSetting()?'none':'block'; }
    if(k==='f9'){ e.preventDefault(); profile.settings.debugNet=!profile.settings.debugNet; saveProfile(); applySettings(); toast(profile.settings.debugNet?'📶 Netzwerk-Debug AN (F9 zum Ausblenden)':'📶 Netzwerk-Debug aus'); }
  });
  document.addEventListener('keyup',function(e){ if(G) G.input.keys[e.key.toLowerCase()]=false; });
  canvas=$('game-canvas');
  canvas.addEventListener('mousemove',function(e){
    if(!G) return; var r=canvas.getBoundingClientRect();
    G.input.mouseX=e.clientX-r.left; G.input.mouseY=e.clientY-r.top; G.input.aimSet=true;
  });
  canvas.addEventListener('mousedown',function(e){ if(G&&e.button===0){ G.input.mouseDown=true; G.input.aimSet=true; var r=canvas.getBoundingClientRect(); G.input.mouseX=e.clientX-r.left; G.input.mouseY=e.clientY-r.top; } });
  document.addEventListener('mouseup',function(){ if(G) G.input.mouseDown=false; });
  canvas.addEventListener('contextmenu',function(e){ e.preventDefault(); if(G) G.input.specialQueued=true; });
  var c3dEl=$('game-canvas3d');
  if(c3dEl){
    c3dEl.addEventListener('mousemove',function(e){ if(!G) return; var r=c3dEl.getBoundingClientRect(); G.input.mouseX=e.clientX-r.left; G.input.mouseY=e.clientY-r.top; G.input.aimSet=true; });
    c3dEl.addEventListener('mousedown',function(e){ if(G&&e.button===0){ G.input.mouseDown=true; G.input.aimSet=true; var r=c3dEl.getBoundingClientRect(); G.input.mouseX=e.clientX-r.left; G.input.mouseY=e.clientY-r.top; } });
    c3dEl.addEventListener('contextmenu',function(e){ e.preventDefault(); if(G) G.input.specialQueued=true; });
  }
  bindStick('stick-left','touchLeft'); bindStick('stick-right','touchRight');
  $('touch-super').addEventListener('pointerdown',function(e){ e.preventDefault(); if(G) G.input.specialQueued=true; });
  var tfBtn=$('touch-fire');
  if(tfBtn){
    tfBtn.addEventListener('pointerdown',function(e){ e.preventDefault(); try{ tfBtn.setPointerCapture(e.pointerId); }catch(err){} if(G) G.input.touchFire=true; });
    ['pointerup','pointercancel','lostpointercapture'].forEach(function(ev){ tfBtn.addEventListener(ev,function(){ if(G) G.input.touchFire=false; else { var gi=G; } }); });
    tfBtn.addEventListener('contextmenu',function(e){ e.preventDefault(); });
  }
  $('btn-pause').addEventListener('click',function(){ togglePause(); });
  $('btn-gfx').addEventListener('click',function(){ setGraphics(is3DSetting()?'2d':'3d',true); });
  $('btn-resume').addEventListener('click',function(){ togglePause(false); });
  $('btn-quit-match').addEventListener('click',function(){ quitMatch(); });
  $('btn-emote').addEventListener('click',function(){ useEmote(); });
  $('btn-again').addEventListener('click',function(){
    var mode=G?G.mode:'team', map=G?G.mapId:'crossroads', type=G?G.type:'local';
    cleanupGameState();
    if(type==='local') startLocalGame(mode,map);
    else { showScreen('lobby'); toast('Gehe in die Lobby und starte ein neues Schnellspiel!'); }
  });
  $('btn-result-menu').addEventListener('click',function(){ cleanupGameState(); showScreen('menu'); });
}
function bindStick(elId,key){
  var el=$(elId); if(!el) return; var knob=el.querySelector('.stick-knob'), activeId=null;
  function setFromCoords(clientX,clientY){
    var r=el.getBoundingClientRect(), cx=r.left+r.width/2, cy=r.top+r.height/2;
    var dx=clientX-cx, dy=clientY-cy, len=Math.sqrt(dx*dx+dy*dy)||1, max=r.width/2-8;
    var cl=Math.min(len,max); var ux=dx/len, uy=dy/len;
    knob.style.transform='translate(calc(-50% + '+(ux*cl)+'px), calc(-50% + '+(uy*cl)+'px))';
    if(G){ var mag=clamp(len/max,0,1); var dead=mag<0.16?0:1; G.input[key].x=ux*(dead?clamp((mag-0.16)/0.6,0,1):0); G.input[key].y=uy*(dead?clamp((mag-0.16)/0.6,0,1):0); G.input[key].active=true; }
  }
  function resetStick(){
    activeId=null; knob.style.transform='translate(-50%,-50%)';
    if(G){ G.input[key].x=0; G.input[key].y=0; G.input[key].active=false; }
  }
  function isMine(e){ return activeId!==null && (e.pointerId===undefined || e.pointerId===activeId); }
  // Pointer Events (moderne Browser) — Bewegungen global, damit der Finger den Stick verlassen darf.
  // Pointer Capture ist optional (einige Mobile-Browser werfen sonst einen Fehler und blockieren alles).
  el.addEventListener('pointerdown',function(e){
    e.preventDefault();
    activeId=(e.pointerId!==undefined?e.pointerId:1);
    try{ el.setPointerCapture(e.pointerId); }catch(err){}
    setFromCoords(e.clientX,e.clientY);
  });
  window.addEventListener('pointermove',function(e){ if(isMine(e)) setFromCoords(e.clientX,e.clientY); },{passive:true});
  window.addEventListener('pointerup',function(e){ if(isMine(e)) resetStick(); });
  window.addEventListener('pointercancel',function(e){ if(isMine(e)) resetStick(); });
  // Touch-Fallback für ältere Mobile-Browser ohne verlässliche Pointer Events
  el.addEventListener('touchstart',function(e){
    if(activeId!==null) return;
    var t=e.changedTouches[0]; if(!t) return;
    activeId='touch'+t.identifier;
    setFromCoords(t.clientX,t.clientY);
    e.preventDefault();
  },{passive:false});
  window.addEventListener('touchmove',function(e){
    if(!activeId || String(activeId).indexOf('touch')!==0) return;
    for(var i=0;i<e.changedTouches.length;i++){
      var t=e.changedTouches[i];
      if('touch'+t.identifier===String(activeId)){ setFromCoords(t.clientX,t.clientY); e.preventDefault(); }
    }
  },{passive:false});
  function touchEnd(e){
    if(!activeId || String(activeId).indexOf('touch')!==0) return;
    for(var i=0;i<e.changedTouches.length;i++){
      if('touch'+e.changedTouches[i].identifier===String(activeId)){ resetStick(); return; }
    }
  }
  window.addEventListener('touchend',touchEnd,{passive:true});
  window.addEventListener('touchcancel',touchEnd,{passive:true});
}
function cleanupGameState(){
  if(G && G.type==='online' && socket && G.matchId){ socket.emit('match:leave',{matchId:G.matchId}); }
  stopGameLoop();
  $('hud').classList.add('hidden'); $('touch-controls').classList.add('hidden');
  $('pause-overlay').classList.add('hidden'); $('result-overlay').classList.add('hidden');
  var vsEl=$('vs-overlay'); if(vsEl) vsEl.classList.add('hidden');
}
function quitMatch(){ cleanupGameState(); showScreen('lobby'); toast('Match verlassen. Zurück in der Lobby.'); }
function togglePause(force){
  if(!G) return;
  var paused = force!==undefined?force:!G.paused;
  G.paused=paused;
  $('pause-overlay').classList.toggle('hidden',!paused);
  $('btn-pause').textContent=paused?'▶':'⏸';
  $('pause-hint').textContent = G.type==='online' ? 'Online: Die Runde läuft auf dem Server weiter (Bots übernehmen bei Inaktivität kurz). Links siehst du weiter das Spiel.' : 'Offline: Das Spiel ist pausiert.';
  sfx('click');
}
function useEmote(){
  if(!G) return;
  var owned=profile.emotesOwned; if(!owned.length) owned=['wave'];
  G.emoteIdx=(G.emoteIdx||0)%owned.length;
  var id=owned[G.emoteIdx]; G.emoteIdx++;
  var em=null; D.EMOTES.forEach(function(e){ if(e.id===id) em=e; });
  var sym=em?em.symbol:'👋';
  var lp=findLocalPlayer(G.state);
  if(lp) G.particles.floater(lp.x,lp.y-44,sym,'#ffd60a');
  sfx('pickup');
  if(G.type==='online'&&socket) socket.emit('emote',{symbol:sym});
  toast('Emote: '+sym);
}

function nearestEnemyForAim(lp){
  var st=G.rawState||G.state; if(!st||!st.players||!lp) return null;
  var grid=C.mapById(st.mapId).grid;
  var best=null,bestD=1e9,bestLos=null,bestLosD=1e9;
  st.players.forEach(function(p){
    if(!p.alive||p.id===lp.id) return;
    var enemy = st.mode==='showdown' ? true : (p.team!==lp.team);
    if(!enemy) return;
    var d=Math.hypot(p.x-lp.x,p.y-lp.y);
    if(d<bestD){ bestD=d; best=p; }
    if(d<760 && !C.losBlocked(grid,lp.x,lp.y,p.x,p.y) && d<bestLosD){ bestLosD=d; bestLos=p; }
  });
  return bestLos||best;
}
function computeInput(){
  var lp=findLocalPlayer(G.state); if(!lp) return {mx:0,my:0,aimX:0,aimY:0,fire:false,special:false};
  var inp=G.input, mx=0,my=0;
  if(inp.keys['w']||inp.keys['arrowup']) my-=1;
  if(inp.keys['s']||inp.keys['arrowdown']) my+=1;
  if(inp.keys['a']||inp.keys['arrowleft']) mx-=1;
  if(inp.keys['d']||inp.keys['arrowright']) mx+=1;
  if(inp.touchLeft.active && (Math.abs(inp.touchLeft.x)>0.05||Math.abs(inp.touchLeft.y)>0.05)){ mx=inp.touchLeft.x; my=inp.touchLeft.y; }
  var len=Math.sqrt(mx*mx+my*my); if(len>1){ mx/=len; my/=len; }
  var aimX,aimY,fire=inp.mouseDown||inp.touchFire;
  if(inp.touchRight.active && (Math.abs(inp.touchRight.x)>0.18||Math.abs(inp.touchRight.y)>0.18)){
    aimX=lp.x+inp.touchRight.x*320; aimY=lp.y+inp.touchRight.y*320; fire=true;
    // Zielhilfe: Stick zeigt grob auf einen Gegner nah am Fadenkreuz -> Präzisions-Aim auf ihn snappen
    var tgtA=nearestEnemyForAim(lp);
    if(tgtA){
      var stickAng=Math.atan2(inp.touchRight.y,inp.touchRight.x);
      var dA=Math.atan2(tgtA.y-lp.y,tgtA.x-lp.x);
      var diff=Math.abs(dA-stickAng); while(diff>Math.PI) diff=Math.abs(diff-Math.PI*2);
      var distA=Math.hypot(tgtA.x-lp.x,tgtA.y-lp.y);
      if(diff<0.62 && distA<640){ aimX=tgtA.x+(tgtA.vx||0)*0.14; aimY=tgtA.y+(tgtA.vy||0)*0.14; }
    }
  } else if(inp.touchFire){
    // FEUER-Button (Handy): automatisches Zielen auf nächsten Gegner + Feuern
    var tgtB=nearestEnemyForAim(lp);
    if(tgtB && Math.hypot(tgtB.x-lp.x,tgtB.y-lp.y)<760){ aimX=tgtB.x+(tgtB.vx||0)*0.14; aimY=tgtB.y+(tgtB.vy||0)*0.14; }
    else { var aa=lp.aimAngle||0; aimX=lp.x+Math.cos(aa)*240; aimY=lp.y+Math.sin(aa)*240; }
    fire=true;
  } else if(inp.aimSet){
    var wpos=screenToWorld(inp.mouseX,inp.mouseY); aimX=wpos.x; aimY=wpos.y;
  } else {
    var a=lp.aimAngle||0; aimX=lp.x+Math.cos(a)*200; aimY=lp.y+Math.sin(a)*200;
  }
  var special=G.input.specialQueued; G.input.specialQueued=false;
  if(G.paused){ return {mx:0,my:0,aimX:aimX,aimY:aimY,fire:false,special:false}; }
  return { mx:mx,my:my,aimX:aimX,aimY:aimY,fire:fire,special:special };
}

var KILLFEED=[];
function clearKillFeed(){ KILLFEED=[]; var el=$('hud-killfeed'); if(el) el.innerHTML=''; }
function addKillFeed(html){
  return; // Kill-Feed-HUD entfernt auf Wunsch (Kills zählen weiterhin fürs Matchziel)
  var feed=$('hud-killfeed'); if(!feed) return;
  var div=document.createElement('div'); div.className='killfeed-item'; div.innerHTML=html; feed.appendChild(div);
  KILLFEED.push(div); if(KILLFEED.length>4){ var old=KILLFEED.shift(); old&&old.remove(); }
  setTimeout(function(){ if(div.parentNode){ div.style.transition='opacity .5s'; div.style.opacity='0'; setTimeout(function(){ div.remove(); },500);} },4200);
}
function processEvents(events){
  if(!G||!events||!events.length) return;
  var lp=findLocalPlayer(G.state);
  var qual=profile.settings.quality==='low'?0.35:1;
  function near(x,y,r){ return !lp||Math.hypot(lp.x-x,lp.y-y)<(r||800); }
  events.forEach(function(e){
    if(window.BrawlRender3D && is3DSetting()){ try{ window.BrawlRender3D.handleEvent(e,G.state,G.localId); }catch(err){} }
    switch(e.type){
      case 'shoot':
        // Eigene Schüsse werden lokal vorhergesagt (sofortiges Feedback) -> Server-Event nicht doppelt abspielen
        if(e.playerId!==G.localId && near(e.x,e.y,750)) sfx('shoot_'+(e.sound||''),{volume:0.55});
        break;
      case 'hit':
        if(qual>0.3) G.particles.burst(e.x,e.y,e.color||'#fff',e.crit?10:5,190,0.35,4,120);
        if(e.victimId===G.localId){ G.particles.floater(e.x,e.y-34,'-'+e.amount,'#ff5d8f'); sfx('hit',{pitch:0.7}); vibrate(25); }
        else if(lp && near(e.x,e.y,650)){ G.particles.floater(e.x,e.y-30,''+e.amount,e.crit?'#ffd60a':'#fff'); sfx('hit'); }
        break;
      case 'kill': {
        var kb=C.brawlerById((findPlayerById(G.state,e.victimId)||{}).brawler||'blaze');
        G.particles.burst(e.x,e.y,kb.color,26*qual+4,330,0.7,6,180);
        G.particles.addEffect({type:'ring',x:e.x,y:e.y,radius:90,color:kb.color,life:0.4});
        if(e.killerId===G.localId){ addKillFeed('☠️ <b>Du</b> hast <b>'+esc(e.victimName)+'</b> eliminiert!'); addMission('kills',1); sfx('kill'); vibrate([30,40,30]); }
        else if(e.victimId===G.localId){ addKillFeed('💀 <b>'+esc(e.killerName||'Umwelt')+'</b> hat dich eliminiert'); sfx('death'); vibrate(90); }
        else if(e.killerName) addKillFeed('⚔️ '+esc(e.killerName)+' → '+esc(e.victimName));
        break; }
      case 'explosion':
        G.particles.addEffect({type:'explosion',x:e.x,y:e.y,radius:e.radius||80,color:e.color,life:0.38});
        G.particles.burst(e.x,e.y,'#ff9f2e',Math.round(20*qual)+4,380,0.6,6,240);
        G.particles.burst(e.x,e.y,'#ffd60a',Math.round(10*qual)+2,240,0.4,4,100);
        if(near(e.x,e.y,900)) sfx('boom',{volume:near(e.x,e.y,450)?1:0.5});
        if(lp&&Math.hypot(lp.x-e.x,lp.y-e.y)<e.radius+80) vibrate(60);
        break;
      case 'super':
        sfx('super'); G.particles.addEffect({type:'ring',x:e.x,y:e.y,radius:130,color:'#ffd60a',life:0.45});
        if(e.playerId===G.localId) setCenterMsg('✦ SUPER! ✦');
        break;
      case 'pickup':
        if(e.playerId===G.localId){ sfx(e.kind==='gem'?'gem':'gem'); if(e.kind==='gem'){ G.gemPickups++; addMission('gems',1);} G.particles.burst(e.x,e.y,e.kind==='gem'?'#4cc9f0':'#ffb703',12,200,0.45,4,60); }
        else if(near(e.x,e.y,500)) G.particles.burst(e.x,e.y,'#4cc9f0',6,150,0.35,3,40);
        break;
      case 'heal': if(e.x!==undefined&&near(e.x,e.y,600)){ G.particles.floater(e.x,e.y-28,'+'+e.amount,'#52d273'); if(near(e.x,e.y,400)) sfx('heal'); } break;
      case 'healBurst': G.particles.addEffect({type:'ring',x:e.x,y:e.y,radius:280,color:'#52d273',life:0.5}); break;
      case 'regen': if(near(e.x,e.y,700)){ G.particles.burst(e.x,e.y-6,'#52d273',3,70,0.5,3,-60); if(e.playerId===G.localId) G.particles.floater(e.x,e.y-30,'+','#52d273'); } break;
      case 'freezeNova': G.particles.addEffect({type:'ring',x:e.x,y:e.y,radius:220,color:'#9be8ff',life:0.5}); sfx('boom',{volume:0.5}); break;
      case 'slam': G.particles.addEffect({type:'ring',x:e.x,y:e.y,radius:160,color:'#b5e48c',life:0.45}); sfx('boom',{volume:0.7}); break;
      case 'shieldHit': if(e.victimId===G.localId||near(e.x,e.y,500)) G.particles.burst(e.x,e.y,'#78dcff',5,160,0.3,3,80); break;
      case 'beam': G.particles.addEffect({type:'beam',x1:e.x1,y1:e.y1,x2:e.x2,y2:e.y2,color:e.color,life:0.35}); sfx('shoot_sniper'); break;
      case 'lightning': G.particles.addEffect({type:'lightning',x:e.x,y:e.y,x1:e.x1,y1:e.y1,life:0.35}); sfx('shoot_bolt'); break;
      case 'gemSpawn': G.particles.burst(e.x,e.y,'#4cc9f0',14,180,0.6,4,0); break;
      case 'safeHit': if(near(e.x,e.y,700)){ G.particles.burst(e.x,e.y,'#ffd166',6,220,0.3,4,120); sfx('safeHit'); } break;
      case 'safeDestroyed': G.particles.burst(e.x,e.y,'#ffd166',40,420,0.9,7,200); sfx('boom'); break;
      case 'respawn': if(e.playerId===G.localId){ sfx('respawn'); G.particles.addEffect({type:'ring',x:e.x,y:e.y,radius:70,color:'#52d273',life:0.4}); } break;
      case 'dot': if(qual>0.5&&Math.random()<0.5) G.particles.burst(e.x,e.y,e.color||'#fff',2,70,0.35,3,0); break;
      case 'spark': G.particles.burst(e.x,e.y,e.color||'#ccc',3,120,0.2,2,80); break;
      case 'goal': G.particles.burst(e.x,e.y,'#ffd60a',36,320,0.9,6,120); G.particles.burst(e.x,e.y,'#52d273',22,240,0.8,5,80); sfx('win'); setCenterMsg('⚽ TOR! '+e.score[0]+' : '+e.score[1]); setTimeout(function(){ if(G) setCenterMsg(''); },1800); break;
      case 'ballPickup': if(e.playerId===G.localId) sfx('pickup'); break;
      case 'ballKick': if(e.playerId!==G.localId) sfx('shoot'); break;
      case 'powerShot': if(e.playerId!==G.localId) sfx('boom',{volume:0.7}); G.particles.burst(e.x,e.y,'#ff9f2e',8,180,0.3,4,0); break;
      case 'roundStart': sfx('go'); setCenterMsg('⚔️ LOS GEHT’S!'); setTimeout(function(){ if(G) setCenterMsg(''); },1400); break;
    }
  });
}
function findPlayerById(state,id){ if(!state||!state.players) return null; for(var i=0;i<state.players.length;i++) if(state.players[i].id===id) return state.players[i]; return null; }

/* ===== Multiplayer v2: Delta anwenden, Prediction, Reconciliation, Interpolation ===== */
function showVsSplash(state){
  var el=$('vs-overlay'); if(!el||!state||!state.players) return;
  function card(p){ var b=C.brawlerById(p.brawler); return '<div class="vs-card'+(p.id===G.localId?' me':'')+'"><div>'+esc(p.name)+(p.id===G.localId?' (Du)':'')+'</div><div class="vs-brawl" style="color:'+b.color+'">'+esc(b.name)+'</div></div>'; }
  function col(players,label,color){ return '<div class="vs-col"><div class="vs-title" style="color:'+color+'">'+label+'</div>'+players.map(card).join('')+'</div>'; }
  var html='';
  var me=null; state.players.forEach(function(p){ if(p.id===G.localId) me=p; });
  if(state.mode==='duo' && me){
    var mates=state.players.filter(function(p){return p.team===me.team;});
    var otherTeams={}; state.players.forEach(function(p){ if(p.team!==me.team) otherTeams[p.team]=true; });
    var otherCount=Object.keys(otherTeams).length;
    html='<div class="vs-title">DUO-SHOWDOWN</div><div class="vs-wrap">'+col(mates,'DEIN TEAM','#6db3ff')+'<div class="vs-mid">VS</div><div class="vs-col"><div class="vs-title" style="color:#ff7aa8">'+otherCount+' GEGNER-TEAMS</div>'+state.players.filter(function(p){return p.team!==me.team&&p.id===p.id;}).filter(function(p,idx,arr){return arr.findIndex(function(q){return q.team===p.team;})===idx;}).map(card).join('')+'</div></div>';
  } else if(state.mode==='showdown' && me){
    html='<div class="vs-title">SOLO-SHOWDOWN</div><div class="vs-wrap">'+col([me],'DU','#ffd60a')+'<div class="vs-mid">VS</div><div class="vs-col"><div class="vs-title" style="color:#ff7aa8">'+(state.players.length-1)+' GEGNER</div>'+state.players.filter(function(p){return p.id!==me.id;}).slice(0,3).map(card).join('')+'</div></div>';
  } else {
    var t0=state.players.filter(function(p){return p.team===0;}).slice(0,3), t1=state.players.filter(function(p){return p.team===1;}).slice(0,3);
    html='<div class="vs-title">'+esc((C.MODES[state.mode]?C.MODES[state.mode].name:'MATCH').toUpperCase())+'</div><div class="vs-wrap">'+col(t0,'BLAU','#6db3ff')+'<div class="vs-mid">VS</div>'+col(t1,'ROT','#ff7aa8')+'</div>';
  }
  el.innerHTML=html; el.classList.remove('hidden');
  setTimeout(function(){ el.classList.add('hidden'); },2400);
}
function applyNetDelta(d){
  var st=G.rawState; if(!st||!d) return;
  if(d.players){
    Object.keys(d.players).forEach(function(pid){
      var p=findPlayerById(st,pid); var ch=d.players[pid];
      if(p){ for(var k in ch) p[k]=ch[k]; }
    });
  }
  if(d.projectiles!==undefined) st.projectiles=d.projectiles;
  if(d.gems!==undefined) st.gems=d.gems;
  if(d.zones!==undefined) st.zones=d.zones;
  if(d.pending!==undefined) st.pending=d.pending;
  if(d.ball!==undefined) st.ball=d.ball;
  if(d.safes!==undefined) st.safes=d.safes;
  if(d.scores!==undefined) st.scores=d.scores;
  if(d.gas!==undefined) st.gas=d.gas;
  if(d.timeLeft!==undefined) st.timeLeft=d.timeLeft;
  if(d.countdownStart!==undefined) st.countdownStart=d.countdownStart;
  if(d.finished!==undefined) st.finished=d.finished;
  if(d.winner!==undefined) st.winner=d.winner;
  if(d.endReason!==undefined) st.endReason=d.endReason;
}
function predictStep(pos, inp, dt, lp){
  if(!lp||dt<=0) return;
  var b=C.brawlerById(lp.brawler), grid=C.mapById(G.mapId).grid;
  var tile=C.tileAt(grid,pos.x,pos.y);
  var mul=1;
  if(lp.slowT>0) mul*=0.55;
  if(lp.freezeT>0) mul*=0.15;
  if(tile==='~') mul*=0.62;
  if(lp.inBush) mul*=0.92;
  if(lp.invisT>0) mul*=1.22;
  var mx=clamp(inp.mx||0,-1,1), my=clamp(inp.my||0,-1,1);
  var ml=Math.sqrt(mx*mx+my*my); if(ml>1){ mx/=ml; my/=ml; }
  var spd=b.speed*mul*(1+(lp.cubes||0)*0.03);
  var nx=pos.x+mx*spd*dt, ny=pos.y+my*spd*dt;
  if(!C.isWall(grid,nx,pos.y,lp.radius-2)) pos.x=nx;
  if(!C.isWall(grid,pos.x,ny,lp.radius-2)) pos.y=ny;
  pos.x=clamp(pos.x,lp.radius+2,C.WORLD_W-lp.radius-2);
  pos.y=clamp(pos.y,lp.radius+2,C.WORLD_H-lp.radius-2);
}
function handleAck(ackMap, now){
  if(!ackMap||!G.rawState) return;
  var seq=ackMap[G.localId];
  if(seq && G.inputTimes && G.inputTimes[seq]!==undefined && G.net){
    var rtt=now-G.inputTimes[seq];
    G.net.pingEMA=G.net.pingEMA?G.net.pingEMA*0.8+rtt*0.2:rtt;
  }
  if(!seq || seq<=(G.predAcked||0)) return;
  // Alle Eingaben bis seq sind serverseitig verarbeitet -> verwerfen
  G.predAcked=seq;
  if(G.inputTimes){ Object.keys(G.inputTimes).forEach(function(k){ if(+k<=seq) delete G.inputTimes[k]; }); }
  G.predBuffer=(G.predBuffer||[]).filter(function(i){ return i.seq>seq; });
  var lp=findLocalPlayer(G.rawState);
  if(!lp||!lp.alive){ G.predPos=null; return; }
  if(!G.predPos){ G.predPos={x:lp.x,y:lp.y}; return; }
  // Reconciliation: autoritative Position + alle noch ausstehenden Eingaben erneut anwenden
  var pos={x:lp.x,y:lp.y};
  var buf=G.predBuffer;
  for(var i=0;i<buf.length;i++){
    var nextT=(i+1<buf.length)?buf[i+1].t:now;
    predictStep(pos, buf[i], clamp((nextT-buf[i].t)/1000,0.001,0.1), lp);
  }
  var err=Math.hypot(pos.x-G.predPos.x,pos.y-G.predPos.y);
  if(G.net) G.net.corrEMA=G.net.corrEMA?G.net.corrEMA*0.8+err*0.2:err;
  if(err>30){ G.predPos.x=pos.x; G.predPos.y=pos.y; }
  else { G.predPos.x+=(pos.x-G.predPos.x)*0.65; G.predPos.y+=(pos.y-G.predPos.y)*0.65; }
}
function pushInterpSamples(snap, now){
  if(!G.interp) G.interp={};
  snap.players.forEach(function(p){
    if(p.id===G.localId) return;
    var arr=G.interp[p.id];
    if(!arr){ arr=[]; G.interp[p.id]=arr; }
    var last=arr[arr.length-1];
    if(last && (Math.abs(last.x-p.x)>300||Math.abs(last.y-p.y)>300||last.alive!==p.alive)) arr.length=0;
    arr.push({t:now,x:p.x,y:p.y,aim:p.aimAngle,walk:p.walkPhase,moving:p.moving,alive:p.alive});
    while(arr.length>24) arr.shift();
  });
}
function interpPlayerPos(p, renderT){
  var arr=G.interp&&G.interp[p.id];
  if(!arr||!arr.length) return;
  if(renderT<=arr[0].t){ p.x=arr[0].x; p.y=arr[0].y; p.aimAngle=arr[0].aim; return; }
  var i=arr.length-1;
  while(i>0 && arr[i].t>renderT) i--;
  var a=arr[i], b=arr[Math.min(i+1,arr.length-1)];
  if(b===a||b.t===a.t){ p.x=a.x; p.y=a.y; p.aimAngle=a.aim; p.walkPhase=a.walk; p.moving=a.moving; return; }
  var k=clamp((renderT-a.t)/(b.t-a.t),0,1);
  p.x=a.x+(b.x-a.x)*k; p.y=a.y+(b.y-a.y)*k;
  p.walkPhase=a.walk+(b.walk-a.walk)*k;
  p.moving=b.moving;
  var da=b.aim-a.aim;
  while(da>Math.PI) da-=Math.PI*2;
  while(da<-Math.PI) da+=Math.PI*2;
  p.aimAngle=a.aim+da*k;
}
function prepareOnlineRenderState(now){
  var raw=G.rawState;
  if(!raw) return G.state;
  var st=Object.assign({},raw);
  st.players=(raw.players||[]).map(function(p){ return Object.assign({},p); });
  st.projectiles=(raw.projectiles||[]).map(function(p){ return Object.assign({},p); });
  var renderT=now-INTERP_DELAY_MS;
  st.players.forEach(function(p){
    if(p.id===G.localId){
      if(!G.predPos && p.alive) G.predPos={x:p.x,y:p.y};
      if(G.predPos && p.alive){ p.x=G.predPos.x; p.y=G.predPos.y; }
      if(G.lastAimAngle!==undefined) p.aimAngle=G.lastAimAngle;
    } else {
      interpPlayerPos(p, renderT);
    }
  });
  var age=clamp((now-(G.rawArrival||now))/1000,0,0.06);
  if(age>0) st.projectiles.forEach(function(pr){ pr.x+=pr.vx*age; pr.y+=pr.vy*age; });
  return st;
}
function maybeLocalShotFeedback(inp, lp, now){
  if(!inp.fire) return;
  var b=C.brawlerById(lp.brawler);
  var rate=(b.fireRate||0.5)*1000;
  if(now-(G.lastPredShotAt||0)<rate*0.9) return;
  G.lastPredShotAt=now;
  sfx('shoot_'+b.sound,{volume:0.85});
  if(profile.settings.quality!=='low' && G.lastAimAngle!==undefined){
    var gx=G.predPos.x+Math.cos(G.lastAimAngle)*34, gy=G.predPos.y+Math.sin(G.lastAimAngle)*34;
    G.particles.burst(gx,gy-12,'#ffe45e',3,120,0.15,3,0);
  }
}

function gameLoop(ts){
  if(!G) return;
  G.raf=requestAnimationFrame(gameLoop);
  var dt=Math.min(0.05,(ts-G.lastTs)/1000||0.016); G.lastTs=ts;
  if(dt>0) G.fpsEMA=G.fpsEMA?G.fpsEMA*0.92+(1/dt)*0.08:G.fpsEMA;
  var state=G.state;
  if(G.type==='local' && state){
    if(!G.paused){
      var steps=Math.max(1,Math.ceil(dt/(1/60)));
      var inp=computeInput();
      var lp=findLocalPlayer(state); if(lp) lp.input={mx:inp.mx,my:inp.my,aimX:inp.aimX,aimY:inp.aimY,fire:inp.fire,special:inp.special};
      var allEvents=[];
      for(var s=0;s<steps;s++){ C.stepMatch(state,dt/steps); if(state.events&&state.events.length) allEvents=allEvents.concat(state.events.slice()); if(state.finished) break; }
      processEvents(allEvents);
    }
  } else if(G.type==='online' && state){
    if(!G.paused && !state.finished){
      var now=performance.now();
      var inpNow=computeInput();
      var lpRaw=findLocalPlayer(G.rawState||state);
      var inCountdown=G.rawState && G.rawState.countdownStart>0;
      if(lpRaw && lpRaw.alive && !inCountdown){
        // Client-Side Prediction: eigene Bewegung sofort lokal anwenden (kein Warten auf Server)
        if(!G.predPos) G.predPos={x:lpRaw.x,y:lpRaw.y};
        predictStep(G.predPos, inpNow, dt, lpRaw);
        G.lastAimAngle=Math.atan2(inpNow.aimY-G.predPos.y, inpNow.aimX-G.predPos.x);
        maybeLocalShotFeedback(inpNow, lpRaw, now);
      } else if(lpRaw && !lpRaw.alive){
        G.predPos=null;
      }
      if(now-(G.lastSent||0)>16){
        G.lastSent=now;
        G.inputSeq=(G.inputSeq||0)+1;
        var rec={seq:G.inputSeq,t:now,mx:inpNow.mx,my:inpNow.my,aimX:inpNow.aimX,aimY:inpNow.aimY,fire:inpNow.fire,special:inpNow.special};
        (G.predBuffer=G.predBuffer||[]).push(rec);
        G.inputTimes=G.inputTimes||{}; G.inputTimes[rec.seq]=now;
        if(socket&&socket.connected) socket.emit('input',Object.assign({matchId:G.matchId,seq:rec.seq},inpNow));
      }
      if(G.pendingEvents.length){ processEvents(G.pendingEvents.splice(0,G.pendingEvents.length)); }
    } else if(G.pendingEvents.length){ processEvents(G.pendingEvents.splice(0,G.pendingEvents.length)); }
  }
  if(!state){ return; }
  if(state.countdownStart>0){
    var cnum=Math.ceil(state.countdownStart);
    $('countdown-overlay').classList.remove('hidden');
    $('countdown-num').textContent=cnum;
    $('countdown-mode').textContent=C.MODES[state.mode].name+' · '+C.mapById(state.mapId).name;
    if(cnum!==G.lastCountdown){ G.lastCountdown=cnum; sfx('countdown'); }
  } else { $('countdown-overlay').classList.add('hidden'); if(G.lastCountdown!==0){ G.lastCountdown=0; } }

  var renderState=(G.type==='online')?prepareOnlineRenderState(ts):state;
  var lp2=findLocalPlayer(renderState);
  var tx=C.WORLD_W/2, ty=C.WORLD_H/2;
  if(lp2){ tx=lp2.x; ty=lp2.y; }
  else if(state.players&&state.players.length){ tx=state.players[0].x; ty=state.players[0].y; }
  G.camX+=(tx-G.camX)*Math.min(1,dt*9); G.camY+=(ty-G.camY)*Math.min(1,dt*9);
  var z=zoomFor(); var hw=G.W/2/z, hh=G.H/2/z;
  G.camX = C.WORLD_W< hw*2 ? C.WORLD_W/2 : clamp(G.camX,hw,C.WORLD_W-hw);
  G.camY = C.WORLD_H< hh*2 ? C.WORLD_H/2 : clamp(G.camY,hh,C.WORLD_H-hh);

  G.particles.update(dt);
  drawGame(renderState);
  G.hudT+=dt; if(G.hudT>0.09){ G.hudT=0; updateHUD(renderState); }
  if(state.finished && !G.resultShown){ G.resultShown=true; onMatchFinished(renderState); }
}
var gfx3dWarned=false;
function drawGame(state){
  if(!canvas){ canvas=$('game-canvas'); ctx2d=canvas.getContext('2d'); }
  var w=G.W,h=G.H;
  var c3d=$('game-canvas3d');
  if(is3DSetting() && G.mode!=='ball' && window.BrawlRender3D && window.THREE){ // Ballspiel läuft in 2D (Ball/Tore sind 2D gezeichnet)
    var ok3d=false;
    try{ ok3d=window.BrawlRender3D.init(c3d); }catch(e){ ok3d=false; console.error('BRAWL 3D init failed',e); }
    if(ok3d){
      if(!G._gfxQualityApplied){ window.BrawlRender3D.setQuality(profile.settings.quality); G._gfxQualityApplied=true; }
      canvas.style.display='none'; if(c3d) c3d.style.display='block';
      var rendered3d=false;
      try{ rendered3d=window.BrawlRender3D.render({state:state,camX:G.camX,camY:G.camY,localId:G.localId,time:performance.now()/1000,W:w,H:h,dpr:G.dpr||1}); }catch(e){ rendered3d=false; console.error('BRAWL 3D render failed',e); }
      if(rendered3d) return;
    }
    if(!gfx3dWarned){ gfx3dWarned=true; toast('⚠️ 3D konnte nicht starten (WebGL?) — zurück zu 2D.','error'); }
    setGraphics('2d',false);
  }
  if(c3d) c3d.style.display='none';
  canvas.style.display='block';
  ctx2d.setTransform(G.dpr||1,0,0,G.dpr||1,0,0);
  ctx2d.clearRect(0,0,w,h);
  window.BrawlRender.draw(ctx2d,{state:state,camX:G.camX,camY:G.camY,zoom:zoomFor(),W:w,H:h,particles:G.particles,localId:G.localId,time:performance.now()/1000});
}
function updateHUD(state){
  var lp=findLocalPlayer(state); if(!lp) return;
  $('hud-name').textContent=lp.name+' · '+C.brawlerById(lp.brawler).name;
  var dbgEl=$('hud-debug');
  if(dbgEl){
    var dbgOn=!!profile.settings.debugNet;
    dbgEl.classList.toggle('hidden',!dbgOn);
    if(dbgOn && G.net){
      dbgEl.textContent='FPS '+Math.round(G.fpsEMA||0)+' · Ping '+Math.round(G.net.pingEMA||0)+'ms\n'
        +'Server-Tick '+(G.net.tickRate||0)+'/s · Netz '+G.net.kbps+' kbit/s\n'
        +'Interp '+INTERP_DELAY_MS+'ms · Korrektur Ø'+(G.net.corrEMA?G.net.corrEMA.toFixed(1):'0')+'px\n'
        +'Spieler '+(state.players?state.players.length:0)+' · Tick '+(state.tick||0);
    }
  }
  var frac=clamp(lp.hp/lp.maxHp,0,1);
  var hpEl=$('hud-hp'); hpEl.style.width=(frac*100)+'%';
  hpEl.parentNode.classList.toggle('low',frac<0.3);
  $('hud-hp-text').textContent=lp.alive?Math.ceil(lp.hp)+' / '+lp.maxHp:'💀 Respawn '+Math.ceil(lp.respawnT||0)+'s';
  $('hud-timer').textContent=mmss(state.timeLeft);
  $('hud-timer').classList.toggle('low',state.timeLeft<30&&state.timeLeft>0);
  var ammoHTML='';
  var b=C.brawlerById(lp.brawler);
  for(var i=0;i<3;i++){
    var fill = i<lp.ammo?100:(i===lp.ammo? clamp((lp.reloadT/b.reload)*100,0,100):0);
    ammoHTML+='<div class="pip'+(fill>=100?' full':'')+'"><div style="width:'+fill+'%"></div></div>';
  }
  $('hud-ammo').innerHTML=ammoHTML;
  var pct=Math.floor(lp.superCharge||0);
  var ring=$('hud-super-ring'); ring.style.setProperty('--p',(pct/100).toFixed(2)); ring.classList.toggle('ready',pct>=100);
  $('hud-super-pct').textContent=pct>=100?'✦':pct+'%';
  $('hud-super-name').textContent=C.brawlerById(lp.brawler).superName+(pct>=100?' [LEERTASTE]':'');
  $('hud-super-name').classList.toggle('ready',pct>=100);
  var tsBtn=$('touch-super'); if(tsBtn) tsBtn.disabled=pct<100;
  // Spielerliste mit Kill-Zählern wurde auf Wunsch entfernt (HUD bleibt schlank).
  var scores=$('hud-scores'), obj=$('hud-obj');
  if(state.mode==='team'){
    scores.innerHTML='<span class="score-chip blue">🔵 '+state.scores.teamKills[0]+'</span><span class="score-chip red">'+state.scores.teamKills[1]+' 🔴</span>';
    obj.textContent='Ziel: 10 Eliminierungen';
  } else if(state.mode==='gems'){
    var tg=[0,0]; state.players.forEach(function(p){ if(p.alive) tg[p.team]+=p.gems; });
    scores.innerHTML='<span class="score-chip blue">🔵 💎 '+tg[0]+'</span><span class="score-chip red">💎 '+tg[1]+' 🔴</span>';
    if(state.scores.countdownTeam>=0){ obj.textContent='🔵/🔴 '+(state.scores.countdownTeam===0?'Blau':'Rot')+' hält 10 Juwelen! '+Math.ceil(state.scores.countdown)+'s'; }
    else obj.textContent='Sammle Juwelen in der Mine & bei Gegnern!';
  } else if(state.mode==='heist'){
    var s0=state.safes[0],s1=state.safes[1];
    scores.innerHTML='<span class="score-chip blue">🔐 '+Math.max(0,Math.ceil(s0.hp))+'</span><span class="score-chip red">'+Math.max(0,Math.ceil(s1.hp))+' 🔐</span>';
    obj.textContent=lp.team===0?'Zerstöre den ROTEN Tresor!':'Zerstöre den BLAUEN Tresor!';
  } else if(state.mode==='showdown'){
    var alive=state.players.filter(function(p){return p.alive;}).length;
    scores.innerHTML='<span class="score-chip gold">👥 '+alive+' übrig</span><span class="score-chip">⬢ '+lp.cubes+'</span>';
    obj.textContent=state.gas.active?'⚠️ Gas kommt! Zur Mitte!':'Letzter Überlebender gewinnt!';
  } else if(state.mode==='duo'){
    var teams={}; state.players.forEach(function(p){ teams[p.team]=teams[p.team]||p.alive||p.respawnT>0; });
    var teamsLeft=Object.keys(teams).filter(function(t){return teams[t];}).length;
    var mate=null; state.players.forEach(function(p){ if(p.id!==lp.id&&p.team===lp.team) mate=p; });
    scores.innerHTML='<span class="score-chip gold">👬 '+teamsLeft+' Teams übrig</span><span class="score-chip">⬢ '+lp.cubes+'</span>';
    if(!lp.alive && lp.respawnT>0) obj.textContent='💚 Teamkollege belebt dich in '+Math.ceil(lp.respawnT)+'s wieder…';
    else if(mate && !mate.alive && mate.respawnT>0) obj.textContent='💚 Teamkollege ist in '+Math.ceil(mate.respawnT)+'s zurück!';
    else obj.textContent=state.gas.active?'⚠️ Gas kommt! Zusammen bleiben!':'Letztes Team gewinnt!';
  } else if(state.mode==='ball'){
    var bs=(state.ball&&state.ball.score)||[0,0];
    scores.innerHTML='<span class="score-chip blue">🔵 ⚽ '+bs[0]+'</span><span class="score-chip red">⚽ '+bs[1]+' 🔴</span>';
    var hasBall=state.ball&&state.ball.ownerId===lp.id;
    obj.textContent=hasBall?'⚽ Du hast den Ball! Schieß aufs Tor!':(state.ball&&state.ball.ownerId?'⚽ Ball wird gedribbelt…':'⚽ Schnapp dir den Ball in der Mitte!');
  }
}
function showResultRewards(reward){
  if(!reward) return;
  var el=$('result-rewards'); if(!el) return;
  el.innerHTML='<span class="reward-chip">🪙 +'+fmt(reward.coins)+'</span><span class="reward-chip">✨ +'+fmt(reward.xp)+' XP</span><span class="reward-chip">🏆 '+(reward.trophies>=0?'+':'')+reward.trophies+'</span>';
}
function onMatchFinished(state){
  var lp=findLocalPlayer(state);
  var winner=state.winner||{};
  var won=false, lost=false, draw=winner.type==='draw';
  if(winner.type==='team'){ won=winner.team===lp.team; lost=!won; }
  if(winner.type==='player'){ won=winner.playerId===lp.id; lost=!won; }
  var rows=state.players.slice().sort(function(a,b){ return (b.kills-a.kills)||(b.damageDealt-a.damageDealt); });
  if(state.mode==='showdown'||state.mode==='duo') rows=state.players.slice().sort(function(a,b){
    var aw=winner.playerId===a.id?1:0, bw=winner.playerId===b.id?1:0;
    return (bw-aw)||(((b.alive?1:0)-(a.alive?1:0)))||(b.kills-a.kills)||(b.hp-a.hp);
  });
  var html='<tr><th>Spieler</th><th>Kämpfer</th><th>☠️</th><th>Schaden</th><th>💀</th></tr>';
  rows.forEach(function(p){
    html+='<tr'+(p.id===G.localId?' class="me"':'')+'><td>'+esc(p.name)+(p.id===G.localId?' (Du)':'')+'</td><td>'+esc(C.brawlerById(p.brawler).name)+'</td><td>'+p.kills+'</td><td>'+fmt(p.damageDealt)+'</td><td>'+p.deaths+'</td></tr>';
  });
  $('result-table').innerHTML=html;
  $('result-reason').textContent=state.endReason||'';
  var titleEl=$('result-title');
  if(draw){ titleEl.textContent='🤝 UNENTSCHIEDEN'; titleEl.className=''; }
  else if(won){ titleEl.textContent=G.type==='online'?'🏆 SEITE GEWONNEN!':'🎉 SIEG!'; titleEl.className='win'; }
  else { titleEl.textContent='😢 NIEDERLAGE'; titleEl.className='lose'; }
  if(G.type==='local'){
    var coins=40+lp.kills*12+Math.round(lp.damageDealt/120)+(won?90:(lost?15:0));
    var xp=30+lp.kills*8+(won?60:0)+(G.mode==='gems'?(lp.gemsCollected||0)*6:0);
    var trophies=0; if(won) trophies=(G.mode==='showdown'||G.mode==='duo')?14:9; else if(lost) trophies=(G.mode==='showdown'||G.mode==='duo')?(lp.kills>=3?0:-2):-4;
    profile.coins+=coins; profile.xp+=xp; profile.passXp=(profile.passXp||0)+xp; profile.trophies=Math.max(0,profile.trophies+trophies);
    profile.level=levelFromXp(profile.xp); profile.kills+=lp.kills; profile.deaths+=lp.deaths; profile.matches++; profile.totalDamage+=Math.round(lp.damageDealt);
    if(won) profile.wins++; else if(lost) profile.losses++; else profile.draws++;
    if(won){ profile.modeWins=profile.modeWins||{}; profile.modeWins[G.mode]=(profile.modeWins[G.mode]||0)+1; }
    G.lastReward={coins:coins,xp:xp,trophies:trophies,won:won,lost:lost,draw:draw};
    showResultRewards(G.lastReward);
  } else {
    if(G.lastReward) showResultRewards(G.lastReward);
    else $('result-rewards').innerHTML='<span class="reward-chip">Belohnung wird vom Server gutgeschrieben…</span>';
  }
  addMission('damage',Math.round(lp.damageDealt||0)); addMission('matches',1);
  if(won){ addMission('wins',1); if(G.mode==='heist') addMission('heistWins',1); if(G.mode==='gems') addMission('gemWins',1); }
  if(G.mode==='showdown'){
    var rank=rows.findIndex(function(p){return p.id===G.localId;});
    if(rank>=0&&rank<3) addMission('showTop3',1);
  }
  saveProfile(); saveMissions(); syncCurrencies();
  if(G.type==='online') syncProfileToServer();
  sfx(won?'win':(draw?'pickup':'lose')); vibrate(won?[60,60,120]:80);
  setTimeout(function(){ if(G){ $('result-overlay').classList.remove('hidden'); setCenterMsg(''); } },650);
}

/* ================= START ================= */
function init(){
  function onResize(){ if(!canvas) return; var w=canvas.clientWidth||innerWidth,h=canvas.clientHeight||innerHeight; var dpr=Math.min(2,devicePixelRatio||1); canvas.width=Math.round(w*dpr); canvas.height=Math.round(h*dpr); if(G){G.W=w;G.H=h;G.dpr=dpr;} }
  window.addEventListener('resize',onResize); resizeCanvasFn=onResize;
  var c=$('game-canvas'); if(c){ canvas=c; ctx2d=c.getContext('2d'); }
  bindGameInputs();
  applySettings();
  try{ new MutationObserver(function(){ refreshPortraits(document); }).observe(document.body,{childList:true,subtree:true}); }catch(e){}
  syncCurrencies(); renderMenu(); renderLobby(); refreshPortraits(document);
  connectSocket();
  setTimeout(function(){ var v=$('loading-veil'); v.style.opacity='0'; setTimeout(function(){ v.style.display='none'; },420); },450);
  window.addEventListener('beforeunload',function(){ saveProfile(); saveMissions(); });
}
if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',init);
else init();
})();
