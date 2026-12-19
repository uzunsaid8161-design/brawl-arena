'use strict';
/*
 * =====================================================================
 * BRAWL ARENA - Multiplayer-Server (autoritativ, Socket.IO)
 * =====================================================================
 * Der Spielkern (core.js) wird 1:1 mit dem Client geteilt: Der Server
 * simuliert jedes Match (60 Hz), die Clienten senden nur Eingaben und
 * empfangen Snapshots/Deltas (20 Hz, mit Client-Prediction auf dem Client).
 *
 * Protokoll (exakt wie im Spielclient gebaut):
 *   Client -> Server:
 *     auth:guest {name}                     ack {ok,token,profile}
 *     auth:register {name,password}         ack {ok,token,profile} | {error}
 *     auth:login {name,password}            ack {ok,token,profile} | {error}
 *     auth:resume {token}                   ack {ok,token,profile} | {error}
 *     profile:get                           -> profile:update {profile}
 *     profile:sync {coins,gems,...}         (sanitisiert zusammengeführt)
 *     shop:buy {kind,id}                    ack {ok,profile} | {error}
 *     pass:claim {tier,premium}             ack {ok,reward,profile} | {error}
 *     queue:join {mode,mapId,brawler,name,skin,fillBots}
 *     queue:leave
 *     room:create {mode,mapId,...}          -> room:update / room:error
 *     room:join {code,mode,mapId,...}       -> room:update / room:error
 *     room:start (nur Host)                 -> match:start bei allen
 *     room:leave
 *     input {matchId,seq,mx,my,aimX,aimY,fire,special}   (~60/s pro Spieler)
 *     emote {symbol}
 *     match:leave {matchId}
 *     match:rejoin {matchId,playerId}       ack {ok}
 *   Server -> Client:
 *     lobby:stats {online,matches}
 *     queue:status {position,mode}
 *     room:update {code,mode,mapId,fillBots,hostId,players:[{name,brawler}]}
 *     room:error {error}
 *     profile:update {profile, reward?}     (reward nur nach Match-Ende)
 *     match:start {matchId,playerId,mode,mapId}
 *     match:state {v:2,tick,ack,events,full?,snap?,d?}
 *     match:emote {playerId,symbol}
 *
 * Start:  npm install && npm start     (PORT, DATA_FILE, CORS_ORIGIN per Env)
 * =====================================================================
 */

let C;
try {
  C = require('./core.js');
} catch (e) {
  console.error('\nFEHLER: core.js fehlt oder ist kaputt. Bitte zuerst im Projektordner ausfuehren:\n  node build.js\n');
  process.exit(1);
}

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const http = require('http');
const express = require('express');
const { Server } = require('socket.io');

/* ============================ KONFIGURATION ============================ */
const PORT = parseInt(process.env.PORT, 10) || 3000;
const HOST = process.env.HOST || '0.0.0.0';
const CLIENT_DIR = process.env.CLIENT_DIR || path.join(__dirname, '..', 'client');
const DATA_FILE = process.env.DATA_FILE || path.join(__dirname, 'data', 'users.json');
const CORS_ORIGIN = process.env.CORS_ORIGIN || '*';
const FILL_WAIT_MS = parseInt(process.env.BRAWL_FILL_WAIT_MS, 10) || 6000; // Wartezeit, danach Bots auffuellen
const SIM_HZ = 60;                 // Simulationsrate (Ticks/Sekunde)
const BROADCAST_EVERY = 3;         // alle 3 Ticks -> 20 Snapshots/Sekunde
const FULL_RESYNC_EVERY = 100;     // Vollsnapshot alle ~5s pro Client (Selbstheilung)
const BOT_TAKEOVER_MS = 2500;      // nach Disconnect: Bot uebernimmt den Spieler
const FINISHED_KEEP_MS = 60000;    // Match nach Ende noch 60s fuer Ergebnis/Rejoin behalten
const TEST_FAST_FINISH = process.env.BRAWL_TEST_FAST_FINISH === '1' && process.env.NODE_ENV !== 'production';

