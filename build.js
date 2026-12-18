'use strict';
/*
 * BRAWL ARENA - Build
 * Extrahiert den Spielkern (core.js) 1:1 aus der Einzeldatei fuer den
 * Node.js-Server und erzeugt die geupdateten Client-Versionen:
 *   client/index.html          (lokaler Server / eigener Server, URL = eigene Domain)
 *   dist/itch/index.html       (Upload-Paket fuer itch.io)
 *   dist/crazygames/index.html (Upload-Paket fuer CrazyGames, inkl. SDK-Hooks)
 *   dist/netlify/index.html    (Netlify Drop: ohne --server-url = Offline gegen Bots,
 *                               mit --server-url = Multiplayer ueber externen Server)
 *
 * Geaendert wird im Client nur:
 *   1. Socket.IO-Client wird geladen (socket.io.min.js liegt daneben).
 *   2. socketUrl() nutzt window.BRAWL_SERVER_URL (eine Zeile, oben im HTML).
 * Server-URL setzen:  node build.js --server-url=https://DEIN-SERVER.example.com
 */
const fs = require('fs');
const path = require('path');

const ROOT = __dirname;
const serverUrlArg = (process.argv.find(a => a.startsWith('--server-url=')) || '').split('=')[1] || '';
const SERVER_URL_PUBLIC = serverUrlArg || 'https://DEIN-SERVER-HIER.example.com';

const sourceCandidates = [
  path.join(ROOT, 'source', 'BRAWL-ARENA-EINZELDATEI.html'),
  'C:\\Users\\said\\Downloads\\BRAWL-ARENA-EINZELDATEI.html'
];
const sourcePath = sourceCandidates.find(p => fs.existsSync(p));
if (!sourcePath) {
  console.error('FEHLER: BRAWL-ARENA-EINZELDATEI.html nicht gefunden (source/ oder Downloads).');
  process.exit(1);
}
const html = fs.readFileSync(sourcePath, 'utf8');
console.log('Quelle:', sourcePath, '(' + html.length + ' Zeichen)');

// ---------- 1) Core extrahieren (erster <script>-Block = public/js/core.js) ----------
const blocks = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]);
if (blocks.length < 7) {
  console.error('FEHLER: unerwartete Struktur - nur ' + blocks.length + ' Script-Bloecke gefunden.');
  process.exit(1);
}
const coreCode = blocks[0].trim();
if (!coreCode.includes('BrawlCore') || !coreCode.includes('createMatch')) {
  console.error('FEHLER: erster Script-Block ist nicht der Spielkern.');
  process.exit(1);
}
fs.mkdirSync(path.join(ROOT, 'server'), { recursive: true });
fs.writeFileSync(
  path.join(ROOT, 'server', 'core.js'),
  '// Automatisch aus der Einzeldatei extrahiert (build.js) - NICHT von Hand aendern.\n' + coreCode + '\n'
);
console.log('server/core.js geschrieben (' + coreCode.length + ' Zeichen)');

