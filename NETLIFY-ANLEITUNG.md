# BRAWL ARENA auf Netlify (Drop) spielen â€” ohne deinen PC

## Wichtig zu wissen (1 Minute lesen)

Netlify speichert nur **Dateien** (Webseite). Ein laufender Spiel**server**
(Multiplayer) kann dort nicht laufen â€” dafÃ¼r ist ein eigener kleiner Server
nÃ¶tig, der irgendwo dauerhaft lÃ¤uft (gratis mÃ¶glich, siehe unten Teil B).

- **Teil A (sofort, offline):** Spiel auf Netlify droppen â†’ auf der
  Netlify-Adresse gegen **Bots** spielen. Geht ohne deinen PC, jederzeit.
- **Teil B (Multiplayer):** Server gratis auf Render deployen, seine URL in
  das Netlify-Paket eintragen, erneut droppen â†’ dann geht **echtes
  Multiplayer** Ã¼ber die Netlify-Adresse, auch ohne deinen PC.

---

## Teil A: Jetzt spielen (Offline gegen Bots, ~2 Minuten)

1. Netlify-Konto anlegen (gratis): [app.netlify.com](https://app.netlify.com)
   â€” mit GitHub, Google oder E-Mail.
2. **Netlify Drop Ã¶ffnen:** [app.netlify.com/drop](https://app.netlify.com/drop)
3. Diese Datei per Drag & Drop auf die Seite ziehen:
   **`dist\BRAWL-ARENA-netlify.zip`**
   (Alternativ: den ganzen Ordner `dist\netlify\` ziehen â€” die ZIP ist einfacher,
   `index.html` liegt darin direkt in der Wurzel, wie Netlify es braucht.)
4. Warten, bis der Upload fertig ist. Netlify zeigt dir eine Adresse wie
   `https://dein-spiel-xyz.netlify.app` â†’ **anklicken und spielen!** ðŸŽ®
5. Optional umbenennen: Im Netlify-Dashboard bei der Site â†’
   **Site settings â†’ General â†’ Site details â†’ Change site name**
   (z. B. `brawl-arena`) â†’ Adresse wird `https://brawl-arena.netlify.app`.

Im MenÃ¼ zeigt die Pill â€žOffline-Modus â€“ Spiel gegen Botsâ€œ an. Das ist richtig
so fÃ¼r diese Version. Fortschritt speichert das Spiel dann im Browser des
jeweiligen Spielers (nicht Ã¼ber alle GerÃ¤te synchron).

## Teil B: Multiplayer dazuschalten (Server auf Render, gratis)

Nur einmal einrichten (~10 Minuten, Details in `README.md` Abschnitt 2):

1. Ordner `BRAWL-ARENA\` auf GitHub hochladen.
2. Render: **New â†’ Blueprint** â†’ Repo wÃ¤hlen â†’ **Apply**
   (`render.yaml` im Projekt richtet alles ein, inkl. Persistent Disk fÃ¼r
   Konten). Am Ende steht die Server-Adresse, z. B.
   `https://brawl-arena-server.onrender.com`.
   Test: Adresse + `/health` im Browser muss `{"ok":true,â€¦}` zeigen.
3. **Netlify-Paket mit dieser URL bauen** (im Ordner `BRAWL-ARENA\`):

   ```bat
   node build.js --server-url=https://DEINE-RENDER-ADRESSE
   ```

4. Neue ZIP erzeugen (PowerShell):

   ```powershell
   .\zip-netlify.ps1  # WICHTIG: korrekte ZIP (Forward-Slashes) fuer Netlify bauen
   ```

5. **Erneut auf Netlify droppen:** Entweder als neue Site droppen, oder in der
   bestehenden Site: **Deploys â†’ Trigger deploy â†’ Deploy manually** â†’
   `BRAWL-ARENA-netlify.zip` hochladen.
6. Fertig: Auf der Netlify-Adresse â€žSpielen â†’ Schnellspielâ€œ startet echte
   Online-Partien (nach ~6 Sek. fÃ¼llen Bots auf, wenn zu wenig Spieler da sind).
   Dein PC muss dafÃ¼r **nicht** laufen.

> Hinweis: Der gratis Render-Server schlÃ¤ft nach InaktivitÃ¤t ein; der erste
> Spieler wartet dann ggf. ~1 Minute, bis er aufwacht (danach normal schnell).
> FÃ¼r sofortige VerfÃ¼gbarkeit eine kleine bezahlte Render-Instanz nehmen.

## Wenn etwas klemmt

- **Netlify-Adresse zeigt 404 / leere Seite:** ZIP falsch gepackt? Es muss
  `index.html` **in der ZIP-Wurzel** liegen (nicht in einem Unterordner).
  Unsere mitgelieferte ZIP ist korrekt aufgebaut.
- **Im Spiel steht â€žServer nicht erreichbarâ€œ:** Entweder ist es die
  Offline-Version (Normalzustand, Bots spielen geht trotzdem), oder beim
  Multiplayer-Paket stimmt die URL nicht / der Render-Server schlÃ¤ft
  (prÃ¼fen: `https://DEINE-RENDER-ADRESSE/health`). URL immer mit `https://`
  eintragen.
- **Fortschritt weg nach Browserwechsel:** Offline-Version speichert nur im
  selben Browser. Mit Multiplayer (Teil B) + Gast-/Login-Konto wird der
  Fortschritt serverseitig gespeichert.