/* ============================ HILFSFUNKTIONEN ============================ */
function rndId(prefix, bytes) {
  return prefix + crypto.randomBytes(bytes || 8).toString('hex');
}
function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
function isFiniteNum(v) { return typeof v === 'number' && Number.isFinite(v); }
function int(v, dflt) { const n = parseInt(v, 10); return Number.isFinite(n) ? n : (dflt || 0); }
function sanitizeName(raw) {
  const s = String(raw == null ? '' : raw).replace(/[<>&"']/g, '').trim().slice(0, 16);
  return s.length >= 2 ? s : 'Spieler';
}
function sanitizeSkin(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const hex = /^#[0-9a-fA-F]{6}$/;
  if (hex.test(raw.primary) && hex.test(raw.dark) && hex.test(raw.accent)) {
    return { primary: raw.primary, dark: raw.dark, accent: raw.accent };
  }
  return null;
}
function sha256(s) { return crypto.createHash('sha256').update(String(s)).digest('hex'); }
function deepClone(o) { return JSON.parse(JSON.stringify(o)); }

/* ============================ KATALOG (identisch zu public/js/data.js) ============================ */
const SKIN_PALETTES = [
  { suffix: 's1', price: 500, cur: 'coins' },
  { suffix: 's2', price: 0, cur: 'gems', gems: 399 },
  { suffix: 's3', price: 900, cur: 'coins' }
];
const SKINS = {};
C.BRAWLERS.forEach(b => SKIN_PALETTES.forEach(p => {
  SKINS[b.id + '_' + p.suffix] = { id: b.id + '_' + p.suffix, brawlerId: b.id, price: p.price, cur: p.cur, gems: p.gems || 0 };
}));
const CARDS = {
  card_std:    { id: 'card_std',    price: 0,    cur: 'coins', gems: 0 },
  card_sunset: { id: 'card_sunset', price: 600,  cur: 'coins', gems: 0 },
  card_neon:   { id: 'card_neon',   price: 1100, cur: 'coins', gems: 0 },
  card_gold:   { id: 'card_gold',   price: 0,    cur: 'gems',  gems: 299 },
  card_ice:    { id: 'card_ice',    price: 0,    cur: 'gems',  gems: 199 }
};
const EMOTES = {
  wave:   { id: 'wave',   price: 0,   cur: 'coins', gems: 0 },
  thumbs: { id: 'thumbs', price: 0,   cur: 'coins', gems: 0 },
  fire:   { id: 'fire',   price: 0,   cur: 'coins', gems: 0 },
  crown:  { id: 'crown',  price: 400, cur: 'coins', gems: 0 },
  gemup:  { id: 'gemup',  price: 0,   cur: 'gems',  gems: 99 },
  gg:     { id: 'gg',     price: 0,   cur: 'gems',  gems: 149 }
};
const BUNDLES = {
  bundle_coins: { id: 'bundle_coins', price: 0,    cur: 'gems',  gems: 99,  gives: { coins: 1500 } },
  bundle_gems:  { id: 'bundle_gems',  price: 2500, cur: 'coins', gems: 0,   gives: { gems: 250 } }
};
const BOT_NAMES = ['Blitz', 'Turbo', 'Mamba', 'Pixel', 'Fuchs', 'Raptor', 'Nova', 'Echo', 'Kobra', 'Sturm', 'Rogue', 'Titan', 'Luna', 'Zoro', 'Puma', 'Atlas', 'Vega', 'Orion', 'Flink', 'Donner'];

function findShopItem(kind, id) {
  if (!kind || !id) return null;
  if (kind === 'pass') return { id: 'pass', kind: 'pass', price: 0, cur: 'gems', gems: 399 };
  if (kind === 'brawler') {
    const b = C.BRAWLERS.find(x => x.id === id);
    if (!b) return null;
    return { id: b.id, kind: 'brawler', price: b.costCoins || 0, cur: b.costGems ? 'gems' : 'coins', gems: b.costGems || 0 };
  }
  if (kind === 'skin' && SKINS[id]) return Object.assign({ kind: 'skin' }, SKINS[id]);
  if (kind === 'card' && CARDS[id]) return Object.assign({ kind: 'card' }, CARDS[id]);
  if (kind === 'emote' && EMOTES[id]) return Object.assign({ kind: 'emote' }, EMOTES[id]);
  if ((kind === 'bundle_coins' || kind === 'bundle_gems' || kind === 'bundle') && BUNDLES[id]) {
    return Object.assign({ kind: 'bundle_' + id.split('_')[1] }, BUNDLES[id]);
  }
  return null;
}

/* ============================ BENUTZER-DATENBANK ============================ */
function starterIds() { return C.BRAWLERS.filter(b => b.starter).map(b => b.id); }
function defaultServerProfile(name) {
  return {
    name: name || 'Spieler',
    coins: 1200, gems: 120, trophies: 0, xp: 0,
    wins: 0, losses: 0, draws: 0, kills: 0, deaths: 0, matches: 0, totalDamage: 0,
    passXp: 0, passPremium: false, passClaimedFree: [], passClaimedPremium: [],
    ownedBrawlers: starterIds(), selectedBrawler: 'blaze',
    skinsOwned: [], skinSelected: {},
    cardsOwned: ['card_std'], cardSelected: 'card_std',
    emotesOwned: ['wave', 'thumbs', 'fire'],
    modeWins: {}, buffiesOwned: [], streak: { day: 0, last: '' }
  };
}
function publicProfile(user) {
  const p = deepClone(user.profile);
  p.level = Math.floor(Math.max(0, p.xp) / 500) + 1;
  p.accountType = user.isGuest ? 'gast' : 'konto';
  return p;
}
function setPassword(user, password) {
  user.passSalt = crypto.randomBytes(16).toString('hex');
  user.passHash = crypto.scryptSync(password, user.passSalt, 64).toString('hex');
}

const usersById = new Map();       // id -> user
const usersByName = new Map();     // nameLower (nur Konten) -> user
const usersByToken = new Map();    // tokenHash -> user
let saveTimer = null;

function registerLoadedUser(u) {
  if (!u || !u.id || !u.profile) return;
  // fehlende Felder defensiv mit Defaults auffuellen
  u.profile = Object.assign(defaultServerProfile(u.profile.name), u.profile);
  usersById.set(u.id, u);
  if (!u.isGuest && u.nameLower) usersByName.set(u.nameLower, u);
  // Tokens pro Gerät (Migration vom alten Einzel-Token-Feld)
  if (!Array.isArray(u.tokens)) u.tokens = u.tokenHash ? [u.tokenHash] : [];
  u.tokens.forEach(h => usersByToken.set(h, u));
  u.tokenHash = u.tokens.length ? u.tokens[u.tokens.length - 1] : null;
}
function loadUsersFromFile() {
  const users = [];
  if (fs.existsSync(DATA_FILE)) {
    const raw = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
    (raw.users || []).forEach(u => { if (u) users.push(u); });
  }
  return users;
}

/* ---------- Persistenz: Datei (lokal) oder Postgres (Render, DATABASE_URL) ----------
 * Auf Render (Gratis-Tier) ist das Dateisystem fluechtig: users.json wuerde bei
 * Sleep/Restart/Deploy verloren gehen. Mit DATABASE_URL (Render Postgres, gratis)
 * bleiben Konten/Fortschritt dauerhaft erhalten. Ohne DATABASE_URL: Datei wie bisher. */
const DATABASE_URL = process.env.DATABASE_URL || '';
let pgStore = null;
let pgSaveQueue = Promise.resolve();

function createPgStore(pool) {
  return {
    async ensureTable() {
      await pool.query('CREATE TABLE IF NOT EXISTS brawl_users (id TEXT PRIMARY KEY, name_lower TEXT, data JSONB NOT NULL, updated_at TIMESTAMPTZ NOT NULL DEFAULT now())');
    },
    async loadAll() {
      const r = await pool.query('SELECT data FROM brawl_users');
      return (r.rows || []).map(row => (typeof row.data === 'string' ? JSON.parse(row.data) : row.data));
    },
    async saveAll(users) {
      for (const u of users) {
        await pool.query(
          'INSERT INTO brawl_users (id, name_lower, data, updated_at) VALUES ($1, $2, $3::jsonb, now()) ' +
          'ON CONFLICT (id) DO UPDATE SET name_lower = EXCLUDED.name_lower, data = EXCLUDED.data, updated_at = now()',
          [u.id, u.nameLower || null, JSON.stringify(u)]
        );
      }
    }
  };
}

async function loadUsers() {
  if (DATABASE_URL) {
    try {
      const { Pool } = require('pg');
      const pool = new Pool({
        connectionString: DATABASE_URL,
        ssl: process.env.PGSSLMODE === 'require' ? { rejectUnauthorized: false } : false,
        connectionTimeoutMillis: 15000
      });
      pool.on('error', e => console.error('[daten] PG-Pool-Fehler:', e.message));
      pgStore = createPgStore(pool);
      await pgStore.ensureTable();
      const loaded = await pgStore.loadAll();
      if (loaded.length) {
        loaded.forEach(registerLoadedUser);
        console.log('[daten] ' + usersById.size + ' Benutzer aus Postgres geladen');
      } else {
        // Migration: Spielstand aus einer vorhandenen users.json einmalig uebernehmen
        const fromFile = loadUsersFromFile();
        if (fromFile.length) {
          fromFile.forEach(registerLoadedUser);
          await saveUsersNow();
          console.log('[daten] ' + fromFile.length + ' Benutzer aus users.json in Postgres migriert');
        } else {
          console.log('[daten] Postgres verbunden (noch keine Benutzer)');
        }
      }
      return;
    } catch (e) {
      console.error('[daten] Postgres nicht erreichbar, falle auf Datei zurueck:', e.message);
      pgStore = null;
    }
  }
  try {
    loadUsersFromFile().forEach(registerLoadedUser);
    if (usersById.size) console.log('[daten] ' + usersById.size + ' Benutzer geladen (' + DATA_FILE + ')');
  } catch (e) {
    console.error('[daten] users.json konnte nicht gelesen werden:', e.message);
  }
}
function saveUsersNow() {
  if (pgStore) {
    const snapshot = [...usersById.values()].map(u => deepClone(u));
    const store = pgStore;
    pgSaveQueue = pgSaveQueue.then(() => store.saveAll(snapshot)).catch(e => {
      console.error('[daten] Postgres-Speichern fehlgeschlagen:', e.message);
    });
    return pgSaveQueue;
  }
  try {
    fs.mkdirSync(path.dirname(DATA_FILE), { recursive: true });
    const tmp = DATA_FILE + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify({ users: [...usersById.values()] }, null, 1));
    fs.renameSync(tmp, DATA_FILE);
  } catch (e) {
    console.error('[daten] Speichern fehlgeschlagen:', e.message);
  }
  return Promise.resolve();
}
function saveUsersSoon() {
  if (saveTimer) return;
  saveTimer = setTimeout(() => { saveTimer = null; saveUsersNow(); }, 400);
}

function issueToken(user) {
  // Neues Gerät = neuer Token; andere Geräte (Tokens) bleiben gültig (Multi-Device)
  if (!Array.isArray(user.tokens)) user.tokens = user.tokenHash ? [user.tokenHash] : [];
  const token = crypto.randomBytes(24).toString('hex');
  const hash = sha256(token);
  user.tokens.push(hash);
  while (user.tokens.length > 6) { const old = user.tokens.shift(); usersByToken.delete(old); }
  user.tokenHash = hash;
  usersByToken.set(hash, user);
  return token;
}
function revokeToken(user, hash) {
  if (!user || !hash || !Array.isArray(user.tokens)) return;
  user.tokens = user.tokens.filter(h => h !== hash);
  usersByToken.delete(hash);
  user.tokenHash = user.tokens.length ? user.tokens[user.tokens.length - 1] : null;
}
function createUser(name, isGuest, password) {
  const now = Date.now();
  const user = {
    id: rndId('u_'), nameLower: isGuest ? '' : name.toLowerCase(),
    isGuest: !!isGuest, createdAt: now, lastSeenAt: now,
    passSalt: null, passHash: null, tokens: [], tokenHash: null,
    profile: defaultServerProfile(name)
  };
  if (password) {
    user.passSalt = crypto.randomBytes(16).toString('hex');
    user.passHash = crypto.scryptSync(password, user.passSalt, 64).toString('hex');
  }
  usersById.set(user.id, user);
  if (!isGuest) usersByName.set(user.nameLower, user);
  saveUsersSoon();
  return user;
}
function verifyPassword(user, password) {
  if (!user || !user.passHash || !user.passSalt || typeof password !== 'string') return false;
  const hash = crypto.scryptSync(password, user.passSalt, 64);
  const stored = Buffer.from(user.passHash, 'hex');
  return hash.length === stored.length && crypto.timingSafeEqual(hash, stored);
}

/* Client-Sync zusammenfuehren (Client sendet seinen lokalen Stand).
 * Shop/Pass/Match-Belohnungen entscheidet der Server und schreibt sie GUT,
 * bevor der Client das "Spiel beendet" sieht - dadurch kann dieser Sync die
 * Belohnung nicht zuruecksetzen. Zusaetzlich schuetzt ein kurzlebiges
 * "Reward-Floor" (2 Min. nach einer Gutschrift) vor veralteten Client-Staenden
 * (z. B. zweiter Tab). Standard: exakte (sanitisierte) Uebernahme, damit auch
 * Offline-Fortschritt (Missionen/Gast) korrekt mitwandert.
 * Optional strikt: BRAWL_STRICT_SYNC=1 begrenzt die Aenderung pro Sync. */
const STRICT_SYNC = process.env.BRAWL_STRICT_SYNC === '1';
function mergeProfileSync(user, d) {
  if (!d || typeof d !== 'object') return;
  const p = user.profile;
  const accept = (cur, val, lo, hi) => {
    const v = int(val, cur);
    const capped = STRICT_SYNC ? clamp(v, cur - lo, cur + hi) : v;
    return clamp(capped, 0, 1000000000);
  };
  if (d.coins !== undefined) p.coins = accept(p.coins, d.coins, 20000, 20000);
  if (d.gems !== undefined) p.gems = accept(p.gems, d.gems, 5000, 5000);
  if (d.trophies !== undefined) p.trophies = accept(p.trophies, d.trophies, 150, 150);
  ['wins', 'losses', 'draws', 'kills', 'deaths', 'matches'].forEach(k => {
    if (d[k] !== undefined) p[k] = accept(p[k] || 0, d[k], 1000, 1000);
  });
  if (d.xp !== undefined) p.xp = accept(p.xp || 0, d.xp, 100000, 100000);
  if (d.passXp !== undefined) p.passXp = accept(p.passXp || 0, d.passXp, 100000, 100000);
  // Reward-Floor: frisch gutgeschriebene Werte nicht von alten Staenden ueberschreiben lassen
  const fl = user.rewardFloor;
  if (fl && Date.now() - fl.at < 120000) {
    ['coins', 'gems', 'trophies', 'xp', 'passXp', 'wins', 'losses', 'draws', 'kills', 'deaths', 'matches'].forEach(k => {
      if (typeof fl[k] === 'number') p[k] = Math.max(p[k] || 0, fl[k]);
    });
  }

  const validBrawlers = new Set(C.BRAWLERS.map(b => b.id));
  if (Array.isArray(d.ownedBrawlers)) {
    d.ownedBrawlers.forEach(id => {
      if (validBrawlers.has(id) && !p.ownedBrawlers.includes(id)) p.ownedBrawlers.push(id);
    });
  }
  starterIds().forEach(id => { if (!p.ownedBrawlers.includes(id)) p.ownedBrawlers.push(id); });
  if (d.selectedBrawler && p.ownedBrawlers.includes(d.selectedBrawler)) p.selectedBrawler = d.selectedBrawler;

  if (Array.isArray(d.skinsOwned)) d.skinsOwned.forEach(id => {
    if (SKINS[id] && !p.skinsOwned.includes(id)) p.skinsOwned.push(id);
  });
  if (d.skinSelected && typeof d.skinSelected === 'object') {
    Object.keys(d.skinSelected).forEach(bid => {
      const sid = d.skinSelected[bid];
      if (SKINS[sid] && SKINS[sid].brawlerId === bid && p.skinsOwned.includes(sid)) p.skinSelected[bid] = sid;
    });
  }
  if (Array.isArray(d.cardsOwned)) d.cardsOwned.forEach(id => {
    if (CARDS[id] && !p.cardsOwned.includes(id)) p.cardsOwned.push(id);
  });
  if (!p.cardsOwned.includes('card_std')) p.cardsOwned.push('card_std');
  if (d.cardSelected && p.cardsOwned.includes(d.cardSelected)) p.cardSelected = d.cardSelected;

  if (Array.isArray(d.emotesOwned)) d.emotesOwned.forEach(id => {
    if (EMOTES[id] && !p.emotesOwned.includes(id)) p.emotesOwned.push(id);
  });
  if (!p.modeWins || typeof p.modeWins !== 'object') p.modeWins = {};
  if (d.modeWins && typeof d.modeWins === 'object') Object.keys(d.modeWins).forEach(m => {
    if (C.MODES[m]) p.modeWins[m] = Math.max(p.modeWins[m] || 0, clamp(int(d.modeWins[m], 0), 0, 10000000));
  });
  if (!p.streak || typeof p.streak !== 'object') p.streak = { day: 0, last: '' };
  if (d.streak && typeof d.streak === 'object' && /^\d{4}-\d{2}-\d{2}$/.test(String(d.streak.last || ''))) {
    p.streak = { day: clamp(int(d.streak.day, 0), 0, 7), last: String(d.streak.last) };
  }
  if (!Array.isArray(p.buffiesOwned)) p.buffiesOwned = [];
  if (Array.isArray(d.buffiesOwned)) d.buffiesOwned.forEach(id => {
    if (typeof id === 'string' && id.length <= 40 && !p.buffiesOwned.includes(id)) p.buffiesOwned.push(id);
  });

  const filtrateClaimed = (arr) => (Array.isArray(arr) ? arr.filter(t => Number.isInteger(t) && t >= 1 && t <= 20 && p.passXp >= t * C.PASS_TIER_XP) : []);
  p.passClaimedFree = [...new Set([...(p.passClaimedFree || []), ...filtrateClaimed(d.passClaimedFree)])];
  p.passClaimedPremium = [...new Set([...(p.passClaimedPremium || []), ...filtrateClaimed(d.passClaimedPremium)])];
  user.lastSeenAt = Date.now();
  saveUsersSoon();
}

/* ============================ MATCH-LOGIK ============================ */
const matches = new Map();   // matchId -> match
const queues = new Map();    // key mode|mapId -> [{socketId, meta, enqueuedAt}]
const rooms = new Map();     // code -> room
let totalMatchesPlayed = 0;

function botDef(usedNames, usedBrawlers) {
  let name = BOT_NAMES[Math.floor(Math.random() * BOT_NAMES.length)];
  let guard = 0;
  while (usedNames.has(name) && guard++ < 40) name = BOT_NAMES[Math.floor(Math.random() * BOT_NAMES.length)];
  if (usedNames.has(name)) name = name + '_' + Math.floor(Math.random() * 90 + 10);
  usedNames.add(name);
  const pool = C.BRAWLERS.filter(b => !usedBrawlers.has(b.id));
  const b = (pool.length ? pool[Math.floor(Math.random() * pool.length)] : C.BRAWLERS[Math.floor(Math.random() * C.BRAWLERS.length)]);
  usedBrawlers.add(b.id);
  let skin = null;
  if (Math.random() < 0.35) {
    const pal = SKIN_PALETTES[Math.floor(Math.random() * SKIN_PALETTES.length)];
    skin = { primary: pal.primary ? '#00f5d4' : '#00f5d4', dark: '#00836e', accent: '#fee440' };
    const defs = { s1: ['#00f5d4', '#00836e', '#fee440'], s2: ['#ffd23f', '#a67c00', '#fff3b0'], s3: ['#3a3685', '#16143a', '#9b5de5'] };
    const c = defs[pal.suffix]; skin = { primary: c[0], dark: c[1], accent: c[2] };
  }
  return { id: rndId('bot_'), name, brawler: b.id, isBot: true, skin, skill: 0.32 + Math.random() * 0.3 };
}

function createMatchFromHumans(humanEntries, mode, mapId, fillBots) {
  const needed = C.MODES[mode].players;
  const humans = humanEntries.slice(0, needed);
  const total = needed;
  // Menschen gleichmaessig auf Slots verteilen (faires Team-Verhaeltnis)
  const slots = new Array(total).fill(null);
  humans.forEach((h, i) => {
    let idx = humans.length === 1 ? 0 : Math.round(i * (total - 1) / (humans.length - 1));
    let guard = 0;
    while (slots[idx] && guard++ < total * 2) idx = (idx + 1) % total;
    slots[idx] = h;
  });
  const usedNames = new Set(humans.map(h => h.meta.name));
  const usedBrawlers = new Set(humans.map(h => h.meta.brawler));
  const defs = slots.map(h => {
    if (h) return { id: h.playerId, name: h.meta.name, brawler: h.meta.brawler, isBot: false, skin: h.meta.skin, skill: 0.6 };
    return botDef(usedNames, usedBrawlers);
  });

  const state = C.createMatch({ mode, mapId, players: defs, countdownStart: 3 });
  const match = {
    id: rndId('m_', 8), mode, mapId, state,
    slots: new Map(),        // playerId -> slot
    baselines: new Map(),    // socketId -> {snap, tickAtFull}
    eventsQueue: [],
    tickCount: 0, acc: 0,
    createdAt: Date.now(), finishedAt: 0, rewardGranted: false
  };
  humans.forEach(h => {
    match.slots.set(h.playerId, {
      playerId: h.playerId, userId: h.meta.userId || null, human: true,
      socketId: h.socketId, connected: true, left: false, disconnectedAt: 0,
      lastInput: null, lastSeq: 0, inputTimes: 0
    });
  });
  defs.forEach((d, i) => {
    if (!d.isBot) return;
    match.slots.set(d.id, {
      playerId: d.id, userId: null, human: false,
      socketId: null, connected: false, left: false, disconnectedAt: 0,
      lastInput: null, lastSeq: 0, inputTimes: 0
    });
    void i;
  });
  matches.set(match.id, match);
  totalMatchesPlayed++;
  return match;
}

function round2(v) { return typeof v === 'number' ? Math.round(v * 100) / 100 : v; }
function wireSnapshot(state) {
  const snap = C.snapshot(state);
  snap.elapsed = round2(snap.elapsed);
  snap.timeLeft = round2(snap.timeLeft);
  snap.countdownStart = round2(snap.countdownStart);
  snap.players.forEach(p => {
    ['x', 'y', 'vx', 'vy', 'reloadT', 'superCharge', 'slowT', 'poisonT', 'burnT', 'invisT', 'freezeT', 'shield', 'aimAngle', 'moveAngle', 'walkPhase', 'respawnT'].forEach(k => { p[k] = round2(p[k]); });
  });
  snap.projectiles.forEach(pr => { pr.x = round2(pr.x); pr.y = round2(pr.y); pr.vx = round2(pr.vx); pr.vy = round2(pr.vy); });
  snap.gems.forEach(g => { g.x = round2(g.x); g.y = round2(g.y); });
  snap.zones.forEach(z => { z.x = round2(z.x); z.y = round2(z.y); z.t = round2(z.t); });
  snap.pending.forEach(pd => { pd.x = round2(pd.x); pd.y = round2(pd.y); pd.t = round2(pd.t); });
  snap.safes.forEach(s => { s.hp = Math.round(s.hp); });
  if (snap.ball) { snap.ball.x = round2(snap.ball.x); snap.ball.y = round2(snap.ball.y); snap.ball.vx = round2(snap.ball.vx); snap.ball.vy = round2(snap.ball.vy); snap.ball.kickCd = round2(snap.ball.kickCd); }
  if (snap.gas) snap.gas.radius = round2(snap.gas.radius);
  return snap;
}

function computeDelta(prev, snap) {
  const d = {};
  if (prev.mode !== snap.mode) d.mode = snap.mode;
  if (prev.mapId !== snap.mapId) d.mapId = snap.mapId;
  // Spieler: nur geaenderte Felder pro Spieler
  const prevById = {};
  prev.players.forEach(p => { prevById[p.id] = p; });
  const pd = {};
  snap.players.forEach(p => {
    const old = prevById[p.id];
    if (!old) { pd[p.id] = p; return; }
    const ch = {};
    Object.keys(p).forEach(k => {
      const a = old[k], b = p[k];
      const same = (a && b && typeof a === 'object') ? JSON.stringify(a) === JSON.stringify(b) : a === b;
      if (!same) ch[k] = b;
    });
    if (Object.keys(ch).length) pd[p.id] = ch;
  });
  if (Object.keys(pd).length) d.players = pd;
  ['projectiles', 'gems', 'zones', 'pending', 'safes', 'scores', 'gas', 'ball'].forEach(k => {
    if (JSON.stringify(prev[k]) !== JSON.stringify(snap[k])) d[k] = snap[k];
  });
  ['timeLeft', 'countdownStart', 'finished', 'winner', 'endReason'].forEach(k => {
    if (prev[k] !== snap[k]) d[k] = snap[k];
  });
  return d;
}

function grantRewards(io, match) {
  const state = match.state;
  const winner = state.winner || {};
  state.players.forEach(p => {
    const slot = match.slots.get(p.id);
    if (!slot || !slot.human || !slot.userId) return;
    const user = usersById.get(slot.userId);
    if (!user) return;
    const won = winner.type === 'player' ? winner.playerId === p.id
      : winner.type === 'team' ? winner.team === p.team : false;
    const draw = winner.type === 'draw';
    const lost = !won && !draw;
    // Gleiche Formel wie offline im Client (onMatchFinished)
    const coins = 40 + p.kills * 12 + Math.round(p.damageDealt / 120) + (won ? 90 : (lost ? 15 : 0));
    const xp = 30 + p.kills * 8 + (won ? 60 : 0) + (state.mode === 'gems' ? (p.gemsCollected || 0) * 6 : 0);
    let trophies = 0;
    if (won) trophies = (state.mode === 'showdown' || state.mode === 'duo') ? 14 : 9;
    else if (lost) trophies = (state.mode === 'showdown' || state.mode === 'duo') ? (p.kills >= 3 ? 0 : -2) : -4;
    const prof = user.profile;
    prof.coins += coins; prof.xp += xp; prof.passXp = (prof.passXp || 0) + xp;
    prof.trophies = Math.max(0, prof.trophies + trophies);
    prof.kills += p.kills; prof.deaths += p.deaths; prof.matches++;
    prof.totalDamage = (prof.totalDamage || 0) + Math.round(p.damageDealt || 0);
    if (won) prof.wins++; else if (lost) prof.losses++; else prof.draws++;
    if (won) { if (!prof.modeWins || typeof prof.modeWins !== 'object') prof.modeWins = {}; prof.modeWins[state.mode] = (prof.modeWins[state.mode] || 0) + 1; }
    user.rewardFloor = {
      at: Date.now(), coins: prof.coins, gems: prof.gems, trophies: prof.trophies,
      xp: prof.xp, passXp: prof.passXp, wins: prof.wins, losses: prof.losses,
      draws: prof.draws, kills: prof.kills, deaths: prof.deaths, matches: prof.matches
    };
    saveUsersSoon();
    const reward = { coins, xp, trophies, won, lost, draw };
    const sock = slot.socketId ? io.sockets.sockets.get(slot.socketId) : null;
    if (sock) sock.emit('profile:update', { profile: publicProfile(user), reward });
  });
}

function applyInputs(match) {
  const now = Date.now();
  match.state.players.forEach(p => {
    const slot = match.slots.get(p.id);
    if (!slot || !slot.human) return; // Bots werden von botThink() im Kern gesteuert
    if (slot.lastInput && now - slot.lastInput.at < 1000 && !p.isBot) {
      const i = slot.lastInput;
      p.input = { mx: i.mx, my: i.my, aimX: i.aimX, aimY: i.aimY, fire: i.fire, special: i.special };
    } else if (!p.isBot) {
      p.input = { mx: 0, my: 0, aimX: p.x + 100, aimY: p.y, fire: false, special: false };
    }
    // Disconnect-Uebernahme: nach kurzer Frist spielt ein Bot weiter
    if (!slot.connected && !slot.left && slot.disconnectedAt && now - slot.disconnectedAt > BOT_TAKEOVER_MS && !p.isBot) {
      p.isBot = true;
    }
  });
}

function broadcastMatch(io, match, forceFullForAll) {
  const snap = wireSnapshot(match.state);
  const ack = {};
  match.slots.forEach(s => { if (s.human) ack[s.playerId] = s.lastSeq || 0; });
  const events = match.eventsQueue.splice(0, match.eventsQueue.length);
  match.slots.forEach(slot => {
    if (!slot.socketId) return;
    const sock = io.sockets.sockets.get(slot.socketId);
    if (!sock) return;
    const base = match.baselines.get(slot.socketId);
    const needFull = forceFullForAll || !base || (match.tickCount - base.atTick > FULL_RESYNC_EVERY);
    if (needFull) {
      sock.emit('match:state', { v: 2, full: true, snap, tick: match.state.tick, ack, events });
      match.baselines.set(slot.socketId, { snap: deepClone(snap), atTick: match.tickCount });
    } else {
      const d = computeDelta(base.snap, snap);
      sock.emit('match:state', { v: 2, tick: match.state.tick, ack, d, events });
      match.baselines.set(slot.socketId, { snap, atTick: base.atTick });
    }
  });
}

function stepMatch(io, match, dtReal) {
  const STEP = 1 / SIM_HZ;
  match.acc += Math.min(dtReal, 0.1);
  let guard = 0;
  while (match.acc >= STEP && guard++ < 8) {
    applyInputs(match);
    C.stepMatch(match.state, STEP);
    if (match.state.events && match.state.events.length) {
      match.eventsQueue.push(...match.state.events);
    }
    match.acc -= STEP;
    if (match.state.finished) break;
  }
  match.tickCount++;
  if (TEST_FAST_FINISH && !match.state.finished && Date.now() - match.createdAt > 6000) {
    match.state.timeLeft = Math.min(match.state.timeLeft, 0.25);
  }
  if (match.state.finished) {
    if (!match.finishedAt) match.finishedAt = Date.now();
    if (!match.rewardGranted) {
      match.rewardGranted = true;
      grantRewards(io, match); // VOR dem finalen Snapshot -> Client wendet Reward an, bevor er 'finished' sieht (kein Zuruecksetzen)
    }
  }
  if (match.tickCount % BROADCAST_EVERY === 0 || match.state.finished) {
    broadcastMatch(io, match, false);
  }
}

/* ============================ QUEUE / MATCHMAKING ============================ */
function queueKey(meta) { return meta.mode + '|' + meta.mapId; }

function emitQueueStatuses() {
  queues.forEach((list, key) => {
    list.forEach((e, i) => {
      const sock = io.sockets.sockets.get(e.socketId);
      if (sock) sock.emit('queue:status', { position: i + 1, mode: e.meta.mode, found: list.length, needed: C.MODES[e.meta.mode].players });
    });
    void key;
  });
}

function scanQueues() {
  queues.forEach((list, key) => {
    if (!list.length) return;
    const mode = list[0].meta.mode;
    const needed = C.MODES[mode].players;
    const waited = Date.now() - list[0].enqueuedAt;
    const fillBots = list[0].meta.fillBots;
    if (list.length >= needed || (fillBots && waited >= FILL_WAIT_MS)) {
      const taking = list.splice(0, Math.min(list.length, needed));
      if (!taking.length) return;
      const humanEntries = taking.map(e => {
        const sock = io.sockets.sockets.get(e.socketId);
        return { socketId: e.socketId, meta: e.meta, playerId: rndId('p_', 6), sock };
      }).filter(h => h.sock);
      if (!humanEntries.length) return;
      humanEntries.forEach(h => {
        if (h.sock.data.queueKey === key) { h.sock.data.queueKey = null; }
        h.sock.emit('queue:status', { position: 0, mode });
      });
      startMatch(humanEntries, mode, humanEntries[0].meta.mapId, fillBots);
    }
  });
  emitQueueStatuses();
}

function removeFromQueue(socketId) {
  queues.forEach(list => {
    const i = list.findIndex(e => e.socketId === socketId);
    if (i >= 0) list.splice(i, 1);
  });
}

function startMatch(humanEntries, mode, mapId, fillBots) {
  const match = createMatchFromHumans(humanEntries, mode, mapId, fillBots);
  humanEntries.forEach(h => {
    const sock = h.sock;
    sock.data.matchId = match.id;
    sock.data.playerId = h.playerId;
    sock.join('match:' + match.id);
    sock.emit('match:start', { matchId: match.id, playerId: h.playerId, mode: match.mode, mapId: match.mapId });
  });
  console.log('[match] ' + match.id + ' gestartet: ' + mode + ' auf ' + mapId +
    ' mit ' + humanEntries.length + ' Mensch(en) (Modus braucht ' + C.MODES[mode].players + ')');
  return match;
}

/* ============================ RAEUME ============================ */
function roomPayload(room) {
  return {
    code: room.code, mode: room.mode, mapId: room.mapId, fillBots: room.fillBots,
    hostId: room.hostSocketId,
    players: room.players.map(p => ({ name: p.meta.name, brawler: p.meta.brawler }))
  };
}
function broadcastRoom(room) {
  io.to('room:' + room.code).emit('room:update', roomPayload(room));
}
function leaveRoom(socket, silent) {
  const code = socket.data.roomCode;
  if (!code) return;
  const room = rooms.get(code);
  socket.data.roomCode = null;
  socket.leave('room:' + code);
  if (!room) return;
  room.players = room.players.filter(p => p.socketId !== socket.id);
  if (!room.players.length) { rooms.delete(code); return; }
  if (room.hostSocketId === socket.id || !io.sockets.sockets.has(room.hostSocketId)) {
    room.hostSocketId = room.players[0].socketId;
  }
  if (!silent) broadcastRoom(room);
}
function genRoomCode() {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code, guard = 0;
  do {
    code = Array.from({ length: 6 }, () => alphabet[Math.floor(Math.random() * alphabet.length)]).join('');
  } while (rooms.has(code) && guard++ < 20);
  return code;
}

/* ============================ HTTP + SOCKET.IO ============================ */
const app = express();
app.disable('x-powered-by');
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  next();
});
app.get('/health', (req, res) => {
  res.json({ ok: true, online: io.sockets.sockets.size, matches: matches.size, totalMatches: totalMatchesPlayed, uptime: Math.round(process.uptime()), storage: pgStore ? 'postgres' : 'datei', users: usersById.size });
});
// Socket.IO-Clientdatei als Fallback (falls client/socket.io.min.js fehlt)
app.get('/socket.io.min.js', (req, res) => {
  const candidates = [
    path.join(__dirname, 'node_modules', 'socket.io-client', 'dist', 'socket.io.min.js'),
    path.join(__dirname, 'node_modules', 'socket.io-client', 'dist', 'socket.io.js')
  ];
  const f = candidates.find(p => fs.existsSync(p));
  if (f) return res.sendFile(f);
  res.status(404).send('socket.io-client nicht gefunden - bitte "npm install" im server-Ordner ausfuehren.');
});
if (fs.existsSync(CLIENT_DIR)) {
  app.use(express.static(CLIENT_DIR, {
    setHeaders: (res, p) => { if (p.endsWith('index.html')) res.setHeader('Cache-Control', 'no-cache'); }
  }));
}

