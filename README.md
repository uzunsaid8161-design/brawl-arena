# BRAWL ARENA â€” Multiplayer-Server + Upload-Pakete (itch.io / CrazyGames)

Dein Spiel (`source/BRAWL-ARENA-EINZELDATEI.html`) enthielt schon die komplette
Multiplayer-Logik (Socket.IO, Matchmaking, RÃ¤ume, Delta-Snapshots, Prediction),
aber der **Server fehlte**. Der ist jetzt gebaut und getestet:

- **Autoritativer Server** (`server/server.js`): simuliert jedes Match mit dem
  exakt gleichen Spielkern wie der Client (`server/core.js`, 1:1 aus deiner
  Einzeldatei extrahiert). Clienten senden nur Eingaben â€” Schummeln mit
  Positionen/Schaden ist damit serverseitig unterbunden.
- **Matchmaking** mit Wartezeit + Bot-AuffÃ¼llen (wie im Spiel eingestellt),
  **RÃ¤ume mit Code**, **Reconnect** ins laufende Match (bei Disconnect/Rejoin
  kommt sofort ein Vollsnapshot), **Bot-Ãœbernahme** nach Disconnect.
- **Konten & Fortschritt serverseitig** gespeichert (`data/users.json`):
  Gast-Spiel, Registrieren/Login (PasswÃ¶rter per scrypt gehasht), Shop-KÃ¤ufe
  und Pass-Belohnungen werden **vom Server** geprÃ¼ft und abgezogen,
  Match-Belohnungen schreibt der Server gut (gleiche Formel wie offline).
- **Performance**: Simulation 60 Hz, Versand 20 Hz mit Deltas
  (nur geÃ¤nderte Felder), Vollsnapshot alle ~5 s zur Selbstheilung,
  Input-Sequenznummern + Acks fÃ¼r die Client-Vorhersage.

GeprÃ¼ft mit `npm test` (47 Checks, alle bestanden): Gast/Login, falsches
Passwort, Shop, Queueâ†’Matchstart, Bewegung Ã¼ber Inputs, Deltas/Acks,
Matchende mit Belohnung, Raum erstellen/beitreten/starten, Reconnect,
Persistenz. ZusÃ¤tzlich im Browser geÃ¶ffnet: MenÃ¼ lÃ¤uft, Status â€žOnlineâ€œ.

---

## 1) Lokal spielen (schnellster Weg)

