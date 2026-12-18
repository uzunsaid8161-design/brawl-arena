# BRAWL ARENA — Multiplayer-Server + Upload-Pakete (itch.io / CrazyGames)

Dein Spiel (`source/BRAWL-ARENA-EINZELDATEI.html`) enthielt schon die komplette
Multiplayer-Logik (Socket.IO, Matchmaking, Räume, Delta-Snapshots, Prediction),
aber der **Server fehlte**. Der ist jetzt gebaut und getestet:

- **Autoritativer Server** (`server/server.js`): simuliert jedes Match mit dem
  exakt gleichen Spielkern wie der Client (`server/core.js`, 1:1 aus deiner
  Einzeldatei extrahiert). Clienten senden nur Eingaben — Schummeln mit
  Positionen/Schaden ist damit serverseitig unterbunden.
- **Matchmaking** mit Wartezeit + Bot-Auffüllen (wie im Spiel eingestellt),
  **Räume mit Code**, **Reconnect** ins laufende Match (bei Disconnect/Rejoin
  kommt sofort ein Vollsnapshot), **Bot-Übernahme** nach Disconnect.
- **Konten & Fortschritt serverseitig** gespeichert (`data/users.json`):
  Gast-Spiel, Registrieren/Login (Passwörter per scrypt gehasht), Shop-Käufe
  und Pass-Belohnungen werden **vom Server** geprüft und abgezogen,
  Match-Belohnungen schreibt der Server gut (gleiche Formel wie offline).
- **Performance**: Simulation 60 Hz, Versand 20 Hz mit Deltas
  (nur geänderte Felder), Vollsnapshot alle ~5 s zur Selbstheilung,
  Input-Sequenznummern + Acks für die Client-Vorhersage.

Geprüft mit `npm test` (47 Checks, alle bestanden): Gast/Login, falsches
Passwort, Shop, Queue→Matchstart, Bewegung über Inputs, Deltas/Acks,
Matchende mit Belohnung, Raum erstellen/beitreten/starten, Reconnect,
Persistenz. Zusätzlich im Browser geöffnet: Menü läuft, Status „Online“.

---

## 1) Lokal spielen (schnellster Weg)