// ---------- 2) Client patchen ----------
function patchClient(input, serverUrl, variant) {
  let out = input;
  let warn = [];

  const marker = '<!-- Socket.IO wird im Multiplayer vom Server geladen; diese Einzeldatei läuft offline gegen Bots. -->';
  if (!out.includes(marker)) warn.push('Socket.IO-Marker-Kommentar nicht gefunden');
  const netlifyOffline = variant === 'netlify' && !serverUrl;
  const inject =
    '<script>window.BRAWL_SERVER_URL=' + JSON.stringify(serverUrl) + ';' +
    (netlifyOffline ? 'window.BRAWL_OFFLINE_ONLY=true;' : '') +
    '/* ^^^ SERVER-URL hier eintragen (fuer Netlify/itch.io/CrazyGames noetig) */</script>\n' +
    '<script src="./socket.io.min.js"></script>';
  out = out.replace(marker, inject);

  if (netlifyOffline) {
    // Netlify Drop ohne Server-URL: nicht sinnlos gegen die eigene (statische)
    // Domain verbinden, sondern direkt im Offline-Modus (gegen Bots) starten.
    const guard = 'function connectSocket(){ if(window.BRAWL_OFFLINE_ONLY){ setOnlineStatus(false,\'Offline-Modus - Spiel gegen Bots\'); return; }';
    if (!out.includes('function connectSocket(){')) warn.push('connectSocket() nicht gefunden (Netlify-Offliner-Guard)');
    out = out.replace('function connectSocket(){', guard);
  }

  const oldSocketUrl = [
    'function socketUrl(){',
    "  if(location.protocol.indexOf('http')===0) return location.origin;",
    "  return 'http://localhost:3000';",
    '}'
  ].join('\n');
  const newSocketUrl = [
    'function socketUrl(){',
    "  if(window.BRAWL_SERVER_URL) return window.BRAWL_SERVER_URL; // itch.io/CrazyGames: fester Multiplayer-Server",
    "  if(location.protocol.indexOf('http')===0) return location.origin; // eigener Server (lokal/Deploy)",
    "  return 'http://localhost:3000'; // Datei direkt geoeffnet",
    '}'
  ].join('\n');
  if (!out.includes(oldSocketUrl)) warn.push('socketUrl()-Block nicht gefunden');
  out = out.replace(oldSocketUrl, newSocketUrl);

  if (variant === 'crazygames') {
    const sdk =
      '<script src="https://sdk.crazygames.com/crazygames-sdk-v3.js"></script>\n' +
      '<script>(function(){try{if(window.CrazyGamesSDK){window.CrazyGamesSDK.init().then(function(){try{window.CrazyGamesSDK.game.loadingFinished();}catch(e){}}).catch(function(){});' +
      'window.__cgStart=function(){try{window.CrazyGamesSDK.game.gameplayStart();}catch(e){}};' +
      'window.__cgStop=function(){try{window.CrazyGamesSDK.game.gameplayStop();}catch(e){}};}}catch(e){}})();</script>\n</head>';
    if (!out.includes('</head>')) warn.push('</head> nicht gefunden (CrazyGames-SDK)');
    out = out.replace('</head>', sdk);

    const hooks = [
      ['function startLocalGame(mode,mapId){\n  stopGameLoop();', 'function startLocalGame(mode,mapId){\n  stopGameLoop(); if(window.__cgStart)window.__cgStart();'],
      ['function startOnlineGame(data){\n  stopGameLoop();', 'function startOnlineGame(data){\n  stopGameLoop(); if(window.__cgStart)window.__cgStart();'],
      ['function onMatchFinished(state){', 'function onMatchFinished(state){ if(window.__cgStop)window.__cgStop();']
    ];
    hooks.forEach(([a, b]) => {
      if (!out.includes(a)) warn.push('CrazyGames-Hook nicht gefunden: ' + a.slice(0, 40));
      out = out.replace(a, b);
    });
  }
  warn.forEach(w => console.warn('  WARNUNG:', w));
  return out;
}

// ---------- 3) Socket.IO-Client kopieren ----------
function findSocketIoClient() {
  const base = path.join(ROOT, 'server', 'node_modules', 'socket.io-client', 'dist');
  for (const name of ['socket.io.min.js', 'socket.io.js']) {
    const p = path.join(base, name);
    if (fs.existsSync(p)) return p;
  }
  return null;
}
const sioClient = findSocketIoClient();
if (!sioClient) {
  console.warn('WARNUNG: socket.io-client nicht gefunden. Erst im server-Ordner ausfuehren: npm install');
}

function writeClient(dir, content) {
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'index.html'), content);
  if (sioClient) {
    fs.copyFileSync(sioClient, path.join(dir, 'socket.io.min.js'));
    console.log('  ', path.relative(ROOT, dir), 'index.html + socket.io.min.js');
  } else {
    console.log('  ', path.relative(ROOT, dir), 'index.html (socket.io.min.js FEHLT - npm install ausfuehren!)');
  }
}

console.log('Client-Versionen:');
writeClient(path.join(ROOT, 'client'), patchClient(html, '', 'local'));
writeClient(path.join(ROOT, 'dist', 'itch'), patchClient(html, SERVER_URL_PUBLIC, 'itch'));
writeClient(path.join(ROOT, 'dist', 'crazygames'), patchClient(html, SERVER_URL_PUBLIC, 'crazygames'));
// Netlify: ohne --server-url Offline-Paket (sofort spielbar, gegen Bots),
// mit --server-url volles Multiplayer-Paket gegen den externen Server.
writeClient(path.join(ROOT, 'dist', 'netlify'), patchClient(html, serverUrlArg, 'netlify'));

console.log('\nFertig. Server-URL fuer itch.io/CrazyGames/Netlify: ' + SERVER_URL_PUBLIC);
console.log(serverUrlArg
  ? 'Netlify-Paket: Multiplayer ueber ' + serverUrlArg
  : 'Netlify-Paket: OFFLINE (gegen Bots). Fuer Multiplayer: node build.js --server-url=https://DEIN-SERVER');
console.log('Neu bauen mit eigener URL:  node build.js --server-url=https://dein-server.example.com');
