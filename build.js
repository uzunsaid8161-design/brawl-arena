'use strict';
/*
 * BRAWL ARENA - Build (Mehrdatei-Architektur)
 * =====================================================================
 * GEPFLEGTE QUELLEN (hier wird entwickelt):
 *   client/index.html        Markup (verlinkt CSS/JS einzeln)
 *   client/css/style.css     alle Styles
 *   client/js/config.js      Server-URL (wird pro Variante gesetzt)
 *   client/js/core.js        Spielkern (Browser + Node-Server, Single Source)
 *   client/js/data.js        Shop/Skins/Karten-Katalog (Client)
 *   client/js/audio.js       Sound/Synth
 *   client/js/render.js      2D-Renderer
 *   client/js/three.min.js   Three.js (3D)
 *   client/js/render3d.js    3D-Renderer
 *   client/js/main.js        Client-Logik (UI, Steuerung, Online)
 *   server/server.js         Multiplayer-Server (Socket.IO, autoritativ)
 *
 * BUILD-Ausgabe:
 *   dist/itch/index.html             Einzeldatei-Bundle (CSS/JS eingebettet)
 *   dist/crazygames/index.html       Einzeldatei-Bundle + CrazyGames-SDK-Hooks
 *   dist/netlify/                    Mehrdatei-Paket (Ordner 1:1 wie client/,
 *                                    nur js/config.js mit Server-URL)
 * Server-URL setzen:  node build.js --server-url=https://DEIN-SERVER.example.com
 * Ohne --server-url: itch/CrazyGames mit Platzhalter, Netlify offline (Bots).
 * Die lokale client/ wird vom Server direkt ausgeliefert (kein Build nötig).
 * =====================================================================
 */
const fs = require('fs');
const path = require('path');

const ROOT = __dirname;
const CLIENT = path.join(ROOT, 'client');
const serverUrlArg = (process.argv.find(a => a.startsWith('--server-url=')) || '').split('=')[1] || '';
const SERVER_URL_PUBLIC = serverUrlArg || 'https://DEIN-SERVER-HIER.example.com';

const JS_ORDER = ['core', 'data', 'audio', 'render', 'three.min', 'render3d', 'main'];
const templatePath = path.join(CLIENT, 'index.html');
const cssPath = path.join(CLIENT, 'css', 'style.css');
if (!fs.existsSync(templatePath) || !fs.existsSync(cssPath)) {
  console.error('FEHLER: client/index.html oder client/css/style.css fehlt.');
  process.exit(1);
}
const template = fs.readFileSync(templatePath, 'utf8');
const css = fs.readFileSync(cssPath, 'utf8');
const jsByName = {};
JS_ORDER.forEach(name => {
  const p = path.join(CLIENT, 'js', name + '.js');
  if (!fs.existsSync(p)) { console.error('FEHLER: client/js/' + name + '.js fehlt.'); process.exit(1); }
  jsByName[name] = fs.readFileSync(p, 'utf8');
});
const socketIoPath = path.join(CLIENT, 'socket.io.min.js');
if (!fs.existsSync(socketIoPath)) {
  console.error('FEHLER: client/socket.io.min.js fehlt (im server-Ordner "npm install" ausführen und Datei kopieren, oder aus server/node_modules/socket.io-client/dist/socket.io.min.js übernehmen).');
  process.exit(1);
}

function configContent(serverUrl, offlineOnly) {
  return 'window.BRAWL_SERVER_URL=' + JSON.stringify(serverUrl || '') + ';' +
    (offlineOnly ? 'window.BRAWL_OFFLINE_ONLY=true;' : '') +
    '/* Server-Adresse - wird von build.js pro Variante gesetzt */\n';
}

function applyMainPatches(mainCode, variant, offlineOnly) {
  let out = mainCode;
  if (offlineOnly) {
    // Statisches Hosting ohne Server: direkt offline starten statt sinnlos zu verbinden
    const guard = 'function connectSocket(){ if(window.BRAWL_OFFLINE_ONLY){ setOnlineStatus(false,\'Offline-Modus - Spiel gegen Bots\'); return; }';
    if (!out.includes('function connectSocket(){')) console.warn('  WARNUNG: connectSocket() nicht gefunden (Netlify-Offliner-Guard)');
    out = out.replace('function connectSocket(){', guard);
  }
  if (variant === 'crazygames') {
    const hooks = [
      ['function startLocalGame(mode,mapId){\n  stopGameLoop();', 'function startLocalGame(mode,mapId){\n  stopGameLoop(); if(window.__cgStart)window.__cgStart();'],
      ['function startOnlineGame(data){\n  stopGameLoop();', 'function startOnlineGame(data){\n  stopGameLoop(); if(window.__cgStart)window.__cgStart();'],
      ['function onMatchFinished(state){', 'function onMatchFinished(state){ if(window.__cgStop)window.__cgStop();']
    ];
    hooks.forEach(([a, b]) => {
      if (!out.includes(a)) console.warn('  WARNUNG: CrazyGames-Hook nicht gefunden: ' + a.slice(0, 40));
      out = out.replace(a, b);
    });
  }
  return out;
}

