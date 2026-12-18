/* data.js - aus der Einzeldatei extrahiert (Architektur-Trennung). */
/* ===== public/js/data.js ===== */
/* BRAWL ARENA - Shop, Skins, Karten, Emotes, Missionen (Client-Katalog)
   Preis-Autorität ist der Server (server.js) - IDs & Preise identisch. */
(function(global){
  'use strict';
  var C = global.BrawlCore;

  var SKIN_PALETTES = [
    { suffix:'s1', name:'Neon',       primary:'#00f5d4', dark:'#00836e', accent:'#fee440', price:500, cur:'coins' },
    { suffix:'s2', name:'Gold',       primary:'#ffd23f', dark:'#a67c00', accent:'#fff3b0', price:0,   cur:'gems', gems:399 },
    { suffix:'s3', name:'Mitternacht',primary:'#3a3685', dark:'#16143a', accent:'#9b5de5', price:900, cur:'coins' }
  ];
  var SKINS = [];
  C.BRAWLERS.forEach(function(b){
    SKIN_PALETTES.forEach(function(p){
      SKINS.push({ id:b.id+'_'+p.suffix, brawlerId:b.id, name:b.name+' '+p.name,
        primary:p.primary, dark:p.dark, accent:p.accent, price:p.price, cur:p.cur, gems:p.gems||0 });
    });
  });
  function skinById(id){ for(var i=0;i<SKINS.length;i++) if(SKINS[i].id===id) return SKINS[i]; return null; }

  var CARDS = [
    { id:'card_std',    name:'Standard',   price:0,    cur:'coins', c1:'#3a86ff', c2:'#8338ec' },
    { id:'card_sunset', name:'Sunset',     price:600,  cur:'coins', c1:'#ff8500', c2:'#dc2f02' },
    { id:'card_neon',   name:'Neon Night', price:1100, cur:'coins', c1:'#00bbf9', c2:'#9b5de5' },
    { id:'card_gold',   name:'Gold Rush',  price:0,    cur:'gems',  gems:299, c1:'#ffd23f', c2:'#b8860b' },
    { id:'card_ice',    name:'Frost Card', price:0,    cur:'gems',  gems:199, c1:'#90e0ef', c2:'#0077b6' }
  ];
  var EMOTES = [
    { id:'wave',   name:'Winken',       price:0,   cur:'coins', symbol:'👋' },
    { id:'thumbs', name:'Daumen hoch',  price:0,   cur:'coins', symbol:'👍' },
    { id:'fire',   name:'Feuer',        price:0,   cur:'coins', symbol:'🔥' },
    { id:'crown',  name:'König',        price:400, cur:'coins', symbol:'👑' },
    { id:'gemup',  name:'Juwel',        price:0,   cur:'gems',  gems:99,  symbol:'💎' },
    { id:'gg',     name:'GG',           price:0,   cur:'gems',  gems:149, symbol:'🏆' }
  ];
  var BUNDLES = [
    { id:'bundle_coins', name:'Münzregen', desc:'+1.500 Münzen', price:0, cur:'gems', gems:99, icon:'🪙', color:'#ffb703' },
    { id:'bundle_gems',  name:'Edelstein-Truhe', desc:'+250 Edelsteine', price:2500, cur:'coins', icon:'💎', color:'#4cc9f0' }
  ];

  var MISSION_POOL = [
    { id:'dmg2500',  text:'Verursache 2.500 Schaden', field:'damage',     target:2500, rewardCoins:300, rewardGems:0,  icon:'💥' },
    { id:'dmg6000',  text:'Verursache 6.000 Schaden', field:'damage',     target:6000, rewardCoins:0,   rewardGems:25, icon:'⚔️' },
    { id:'kills5',   text:'Eliminiere 5 Gegner',      field:'kills',      target:5,    rewardCoins:250, rewardGems:0,  icon:'☠️' },
    { id:'kills12',  text:'Eliminiere 12 Gegner',     field:'kills',      target:12,   rewardCoins:0,   rewardGems:30, icon:'🎯' },
    { id:'wins2',    text:'Gewinne 2 Matches',        field:'wins',       target:2,    rewardCoins:350, rewardGems:0,  icon:'🏆' },
    { id:'play3',    text:'Spiele 3 Matches',         field:'matches',    target:3,    rewardCoins:200, rewardGems:0,  icon:'🎮' },
    { id:'gems10',   text:'Sammle 10 Juwelen',        field:'gems',       target:10,   rewardCoins:0,   rewardGems:20, icon:'💎' },
    { id:'heist2',   text:'Gewinne 2× Tresorraub',    field:'heistWins',  target:2,    rewardCoins:300, rewardGems:10, icon:'🔐' },
    { id:'show1',    text:'Top-3 im Solo-Showdown',   field:'showTop3',   target:1,    rewardCoins:0,   rewardGems:35, icon:'🥇' },
    { id:'team1',    text:'Gewinne 1× Juwelenjagd',   field:'gemWins',    target:1,    rewardCoins:275, rewardGems:0,  icon:'◆' }
  ];
  function dailyMissions(dateStr){
    var seed=0; for(var i=0;i<dateStr.length;i++) seed=(seed*31+dateStr.charCodeAt(i))>>>0;
    var rnd=C.mulberry(seed), picked=[], used={};
    while(picked.length<3){ var idx=Math.floor(rnd()*MISSION_POOL.length); if(!used[idx]){ used[idx]=1; picked.push(MISSION_POOL[idx]); } }
    return picked;
  }

  var BOT_NAMES = ['Blitz','Turbo','Mamba','Pixel','Fuchs','Raptor','Nova','Echo','Kobra','Sturm','Rogue','Titan','Luna','Zoro','Puma','Atlas','Vega','Orion','Flink','Donner'];

  global.BrawlData = {
    SKINS:SKINS, skinById:skinById, CARDS:CARDS, EMOTES:EMOTES, BUNDLES:BUNDLES,
    MISSION_POOL:MISSION_POOL, dailyMissions:dailyMissions, BOT_NAMES:BOT_NAMES
  };
})(window);