const httpServer = http.createServer(app);
const io = new Server(httpServer, {
  cors: { origin: CORS_ORIGIN, methods: ['GET', 'POST'] }
});

function getUser(socket) {
  return socket.data.userId ? usersById.get(socket.data.userId) : null;
}
function ensureSession(socket, nameHint) {
  let user = getUser(socket);
  if (user) return user;
  user = createUser(sanitizeName(nameHint || 'Spieler'), true);
  const token = issueToken(user);
  socket.data.userId = user.id;
  socket.data.token = token;
  socket.data.tokenHash = user.tokenHash;
  saveUsersSoon();
  return user;
}
function attachSession(socket, user, reuseToken) {
  socket.data.userId = user.id;
  user.lastSeenAt = Date.now();
  saveUsersSoon();
  if (reuseToken) {
    // Resume mit vorhandener Geräte-Sitzung: gleicher Token bleibt gültig (kein Rotieren nötig)
    socket.data.token = reuseToken;
    socket.data.tokenHash = sha256(reuseToken);
    return reuseToken;
  }
  const token = issueToken(user);
  socket.data.token = token;
  socket.data.tokenHash = user.tokenHash;
  return token;
}
function authAck(socket, user, cb, reuseToken) {
  const token = attachSession(socket, user, reuseToken);
  if (cb) cb({ ok: true, token, profile: publicProfile(user) });
}
function lobbyMetaFor(socket, meta) {
  meta = (meta && typeof meta === 'object') ? meta : {};
  const user = ensureSession(socket, meta.name);
  const owned = user.profile.ownedBrawlers || [];
  let brawler = meta.brawler;
  if (!owned.includes(brawler)) {
    brawler = owned.includes(user.profile.selectedBrawler) ? user.profile.selectedBrawler : (owned[0] || 'blaze');
  }
  return {
    mode: C.MODES[meta.mode] ? meta.mode : 'team',
    mapId: C.mapById(meta.mapId).id,
    brawler,
    name: sanitizeName(meta.name || user.profile.name),
    skin: sanitizeSkin(meta.skin),
    fillBots: meta.fillBots !== false,
    userId: user.id
  };
}