Voraussetzung: [Node.js](https://nodejs.org) (LTS, ab v18).

**Doppelklick auf `START-SERVER.bat`** — installiert beim ersten Mal die
Pakete, startet den Server, danach im Browser öffnen:

```
http://localhost:3000
```

Im Spiel: **Spielen → Schnellspiel** (nach ~6 s Wartezeit füllen Bots auf)
oder Raum erstellen/Code teilen. Zweites Fenster/Browser = zweiter Spieler.

Manuell geht es auch:

```bat
cd server
npm install
npm start
```

Test ausführen (ohne Browser): im `server`-Ordner `npm test`.

## 2) Server öffentlich machen (Pflicht für itch.io/CrazyGames)

itch.io und CrazyGames betten dein Spiel in einem **iframe auf ihrer Domain**
ein. Die gespeicherte HTML-Datei kann deshalb **nicht** selbst Daten speichern,
die alle Spieler teilen — dafür läuft parallel dein Server auf einer
öffentlichen **HTTPS**-Adresse (wss://). Empfohlen: **Render** (kostenloser
Start, dauerhaft online nach ggf. „Aufwachen“).

### Weg A: Render (empfohlen, ~10 Minuten)

1. Den fertigen Ordner **`github-upload/`** auf GitHub hochladen (als
   Repository, z. B. `brawl-arena`) — dort liegen nur die nötigen Dateien
   ohne `node_modules`/Testdaten.
2. [render.com](https://render.com) → mit GitHub einloggen → **New → Blueprint**
   → Repository `brawl-arena` wählen → **Apply**. Die `render.yaml` im Repo
   richtet alles ein (Root `server`, `npm install`, Start `npm start`,
   Health-Check `/health`). Alternativ manuell: **New → Web Service** mit
   denselben Werten.
3. Unter **Environment** musst du nichts ändern (Defaults sind gesetzt).
   Optional `BRAWL_FILL_WAIT_MS` (Standard 6000).
4. **Daten-Persistenz:** Die `render.yaml` definiert zusätzlich eine
   kostenlose **Postgres-Datenbank** (`brawl-arena-db`, Plan `free`) und setzt
   `DATABASE_URL` automatisch auf den Server. Konten/Fortschritt werden darin
   gespeichert und überleben Sleep/Restart/Redeploys. (Kostenlose Render-
   Datenbanken laufen 30 Tage und müssen dann im Dashboard erneuert werden.)
   Der `/health`-Endpoint zeigt `"storage":"postgres"`, wenn die Datenbank
   aktiv ist, sonst `"datei"` (lokal, `server/data/users.json`).
5. Nach dem Deploy bekommst du eine URL wie
   `https://brawl-arena-server.onrender.com` → das ist deine **Server-URL**.
   Test: `https://…/health` muss `{"ok":true,…}` zeigen.

> Kostenloser Render-Tier schläft nach Inaktivität ein (erster Zugriff dauert
> dann ~1 Min.). Für ernsthaften Betrieb eine bezahlte Instanz / „Always On“
> nehmen oder Weg B.

### Weg B: Eigener VPS (z. B. Hetzner/Contabo, falls du einen hast)

```bash
# auf dem Server, Node 20 installieren, dann:
git clone <dein-repo> brawl-arena && cd brawl-arena/server
npm install
# als Dienst dauerhaft laufen lassen (Beispiel mit pm2):
npm i -g pm2 && pm2 start server.js --name brawl-arena && pm2 save
# HTTPS davor setzen (z. B. Caddy oder Nginx + Let's Encrypt auf deine Domain)
```

Danach läuft der Server hinter deiner Domain (HTTPS zwingend, sonst blockiert
der Browser die Verbindung von itch.io/CrazyGames aus — „mixed content“).

## 3) Client mit deiner Server-URL bauen

Sobald der Server eine öffentliche URL hat:

```bat
node build.js --server-url=https://DEINE-SERVER-URL.example.com
```

Erzeugt/aktualisiert:

| Datei | Wofür |
|---|---|
| `client/index.html` (+ `socket.io.min.js`) | wird vom eigenen Server bei `/` ausgeliefert (URL = eigene Domain, kein Eintrag nötig) |
| `dist/itch/index.html` (+ `socket.io.min.js`) | Upload für itch.io |
| `dist/crazygames/index.html` (+ `socket.io.min.js`, + CrazyGames-SDK-Hooks) | Upload für CrazyGames |
| `dist/netlify/index.html` (+ `socket.io.min.js`) | Netlify Drop (siehe `NETLIFY-ANLEITUNG.md`) |
| `dist/BRAWL-ARENA-itch.zip` / `dist/BRAWL-ARENA-crazygames.zip` / `dist/BRAWL-ARENA-netlify.zip` | fertige Upload-ZIP-Dateien (index.html liegt in der ZIP-Wurzel) |

Nach einem Rebuild die ZIPs neu erzeugen (PowerShell):

```powershell
Compress-Archive -Path dist\itch\* -DestinationPath dist\BRAWL-ARENA-itch.zip -Force
Compress-Archive -Path dist\crazygames\* -DestinationPath dist\BRAWL-ARENA-crazygames.zip -Force
Compress-Archive -Path dist\netlify\* -DestinationPath dist\BRAWL-ARENA-netlify.zip -Force
```

Geändert wird im Spiel nur: Socket.IO-Client wird geladen und `socketUrl()`
nutzt `window.BRAWL_SERVER_URL`. In den Upload-Versionen steht diese URL in
**einer Zeile** direkt über dem Spiel (im HTML suchbar nach
`BRAWL_SERVER_URL`) — falls du nicht neu bauen willst, kannst du sie dort
auch von Hand austauschen.

> **Achtung:** Ersetze den Platzhalter `https://DEIN-SERVER-HIER.example.com`
> unbedingt durch deine echte Server-URL, sonst ist Online-Modus in der
> Upload-Version aus (Offline gegen Bots geht trotzdem).

## 4) Auf itch.io hochladen

1. Auf [itch.io](https://itch.io) einloggen → **Create new project**.
2. Titel/Kategorie ausfüllen, bei **Kind of project**: „HTML“ wählen.
3. **Uploads:** `dist/BRAWL-ARENA-itch.zip` hochladen und Häkchen setzen:
   **„This file will be played in the browser“**.
4. Embed-Optionen: Vollbild erlauben (Fullscreen), Viewport z. B. 1280×720.
5. **Save** → Spiel testen: „Spielen → Schnellspiel“, warten bis Match startet
   (Server muss online sein, siehe `/health`).
6. Veröffentlichung auf „Public“ stellen, sobald getestet.

Hinweise zu itch.io: Daten (lokaler Spielstand/Token) speichert der Client im
Browser — in itch.io-Iframes ist `localStorage` je nach Browser eingeschränkt;
das Spiel fängt das ab (Offline-Modus bleibt nutzbar) und die Server-Konten
funktionieren unabhängig davon über Gast-/Login-Token. Multiplayer läuft über
`wss://` zu deinem Server und braucht kein itch-Konto der Spieler.

## 5) Auf CrazyGames hochladen

1. Entwickler-Zugang auf [developer.crazygames.com](https://developer.crazygames.com)
   anlegen, Spiel-Projekt erstellen („Submit a game“).
2. **Game ZIP:** `dist/BRAWL-ARENA-crazygames.zip` hochladen
   (enthält `index.html` + `socket.io.min.js` in der Wurzel; CrazyGames-SDK
   (v3) ist bereits eingebunden: `loadingFinished`, `gameplayStart`,
   `gameplayStop` werden an den richtigen Stellen aufgerufen — alles
   fehlertolerant, falls das SDK nicht lädt).
3. Titel, Beschreibung, Kategorie, Steuerung, Screenshots/Thumbnail und
   ggf. Video eintragen. „Upload & Test“ durchlaufen.
4. Absenden zur Prüfung (QA). **Ehrlicher Hinweis:** CrazyGames prüft jedes
   Spiel manuell und kann externe Server-Verbindungen in der QA-Umgebung
   anders behandeln — dein Server muss öffentlich per HTTPS/WSS erreichbar
   sein und schnell antworten. Ob ein Spiel mit eigenem externen
   Multiplayer-Server angenommen wird, entscheidet die CrazyGames-Prüfung;
   eine Garantie kann niemand geben. Falls sie Rückfragen stellen, verweise
   auf den `/health`-Endpoint als Nachweis, dass der Server öffentlich läuft.

Eigenschaften, die gut für die Prüfung sind: keine externen Links/Bilder im
Spiel (alles in der Datei), Offline-Modus funktioniert auch ohne Server,
Ladebildschirm endet selbstständig, keine Werbung (SDK ruft von sich aus
keine Ads auf).

## 6) Umgebungsvariablen (Server)

| Variable | Default | Zweck |
|---|---|---|
| `PORT` | `3000` | HTTP-Port (wird von Render automatisch gesetzt) |
| `HOST` | `0.0.0.0` | Bind-Adresse |
| `DATA_FILE` | `server/data/users.json` | Pfad der Benutzerdaten (für Persistenz auf Disk zeigen lassen) |
| `CORS_ORIGIN` | `*` | Erlaubte Origins für Socket.IO (itch/CrazyGames) |
| `BRAWL_FILL_WAIT_MS` | `6000` | Wartezeit in der Queue, bevor Bots auffüllen |
| `BRAWL_STRICT_SYNC` | aus | `1` = Profil-Sync-Änderungen pro Sync begrenzen (strenger, kann legitime Offline-Fortschritte abschneiden — Standard aus empfohlen) |
| `CLIENT_DIR` | `../client` | Ordner, dessen `index.html` unter `/` ausgeliefert wird |

`server/.env.example` listet dieselben Variablen als Vorlage für den Hoster.

## 7) Wenn etwas nicht geht

- **„Server nicht erreichbar“ im Spiel:** Läuft der Server? `https://DEINE-URL/health`
  im Browser öffnen. Lokal: `START-SERVER.bat` läuft? Firewall für Port 3000?
- **Online-Pill rot auf itch/CrazyGames, lokal grün:** Falsche/fehlende
  `BRAWL_SERVER_URL` in der Upload-Version (Platzhalter ersetzt?) oder Server
  nur über `http://` erreichbar (muss HTTPS sein). Nach URL-Änderung mit
  `node build.js --server-url=…` neu bauen und ZIPs erneut hochladen.
- **Schnellspiel startet nie:** Bei leerer Queue füllt der Server nach
  `BRAWL_FILL_WAIT_MS` mit Bots auf — außer „Ohne Bots“ ist im Spiel
  deaktiviert. Dann einfach in einem zweiten Browser/Fenster zweites Spiel
  starten oder Raum-Code teilen.
- **Konten sind plötzlich weg:** Läuft der Server im Datei-Modus
  (`/health` zeigt `"storage":"datei"`) statt Postgres, ist die Datei auf
  Render flüchtig. Blueprint-Sync ausführen, damit `DATABASE_URL` gesetzt
  wird. Außerdem laufen kostenlose Render-Datenbanken nach 30 Tagen ab —
  im Dashboard erneuern, sonst neu anlegen. Bei VPS darauf achten, dass
  `server/data/users.json` erhalten bleibt (oder `DATABASE_URL` setzen).
- **Port schon belegt:** `PORT=3001` setzen (Env) und `http://localhost:3001` öffnen.

## Projektstruktur

```
BRAWL-ARENA/
  START-SERVER.bat          Doppelklick-Start (lokal)
  build.js                  Baut Upload-Pakete aus client/ (server-url-Flag)
  render.yaml               Render-Blueprint (1-Klick-Deploy inkl. Datenbank)
  source/…EINZELDATEI.html  alte Einzeldatei (Archiv, wird nicht mehr gebaut)

  client/                   GEPFLEGTE SPIEL-QUELLEN (Mehrdatei-Architektur)
    index.html              Markup, verlinkt CSS/JS einzeln
    css/style.css           alle Styles
    js/config.js            Server-URL (vom Build pro Variante gesetzt)
    js/core.js              Spielkern (Browser + Server, Single Source of Truth)
    js/data.js              Shop/Skins/Katalog   js/audio.js   Sound
    js/render.js            2D-Renderer           js/three.min.js  Three.js
    js/render3d.js          3D-Renderer           js/main.js       Client-Logik
    socket.io.min.js        Socket.IO-Client (vendored)

  server/
    server.js               Multiplayer-Server (autoritativ, Socket.IO)
    core.js                 Weiterleitung auf ../client/js/core.js (Shim)
    test-local.js           End-to-End-Test (npm test)
    .env.example            Env-Vorlage
    data/users.json         nur lokal/Dateimodus (Render nutzt Postgres)

  dist/
    netlify/                Mehrdatei-Paket für Netlify Drop (wie client/)
    itch/, crazygames/      Einzeldatei-Bundles für die Spieleportale
    *.zip                   fertige Upload-ZIPs
```

**Entwickeln:** Änderungen immer in `client/…` bzw. `server/server.js`
machen — nie in `dist/` (wird gebaut) oder in der alten Einzeldatei.
`node build.js --server-url=https://…` erzeugt daraus alle Upload-Pakete.
Der Spielkern (`client/js/core.js`) läuft unverändert im Browser
(`window.BrawlCore`) und im Node-Server (`server/core.js`-Shim).

Viel Erfolg! ⚔️