function bundleHtml(serverUrl, variant) {
  const offlineOnly = !serverUrlArg && variant === 'netlify';
  let out = template;
  if (!out.includes('<link rel="stylesheet" href="./css/style.css">')) console.warn('  WARNUNG: CSS-Link im Template nicht gefunden');
  out = out.replace('<link rel="stylesheet" href="./css/style.css">', '<style>\n' + css + '\n</style>');
  if (!out.includes('<script src="./js/config.js"></script>')) console.warn('  WARNUNG: config.js-Tag im Template nicht gefunden');
  out = out.replace('<script src="./js/config.js"></script>',
    '<script>' + configContent(serverUrl, offlineOnly) + '</script>');
  JS_ORDER.forEach(name => {
    const tag = '<script src="./js/' + name + '.js"></script>';
    if (!out.includes(tag)) { console.warn('  WARNUNG: Script-Tag fehlt: ' + tag); return; }
    const code = name === 'main' ? applyMainPatches(jsByName[name], variant, offlineOnly) : jsByName[name];
    out = out.replace(tag, '<script>\n' + code + '\n</script>');
  });
  if (variant === 'crazygames') {
    const sdk =
      '<script src="https://sdk.crazygames.com/crazygames-sdk-v3.js"></script>\n' +
      '<script>(function(){try{if(window.CrazyGamesSDK){window.CrazyGamesSDK.init().then(function(){try{window.CrazyGamesSDK.game.loadingFinished();}catch(e){}}).catch(function(){});' +
      'window.__cgStart=function(){try{window.CrazyGamesSDK.game.gameplayStart();}catch(e){}};' +
      'window.__cgStop=function(){try{window.CrazyGamesSDK.game.gameplayStop();}catch(e){}};}}catch(e){}})();</script>\n</head>';
    if (!out.includes('</head>')) console.warn('  WARNUNG: </head> nicht gefunden (CrazyGames-SDK)');
    out = out.replace('</head>', sdk);
  }
  return out;
}

function writeBundle(dir, html) {
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'index.html'), html);
  fs.copyFileSync(socketIoPath, path.join(dir, 'socket.io.min.js'));
  const portraitsDir = path.join(CLIENT, 'portraits');
  if (fs.existsSync(portraitsDir)) fs.cpSync(portraitsDir, path.join(dir, 'portraits'), { recursive: true });
  const mapsDir = path.join(CLIENT, 'maps');
  if (fs.existsSync(mapsDir)) fs.cpSync(mapsDir, path.join(dir, 'maps'), { recursive: true });
  console.log('  ', path.relative(ROOT, dir), 'index.html (Bundle) + socket.io.min.js');
}

function writeMultiFile(dir, serverUrl) {
  const offlineOnly = !serverUrlArg;
  fs.rmSync(dir, { recursive: true, force: true });
  fs.cpSync(CLIENT, dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'js', 'config.js'), configContent(serverUrl, offlineOnly));
  if (offlineOnly) {
    const mainPath = path.join(dir, 'js', 'main.js');
    fs.writeFileSync(mainPath, applyMainPatches(fs.readFileSync(mainPath, 'utf8'), 'netlify', true));
  }
  console.log('  ', path.relative(ROOT, dir), '(Mehrdatei-Paket)' + (offlineOnly ? ' OFFLINE gegen Bots' : ' Multiplayer über ' + serverUrl));
}

console.log('Build aus client/ (Mehrdatei-Quelle):');
writeBundle(path.join(ROOT, 'dist', 'itch'), bundleHtml(SERVER_URL_PUBLIC, 'itch'));
writeBundle(path.join(ROOT, 'dist', 'crazygames'), bundleHtml(SERVER_URL_PUBLIC, 'crazygames'));
writeMultiFile(path.join(ROOT, 'dist', 'netlify'), serverUrlArg);

console.log('\nFertig. Server-URL für Uploads: ' + SERVER_URL_PUBLIC);
console.log('Neu bauen:  node build.js --server-url=https://dein-server.example.com');
console.log('Lokal spielen: einfach START-SERVER.bat (Server liefert client/ direkt aus).');