io.on('connection', socket => {
  socket.emit('lobby:stats', { online: io.sockets.sockets.size, matches: totalMatchesPlayed });

  /* ---------- Auth ---------- */
  socket.on('auth:guest', (data, cb) => {
    const user = createUser(sanitizeName(data && data.name), true);
    authAck(socket, user, cb);
  });
  socket.on('auth:register', (data, cb) => {
    const reply = (r) => { if (cb) cb(r); };
    const name = sanitizeName(data && data.name);
    const pw = data && data.password;
    if (!data || name.length < 2) return reply({ ok: false, error: 'Name zu kurz (mind. 2 Zeichen).' });
    if (typeof pw !== 'string' || pw.length < 4) return reply({ ok: false, error: 'Passwort muss mind. 4 Zeichen haben.' });
    const lower = name.toLowerCase();
    const existing = usersByName.get(lower);
    let user = getUser(socket);
    if (existing && existing !== user) {
      return reply({ ok: false, error: 'Name schon vergeben. Bitte mit „Anmelden“ einloggen oder anderen Namen waehlen.' });
    }
    if (!user) {
      user = createUser(name, false, pw);
    } else if (user.isGuest) {
      // Gast -> Konto: Fortschritt bleibt komplett erhalten (kein Neubeginn!)
      user.isGuest = false;
      user.nameLower = lower;
      usersByName.set(lower, user);
      setPassword(user, pw);
      user.profile.name = name;
    } else {
      // bereits eingeloggt: Passwort auf den neuen Wert setzen
      setPassword(user, pw);
    }
    // Aktueller Client-Stand (z. B. Offline-Fortschritt vor der Registrierung) wird sanitisiert uebernommen
    if (data.profile && typeof data.profile === 'object') {
      mergeProfileSync(user, data.profile);
      if (data.profile.passPremium === true) user.profile.passPremium = true;
      if (isFiniteNum(data.profile.totalDamage)) user.profile.totalDamage = Math.max(user.profile.totalDamage || 0, clamp(int(data.profile.totalDamage, 0), 0, 1000000000));
    }
    user.profile.name = name;
    user.lastSeenAt = Date.now();
    saveUsersSoon();
    authAck(socket, user, cb);
  });
  socket.on('auth:logout', (data, cb) => {
    const reply = (r) => { if (cb) cb(r); };
    const user = getUser(socket);
    if (user) {
      // nur dieses Gerät abmelden (andere Geräte bleiben eingeloggt)
      revokeToken(user, socket.data.tokenHash || user.tokenHash);
      saveUsersSoon();
    }
    socket.data.userId = null;
    socket.data.token = null;
    socket.data.tokenHash = null;
    reply({ ok: true });
  });
  socket.on('auth:login', (data, cb) => {
    const reply = (r) => { if (cb) cb(r); };
    const name = sanitizeName(data && data.name);
    const user = usersByName.get(name.toLowerCase());
    if (!user || !verifyPassword(user, data && data.password)) {
      return reply({ ok: false, error: 'Name oder Passwort falsch.' });
    }
    authAck(socket, user, cb);
  });
  socket.on('auth:resume', (data, cb) => {
    const reply = (r) => { if (cb) cb(r); };
    const tok = data && data.token;
    const user = tok ? usersByToken.get(sha256(tok)) : null;
    if (!user) return reply({ ok: false, error: 'Sitzung nicht gefunden.' });
    authAck(socket, user, cb, tok);
  });

  /* ---------- Profil ---------- */
  socket.on('profile:get', () => {
    const user = getUser(socket);
    if (user) socket.emit('profile:update', { profile: publicProfile(user) });
  });
  socket.on('profile:sync', (data) => {
    const user = getUser(socket);
    if (user) mergeProfileSync(user, data);
  });
  socket.on('shop:buy', (data, cb) => {
    const reply = (r) => { if (cb) cb(r); };
    const user = getUser(socket);
    if (!user) return reply({ ok: false, error: 'Nicht eingeloggt (kein Gast-Konto).' });
    const kind = data && data.kind, id = data && data.id;
    const item = findShopItem(kind, id);
    if (!item) return reply({ ok: false, error: 'Artikel nicht gefunden.' });
    const p = user.profile;
    const owned =
      (item.kind === 'brawler' && p.ownedBrawlers.includes(id)) ||
      (item.kind === 'skin' && p.skinsOwned.includes(id)) ||
      (item.kind === 'card' && p.cardsOwned.includes(id)) ||
      (item.kind === 'emote' && p.emotesOwned.includes(id)) ||
      (item.kind === 'pass' && p.passPremium);
    if (owned) return reply({ ok: false, error: 'Bereits im Besitz.' });
    const isGemPrice = item.cur === 'gems';
    const price = isGemPrice ? (item.gems || 0) : (item.price || 0);
    if (isGemPrice ? p.gems < price : p.coins < price) {
      return reply({ ok: false, error: isGemPrice ? 'Nicht genug Edelsteine.' : 'Nicht genug Muenzen.' });
    }
    if (isGemPrice) p.gems -= price; else p.coins -= price;
    if (item.kind === 'brawler') p.ownedBrawlers.push(id);
    else if (item.kind === 'skin') p.skinsOwned.push(id);
    else if (item.kind === 'card') p.cardsOwned.push(id);
    else if (item.kind === 'emote') p.emotesOwned.push(id);
    else if (item.kind === 'pass') p.passPremium = true;
    else if (item.kind === 'bundle_coins') p.coins += 1500;
    else if (item.kind === 'bundle_gems') p.gems += 250;
    saveUsersSoon();
    const profile = publicProfile(user);
    socket.emit('profile:update', { profile }); // vor dem Ack -> Client zeigt neuen Stand sofort
    reply({ ok: true, profile });
  });
  socket.on('buffie:spin', (data, cb) => {
    const reply = (r) => { if (cb) cb(r); };
    const user = getUser(socket);
    if (!user) return reply({ ok: false, error: 'Nicht eingeloggt (kein Gast-Konto).' });
    const p = user.profile;
    const COST = 1000;
    if (p.coins < COST) return reply({ ok: false, error: 'Nicht genug Muenzen (Buffie-Dreh kostet 1.000).' });
    p.coins -= COST;
    if (!Array.isArray(p.buffiesOwned)) p.buffiesOwned = [];
    // Pool aus noch nicht besessenen Items
    const pool = [];
    Object.keys(SKINS).forEach(id => { if (!p.skinsOwned.includes(id)) pool.push({ kind: 'skin', id }); });
    Object.keys(CARDS).forEach(id => { if (id !== 'card_std' && !p.cardsOwned.includes(id)) pool.push({ kind: 'card', id }); });
    Object.keys(EMOTES).forEach(id => { if (!p.emotesOwned.includes(id)) pool.push({ kind: 'emote', id }); });
    C.BRAWLERS.forEach(b => { if (!p.ownedBrawlers.includes(b.id)) pool.push({ kind: 'brawler', id: b.id }); });
    const roll = Math.random();
    let reward;
    if (pool.length && roll < 0.62) {
      const pick = pool[Math.floor(Math.random() * pool.length)];
      if (pick.kind === 'skin') p.skinsOwned.push(pick.id);
      else if (pick.kind === 'card') p.cardsOwned.push(pick.id);
      else if (pick.kind === 'emote') p.emotesOwned.push(pick.id);
      else if (pick.kind === 'brawler') p.ownedBrawlers.push(pick.id);
      const tag = pick.kind + ':' + pick.id;
      if (!p.buffiesOwned.includes(tag)) p.buffiesOwned.push(tag);
      reward = { type: 'item', kind: pick.kind, id: pick.id };
    } else if (roll < 0.87) {
      p.coins += 300; reward = { type: 'coins', amount: 300 };
    } else {
      p.gems += 50; reward = { type: 'gems', amount: 50 };
    }
    saveUsersSoon();
    const profile = publicProfile(user);
    socket.emit('profile:update', { profile });
    reply({ ok: true, reward, profile });
  });
  socket.on('pass:claim', (data, cb) => {
    const reply = (r) => { if (cb) cb(r); };
    const user = getUser(socket);
    if (!user) return reply({ ok: false, error: 'Nicht eingeloggt (kein Gast-Konto).' });
    const tier = data && int(data.tier, 0);
    const premium = !!(data && data.premium);
    const def = C.PASS_TIERS[tier - 1];
    if (!def) return reply({ ok: false, error: 'Ungueltige Stufe.' });
    const p = user.profile;
    if ((p.passXp || 0) < def.xp) return reply({ ok: false, error: 'Stufe noch nicht erreicht.' });
    if (premium && !p.passPremium) return reply({ ok: false, error: 'Premium erforderlich.' });
    const arr = premium ? (p.passClaimedPremium = p.passClaimedPremium || []) : (p.passClaimedFree = p.passClaimedFree || []);
    if (arr.includes(tier)) return reply({ ok: false, error: 'Bereits eingeloest.' });
    arr.push(tier);
    const rew = premium ? def.premium : def.free;
    p.coins += rew.coins || 0;
    p.gems += rew.gems || 0;
    if (rew.skin && SKINS[rew.skin] && !p.skinsOwned.includes(rew.skin)) p.skinsOwned.push(rew.skin);
    saveUsersSoon();
    const profile = publicProfile(user);
    socket.emit('profile:update', { profile });
    reply({ ok: true, reward: rew, profile });
  });

  /* ---------- Matchmaking ---------- */
  socket.on('queue:join', (meta) => {
    const m = lobbyMetaFor(socket, meta);
    removeFromQueue(socket.id);
    leaveRoom(socket, true);
    const key = queueKey(m);
    if (!queues.has(key)) queues.set(key, []);
    queues.get(key).push({ socketId: socket.id, meta: m, enqueuedAt: Date.now() });
    socket.data.queueKey = key;
    socket.emit('queue:status', { position: queues.get(key).length, mode: m.mode, found: queues.get(key).length, needed: C.MODES[m.mode].players });
  });
  socket.on('queue:leave', () => {
    removeFromQueue(socket.id);
    socket.data.queueKey = null;
    socket.emit('queue:status', { position: 0, mode: 'team' });
  });

  /* ---------- Raeume ---------- */
  socket.on('room:create', (meta) => {
    const m = lobbyMetaFor(socket, meta);
    removeFromQueue(socket.id);
    leaveRoom(socket, true);
    const code = genRoomCode();
    const room = {
      code, mode: m.mode, mapId: m.mapId, fillBots: m.fillBots,
      hostSocketId: socket.id,
      players: [{ socketId: socket.id, meta: m }],
      createdAt: Date.now()
    };
    rooms.set(code, room);
    socket.data.roomCode = code;
    socket.join('room:' + code);
    broadcastRoom(room);
  });
  socket.on('room:join', (meta) => {
    const code = String((meta && meta.code) || '').trim().toUpperCase();
    const room = rooms.get(code);
    if (!room) return socket.emit('room:error', { error: 'Raum nicht gefunden.' });
    if (room.players.length >= C.MODES[room.mode].players) return socket.emit('room:error', { error: 'Raum ist voll.' });
    const m = lobbyMetaFor(socket, meta);
    removeFromQueue(socket.id);
    leaveRoom(socket, true);
    room.players = room.players.filter(p => p.meta.userId !== m.userId);
    if (room.hostSocketId === socket.id) room.hostSocketId = socket.id;
    room.players.push({ socketId: socket.id, meta: Object.assign({}, m, { mode: room.mode, mapId: room.mapId }) });
    socket.data.roomCode = code;
    socket.join('room:' + code);
    broadcastRoom(room);
  });
  socket.on('room:leave', () => leaveRoom(socket, false));
  socket.on('room:start', () => {
    const room = rooms.get(socket.data.roomCode);
    if (!room) return;
    if (room.hostSocketId !== socket.id) return socket.emit('room:error', { error: 'Nur der Host kann das Match starten.' });
    const needed = C.MODES[room.mode].players;
    if (room.players.length < 2 && !room.fillBots) return socket.emit('room:error', { error: 'Mindestens 2 Spieler oder Bots auffuellen aktivieren.' });
    if (room.players.length < needed && !room.fillBots) return socket.emit('room:error', { error: 'Nicht genug Spieler (Bots auffuellen aktivieren oder warten).' });
    const humanEntries = room.players.map(p => ({
      socketId: p.socketId, meta: p.meta, playerId: rndId('p_', 6),
      sock: io.sockets.sockets.get(p.socketId)
    })).filter(h => h.sock);
    room.players.forEach(p => {
      const s = io.sockets.sockets.get(p.socketId);
      if (s) { s.data.roomCode = null; s.leave('room:' + room.code); }
    });
    rooms.delete(room.code);
    startMatch(humanEntries, room.mode, room.mapId, room.fillBots);
  });
  socket.on('room:chat', (data) => {
    const code = socket.data.roomCode;
    if (!code || !rooms.has(code) || !data || typeof data.text !== 'string') return;
    const text = data.text.replace(/[<>&"']/g, '').trim().slice(0, 120);
    if (!text) return;
    const user = getUser(socket);
    const name = sanitizeName((user && user.profile.name) || data.name || 'Spieler');
    io.to('room:' + code).emit('room:chat', { name, text });
  });

  /* ---------- Match ---------- */
  socket.on('input', (data) => {
    if (!data || typeof data !== 'object') return;
    const match = matches.get(data.matchId || socket.data.matchId);
    if (!match) return;
    const slot = match.slots.get(socket.data.playerId);
    if (!slot || !slot.human || slot.socketId !== socket.id) return;
    const seq = int(data.seq, 0);
    if (seq <= (slot.lastSeq || 0)) return; // alte/verzweifelte Eingaben ignorieren
    const slotNow = Date.now();
    // grobe Ratenbegrenzung mit 1s-Fenster (~60/s normal, max. 240/s)
    if (!slot.inputWindowStart || slotNow - slot.inputWindowStart > 1000) {
      slot.inputWindowStart = slotNow; slot.inputTimes = 0;
    }
    slot.inputTimes++;
    if (slot.inputTimes > 240) return;
    slot.lastSeq = seq;
    const num = (v, dflt) => isFiniteNum(v) ? v : dflt;
    slot.lastInput = {
      at: slotNow,
      mx: clamp(num(data.mx, 0), -1, 1),
      my: clamp(num(data.my, 0), -1, 1),
      aimX: clamp(num(data.aimX, 0), -200, C.WORLD_W + 200),
      aimY: clamp(num(data.aimY, 0), -200, C.WORLD_H + 200),
      fire: !!data.fire,
      special: !!data.special
    };
  });
  socket.on('emote', (data) => {
    const match = matches.get(socket.data.matchId);
    if (!match || !data || typeof data.symbol !== 'string') return;
    const symbol = data.symbol.slice(0, 8);
    io.to('match:' + match.id).except(socket.id).emit('match:emote', { playerId: socket.data.playerId, symbol });
  });
  socket.on('match:leave', (data) => {
    const match = matches.get((data && data.matchId) || socket.data.matchId);
    if (!match) return;
    const slot = match.slots.get(socket.data.playerId);
    if (slot && slot.socketId === socket.id) {
      slot.left = true; slot.connected = false; slot.socketId = null; slot.disconnectedAt = Date.now();
      const p = match.state.players.find(x => x.id === slot.playerId);
      if (p) p.isBot = true; // Bot uebernimmt sofort
      match.baselines.delete(socket.id);
    }
    socket.leave('match:' + match.id);
    socket.data.matchId = null; socket.data.playerId = null;
  });
  socket.on('match:rejoin', (data, cb) => {
    const reply = (r) => { if (cb) cb(r); };
    if (!data || !data.matchId || !data.playerId) return reply({ ok: false, error: 'Ungueltige Sitzung.' });
    const match = matches.get(data.matchId);
    const slot = match && match.slots.get(data.playerId);
    if (!match || !slot || !slot.human) return reply({ ok: false, error: 'Match nicht gefunden (bereits beendet).' });
    // alten Socket (falls noch da) sauber abloesen
    if (slot.socketId && slot.socketId !== socket.id) {
      const old = io.sockets.sockets.get(slot.socketId);
      if (old) { old.data.matchId = null; old.data.playerId = null; old.leave('match:' + match.id); }
    }
    slot.socketId = socket.id; slot.connected = true; slot.left = false; slot.disconnectedAt = 0;
    const p = match.state.players.find(x => x.id === slot.playerId);
    if (p) p.isBot = false;
    socket.data.matchId = match.id;
    socket.data.playerId = slot.playerId;
    socket.join('match:' + match.id);
    match.baselines.delete(socket.id); // -> naechster Snapshot ist voll
    reply({ ok: true, matchId: match.id, playerId: slot.playerId, mode: match.mode, mapId: match.mapId });
    // sofort einen Vollsnapshot schicken, damit der Client nicht schwarz bleibt
    setTimeout(() => {
      if (matches.has(match.id)) broadcastMatch(io, match, false);
    }, 30);
  });

  socket.on('disconnect', () => {
    removeFromQueue(socket.id);
    leaveRoom(socket, true);
    if (socket.data.matchId) {
      const match = matches.get(socket.data.matchId);
      if (match) {
        const slot = match.slots.get(socket.data.playerId);
        if (slot && slot.socketId === socket.id) {
          slot.connected = false; slot.socketId = null; slot.disconnectedAt = Date.now();
          match.baselines.delete(socket.id);
        }
      }
    }
  });
});

/* ============================ LOOPS ============================ */
let lastLoopTs = Date.now();
setInterval(() => {
  const now = Date.now();
  const dt = Math.min(0.1, (now - lastLoopTs) / 1000);
  lastLoopTs = now;
  for (const match of [...matches.values()]) {
    stepMatch(io, match, dt);
    if (match.state.finished && match.finishedAt && now - match.finishedAt > FINISHED_KEEP_MS) {
      matches.delete(match.id);
      console.log('[match] ' + match.id + ' aufgeraeumt');
    }
  }
}, 1000 / SIM_HZ);
setInterval(scanQueues, 500);
setInterval(() => {
  io.emit('lobby:stats', { online: io.sockets.sockets.size, matches: totalMatchesPlayed });
}, 5000);

/* ============================ START ============================ */
async function start() {
  await loadUsers(); // erst Daten laden (Datei oder Postgres), dann lauschen
  httpServer.listen(PORT, HOST, () => {
    console.log('\nBRAWL ARENA Server laeuft: http://' + HOST + ':' + PORT);
    console.log('Spiel: http://localhost:' + PORT + '/   Health: http://localhost:' + PORT + '/health');
    console.log('Daten: ' + (pgStore ? 'Postgres (DATABASE_URL)' : DATA_FILE) + ' | Fill-Wartezeit: ' + FILL_WAIT_MS + 'ms | Test-Fast-Finish: ' + TEST_FAST_FINISH);
  });
}
async function shutdown(signal) {
  console.log('\n[' + signal + '] Server wird beendet, Daten werden gespeichert...');
  try { await Promise.race([saveUsersNow(), new Promise(r => setTimeout(r, 5000))]); } catch (e) {}
  httpServer.close(() => process.exit(0));
  setTimeout(() => process.exit(0), 3000).unref();
}
process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

if (require.main === module) start();

module.exports = {
  // nur fuer Tests (test-local.js) exportiert
  _internals: {
    computeDelta, wireSnapshot, mergeProfileSync, findShopItem,
    createUser, publicProfile, usersById, usersByName, sanitizeName,
    createPgStore, matches, queues, rooms, C
  }
};
