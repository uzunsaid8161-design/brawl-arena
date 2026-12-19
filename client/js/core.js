/* core.js - aus der Einzeldatei extrahiert (Architektur-Trennung). */
/* ===== public/js/core.js ===== */
/*
 * BRAWL ARENA - Spielkern (shared between Browser and Node.js Server)
 * Diese Datei enthaelt saemtliche Spiellogik: Kaempfer, Karten, Modi,
 * Physik, Projektile, Bots-KI, Schaden, Supers, Respawn, Juwelen,
 * Tresorraub und Showdown-Gas. Sie wird im Browser als globales
 * "BrawlCore" geladen und serverseitig per require() importiert,
 * damit Offline- und Online-Spiel exakt dieselben Regeln nutzen.
 */
(function (global) {
  'use strict';

  var TILE = 48, COLS = 44, ROWS = 28; // groessere Karten (vorher 32x20): mehr Platz, Spieler sehen weniger von der Umgebung
  var WORLD_W = TILE * COLS, WORLD_H = TILE * ROWS;

  /* ================= KAEMPFER (12) ================= */
  var BRAWLERS = [
    { id:'blaze', name:'Blaze', title:'Der Feuerkopf', desc:'Feurige Schrotflinten-Schüsse mit Verbrennung.', hp:4200, speed:255, range:430, dmg:300, pellets:5, spread:0.30, reload:1.5, fireRate:0.55, projSpeed:780, splash:0, pierce:0, effect:'burn', radius:22, color:'#ff6b35', dark:'#c9371d', accent:'#ffd23f', proj:'#ff9f2e', accessory:'flame', sound:'fire', rarity:'Selten', costCoins:0, costGems:0, starter:true, superName:'Meteorregen', superDesc:'5 Meteore hageln auf die Zielzone.' },
    { id:'frost', name:'Frost', title:'Königin der Kälte', desc:'Eissplitter verlangsamen Gegner spürbar.', hp:4000, speed:260, range:520, dmg:380, pellets:3, spread:0.12, reload:1.4, fireRate:0.5, projSpeed:820, splash:0, pierce:0, effect:'slow', radius:22, color:'#4cc9f0', dark:'#1d7fb8', accent:'#eafcff', proj:'#9be8ff', accessory:'crown', sound:'ice', rarity:'Selten', costCoins:0, costGems:0, starter:true, superName:'Frostnova', superDesc:'Eisring friert Gegner ein und verlangsamt sie stark.' },
    { id:'shadow', name:'Shadow', title:'Der Unsichtbare', desc:'Flinke Dolche, wird im Busch & per Super unsichtbar.', hp:3600, speed:320, range:360, dmg:520, pellets:1, spread:0, reload:1.1, fireRate:0.38, projSpeed:950, splash:0, pierce:0, effect:null, radius:21, color:'#57607a', dark:'#23273a', accent:'#c084fc', proj:'#d8b4fe', accessory:'hood', sound:'slash', rarity:'Episch', costCoins:1500, costGems:0, starter:false, superName:'Schattenform', superDesc:'4s unsichtbar, schneller und mit Schutzschild.' },
    { id:'rocket', name:'Rocket', title:'Sprengmeister', desc:'Explosive Raketen mit Flächenschaden.', hp:4600, speed:240, range:560, dmg:620, pellets:1, spread:0, reload:2.0, fireRate:0.9, projSpeed:620, splash:95, pierce:0, effect:null, radius:23, color:'#ef476f', dark:'#a4133c', accent:'#ffd166', proj:'#ff8fa3', accessory:'rocketpack', sound:'rocket', rarity:'Episch', costCoins:2000, costGems:0, starter:false, superName:'Nuke-Rakete', superDesc:'Eine riesige Rakete mit gewaltiger Explosion.' },
    { id:'thunder', name:'Thunder', title:'Sturmkind', desc:'Extrem schnelle Blitzprojektile.', hp:3800, speed:285, range:540, dmg:340, pellets:2, spread:0.05, reload:1.2, fireRate:0.34, projSpeed:1250, splash:30, pierce:1, effect:null, radius:21, color:'#ffd23f', dark:'#c9930a', accent:'#fff3b0', proj:'#ffe45e', accessory:'bolt', sound:'bolt', rarity:'Selten', costCoins:0, costGems:0, starter:true, superName:'Gewitter', superDesc:'Blitze schlagen bei bis zu 3 Gegnern ein.' },
    { id:'bruno', name:'Bruno', title:'Der Tank', desc:'Riesige Lebenspunkte, langsamer Nahkämpfer.', hp:8200, speed:208, range:210, dmg:780, pellets:1, spread:0.06, reload:1.6, fireRate:0.7, projSpeed:900, splash:55, pierce:0, effect:null, radius:27, color:'#8ac926', dark:'#4d7c0f', accent:'#d9ed92', proj:'#b5e48c', accessory:'helmet', sound:'slam', rarity:'Selten', costCoins:0, costGems:0, starter:true, superName:'Rampage', superDesc:'Schild + Beben um ihn herum mit Rückstoss.' },
    { id:'nova', name:'Nova', title:'Gravitätshexe', desc:'Plasmakugeln ziehen Gegner an.', hp:4100, speed:250, range:500, dmg:360, pellets:2, spread:0.09, reload:1.5, fireRate:0.48, projSpeed:800, splash:40, pierce:0, effect:null, radius:22, color:'#9b5de5', dark:'#5e2ea6', accent:'#f15bb5', proj:'#c77dff', accessory:'orb', sound:'plasma', rarity:'Episch', costCoins:2500, costGems:0, starter:false, superName:'Gravitationsbombe', superDesc:'Bombe zieht Gegner an und explodiert.' },
    { id:'viper', name:'Viper', title:'Giftmischerin', desc:'Giftpfeile lassen Gegner über Zeit verbluten.', hp:3900, speed:275, range:510, dmg:300, pellets:1, spread:0, reload:1.3, fireRate:0.42, projSpeed:880, splash:0, pierce:0, effect:'poison', radius:21, color:'#06d6a0', dark:'#048f6a', accent:'#caffbf', proj:'#7bf1a8', accessory:'snake', sound:'poison', rarity:'Episch', costCoins:1800, costGems:0, starter:false, superName:'Giftwolke', superDesc:'Giftzone schädigt Gegner 5 Sekunden lang.' },
    { id:'boulder', name:'Boulder', title:'Felsbrocken', desc:'Steine mit Splash, Super rollt durch alles.', hp:5600, speed:230, range:470, dmg:700, pellets:1, spread:0, reload:1.9, fireRate:0.85, projSpeed:660, splash:80, pierce:0, effect:null, radius:24, color:'#b08968', dark:'#7f5539', accent:'#ede0d4', proj:'#ddb892', accessory:'rock', sound:'rock', rarity:'Selten', costCoins:800, costGems:0, starter:false, superName:'Rollender Felsen', superDesc:'Riesiger Felsen durchbohrt alle Gegner.' },
    { id:'pixie', name:'Pixie', title:'Heilfee', desc:'Heilt Verbündete und schädigt Gegner.', hp:3600, speed:270, range:480, dmg:260, pellets:2, spread:0.08, reload:1.3, fireRate:0.5, projSpeed:820, splash:0, pierce:0, effect:null, heal:420, radius:21, color:'#ff8fab', dark:'#c9184a', accent:'#ffe5ec', proj:'#ffb3c6', accessory:'wing', sound:'heal', rarity:'Episch', costCoins:2200, costGems:0, starter:false, superName:'Heilsegen', superDesc:'Heilt & schützt alle Verbündeten in der Nähe.' },
    { id:'hawk', name:'Hawk', title:'Scharfschütze', desc:'Längste Reichweite, Schüsse durchbohren Gegner.', hp:3400, speed:262, range:760, dmg:560, pellets:1, spread:0, reload:1.8, fireRate:0.8, projSpeed:1400, splash:0, pierce:3, effect:null, radius:21, color:'#f4a261', dark:'#bc6c25', accent:'#e76f51', proj:'#ffd6a5', accessory:'hawk', sound:'sniper', rarity:'Legendär', costCoins:0, costGems:499, starter:false, superName:'Railgun', superDesc:'Durchdringender Energiestrahl über die ganze Karte.' },
    { id:'turbo', name:'Turbo', title:'Wirbelwind', desc:'Schnelle Klingen, die zurückkehren.', hp:4000, speed:305, range:450, dmg:330, pellets:2, spread:0.16, reload:1.1, fireRate:0.36, projSpeed:900, splash:0, pierce:2, effect:null, radius:21, color:'#00bbf9', dark:'#0077b6', accent:'#ff006e', proj:'#90e0ef', accessory:'fins', sound:'blade', rarity:'Selten', costCoins:600, costGems:0, starter:false, superName:'Klingensturm', superDesc:'Dash + Klingenring in alle Richtungen.' },
    { id:'ivy', name:'Ivy', title:'Naturhexe', desc:'Samenbomben verlangsamen Gegner, Super sät eine Heilzone.', hp:4100, speed:258, range:500, dmg:340, pellets:2, spread:0.10, reload:1.5, fireRate:0.52, projSpeed:760, splash:45, pierce:0, effect:'slow', radius:22, color:'#70c04a', dark:'#2d6a4f', accent:'#ffb703', proj:'#a7e08b', accessory:'leaf', sound:'nature', rarity:'Episch', costCoins:2400, costGems:0, starter:false, superName:'Blütensegen', superDesc:'Große Blume: heilt Verbündete, schädigt Gegner 5s lang.' },
    { id:'pingo', name:'Pingo', title:'Pinguin-Rabauke', desc:'Schneebälle stoßen Gegner zurück.', hp:4300, speed:272, range:460, dmg:400, pellets:1, spread:0, reload:1.2, fireRate:0.45, projSpeed:900, splash:0, pierce:0, effect:'knock', radius:21, color:'#35507a', dark:'#22304a', accent:'#ff9f1c', proj:'#eafcff', accessory:'penguin', sound:'snow', rarity:'Selten', costCoins:900, costGems:0, starter:false, superName:'Schlitten-Dash', superDesc:'Rast nach vorn und friert Gegner im Umkreis ein.' },
    { id:'rex', name:'Rex', title:'Mini-Dino', desc:'Kurze Reichweite, riesiger Schaden pro Biss.', hp:6400, speed:238, range:190, dmg:850, pellets:1, spread:0, reload:1.7, fireRate:0.85, projSpeed:1000, splash:120, pierce:0, effect:null, radius:26, color:'#8ac926', dark:'#4d7c0f', accent:'#ffd60a', proj:'#d9ed92', accessory:'dino', sound:'bite', rarity:'Legendär', costCoins:0, costGems:299, starter:false, superName:'Dino-Stampf', superDesc:'Erschütterung vor dir schleudert Gegner weg.' }
  ];

  function brawlerById(id){ for(var i=0;i<BRAWLERS.length;i++) if(BRAWLERS[i].id===id) return BRAWLERS[i]; return BRAWLERS[0]; }

  /* ================= KARTEN (6) ================= */
  function buildGrid(map){
    var g=[], x,y;
    for(y=0;y<ROWS;y++){ g.push(new Array(COLS).fill('.')); }
    for(x=0;x<COLS;x++){ g[0][x]='#'; g[ROWS-1][x]='#'; }
    for(y=0;y<ROWS;y++){ g[y][0]='#'; g[y][COLS-1]='#'; }
    function rect(list,ch){ (list||[]).forEach(function(r){ var rx,ry; for(ry=r[1];ry<r[1]+r[3];ry++) for(rx=r[0];rx<r[0]+r[2];rx++) if(rx>0&&ry>0&&rx<COLS-1&&ry<ROWS-1) g[ry][rx]=ch; }); }
    rect(map.walls,'#'); rect(map.bushes,'B'); rect(map.water,'~'); rect(map.lava,'^');
    [[3,4],[3,Math.floor(ROWS/2)],[3,ROWS-5],[COLS-4,4],[COLS-4,Math.floor(ROWS/2)],[COLS-4,ROWS-5]].forEach(function(s){
      for(var yy=s[1]-1;yy<=s[1]+1;yy++) for(var xx=s[0]-1;xx<=s[0]+1;xx++)
        if(xx>0&&yy>0&&xx<COLS-1&&yy<ROWS-1) g[yy][xx]='.';
    });
    return g;
  }
  function symW(list){
    var out=list.slice();
    list.forEach(function(r){ out.push([COLS-r[0]-r[2], r[1], r[2], r[3]]); });
    return out;
  }
  var MAPS = [
    { id:'crossroads', name:'Emerald Crossroads', desc:'Buschiger Park mit zentraler Gem-Mine und Seitenwegen.', theme:'park',
      colors:{ floorA:'#57a05a', floorB:'#4c9150', wall:'#7a5230', wallTop:'#a06a3d', bush:'#2f7d32', bushHi:'#43a047', decor:'#2e6b31', water:'#3aa7c9', lane:'#69b06a' },
      walls:[[5,3,1,4],[5,13,1,4],[10,2,4,1],[10,17,4,1],[10,8,3,1],[19,8,3,1],[13,5,1,3],[18,5,1,3],[13,12,1,3],[18,12,1,3],[7,9,2,2],[23,9,2,2],[14,4,4,1],[14,15,4,1],[3,9,2,1],[27,9,2,1]],
      bushes:[[6,5,3,2],[23,5,3,2],[6,13,3,2],[23,13,3,2],[14,8,4,1],[14,11,4,1],[11,4,2,2],[19,14,2,2]],
      water:[], lava:[], decor:'tree', seed:11 },
    { id:'canyon', name:'Desert Canyon', desc:'Sandige Schlucht mit engen Canyons und Wasserloch.', theme:'desert',
      colors:{ floorA:'#e6c87a', floorB:'#ddb964', wall:'#9c6644', wallTop:'#c08a5c', bush:'#7a8b3d', bushHi:'#9cb35a', decor:'#7f5539', water:'#48cae4', lane:'#f0d48a' },
      walls:[[4,4,5,1],[4,15,5,1],[12,3,1,5],[19,3,1,5],[12,12,1,5],[19,12,1,5],[8,9,2,2],[22,9,2,2],[15,3,2,2],[15,15,2,2],[6,7,1,2],[25,7,1,2],[6,11,1,2],[25,11,1,2],[14,9,4,2]],
      bushes:[[10,6,2,2],[20,6,2,2],[10,12,2,2],[20,12,2,2],[14,5,4,1],[14,14,4,1]],
      water:[[14,9,4,2]], lava:[], decor:'cactus', seed:23 },
    { id:'docks', name:'Neon Docks', desc:'Hafen mit Container-Mauern, Wasserbecken und Gassen.', theme:'neon',
      colors:{ floorA:'#3f4a63', floorB:'#37425a', wall:'#28324a', wallTop:'#5b6b8f', bush:'#2a9d8f', bushHi:'#3fc1b0', decor:'#ffd166', water:'#118ab2', lane:'#4c5a78' },
      walls:[[3,3,4,2],[25,3,4,2],[3,15,4,2],[25,15,4,2],[9,6,1,3],[22,6,1,3],[9,11,1,3],[22,11,1,3],[13,4,6,1],[13,15,6,1],[7,9,3,2],[22,9,3,2],[14,8,4,1],[14,11,4,1],[15,6,2,1],[15,13,2,1]],
      bushes:[[11,3,3,1],[18,16,3,1],[5,11,2,2],[25,7,2,2],[14,9,4,1]],
      water:[[13,8,6,1],[13,11,6,1]], lava:[], decor:'lamp', seed:37 },
    { id:'frostpeak', name:'Frostpeak', desc:'Verschneite Arena mit Eissee und Kristall-Deckung.', theme:'snow',
      colors:{ floorA:'#cfe8f5', floorB:'#bcdcf0', wall:'#6d8eae', wallTop:'#9db9d4', bush:'#5b8a72', bushHi:'#79ad8f', decor:'#eafcff', water:'#7fd1f0', lane:'#e3f2fa' },
      walls:[[6,2,1,4],[25,2,1,4],[6,14,1,4],[25,14,1,4],[11,5,3,1],[18,5,3,1],[11,14,3,1],[18,14,3,1],[14,8,4,4],[2,9,2,1],[28,9,2,1],[9,9,1,2],[22,9,1,2],[13,2,6,1],[13,17,6,1]],
      bushes:[[4,6,2,2],[26,6,2,2],[4,12,2,2],[26,12,2,2],[14,6,4,1],[14,13,4,1],[10,10,2,1],[20,9,2,1]],
      water:[[12,9,8,2]], lava:[], decor:'crystal', seed:41 },
    { id:'forge', name:'Lava Forge', desc:'Feurige Schmiede: Lava schädigt, enge Mitte entscheidet.', theme:'lava',
      colors:{ floorA:'#4a3b3b', floorB:'#403333', wall:'#6b4f3a', wallTop:'#97785a', bush:'#556b2f', bushHi:'#748c3f', decor:'#ff8500', water:'#ff6b00', lane:'#5a4747' },
      walls:[[5,5,1,5],[26,5,1,5],[5,11,1,4],[26,11,1,4],[10,3,4,1],[18,3,4,1],[10,16,4,1],[18,16,4,1],[13,8,1,4],[18,8,1,4],[8,9,2,2],[22,9,2,2],[14,4,4,1],[14,15,4,1]],
      bushes:[[7,3,2,1],[23,16,2,1],[14,6,4,1],[14,13,4,1],[11,11,2,1],[19,8,2,1]],
      water:[], lava:[[14,9,4,2],[7,12,2,1],[23,7,2,1]], decor:'forge', seed:53 },
    { id:'crystal', name:'Crystal Cavern', desc:'Funkelnde Höhle mit Kristallmauern und Rundwegen.', theme:'cave',
      colors:{ floorA:'#5e548e', floorB:'#554b85', wall:'#3b3561', wallTop:'#7b6fb0', bush:'#40916c', bushHi:'#52b788', decor:'#c77dff', water:'#4cc9f0', lane:'#6c619e' },
      walls:[[4,4,2,2],[26,4,2,2],[4,14,2,2],[26,14,2,2],[10,4,1,4],[21,4,1,4],[10,12,1,4],[21,12,1,4],[8,9,3,1],[21,9,3,1],[14,5,4,1],[14,14,4,1],[15,9,2,2],[3,9,2,2],[27,9,2,2],[12,17,8,1],[12,2,8,1]],
      bushes:[[12,7,2,2],[18,11,2,2],[12,11,2,2],[18,7,2,2],[6,6,2,1],[24,13,2,1],[15,3,2,1],[15,16,2,1]],
      water:[[14,9,4,2]], lava:[], decor:'crystal', seed:67 },
    { id:'sunny-stadium', name:'Sonniges Stadion', desc:'Fußballfeld mit breiter Mittellinie und Seitendeckung.', theme:'park',
      colors:{ floorA:'#5aa653', floorB:'#4c9750', wall:'#7a5230', wallTop:'#a06a3d', bush:'#2f7d32', bushHi:'#43a047', decor:'#ffffff', water:'#3aa7c9', lane:'#69b06a' },
      walls:[[5,3,1,4],[5,13,1,4],[10,2,4,1],[10,17,4,1],[10,5,2,1],[10,14,2,1],[21,5,2,1],[21,14,2,1],[14,3,4,1],[14,16,4,1],[7,8,1,1],[24,8,1,1]],
      bushes:[[6,5,3,2],[23,5,3,2],[6,13,3,2],[23,13,3,2],[12,6,2,1],[18,12,2,1]],
      water:[], lava:[], decor:'tree', seed:71 },
    { id:'neon-stadium', name:'Neon-Stadion', desc:'Nachtspiel unter Lichtern: enge Mitte, Tore an beiden Enden.', theme:'neon',
      colors:{ floorA:'#3f4a63', floorB:'#37425a', wall:'#28324a', wallTop:'#5b6b8f', bush:'#2a9d8f', bushHi:'#3fc1b0', decor:'#ffd166', water:'#118ab2', lane:'#4c5a58' },
      walls:[[4,4,4,2],[4,14,4,2],[12,3,2,4],[12,13,2,4],[18,3,2,4],[18,13,2,4],[8,8,2,1],[22,8,2,1],[15,5,2,1],[15,14,2,1]],
      bushes:[[11,5,2,2],[19,13,2,2],[6,9,2,1],[24,10,2,1]],
      water:[[14,9,4,2]], lava:[], decor:'lamp', seed:83 },
    { id:'champions-court', name:'Champions Court', desc:'Turnier-Arena für jeden Modus: offene Mitte, drei Wege, Deckung an allen Ecken.', theme:'park',
      colors:{ floorA:'#57a05a', floorB:'#4c9150', wall:'#7a5230', wallTop:'#a06a3d', bush:'#2f7d32', bushHi:'#43a047', decor:'#ffffff', water:'#3aa7c9', lane:'#69b06a' },
      walls:[[7,3,1,4],[7,13,1,4],[12,2,3,1],[12,17,3,1],[12,7,1,2],[12,11,1,2],[19,7,1,2],[19,11,1,2],[15,4,2,1],[15,15,2,1],[4,9,2,1],[26,9,2,1],[9,9,1,2],[22,9,1,2]],
      bushes:[[8,6,2,2],[22,12,2,2],[8,12,2,2],[22,6,2,2],[15,8,2,1],[15,11,2,1]],
      water:[[14,2,4,1],[14,17,4,1]], lava:[], decor:'tree', seed:97 },
    { id:'blender-arena', name:'Blender Arena', desc:'Von Blender gebaut: Heuballen, Kisten, Büsche und offene Tore an beiden Enden.', theme:'park',
      colors:{ floorA:'#57a05a', floorB:'#4c9150', wall:'#7a5230', wallTop:'#a06a3d', bush:'#2f7d32', bushHi:'#43a047', decor:'#ffffff', water:'#3aa7c9', lane:'#69b06a' },
      walls:[[6,3,1,4],[6,13,1,4],[11,2,3,1],[11,17,3,1],[11,6,2,1],[11,13,2,1],[16,4,1,2],[16,14,1,2],[4,9,2,1],[26,9,2,1]],
      bushes:[[9,5,2,2],[21,12,2,2],[9,12,2,2],[21,5,2,2],[14,8,2,1],[16,11,2,1]],
      water:[[14,2,4,1],[14,17,4,1]], lava:[], decor:'tree', seed:101 }
  ];
  // Karten-Layouts wurden für 32x20 entworfen -> proportional auf 44x28 skalieren (vor dem Spiegeln, bleibt symmetrisch)
  function scaleRects(list){
    return (list||[]).map(function(r){
      var x=Math.round(r[0]*COLS/32), y=Math.round(r[1]*ROWS/20);
      var w=Math.max(1,Math.round(r[2]*COLS/32)), h=Math.max(1,Math.round(r[3]*ROWS/20));
      x=clamp(x,1,COLS-1-w); y=clamp(y,1,ROWS-1-h);
      return [x,y,w,h];
    });
  }
  MAPS.forEach(function(m){ m.walls=symW(scaleRects(m.walls)); m.bushes=symW(scaleRects(m.bushes)); m.water=symW(scaleRects(m.water)); m.lava=symW(scaleRects(m.lava)); m.grid=buildGrid(m); });
  function mapById(id){ for(var i=0;i<MAPS.length;i++) if(MAPS[i].id===id) return MAPS[i]; return MAPS[0]; }

  var MODES = {
    team:     { id:'team',     name:'Teamkampf',  desc:'3v3: Erstes Team mit 10 Eliminierungen gewinnt.', players:6,  teamSize:3, duration:180 },
    gems:     { id:'gems',     name:'Juwelenjagd', desc:'Sammle 10 Juwelen als Team und halte sie 10s.', players:6,  teamSize:3, duration:210 },
    showdown: { id:'showdown', name:'Solo-Showdown', desc:'10 Kämpfer, Giftgas schrumpft. Letzter Überlebender gewinnt!', players:10, teamSize:0, duration:180 },
    heist:    { id:'heist',    name:'Tresorraub', desc:'Zerstöre den gegnerischen Tresor (22.000 HP).', players:6,  teamSize:3, duration:180 },
    ball:     { id:'ball',     name:'Ballspiel', desc:'3v3 Fußball: Ball aufnehmen, dribbeln und 2 Tore schießen!', players:6, teamSize:3, duration:150 },
    duo:      { id:'duo',      name:'Duo-Showdown', desc:'5 Teams zu zweit: Wird ein Partner K.O., wird er wiederbelebt. Letztes Team gewinnt!', players:10, teamSize:2, duration:180 }
  };

  /* ================= BRAWL PASS (20 Stufen, Free + Premium) ================= */
  var PASS_TIER_XP = 500;
  var PASS_TIERS = [];
  for(var _pt=1; _pt<=20; _pt++){
    var _free = { coins: 100+_pt*25, gems: (_pt%5===0)?15:0 };
    var _prem = { coins: 150+_pt*40, gems: (_pt%5===0)?40:0 };
    if(_pt===20) _prem.skin = 'ivy_s2';
    if(_pt===10) _prem.gems = 120;
    PASS_TIERS.push({ tier:_pt, xp:_pt*PASS_TIER_XP, free:_free, premium:_prem });
  }

  /* ================= HILFSFUNKTIONEN ================= */
  function clamp(v,a,b){ return v<a?a:(v>b?b:v); }
  function dist(x1,y1,x2,y2){ var dx=x2-x1, dy=y2-y1; return Math.sqrt(dx*dx+dy*dy); }
  function angleTo(x1,y1,x2,y2){ return Math.atan2(y2-y1,x2-x1); }
  function tileAt(grid,px,py){ var tx=Math.floor(px/TILE), ty=Math.floor(py/TILE);
    if(tx<0||ty<0||tx>=COLS||ty>=ROWS) return '#'; return grid[ty][tx]; }
  function isWall(grid,px,py,r){
    var pts=[[px-r,py-r],[px+r,py-r],[px-r,py+r],[px+r,py+r],[px,py-r],[px,py+r],[px-r,py],[px+r,py]];
    for(var i=0;i<pts.length;i++) if(tileAt(grid,pts[i][0],pts[i][1])==='#') return true;
    return false;
  }
  function losBlocked(grid,x1,y1,x2,y2){
    var d=dist(x1,y1,x2,y2), steps=Math.ceil(d/22), i, t, x, y;
    for(i=1;i<steps;i++){ t=i/steps; x=x1+(x2-x1)*t; y=y1+(y2-y1)*t;
      if(tileAt(grid,x,y)==='#') return true; }
    return false;
  }
  function mulberry(seed){ var a=seed>>>0; return function(){ a|=0; a=a+0x6D2B79F5|0; var t=Math.imul(a^a>>>15,1|a); t=t+Math.imul(t^t>>>7,61|t)^t; return ((t^t>>>14)>>>0)/4294967296; }; }

  /* ================= MATCH ERSTELLEN ================= */
  function safePos(grid,x,y,r){
    if(!isWall(grid,x,y,(r||20))) return {x:x,y:y};
    for(var rad=1;rad<=8;rad++){
      for(var a=0;a<12;a++){ var ang=(a/12)*Math.PI*2+rad;
        var nx=x+Math.cos(ang)*rad*TILE*0.9, ny=y+Math.sin(ang)*rad*TILE*0.9;
        nx=clamp(nx,70,WORLD_W-70); ny=clamp(ny,70,WORLD_H-70);
        if(!isWall(grid,nx,ny,(r||18))) return {x:nx,y:ny}; } }
    return {x:WORLD_W/2,y:WORLD_H/2};
  }

  function spawnPoints(mode, n){
    var pts=[], i;
    if(mode==='duo'){
      // 5 Team-Punkte im Ring, je 2 Spieler eng beieinander
      for(i=0;i<n;i++){ var pair=Math.floor(i/2), a2=(pair/5)*Math.PI*2 + 0.3, off=(i%2===0?-46:46);
        pts.push({ x: WORLD_W/2 + Math.cos(a2)*(WORLD_W/2-190) - Math.sin(a2)*off, y: WORLD_H/2 + Math.sin(a2)*(WORLD_H/2-160) + Math.cos(a2)*off }); }
      return pts;
    }
    if(mode==='showdown'){
      for(i=0;i<n;i++){ var a=(i/n)*Math.PI*2 + 0.3;
        pts.push({ x: WORLD_W/2 + Math.cos(a)*(WORLD_W/2-180), y: WORLD_H/2 + Math.sin(a)*(WORLD_H/2-150) }); }
      return pts;
    }
    var left=[{x:170,y:WORLD_H/2-240},{x:170,y:WORLD_H/2},{x:170,y:WORLD_H/2+240}];
    var right=[{x:WORLD_W-170,y:WORLD_H/2-240},{x:WORLD_W-170,y:WORLD_H/2},{x:WORLD_W-170,y:WORLD_H/2+240}];
    var perTeam=Math.ceil(n/2);
    for(i=0;i<perTeam;i++) pts.push({x:left[i%3].x, y:left[i%3].y, team:0});
    for(i=0;i<perTeam;i++) pts.push({x:right[i%3].x, y:right[i%3].y, team:1});
    return pts;
  }

  function createMatch(cfg){
    cfg = cfg || {};
    var mode = MODES[cfg.mode] ? cfg.mode : 'team';
    var map = mapById(cfg.mapId);
    var defs = cfg.players && cfg.players.length ? cfg.players : [{id:'p1',name:'Spieler',brawler:'blaze'}];
    var spawns = spawnPoints(mode, defs.length);
    var players = defs.map(function(d,i){
      var b = brawlerById(d.brawler), rawSp = spawns[i] || {x:WORLD_W/2,y:WORLD_H/2};
      var sp = safePos(map.grid, rawSp.x, rawSp.y, b.radius+6); sp.team = rawSp.team;
      var team = (mode==='showdown') ? i : (mode==='duo' ? Math.floor(i/2) : (i < Math.ceil(defs.length/2) ? 0 : 1));
      if(sp.team!==undefined) team = sp.team;
      return {
        id:String(d.id), name:String(d.name||'Spieler').slice(0,16), brawler:b.id, isBot:!!d.isBot,
        team:team, alive:true, x:sp.x, y:sp.y, vx:0, vy:0, kx:0, ky:0,
        hp:b.hp, maxHp:b.hp, radius:b.radius, aimAngle: team===1?Math.PI:0, moveAngle:0,
        ammo:3, reloadT:0, fireCd:0, lastFireAt:-99, superCharge: (d.superCharge||0),
        gems:0, cubes:0, kills:0, deaths:0, damageDealt:0, damageTaken:0, gemsCollected:0,
        slowT:0, poisonT:0, burnT:0, invisT:0, shield:0, shieldT:0, freezeT:0,
        respawnT:0, walkPhase:0, moving:false, inBush:false, hidden:false, fireHeld:false,
        skin: d.skin||null, spawnX:sp.x, spawnY:sp.y, ballKickCd:0, input:{mx:0,my:0,aimX:sp.x+100,aimY:sp.y,fire:false,special:false},
        aiT:Math.random()*0.2, aiGoalX:sp.x, aiGoalY:sp.y, burstT:0, skill: d.skill||0.65
      };
    });
    var state = {
      mode:mode, mapId:map.id, timeLeft: MODES[mode].duration, elapsed:0,
      players:players, projectiles:[], gems:[], zones:[], pending:[],
      safes: mode==='heist' ? [ {team:0,x:210,y:WORLD_H/2,hp:22000,maxHp:22000,alive:true}, {team:1,x:WORLD_W-210,y:WORLD_H/2,hp:22000,maxHp:22000,alive:true} ] : [],
      scores:{ teamKills:[0,0], teamGems:[0,0], countdown:10, countdownTeam:-1 },
      ball: mode==='ball' ? { x:WORLD_W/2, y:WORLD_H/2, vx:0, vy:0, ownerId:null, lastTouchId:null, score:[0,0], kickCd:1 } : null,
      gas:{ radius: Math.round(Math.max(WORLD_W,WORLD_H)*0.95), active:false },
      gemSpawnT: 2, finished:false, winner:null, endReason:'', events:[], tick:0,
      countdownStart: (cfg.countdownStart!==undefined?cfg.countdownStart:3)
    };
    if(mode==='gems'){ state.gems.push({x:WORLD_W/2,y:WORLD_H/2,id:'g'+state.tick}); }
    return state;
  }

  function isEnemy(a,b,state){ if(!a||!b||!a.alive||!b.alive) return false;
    if(state.mode==='showdown') return a.id!==b.id; return a.team!==b.team; }
  function sameTeam(a,b,state){ if(state.mode==='showdown') return a.id===b.id; return a.team===b.team; }

  function addEvent(state,type,data){ var e={type:type}; for(var k in data) e[k]=data[k]; state.events.push(e); }

  function damagePlayer(state, victim, dmg, attacker, opts){
    opts=opts||{};
    if(!victim.alive || state.finished) return 0;
    var finalDmg = dmg * (1 + victim.cubes*0.12) * (1 + (attacker?attacker.cubes*0.12:0));
    if(attacker && attacker.id===victim.id) finalDmg = dmg;
    if(victim.shield>0 && !opts.ignoreShield){
      var absorbed=Math.min(victim.shield, finalDmg); victim.shield-=absorbed; finalDmg-=absorbed;
      if(absorbed>0) addEvent(state,'shieldHit',{x:victim.x,y:victim.y,amount:Math.round(absorbed)});
    }
    finalDmg=Math.max(0, Math.round(finalDmg));
    victim.hp-=finalDmg; victim.damageTaken+=finalDmg;
    if(attacker){ attacker.damageDealt+=finalDmg;
      attacker.superCharge=clamp(attacker.superCharge + finalDmg*0.055, 0, 100);
      victim.superCharge=clamp(victim.superCharge + finalDmg*0.02, 0, 100);
    }
    addEvent(state,'hit',{x:victim.x,y:victim.y,amount:finalDmg,crit:!!opts.crit,color:opts.color||'#fff',victimId:victim.id});
    if(opts.slowT) victim.slowT=Math.max(victim.slowT, opts.slowT);
    if(opts.freezeT){ victim.freezeT=Math.max(victim.freezeT, opts.freezeT); victim.slowT=Math.max(victim.slowT, opts.freezeT); }
    if(opts.poisonT) victim.poisonT=Math.max(victim.poisonT, opts.poisonT);
    if(opts.burnT) victim.burnT=Math.max(victim.burnT, opts.burnT);
    if(opts.knock && attacker){ var a=angleTo(attacker.x,attacker.y,victim.x,victim.y); victim.kx+=Math.cos(a)*opts.knock; victim.ky+=Math.sin(a)*opts.knock; }
    if(victim.hp<=0) killPlayer(state, victim, attacker);
    return finalDmg;
  }

  function killPlayer(state, victim, attacker){
    if(!victim.alive) return;
    victim.alive=false; victim.hp=0; victim.deaths++;
    if(state.mode==='ball' && state.ball && state.ball.ownerId===victim.id){
      state.ball.ownerId=null; state.ball.x=victim.x; state.ball.y=victim.y;
      state.ball.vx=(Math.random()-0.5)*220; state.ball.vy=(Math.random()-0.5)*220; state.ball.kickCd=0.6;
    }
    addEvent(state,'kill',{x:victim.x,y:victim.y,killerId:attacker?attacker.id:null,victimId:victim.id,killerName:attacker?attacker.name:'',victimName:victim.name});
    if(attacker){ attacker.kills++; attacker.superCharge=clamp(attacker.superCharge+18,0,100); }
    if(state.mode==='team' && attacker) state.scores.teamKills[attacker.team]++;
    if(state.mode==='team' && !attacker) state.scores.teamKills[1-victim.team]++;
    if(state.mode==='gems' && victim.gems>0){
      for(var i=0;i<victim.gems;i++){ var a=Math.random()*Math.PI*2, r=30+Math.random()*70;
        state.gems.push({x:clamp(victim.x+Math.cos(a)*r,60,WORLD_W-60), y:clamp(victim.y+Math.sin(a)*r,60,WORLD_H-60), id:'g'+(++state.tick)+'_'+i}); }
      victim.gems=0; recomputeGems(state);
    }
    if(state.mode==='showdown' || state.mode==='duo'){
      for(var c=0;c<Math.max(1,victim.cubes);c++){ var a2=Math.random()*Math.PI*2;
        state.gems.push({cube:true,x:clamp(victim.x+Math.cos(a2)*45,60,WORLD_W-60), y:clamp(victim.y+Math.sin(a2)*45,60,WORLD_H-60), id:'c'+(++state.tick)+'_'+c}); }
      victim.cubes=0;
      if(attacker && (state.mode==='showdown' || attacker.team!==victim.team)) attacker.cubes+=1;
    }
    if(state.mode==='duo'){
      var mateAlive=false; state.players.forEach(function(pp){ if(pp.id!==victim.id&&pp.team===victim.team&&pp.alive) mateAlive=true; });
      victim.respawnT = mateAlive ? 5 : 0; // Teamkollege lebt -> Wiederbelebung in 5s, sonst raus
    } else if(state.mode!=='showdown') victim.respawnT=3;
    checkEnd(state);
  }

  function recomputeGems(state){
    var counts=[0,0];
    state.players.forEach(function(p){ if(p.alive) counts[p.team]+=p.gems; });
    state.scores.teamGems=counts;
  }

  function explode(state, x, y, radius, dmg, owner, opts){
    opts=opts||{};
    addEvent(state,'explosion',{x:x,y:y,radius:radius,color:opts.color||'#ff9f2e',sound:opts.sound||'boom'});
    state.players.forEach(function(p){
      if(!p.alive) return;
      var d=dist(x,y,p.x,p.y);
      if(d<=radius+p.radius && (!owner || isEnemy(owner,p,state) || opts.hitAll)){
        damagePlayer(state,p,dmg*(1-Math.max(0,(d-radius*0.5)/(radius*1.4))*0.35),owner,opts);
      }
    });
    if(state.mode==='heist' && owner){
      state.safes.forEach(function(s){ if(s.alive && s.team!==owner.team && dist(x,y,s.x,s.y)<=radius+55) damageSafe(state,s,dmg,owner); });
    }
  }

  function damageSafe(state, safe, dmg, attacker){
    if(!safe.alive) return;
    safe.hp-=Math.round(dmg);
    if(attacker) attacker.damageDealt+=Math.round(dmg);
    if(attacker) attacker.superCharge=clamp(attacker.superCharge+Math.round(dmg)*0.04,0,100);
    addEvent(state,'safeHit',{x:safe.x,y:safe.y,amount:Math.round(dmg),team:safe.team});
    if(safe.hp<=0){ safe.hp=0; safe.alive=false;
      addEvent(state,'safeDestroyed',{x:safe.x,y:safe.y,team:safe.team});
      state.finished=true; state.winner={type:'team',team:1-safe.team,winnerTeam:1-safe.team};
      state.endReason='Tresor zerstört!'; }
  }

  function spawnProjectile(state, owner, angle, speed, dmg, def, extra){
    var b=brawlerById(owner.brawler);
    var p={ id:'pr'+(++state.tick)+'_'+Math.random().toString(36).slice(2,6),
      ownerId:owner.id, ownerTeam:owner.team, brawler:owner.brawler,
      x:owner.x+Math.cos(angle)*(owner.radius+12), y:owner.y+Math.sin(angle)*(owner.radius+12),
      vx:Math.cos(angle)*speed, vy:Math.sin(angle)*speed,
      life:0, maxLife:(def&&def.range||b.range)/speed, dmg:dmg,
      pierce:(def&&def.pierce!==undefined?def.pierce:b.pierce), splash:(def&&def.splash!==undefined?def.splash:(b.splash||0)),
      size:(def&&def.size)|| (b.id==='rocket'?11:8), color:(def&&def.color)||b.proj,
      effect:(def&&def.effect!==undefined?def.effect:b.effect), heal:(def&&def.heal!==undefined?def.heal:(b.heal||0)),
      age:0, big:!!(def&&def.big), boomerang:!!(def&&def.boomerang) };
    if(extra) for(var k in extra) p[k]=extra[k];
    p.maxLife = p.maxLife || 1.2;
    state.projectiles.push(p);
    return p;
  }

  function fireWeapon(state, player){
    var b=brawlerById(player.brawler);
    if(player.ammo<=0 || player.fireCd>0 || !player.alive || player.freezeT>0) return;
    player.ammo--; player.fireCd=b.fireRate; player.lastFireAt=state.elapsed;
    player.invisT=0;
    addEvent(state,'shoot',{x:player.x,y:player.y,angle:player.aimAngle,brawler:player.brawler,sound:b.sound,playerId:player.id});
    var pellets=b.pellets||1;
    for(var i=0;i<pellets;i++){
      var off = pellets===1?0:((i/(pellets-1))-0.5)*(b.spread||0);
      spawnProjectile(state, player, player.aimAngle+off, b.projSpeed, b.dmg, null);
    }
    player.kx-=Math.cos(player.aimAngle)*14; player.ky-=Math.sin(player.aimAngle)*14;
  }

  function useSuper(state, player){
    var b=brawlerById(player.brawler);
    if(player.superCharge<100 || !player.alive || player.freezeT>0) return;
    player.superCharge=0;
    var ax=player.x+Math.cos(player.aimAngle)*180, ay=player.y+Math.sin(player.aimAngle)*180;
    addEvent(state,'super',{x:player.x,y:player.y,angle:player.aimAngle,brawler:player.brawler,sound:'super',playerId:player.id});
    switch(player.brawler){
      case 'blaze':
        for(var i=0;i<5;i++){ var a=Math.random()*Math.PI*2, r=Math.random()*140;
          state.pending.push({t:0.15+i*0.18, x:clamp(ax+Math.cos(a)*r,50,WORLD_W-50), y:clamp(ay+Math.sin(a)*r,50,WORLD_H-50), type:'meteor', ownerId:player.id, damage:430, radius:95}); }
        break;
      case 'frost':
        addEvent(state,'freezeNova',{x:player.x,y:player.y,radius:210});
        state.players.forEach(function(p){ if(p.alive && isEnemy(player,p,state) && dist(player.x,player.y,p.x,p.y)<=230) damagePlayer(state,p,350,player,{freezeT:2.2,slowT:2.2}); });
        for(var j=0;j<10;j++) spawnProjectile(state,player,(j/10)*Math.PI*2,520,260,{range:240,pierce:0,splash:0});
        break;
      case 'shadow':
        player.invisT=4; player.shield=Math.max(player.shield,600); player.shieldT=4;
        addEvent(state,'invis',{x:player.x,y:player.y});
        break;
      case 'rocket':
        spawnProjectile(state,player,player.aimAngle,760,950,{range:900,pierce:0,splash:150,size:20,big:true});
        break;
      case 'thunder': {
        var targets=state.players.filter(function(p){ return p.alive && isEnemy(player,p,state) && dist(player.x,player.y,p.x,p.y)<=560; })
          .sort(function(a,c){ return dist(player.x,player.y,a.x,a.y)-dist(player.x,player.y,c.x,c.y); }).slice(0,3);
        targets.forEach(function(t,i2){ state.pending.push({t:0.12+i2*0.15,x:t.x,y:t.y,type:'lightning',ownerId:player.id,targetId:t.id,damage:380,radius:70}); });
        if(!targets.length) explode(state,ax,ay,80,250,player,{sound:'bolt'});
        break; }
      case 'bruno':
        player.shield=1600; player.shieldT=5;
        addEvent(state,'slam',{x:player.x,y:player.y,radius:150});
        state.players.forEach(function(p){ if(p.alive&&isEnemy(player,p,state)&&dist(player.x,player.y,p.x,p.y)<=165) damagePlayer(state,p,520,player,{knock:260}); });
        break;
      case 'nova':
        spawnProjectile(state,player,player.aimAngle,620,450,{range:560,pierce:0,splash:130,size:17,big:true,gravity:true});
        break;
      case 'viper':
        state.zones.push({x:clamp(ax,60,WORLD_W-60),y:clamp(ay,60,WORLD_H-60),radius:120,t:5,ownerId:player.id,ownerTeam:player.team,brawler:'viper'});
        break;
      case 'boulder':
        spawnProjectile(state,player,player.aimAngle,640,800,{range:950,pierce:99,splash:70,size:26,big:true});
        break;
      case 'pixie':
        addEvent(state,'healBurst',{x:player.x,y:player.y,radius:300});
        state.players.forEach(function(p){ if(p.alive&&sameTeam(player,p,state)&&dist(player.x,player.y,p.x,p.y)<=310){ p.hp=Math.min(p.maxHp,p.hp+650); addEvent(state,'heal',{x:p.x,y:p.y,amount:650}); }
          else if(p.alive&&isEnemy(player,p,state)&&dist(player.x,player.y,p.x,p.y)<=200) damagePlayer(state,p,300,player,{}); });
        player.shield=Math.max(player.shield,500); player.shieldT=4;
        break;
      case 'hawk': {
        var map=mapById(state.mapId), hx=player.x, hy=player.y, steps=60, hitWall=null;
        for(var s=1;s<=steps;s++){ var px=player.x+Math.cos(player.aimAngle)*s*22, py=player.y+Math.sin(player.aimAngle)*s*22;
          if(tileAt(map.grid,px,py)==='#'||px<0||py<0||px>WORLD_W||py>WORLD_H){ hitWall={x:px,y:py}; break; } }
        var endX=hitWall?hitWall.x:player.x+Math.cos(player.aimAngle)*1100, endY=hitWall?hitWall.y:player.y+Math.sin(player.aimAngle)*1100;
        addEvent(state,'beam',{x1:player.x,y1:player.y,x2:endX,y2:endY,color:'#ffd6a5'});
        state.players.forEach(function(p){ if(!p.alive||!isEnemy(player,p,state)) return;
          var vx=endX-player.x, vy=endY-player.y, wx=p.x-player.x, wy=p.y-player.y, len2=vx*vx+vy*vy||1;
          var tt=clamp((wx*vx+wy*vy)/len2,0,1), cx=player.x+vx*tt, cy=player.y+vy*tt;
          if(dist(cx,cy,p.x,p.y)<=p.radius+14) damagePlayer(state,p,950,player,{knock:120}); });
        break; }
      case 'turbo':
        player.kx+=Math.cos(player.aimAngle)*620; player.ky+=Math.sin(player.aimAngle)*620;
        player.shield=Math.max(player.shield,400); player.shieldT=2;
        for(var k=0;k<8;k++) spawnProjectile(state,player,player.aimAngle+(k/8)*Math.PI*2,760,320,{range:430,pierce:1,splash:0});
        break;
      case 'ivy':
        state.zones.push({x:clamp(ax,60,WORLD_W-60),y:clamp(ay,60,WORLD_H-60),radius:135,t:5,ownerId:player.id,ownerTeam:player.team,brawler:'ivy',healZone:true});
        addEvent(state,'healBurst',{x:ax,y:ay,radius:160});
        break;
      case 'pingo':
        player.kx+=Math.cos(player.aimAngle)*540; player.ky+=Math.sin(player.aimAngle)*540;
        player.shield=Math.max(player.shield,350); player.shieldT=2;
        addEvent(state,'freezeNova',{x:player.x,y:player.y,radius:200});
        state.players.forEach(function(p){ if(p.alive&&isEnemy(player,p,state)&&dist(player.x,player.y,p.x,p.y)<=210) damagePlayer(state,p,330,player,{freezeT:1.4,slowT:1.4,knock:140}); });
        break;
      case 'rex':
        player.shield=Math.max(player.shield,800); player.shieldT=4;
        player.kx+=Math.cos(player.aimAngle)*300; player.ky+=Math.sin(player.aimAngle)*300;
        addEvent(state,'slam',{x:ax,y:ay,radius:200});
        explode(state,ax,ay,200,600,player,{color:'#8ac926',knock:300});
        break;
    }
  }

  function checkEnd(state){
    if(state.finished) return;
    if(state.mode==='team'){
      if(state.scores.teamKills[0]>=10||state.scores.teamKills[1]>=10){
        var wt=state.scores.teamKills[0]>=10?0:1;
        state.finished=true; state.winner={type:'team',team:wt,winnerTeam:wt};
        state.endReason='Team '+(wt===0?'Blau':'Rot')+' erreicht 10 Eliminierungen!';
      }
      return;
    }
    if(state.mode==='showdown'){
      var alive=state.players.filter(function(p){return p.alive;});
      if(alive.length<=1){
        state.finished=true;
        state.winner= alive.length===1 ? {type:'player',playerId:alive[0].id,name:alive[0].name} : {type:'draw'};
        state.endReason= alive.length===1 ? alive[0].name+' gewinnt den Showdown!' : 'Alle eliminiert - Unentschieden!';
      }
    }
    if(state.mode==='duo'){
      var teamsAlive={}; state.players.forEach(function(p){ teamsAlive[p.team]=teamsAlive[p.team]||p.alive||p.respawnT>0; });
      var aliveTeams=Object.keys(teamsAlive).filter(function(t){return teamsAlive[t];});
      if(aliveTeams.length<=1){
        state.finished=true;
        if(aliveTeams.length===1){ var wt2=+aliveTeams[0]; state.winner={type:'team',team:wt2,winnerTeam:wt2};
          state.endReason='Team '+wt2+' gewinnt den Duo-Showdown!'; }
        else state.winner={type:'draw'};
      }
    }
  }

  function endByTime(state){
    if(state.finished) return;
    state.finished=true;
    if(state.mode==='showdown'){
      var alive=state.players.filter(function(p){return p.alive;});
      alive.sort(function(a,b){ return (b.cubes-a.cubes)||(b.hp-a.hp)||(b.kills-a.kills); });
      state.winner= alive.length?{type:'player',playerId:alive[0].id,name:alive[0].name}:{type:'draw'};
      state.endReason='Zeit um! '+ (alive.length?alive[0].name:'') +' gewinnt.';
    } else if(state.mode==='heist'){
      var s0=state.safes[0], s1=state.safes[1];
      if(Math.abs(s0.hp-s1.hp)<1) state.winner={type:'draw'};
      else state.winner={type:'team',team:s0.hp>s1.hp?0:1,winnerTeam:s0.hp>s1.hp?0:1};
      state.endReason='Zeit um! Tresor mit mehr HP gewinnt.';
    } else if(state.mode==='duo'){
      var teamScore={}; state.players.forEach(function(p){ var cur=teamScore[p.team]||{cubes:0,hp:0,kills:0,alive:0};
        cur.cubes+=p.cubes; cur.hp+=Math.max(0,p.hp); cur.kills+=p.kills; if(p.alive)cur.alive++; teamScore[p.team]=cur; });
      var bestTeam=-1,bestKey=null; Object.keys(teamScore).forEach(function(t){ var s=teamScore[t];
        var key=[s.alive>0?1:0,s.cubes,s.kills,s.hp]; if(!bestKey||key.join()!==bestKey.join()&&key>bestKey) {}
        if(!bestKey){bestKey=key;bestTeam=+t;} else { var cmp=0; for(var i=0;i<4;i++){ if(key[i]!==bestKey[i]){cmp=key[i]-bestKey[i];break;} } if(cmp>0){bestKey=key;bestTeam=+t;} } });
      state.winner= bestTeam>=0?{type:'team',team:bestTeam,winnerTeam:bestTeam}:{type:'draw'};
      state.endReason='Zeit um! Team '+bestTeam+' gewinnt den Duo-Showdown.';
    } else if(state.mode==='ball'){
      var sc=state.ball?state.ball.score:[0,0];
      state.winner= sc[0]===sc[1]?{type:'draw'}:{type:'team',team:sc[0]>sc[1]?0:1,winnerTeam:sc[0]>sc[1]?0:1};
      state.endReason='Zeit um! Endstand '+sc[0]+' : '+sc[1]+'.';
    } else if(state.mode==='gems'){
      recomputeGems(state);
      var g=state.scores.teamGems;
      state.winner= g[0]===g[1]?{type:'draw'}:{type:'team',team:g[0]>g[1]?0:1,winnerTeam:g[0]>g[1]?0:1};
      state.endReason='Zeit um! Team mit mehr Juwelen gewinnt.';
    } else {
      var k=state.scores.teamKills;
      state.winner= k[0]===k[1]?{type:'draw'}:{type:'team',team:k[0]>k[1]?0:1,winnerTeam:k[0]>k[1]?0:1};
      state.endReason='Zeit um! Team mit mehr Eliminierungen gewinnt.';
    }
  }

  /* ================= BOT-KI ================= */
  function canPerceive(state, viewer, target){
    if(!target.alive) return false;
    var d=dist(viewer.x,viewer.y,target.x,target.y);
    var targetBush = target.inBush;
    if(targetBush && d>150 && (state.elapsed-target.lastFireAt)>1.1 && target.invisT<=0) return false;
    if(target.invisT>0 && d>220) return false;
    return d<=820;
  }
  function findEnemy(state, p){
    var best=null,bestD=1e9;
    state.players.forEach(function(t){ if(isEnemy(p,t,state)&&canPerceive(state,p,t)){ var d=dist(p.x,p.y,t.x,t.y); if(d<bestD){bestD=d;best=t;} } });
    return best;
  }
  function findPath(grid, sx, sy, tx, ty){
    var sTx=clamp(Math.floor(sx/TILE),0,COLS-1), sTy=clamp(Math.floor(sy/TILE),0,ROWS-1);
    var tTx=clamp(Math.floor(tx/TILE),0,COLS-1), tTy=clamp(Math.floor(ty/TILE),0,ROWS-1);
    var key=function(x,y){ return y*COLS+x; };
    var prev={}, seen={}, queue=[[sTx,sTy]], qi=0; seen[key(sTx,sTy)]=1;
    var best=[sTx,sTy], bestD=dist(sx,sy,tx,ty), found=false;
    while(qi<queue.length){
      var cur=queue[qi++], cx=cur[0], cy=cur[1];
      if(cx===tTx&&cy===tTy){ found=true; break; }
      var dd=dist(cx*TILE+TILE/2,cy*TILE+TILE/2,tx,ty); if(dd<bestD){ bestD=dd; best=[cx,cy]; }
      var nb=[[cx+1,cy],[cx-1,cy],[cx,cy+1],[cx,cy-1]];
      for(var i=0;i<nb.length;i++){ var nx=nb[i][0], ny=nb[i][1];
        if(nx<0||ny<0||nx>=COLS||ny>=ROWS) continue;
        if(grid[ny][nx]==='#') continue;
        var k=key(nx,ny); if(seen[k]) continue; seen[k]=1; prev[k]=key(cx,cy); queue.push([nx,ny]); }
    }
    var endTx=found?tTx:best[0], endTy=found?tTy:best[1];
    var path=[], ck=key(endTx,endTy), guard=0;
    while(ck!==undefined && guard++<ROWS*COLS){
      path.push({x:(ck%COLS)*TILE+TILE/2, y:Math.floor(ck/COLS)*TILE+TILE/2});
      if(ck===key(sTx,sTy)) break;
      ck=prev[ck];
    }
    path.reverse();
    if(path.length) path[path.length-1]={x:tx,y:ty};
    return path;
  }

  function botThink(state, p){
    var map=mapById(state.mapId), b=brawlerById(p.brawler);
    var enemy=findEnemy(state,p);
    var goalX=p.aiGoalX, goalY=p.aiGoalY, wantFire=false, wantSuper=false;
    // Bots sind keine Profis: Super nur zögerlich & nicht bei jedem vollen Balken einsetzen
    if(p.superCharge<100) p.superWilling=undefined;
    else if(p.superWilling===undefined) p.superWilling=Math.random()<0.3+p.skill*0.5;
    if(p.aiT<=0){
      p.aiT=0.22+Math.random()*0.08;
      if(state.mode==='ball' && state.ball){
        var bl=state.ball, gtx=p.team===0?WORLD_W-110:110;
        if(bl.ownerId===p.id){ goalX=gtx; goalY=WORLD_H/2; }
        else if(!bl.ownerId){ goalX=bl.x; goalY=bl.y; }
        else { var ow=null; state.players.forEach(function(pp){ if(pp.id===bl.ownerId) ow=pp; });
          if(ow && ow.team===p.team){ goalX=clamp(ow.x+(p.team===0?200:-200),90,WORLD_W-90); goalY=ow.y; }
          else if(ow){ goalX=ow.x; goalY=ow.y; } }
      } else if(state.mode==='gems'){
        recomputeGems(state);
        var myGems=state.scores.teamGems[p.team];
        if(p.gems>=3 || myGems>=8){ goalX = p.team===0?170:WORLD_W-170; goalY=WORLD_H/2; }
        else {
          var g=state.gems.filter(function(x){return !x.cube;});
          if(g.length){ var gg=g[0],bd=1e9; g.forEach(function(x){var d=dist(p.x,p.y,x.x,x.y); if(d<bd){bd=d;gg=x;}}); goalX=gg.x; goalY=gg.y; }
          else { goalX=WORLD_W/2; goalY=WORLD_H/2; }
        }
      } else if(state.mode==='heist'){
        var enemySafe=state.safes[1-p.team];
        var ownSafe=state.safes[p.team];
        var threat=null; state.players.forEach(function(t){ if(isEnemy(p,t,state)&&t.alive&&dist(ownSafe.x,ownSafe.y,t.x,t.y)<360) threat=t; });
        if(threat){ goalX=threat.x; goalY=threat.y; }
        else if(enemySafe){ goalX=enemySafe.x; goalY=enemySafe.y;
          if(dist(p.x,p.y,enemySafe.x,enemySafe.y)<b.range*0.9 && !losBlocked(map.grid,p.x,p.y,enemySafe.x,enemySafe.y)) wantFire=true; }
        if(dist(p.x,p.y,enemySafe.x,enemySafe.y)<b.range*0.9) wantSuper=!!p.superWilling;
      } else if(state.mode==='showdown'){
        var cubes=state.gems.filter(function(x){return x.cube;});
        if(cubes.length && Math.random()<0.7){ var cc=cubes[0],bd2=1e9; cubes.forEach(function(x){var d=dist(p.x,p.y,x.x,x.y); if(d<bd2){bd2=d;cc=x;}}); goalX=cc.x; goalY=cc.y; }
        else if(enemy && dist(p.x,p.y,enemy.x,enemy.y)<470){ goalX=enemy.x; goalY=enemy.y; }
        else { goalX=clamp(WORLD_W/2+(Math.random()-0.5)*520,120,WORLD_W-120); goalY=clamp(WORLD_H/2+(Math.random()-0.5)*380,120,WORLD_H-120); }
        if(state.gas.active){ var dc=dist(WORLD_W/2,WORLD_H/2,p.x,p.y); if(dc>state.gas.radius*0.7){ goalX=WORLD_W/2; goalY=WORLD_H/2; } }
      } else {
        if(enemy){ goalX=enemy.x; goalY=enemy.y; } else { goalX=p.team===0?WORLD_W*0.62:WORLD_W*0.38; goalY=WORLD_H/2+(Math.random()-0.5)*320; }
      }
      p.aiGoalX=goalX; p.aiGoalY=goalY;
    }
    var tx=goalX, ty=goalY;
    p.burstT-=1/60;
    var aimX=p.x+Math.cos(p.aimAngle)*100, aimY=p.y+Math.sin(p.aimAngle)*100;
    var positioning=false;
    if(enemy){
      var d=dist(p.x,p.y,enemy.x,enemy.y);
      var lead = d/(b.projSpeed||800)* (0.35*p.skill);
      var err = (1-p.skill)*78;
      aimX=enemy.x + enemy.vx*lead + (Math.random()-0.5)*err*2;
      aimY=enemy.y + enemy.vy*lead + (Math.random()-0.5)*err*2;
      if(d<=b.range*0.96 && !losBlocked(map.grid,p.x,p.y,enemy.x,enemy.y)){
        positioning=true;
        if(p.reactTargetId!==enemy.id){ p.reactTargetId=enemy.id; p.reactUntil=state.elapsed + 0.28+(1-p.skill)*0.65; }
        if(p.burstT<=0){ p.burstT=0.9+Math.random()*1.3+(1-p.skill)*0.5; }
        wantFire = p.burstT>0.18 && state.elapsed>=(p.reactUntil||0);
        if(p.superCharge>=100 && d<b.range*0.72) wantSuper=!!p.superWilling;
        var desired = b.range<300 ? 110 : b.range*0.62;
        if(d<desired*0.75){ tx=p.x-(enemy.x-p.x); ty=p.y-(enemy.y-p.y); }
        else if(d>b.range*0.9){ tx=enemy.x; ty=enemy.y; }
        else { tx=p.x; ty=p.y; }
      } else {
        tx=enemy.x; ty=enemy.y;
      }
    }
    if(state.mode==='ball' && state.ball && state.ball.ownerId===p.id){
      var gtx2=p.team===0?WORLD_W-80:80;
      aimX=gtx2; aimY=WORLD_H/2; tx=gtx2; ty=WORLD_H/2;
      var dg=dist(p.x,p.y,gtx2,WORLD_H/2);
      if(dg<540) wantFire=true;
      if(dg<340 && p.superCharge>=100) wantSuper=true;
    }
    p.input.aimX=aimX; p.input.aimY=aimY; p.input.fire=(state.mode==='ball'&&state.ball&&state.ball.ownerId===p.id)?wantFire:(wantFire&&p.ammo>0); p.input.special=wantSuper;
    if(!positioning){
      if(!p.aiPath || !p.aiPath.length || state.elapsed>=(p.pathNextAt||0)){
        p.aiPath=findPath(map.grid,p.x,p.y,tx,ty); p.pathNextAt=state.elapsed+0.6;
      }
      while(p.aiPath.length>1){
        var wp2=p.aiPath[1];
        if(dist(p.x,p.y,wp2.x,wp2.y)<30) { p.aiPath.shift(); continue; }
        if(!losBlocked(map.grid,p.x,p.y,wp2.x,wp2.y)) { p.aiPath.shift(); continue; }
        break;
      }
      if(p.aiPath.length){ tx=p.aiPath[0].x; ty=p.aiPath[0].y; }
      // Menschliches Wackeln statt perfekter Linien (schwächere Bots wackeln mehr)
      if(p.aiPhase===undefined) p.aiPhase=Math.random()*10;
      var wob=(1-p.skill)*42;
      if(wob>1){ tx+=Math.sin(state.elapsed*1.6+p.aiPhase)*wob; ty+=Math.cos(state.elapsed*1.25+p.aiPhase*1.7)*wob; }
    }
    var dx=tx-p.x, dy=ty-p.y, dl=Math.sqrt(dx*dx+dy*dy)||1;
    var mx=dx/dl, my=dy/dl;
    if(dl<26){ mx=0; my=0; }
    for(var rot=0;rot<4;rot++){
      var probeX=p.x+mx*70, probeY=p.y+my*70;
      if(!isWall(map.grid,probeX,probeY,18)) break;
      var nx=-my, ny=mx; if(rot%2===1){ nx=my; ny=-mx; } mx=nx; my=ny;
    }
    if(tileAt(map.grid,p.x,p.y)==='^'){ mx=(WORLD_W/2-p.x); my=(WORLD_H/2-p.y); var l2=Math.sqrt(mx*mx+my*my)||1; mx/=l2; my/=l2; }
    p.input.mx=mx; p.input.my=my;
  }

  /* ================= SIMULATION ================= */
  /* ================= BALLSPIEL (Ball, Tore, Anstoss) ================= */
  function shootBall(state,p,power){
    var b=state.ball; if(!b) return;
    var a=p.aimAngle||0, spd=power?1550:950;
    b.ownerId=null; b.lastTouchId=p.id; b.kickCd=0.35; p.ballKickCd=0.45;
    b.x=p.x+Math.cos(a)*30; b.y=p.y+Math.sin(a)*30;
    b.vx=Math.cos(a)*spd; b.vy=Math.sin(a)*spd;
    addEvent(state,power?'powerShot':'ballKick',{x:p.x,y:p.y,playerId:p.id,power:!!power});
  }
  function resetKickoff(state){
    var b=state.ball; if(!b) return;
    b.x=WORLD_W/2; b.y=WORLD_H/2; b.vx=0; b.vy=0; b.ownerId=null; b.kickCd=1.2;
    state.players.forEach(function(p){ if(p.spawnX!==undefined){ p.x=p.spawnX; p.y=p.spawnY; }
      p.alive=true; p.hp=p.maxHp; p.respawnT=0; p.ammo=3; p.kx=0; p.ky=0; p.ballKickCd=0; });
  }
  function ballGoal(state,team){
    state.ball.score[team]++;
    addEvent(state,'goal',{team:team,x:state.ball.x,y:state.ball.y,score:state.ball.score.slice()});
    if(state.ball.score[team]>=2){
      state.finished=true; state.winner={type:'team',team:team,winnerTeam:team};
      state.endReason='Tor! Endstand '+state.ball.score[0]+' : '+state.ball.score[1]+' - Team '+(team===0?'Blau':'Rot')+' gewinnt!';
    } else resetKickoff(state);
  }
  function updateBall(state,dt){
    var b=state.ball; if(!b||state.finished) return;
    if(b.kickCd>0) b.kickCd-=dt;
    var owner=null; if(b.ownerId) state.players.forEach(function(pp){ if(pp.id===b.ownerId) owner=pp; });
    if(owner && owner.alive){
      var a=owner.aimAngle||0; b.x=owner.x+Math.cos(a)*28; b.y=owner.y+Math.sin(a)*28; b.vx=0; b.vy=0; return;
    }
    if(b.ownerId && !owner) b.ownerId=null;
    var grid=mapById(state.mapId).grid;
    var nx=b.x+b.vx*dt; if(tileAt(grid,nx,b.y)!=='#') b.x=nx; else b.vx=-b.vx*0.55;
    var ny=b.y+b.vy*dt; if(tileAt(grid,b.x,ny)!=='#') b.y=ny; else b.vy=-b.vy*0.55;
    b.x=clamp(b.x,14,WORLD_W-14); b.y=clamp(b.y,14,WORLD_H-14);
    var sp=Math.sqrt(b.vx*b.vx+b.vy*b.vy);
    if(sp>0){ var f=Math.pow(0.32,dt); b.vx*=f; b.vy*=f; if(sp<14){ b.vx=0; b.vy=0; } }
    if(sp>1150 && b.lastTouchId){
      var toucher=null; state.players.forEach(function(pp){ if(pp.id===b.lastTouchId) toucher=pp; });
      if(toucher){ for(var i=0;i<state.players.length;i++){ var t=state.players[i];
        if(t.alive&&isEnemy(toucher,t,state)&&dist(b.x,b.y,t.x,t.y)<=t.radius+16){
          damagePlayer(state,t,650,toucher,{knock:140}); b.vx*=-0.25; b.vy*=-0.25; break; } } }
    }
    var midY=WORLD_H/2;
    if(b.x<86 && Math.abs(b.y-midY)<102) ballGoal(state,1);       // Team 1 trifft links
    else if(b.x>WORLD_W-86 && Math.abs(b.y-midY)<102) ballGoal(state,0); // Team 0 trifft rechts
  }

  function stepMatch(state, dt){
    if(state.finished) { state.events=[]; return state; }
    dt=clamp(dt,0,0.05);
    state.events=[]; state.tick++; state.elapsed+=dt;
    if(state.countdownStart>0){ state.countdownStart-=dt; if(state.countdownStart<=0){ state.countdownStart=0; addEvent(state,'roundStart',{}); } else return state; }
    state.timeLeft-=dt;
    if(state.timeLeft<=0){ state.timeLeft=0; endByTime(state); return state; }
    var map=mapById(state.mapId), grid=map.grid;

    if(state.mode==='showdown' || state.mode==='duo'){
      if(state.elapsed>55){ state.gas.active=true; state.gas.radius=Math.max(200, state.gas.radius-dt*10.5); }
    }
    if(state.mode==='gems'){
      state.gemSpawnT-=dt;
      var groundGems=state.gems.filter(function(g){return !g.cube;}).length;
      if(state.gemSpawnT<=0 && groundGems<3){ state.gemSpawnT=8;
        state.gems.push({x:WORLD_W/2+(Math.random()-0.5)*60,y:WORLD_H/2+(Math.random()-0.5)*60,id:'g'+state.tick});
        addEvent(state,'gemSpawn',{x:WORLD_W/2,y:WORLD_H/2}); }
      recomputeGems(state);
      var tg=state.scores.teamGems;
      if(tg[0]>=10||tg[1]>=10){
        var leadTeam=tg[0]>=10?0:1;
        if(state.scores.countdownTeam!==leadTeam){ state.scores.countdownTeam=leadTeam; state.scores.countdown=10; }
        state.scores.countdown-=dt;
        if(state.scores.countdown<=0){ state.finished=true; state.winner={type:'team',team:leadTeam,winnerTeam:leadTeam}; state.endReason='10 Juwelen gehalten!'; }
      } else { state.scores.countdownTeam=-1; state.scores.countdown=10; }
    }

    for(var pi=state.pending.length-1;pi>=0;pi--){
      var pd=state.pending[pi]; pd.t-=dt;
      var pown=null; state.players.forEach(function(pp){ if(pp.id===pd.ownerId) pown=pp; });
      if(pd.type==='meteor'){ if(pd.t<=0){ explode(state,pd.x,pd.y,pd.radius,pd.damage,pown,{color:'#ff9f2e'}); state.pending.splice(pi,1); } }
      else if(pd.type==='lightning'){ if(pd.t<=0){
        addEvent(state,'lightning',{x:pd.x,y:pd.y,x1:pown?pown.x:pd.x,y1:pown?pown.y:pd.y});
        explode(state,pd.x,pd.y,pd.radius||70,pd.damage,pown,{color:'#ffe45e',sound:'bolt'});
        state.pending.splice(pi,1); } }
    }
    for(var zi=state.zones.length-1;zi>=0;zi--){ var z=state.zones[zi]; z.t-=dt;
      if(z.t<=0){ state.zones.splice(zi,1); continue; }
      var zown=null; state.players.forEach(function(pp){ if(pp.id===z.ownerId) zown=pp; });
      state.players.forEach(function(pp){
        if(!pp.alive||!zown||dist(z.x,z.y,pp.x,pp.y)>z.radius) return;
        if(z.healZone){
          if(sameTeam(zown,pp,state)){ pp.hp=Math.min(pp.maxHp, pp.hp+210*dt); }
          else damagePlayer(state,pp,120*dt,zown,{});
        } else if(isEnemy(zown,pp,state)) damagePlayer(state,pp,150*dt*3,zown,{poisonT:0.6});
      });
    }

    state.players.forEach(function(p){
      if(!p.alive){
        if(p.respawnT>0){ p.respawnT-=dt;
          if(p.respawnT<=0){ respawn(state,p); } }
        return;
      }
      var b=brawlerById(p.brawler);
      if(p.isBot) botThink(state,p);
      p.aiT-=dt;
      if(p.slowT>0)p.slowT-=dt; if(p.poisonT>0)p.poisonT-=dt; if(p.burnT>0)p.burnT-=dt;
      if(p.invisT>0)p.invisT-=dt; if(p.freezeT>0)p.freezeT-=dt;
      if(p.shieldT>0){p.shieldT-=dt; if(p.shieldT<=0)p.shield=0;}
      if(p.fireCd>0)p.fireCd-=dt;
      if(p.ballKickCd>0)p.ballKickCd-=dt;
      if(p.poisonT>0){ p.hp-=260*dt; p.damageTaken+=260*dt; addEvent(state,'dot',{x:p.x,y:p.y,color:'#7bf1a8'}); if(p.hp<=0){ killPlayer(state,p,null); return; } }
      if(p.burnT>0){ p.hp-=200*dt; addEvent(state,'dot',{x:p.x,y:p.y,color:'#ff9f2e'}); if(p.hp<=0){ killPlayer(state,p,null); return; } }
      if((state.mode==='showdown'||state.mode==='duo')&&state.gas.active){
        var dc2=dist(WORLD_W/2,WORLD_H/2,p.x,p.y);
        if(dc2>state.gas.radius){ p.hp-=420*dt; addEvent(state,'gas',{x:p.x,y:p.y}); if(p.hp<=0){
          killPlayer(state,p,nearestEnemy(state,p)); return; } }
      }
      var tile=tileAt(grid,p.x,p.y);
      if(tile==='^'){ p.hp-=500*dt; if(p.hp<=0){ killPlayer(state,p,null); return; } if(Math.random()<0.1)addEvent(state,'dot',{x:p.x,y:p.y,color:'#ff6b00'}); }
      p.inBush = (tile==='B');
      p.hidden = (p.inBush && (state.elapsed-p.lastFireAt)>1.1) || p.invisT>0;
      // Passive Heilung: Wer 2 Sekunden nicht schießt, regeneriert 6% Max-HP pro Sekunde
      if(state.elapsed - p.lastFireAt > 2){
        var regenCap = (state.mode==='showdown'||state.mode==='duo') ? p.maxHp*(1+p.cubes*0.18) : p.maxHp;
        if(p.hp < regenCap){
          p.hp = Math.min(regenCap, p.hp + p.maxHp*0.06*dt);
          p.regenFxT = (p.regenFxT||0) + dt;
          if(p.regenFxT > 0.6){ p.regenFxT = 0; addEvent(state,'regen',{x:p.x,y:p.y,playerId:p.id}); }
        }
      }
      if(p.ammo<3){ p.reloadT+=dt; if(p.reloadT>=b.reload){ p.reloadT=0; p.ammo++; } } else p.reloadT=0;
      var inp=p.input||{mx:0,my:0,aimX:p.x+100,aimY:p.y,fire:false,special:false};
      if(inp.aimX!==undefined && (inp.aimX!==p.x||inp.aimY!==p.y)) p.aimAngle=angleTo(p.x,p.y,inp.aimX,inp.aimY);
      var speedMul=1;
      if(p.slowT>0) speedMul*=0.55;
      if(p.freezeT>0) speedMul*=0.15;
      if(tile==='~') speedMul*=0.62;
      if(p.invisT>0) speedMul*=1.22;
      if(p.inBush) speedMul*=0.92;
      if(state.ball && state.ball.ownerId===p.id) speedMul*=0.94; // mit Ball etwas langsamer
      var mx=clamp(inp.mx||0,-1,1), my=clamp(inp.my||0,-1,1);
      var ml=Math.sqrt(mx*mx+my*my); if(ml>1){ mx/=ml; my/=ml; ml=1; }
      var spd=b.speed*speedMul*(1+p.cubes*0.03);
      p.vx=mx*spd; p.vy=my*spd; p.moving=ml>0.08;
      if(p.moving){ p.moveAngle=Math.atan2(my,mx); p.walkPhase+=dt*spd*0.055; }
      var newX=p.x+(p.vx+p.kx)*dt, newY=p.y+(p.vy+p.ky)*dt;
      p.kx*=Math.pow(0.0015,dt); p.ky*=Math.pow(0.0015,dt);
      if(Math.abs(p.kx)<2)p.kx=0; if(Math.abs(p.ky)<2)p.ky=0;
      if(!isWall(grid,newX,p.y,p.radius-2)) p.x=newX;
      if(!isWall(grid,p.x,newY,p.radius-2)) p.y=newY;
      p.x=clamp(p.x,p.radius+2,WORLD_W-p.radius-2); p.y=clamp(p.y,p.radius+2,WORLD_H-p.radius-2);
      state.players.forEach(function(o){ if(o!==p&&o.alive){ var d=dist(p.x,p.y,o.x,o.y), minD=p.radius+o.radius;
        if(d>0&&d<minD){ var push=(minD-d)*0.5, ux=(p.x-o.x)/d, uy=(p.y-o.y)/d;
          var nx2=p.x+ux*push, ny2=p.y+uy*push;
          if(!isWall(grid,nx2,ny2,p.radius-2)){ p.x=nx2; p.y=ny2; } } } });
      // Ballspiel: Ball aufnehmen, mit Feuer schießen/passen, mit Super ein Power-Schuss
      if(state.mode==='ball' && state.ball && !state.ball.ownerId && state.ball.kickCd<=0 && dist(p.x,p.y,state.ball.x,state.ball.y)<=p.radius+18){
        state.ball.ownerId=p.id; state.ball.lastTouchId=p.id; state.ball.vx=0; state.ball.vy=0;
        addEvent(state,'ballPickup',{x:p.x,y:p.y,playerId:p.id});
      }
      if(state.mode==='ball' && state.ball && state.ball.ownerId===p.id && (inp.fire||inp.special)){
        if(p.ballKickCd<=0) shootBall(state,p,!!inp.special);
      } else {
        if(inp.fire) fireWeapon(state,p);
        if(inp.special) useSuper(state,p);
      }
      for(var gi=state.gems.length-1;gi>=0;gi--){ var gem=state.gems[gi];
        if(dist(p.x,p.y,gem.x,gem.y)<=40){
          if(gem.cube && (state.mode==='showdown'||state.mode==='duo')){ p.cubes++; p.hp=Math.min(p.maxHp*(1+p.cubes*0.18), p.hp+400); addEvent(state,'pickup',{x:p.x,y:p.y,kind:'cube',playerId:p.id}); state.gems.splice(gi,1); }
          else if(!gem.cube && state.mode==='gems'){ p.gems++; p.gemsCollected++; addEvent(state,'pickup',{x:p.x,y:p.y,kind:'gem',playerId:p.id}); state.gems.splice(gi,1);
            p.superCharge=clamp(p.superCharge+6,0,100); }
        } }
    });

    for(var i=state.projectiles.length-1;i>=0;i--){
      var pr=state.projectiles[i]; pr.age+=dt;
      var owner=null; state.players.forEach(function(pp){ if(pp.id===pr.ownerId) owner=pp; });
      if(pr.boomerang){ var turn=dt*5.2; var ang=Math.atan2(pr.vy,pr.vx)+turn; var sp=Math.sqrt(pr.vx*pr.vx+pr.vy*pr.vy); pr.vx=Math.cos(ang)*sp; pr.vy=Math.sin(ang)*sp; }
      var steps=Math.max(1,Math.ceil(Math.sqrt(pr.vx*pr.vx+pr.vy*pr.vy)*dt/16));
      var hitWall=false, consumed=false;
      for(var s=0;s<steps && !consumed;s++){
        pr.x+=pr.vx*dt/steps; pr.y+=pr.vy*dt/steps;
        if(tileAt(grid,pr.x,pr.y)==='#'){ hitWall=true; break; }
        if(state.mode==='heist' && owner){
          for(var si=0;si<state.safes.length;si++){ var sf=state.safes[si];
            if(sf.alive && sf.team!==owner.team && dist(pr.x,pr.y,sf.x,sf.y)<=58){
              if(pr.splash>0) explode(state,pr.x,pr.y,pr.splash,pr.dmg,owner,{});
              else damageSafe(state,sf,pr.dmg,owner);
              consumed=true; break; } }
          if(consumed) break;
        }
        if(owner){
          for(var pj=0;pj<state.players.length;pj++){ var t=state.players[pj];
            if(!t.alive || t.id===pr.ownerId) continue;
            var isT = isEnemy(owner,t,state);
            var isAlly = sameTeam(owner,t,state);
            if(dist(pr.x,pr.y,t.x,t.y) <= t.radius + pr.size){
              if(pr.heal>0 && isAlly){ t.hp=Math.min(t.maxHp,t.hp+pr.heal); addEvent(state,'heal',{x:t.x,y:t.y,amount:pr.heal}); if(pr.pierce>0){pr.pierce--;} else {consumed=true;} }
              else if(isT){
                if(pr.splash>0){ explode(state,pr.x,pr.y,pr.splash,pr.dmg,owner,{color:pr.color}); }
                else {
                  var opts={};
                  if(pr.effect==='slow') opts.slowT=1.4;
                  if(pr.effect==='poison') opts.poisonT=2.5;
                  if(pr.effect==='burn') opts.burnT=1.6;
                  if(pr.effect==='knock') opts.knock=175;
                  damagePlayer(state,t,pr.dmg,owner,opts);
                }
                if(pr.pierce>0){ pr.pierce--; }
                else consumed=true;
              }
              break;
            }
          }
        }
        if(consumed) break;
      }
      if(pr.gravity && !consumed && (hitWall || pr.age>=pr.maxLife)){
        state.players.forEach(function(t){ if(t.alive&&owner&&isEnemy(owner,t,state)){ var d=dist(pr.x,pr.y,t.x,t.y);
          if(d<=190){ var pull=(190-d)*2.2; t.kx+=(pr.x-t.x)/(d||1)*pull; t.ky+=(pr.y-t.y)/(d||1)*pull; } } });
        explode(state,pr.x,pr.y,130,pr.dmg,owner,{color:'#c77dff'});
        consumed=true; hitWall=false;
      }
      if(hitWall){
        if(pr.splash>0) explode(state,pr.x,pr.y,pr.splash,pr.dmg,owner,{color:pr.color});
        else addEvent(state,'spark',{x:pr.x,y:pr.y,color:pr.color});
      }
      pr.life+=dt;
      if(consumed || hitWall || pr.age>=pr.maxLife || pr.x<-40||pr.y<-40||pr.x>WORLD_W+40||pr.y>WORLD_H+40){
        if(!consumed && !hitWall && pr.splash>0) explode(state,pr.x,pr.y,pr.splash,pr.dmg,owner,{color:pr.color});
        state.projectiles.splice(i,1);
      }
    }

    if(state.mode==='gems') recomputeGems(state);
    if(state.mode==='ball') updateBall(state,dt);
    checkEnd(state);
    return state;
  }

  function respawn(state,p){
    var b=brawlerById(p.brawler);
    var home = p.team===0?{x:170,y:WORLD_H/2}:{x:WORLD_W-170,y:WORLD_H/2};
    if(state.mode==='showdown') home={x:WORLD_W/2,y:WORLD_H/2};
    if(state.mode==='duo'){
      // Wiederbelebung neben dem leben­den Teamkollegen (wie im Video: "Teammate back in")
      var mate=null; state.players.forEach(function(pp){ if(pp.id!==p.id&&pp.team===p.team&&pp.alive) mate=pp; });
      if(mate) home={x:mate.x+40,y:mate.y};
      else if(p.spawnX!==undefined) home={x:p.spawnX,y:p.spawnY};
    }
    var candidates=[home,{x:home.x,y:home.y-140},{x:home.x,y:home.y+140},{x:home.x,y:home.y-280},{x:home.x,y:home.y+280}];
    for(var i=0;i<candidates.length;i++){ var c=candidates[i];
      if(!isWall(mapById(state.mapId).grid,c.x,c.y,p.radius+4)){ p.x=clamp(c.x,60,WORLD_W-60); p.y=clamp(c.y,60,WORLD_H-60); break; } }
    p.hp=p.maxHp; p.alive=true; p.ammo=3; p.reloadT=0; p.slowT=p.poisonT=p.burnT=p.freezeT=0; p.invisT=0; p.shield=0;
    p.kx=p.ky=0; p.gems=0;
    if(state.mode==='gems') recomputeGems(state);
    addEvent(state,'respawn',{x:p.x,y:p.y,playerId:p.id});
  }
  function nearestEnemy(state,p){ var best=null,bd=1e9; state.players.forEach(function(t){ if(isEnemy(p,t,state)){ var d=dist(p.x,p.y,t.x,t.y); if(d<bd){bd=d;best=t;} } }); return best; }

  function snapshot(state){
    return {
      mode:state.mode, mapId:state.mapId, tick:state.tick, elapsed:state.elapsed,
      timeLeft:state.timeLeft, countdownStart:state.countdownStart, finished:state.finished,
      winner:state.winner, endReason:state.endReason, scores:state.scores,
      gas:state.gas, safes:state.safes,
      players: state.players.map(function(p){ return {
        id:p.id,name:p.name,brawler:p.brawler,team:p.team,isBot:p.isBot,alive:p.alive,
        x:p.x,y:p.y,vx:p.vx,vy:p.vy,hp:Math.round(p.hp),maxHp:p.maxHp,radius:p.radius,
        ammo:p.ammo,reloadT:p.reloadT,superCharge:p.superCharge,gems:p.gems,cubes:p.cubes,
        kills:p.kills,deaths:p.deaths,damageDealt:Math.round(p.damageDealt),
        slowT:p.slowT,poisonT:p.poisonT,burnT:p.burnT,invisT:p.invisT,freezeT:p.freezeT,
        shield:p.shield,aimAngle:p.aimAngle,moveAngle:p.moveAngle,moving:p.moving,walkPhase:p.walkPhase,
        respawnT:p.respawnT,inBush:p.inBush,hidden:p.hidden,skin:p.skin };
      }),
      projectiles: state.projectiles.map(function(pr){ return {x:pr.x,y:pr.y,vx:pr.vx,vy:pr.vy,size:pr.size,color:pr.color,brawler:pr.brawler,big:pr.big}; }),
      gems: state.gems, zones: state.zones.map(function(z){ return {x:z.x,y:z.y,radius:z.radius,t:z.t}; }),
      pending: state.pending.map(function(pd){ return {x:pd.x,y:pd.y,type:pd.type,t:pd.t,radius:pd.radius}; }),
      ball: state.ball ? {x:state.ball.x,y:state.ball.y,vx:state.ball.vx,vy:state.ball.vy,ownerId:state.ball.ownerId,score:state.ball.score,kickCd:state.ball.kickCd} : null
    };
  }
  function fromSnapshot(snap){ return snap; }

  var api = {
    TILE:TILE, COLS:COLS, ROWS:ROWS, WORLD_W:WORLD_W, WORLD_H:WORLD_H,
    BRAWLERS:BRAWLERS, MAPS:MAPS, MODES:MODES, PASS_TIERS:PASS_TIERS, PASS_TIER_XP:PASS_TIER_XP,
    brawlerById:brawlerById, mapById:mapById,
    createMatch:createMatch, stepMatch:stepMatch, snapshot:snapshot,
    tileAt:tileAt, isWall:isWall, losBlocked:losBlocked, dist:dist, clamp:clamp,
    mulberry:mulberry, damagePlayer:damagePlayer, useSuper:useSuper
  };
  if(typeof module!=='undefined' && module.exports) module.exports=api;
  global.BrawlCore=api;
})(typeof window!=='undefined'?window:globalThis);