Voraussetzung: [Node.js](https://nodejs.org) (LTS, ab v18).

**Doppelklick auf `START-SERVER.bat`** â€” installiert beim ersten Mal die
Pakete, startet den Server, danach im Browser Ã¶ffnen:

```
http://localhost:3000
```

Im Spiel: **Spielen â†’ Schnellspiel** (nach ~6 s Wartezeit fÃ¼llen Bots auf)
oder Raum erstellen/Code teilen. Zweites Fenster/Browser = zweiter Spieler.

Manuell geht es auch:

```bat
cd server
npm install
npm start
```

Test ausfÃ¼hren (ohne Browser): im `server`-Ordner `npm test`.

## 2) Server Ã¶ffentlich machen (Pflicht fÃ¼r itch.io/CrazyGames)

itch.io und CrazyGames betten dein Spiel in einem **iframe auf ihrer Domain**
ein. Die gespeicherte HTML-Datei kann deshalb **nicht** selbst Daten speichern,
die alle Spieler teilen â€” dafÃ¼r lÃ¤uft parallel dein Server auf einer
Ã¶ffentlichen **HTTPS**-Adresse (wss://). Empfohlen: **Render** (kostenloser
Start, dauerhaft online nach ggf. â€žAufwachenâ€œ).

### Weg A: Render (empfohlen, ~10 Minuten)

1. Den fertigen Ordner **`github-upload/`** auf GitHub hochladen (als
   Repository, z. B. `brawl-arena`) â€” dort liegen nur die nÃ¶tigen Dateien
   ohne `node_modules`/Testdaten.
2. [render.com](https://render.com) â†’ mit GitHub einloggen â†’ **New â†’ Blueprint**
   â†’ Repository `brawl-arena` wÃ¤hlen â†’ **Apply**. Die `render.yaml` im Repo
   richtet alles ein (Root `server`, `npm install`, Start `npm start`,
   Health-Check `/health`). Alternativ manuell: **New â†’ Web Service** mit
   denselben Werten.
3. Unter **Environment** musst du nichts Ã¤ndern (Defaults sind gesetzt).
   Optional `BRAWL_FILL_WAIT_MS` (Standard 6000).
4. **Daten-Persistenz:** Die `render.yaml` definiert zusÃ¤tzlich eine
   kostenlose **Postgres-Datenbank** (`brawl-arena-db`, Plan `free`) und setzt
   `DATABASE_URL` automatisch auf den Server. Konten/Fortschritt werden darin
   gespeichert und Ã¼berleben Sleep/Restart/Redeploys. (Kostenlose Render-
   Datenbanken laufen 30 Tage und mÃ¼ssen dann im Dashboard erneuert werden.)
   Der `/health`-Endpoint zeigt `"storage":"postgres"`, wenn die Datenbank
   aktiv ist, sonst `"datei"` (lokal, `server/data/users.json`).
5. Nach dem Deploy bekommst du eine URL wie
   `https://brawl-arena-server.onrender.com` â†’ das ist deine **Server-URL**.
   Test: `https://â€¦/health` muss `{"ok":true,â€¦}` zeigen.

> Kostenloser Render-Tier schlÃ¤ft nach InaktivitÃ¤t ein (erster Zugriff dauert
> dann ~1 Min.). FÃ¼r ernsthaften Betrieb eine bezahlte Instanz / â€žAlways Onâ€œ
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

Danach lÃ¤uft der Server hinter deiner Domain (HTTPS zwingend, sonst blockiert
der Browser die Verbindung von itch.io/CrazyGames aus â€” â€žmixed contentâ€œ).

## 3) Client mit deiner Server-URL bauen

Sobald der Server eine Ã¶ffentliche URL hat:

```bat
node build.js --server-url=https://DEINE-SERVER-URL.example.com
```

Erzeugt/aktualisiert:

| Datei | WofÃ¼r |
|---|---|
| `client/index.html` (+ `socket.io.min.js`) | wird vom eigenen Server bei `/` ausgeliefert (URL = eigene Domain, kein Eintrag nÃ¶tig) |
| `dist/itch/index.html` (+ `socket.io.min.js`) | Upload fÃ¼r itch.io |
| `dist/crazygames/index.html` (+ `socket.io.min.js`, + CrazyGames-SDK-Hooks) | Upload fÃ¼r CrazyGames |
| `dist/netlify/index.html` (+ `socket.io.min.js`) | Netlify Drop (siehe `NETLIFY-ANLEITUNG.md`) |
| `dist/BRAWL-ARENA-itch.zip` / `dist/BRAWL-ARENA-crazygames.zip` / `dist/BRAWL-ARENA-netlify.zip` | fertige Upload-ZIP-Dateien (index.html liegt in der ZIP-Wurzel) |

Nach einem Rebuild die ZIPs neu erzeugen (PowerShell):

```powershell
Compress-Archive -Path dist\itch\* -DestinationPath dist\BRAWL-ARENA-itch.zip -Force
Compress-Archive -Path dist\crazygames\* -DestinationPath dist\BRAWL-ARENA-crazygames.zip -Force
.\zip-netlify.ps1  # WICHTIG: korrekte ZIP (Forward-Slashes) fuer Netlify bauen
```

GeÃ¤ndert wird im Spiel nur: Socket.IO-Client wird geladen und `socketUrl()`
nutzt `window.BRAWL_SERVER_URL`. In den Upload-Versionen steht diese URL in
**einer Zeile** direkt Ã¼ber dem Spiel (im HTML suchbar nach
`BRAWL_SERVER_URL`) â€” falls du nicht neu bauen willst, kannst du sie dort
auch von Hand austauschen.

> **Achtung:** Ersetze den Platzhalter `https://DEIN-SERVER-HIER.example.com`
> unbedingt durch deine echte Server-URL, sonst ist Online-Modus in der
> Upload-Version aus (Offline gegen Bots geht trotzdem).

## 4) Auf itch.io hochladen

1. Auf [itch.io](https://itch.io) einloggen â†’ **Create new project**.
2. Titel/Kategorie ausfÃ¼llen, bei **Kind of project**: â€žHTMLâ€œ wÃ¤hlen.
3. **Uploads:** `dist/BRAWL-ARENA-itch.zip` hochladen und HÃ¤kchen setzen:
   **â€žThis file will be played in the browserâ€œ**.
4. Embed-Optionen: Vollbild erlauben (Fullscreen), Viewport z. B. 1280Ã—720.
5. **Save** â†’ Spiel testen: â€žSpielen â†’ Schnellspielâ€œ, warten bis Match startet
   (Server muss online sein, siehe `/health`).
6. VerÃ¶ffentlichung auf â€žPublicâ€œ stellen, sobald getestet.

Hinweise zu itch.io: Daten (lokaler Spielstand/Token) speichert der Client im
Browser â€” in itch.io-Iframes ist `localStorage` je nach Browser eingeschrÃ¤nkt;
das Spiel fÃ¤ngt das ab (Offline-Modus bleibt nutzbar) und die Server-Konten
funktionieren unabhÃ¤ngig davon Ã¼ber Gast-/Login-Token. Multiplayer lÃ¤uft Ã¼ber
`wss://` zu deinem Server und braucht kein itch-Konto der Spieler.

## 5) Auf CrazyGames hochladen

1. Entwickler-Zugang auf [developer.crazygames.com](https://developer.crazygames.com)
   anlegen, Spiel-Projekt erstellen (â€žSubmit a gameâ€œ).
2. **Game ZIP:** `dist/BRAWL-ARENA-crazygames.zip` hochladen
   (enthÃ¤lt `index.html` + `socket.io.min.js` in der Wurzel; CrazyGames-SDK
   (v3) ist bereits eingebunden: `loadingFinished`, `gameplayStart`,
   `gameplayStop` werden an den richtigen Stellen aufgerufen â€” alles
   fehlertolerant, falls das SDK nicht lÃ¤dt).
3. Titel, Beschreibung, Kategorie, Steuerung, Screenshots/Thumbnail und
   ggf. Video eintragen. â€žUpload & Testâ€œ durchlaufen.
4. Absenden zur PrÃ¼fung (QA). **Ehrlicher Hinweis:** CrazyGames prÃ¼ft jedes
   Spiel manuell und kann externe Server-Verbindungen in der QA-Umgebung
   anders behandeln â€” dein Server muss Ã¶ffentlich per HTTPS/WSS erreichbar
   sein und schnell antworten. Ob ein Spiel mit eigenem externen
   Multiplayer-Server angenommen wird, entscheidet die CrazyGames-PrÃ¼fung;
   eine Garantie kann niemand geben. Falls sie RÃ¼ckfragen stellen, verweise
   auf den `/health`-Endpoint als Nachweis, dass der Server Ã¶ffentlich lÃ¤uft.

Eigenschaften, die gut fÃ¼r die PrÃ¼fung sind: keine externen Links/Bilder im
Spiel (alles in der Datei), Offline-Modus funktioniert auch ohne Server,
Ladebildschirm endet selbststÃ¤ndig, keine Werbung (SDK ruft von sich aus
keine Ads auf).

## 6) Umgebungsvariablen (Server)

| Variable | Default | Zweck |
|---|---|---|
| `PORT` | `3000` | HTTP-Port (wird von Render automatisch gesetzt) |
| `HOST` | `0.0.0.0` | Bind-Adresse |
| `DATA_FILE` | `server/data/users.json` | Pfad der Benutzerdaten (fÃ¼r Persistenz auf Disk zeigen lassen) |
| `CORS_ORIGIN` | `*` | Erlaubte Origins fÃ¼r Socket.IO (itch/CrazyGames) |
| `BRAWL_FILL_WAIT_MS` | `6000` | Wartezeit in der Queue, bevor Bots auffÃ¼llen |
| `BRAWL_STRICT_SYNC` | aus | `1` = Profil-Sync-Ã„nderungen pro Sync begrenzen (strenger, kann legitime Offline-Fortschritte abschneiden â€” Standard aus empfohlen) |
| `CLIENT_DIR` | `../client` | Ordner, dessen `index.html` unter `/` ausgeliefert wird |

`server/.env.example` listet dieselben Variablen als Vorlage fÃ¼r den Hoster.

## 7) Wenn etwas nicht geht

- **â€žServer nicht erreichbarâ€œ im Spiel:** LÃ¤uft der Server? `https://DEINE-URL/health`
  im Browser Ã¶ffnen. Lokal: `START-SERVER.bat` lÃ¤uft? Firewall fÃ¼r Port 3000?
- **Online-Pill rot auf itch/CrazyGames, lokal grÃ¼n:** Falsche/fehlende
  `BRAWL_SERVER_URL` in der Upload-Version (Platzhalter ersetzt?) oder Server
  nur Ã¼ber `http://` erreichbar (muss HTTPS sein). Nach URL-Ã„nderung mit
  `node build.js --server-url=â€¦` neu bauen und ZIPs erneut hochladen.
- **Schnellspiel startet nie:** Bei leerer Queue fÃ¼llt der Server nach
  `BRAWL_FILL_WAIT_MS` mit Bots auf â€” auÃŸer â€žOhne Botsâ€œ ist im Spiel
  deaktiviert. Dann einfach in einem zweiten Browser/Fenster zweites Spiel
  starten oder Raum-Code teilen.
- **Konten sind plÃ¶tzlich weg:** LÃ¤uft der Server im Datei-Modus
  (`/health` zeigt `"storage":"datei"`) statt Postgres, ist die Datei auf
  Render flÃ¼chtig. Blueprint-Sync ausfÃ¼hren, damit `DATABASE_URL` gesetzt
  wird. AuÃŸerdem laufen kostenlose Render-Datenbanken nach 30 Tagen ab â€”
  im Dashboard erneuern, sonst neu anlegen. Bei VPS darauf achten, dass
  `server/data/users.json` erhalten bleibt (oder `DATABASE_URL` setzen).
- **Port schon belegt:** `PORT=3001` setzen (Env) und `http://localhost:3001` Ã¶ffnen.

## Projektstruktur

```
BRAWL-ARENA/
  START-SERVER.bat          Doppelklick-Start (lokal)
  build.js                  Baut Upload-Pakete aus client/ (server-url-Flag)
  render.yaml               Render-Blueprint (1-Klick-Deploy inkl. Datenbank)
  source/â€¦EINZELDATEI.html  alte Einzeldatei (Archiv, wird nicht mehr gebaut)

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
    netlify/                Mehrdatei-Paket fÃ¼r Netlify Drop (wie client/)
    itch/, crazygames/      Einzeldatei-Bundles fÃ¼r die Spieleportale
    *.zip                   fertige Upload-ZIPs
```

**Entwickeln:** Ã„nderungen immer in `client/â€¦` bzw. `server/server.js`
machen â€” nie in `dist/` (wird gebaut) oder in der alten Einzeldatei.
`node build.js --server-url=https://â€¦` erzeugt daraus alle Upload-Pakete.
Der Spielkern (`client/js/core.js`) lÃ¤uft unverÃ¤ndert im Browser
(`window.BrawlCore`) und im Node-Server (`server/core.js`-Shim).

Viel Erfolg! âš”ï¸

