# BRAWL ARENA auf Netlify (Drop) spielen — ohne deinen PC

## Wichtig zu wissen (1 Minute lesen)

Netlify speichert nur **Dateien** (Webseite). Ein laufender Spiel**server**
(Multiplayer) kann dort nicht laufen — dafür ist ein eigener kleiner Server
nötig, der irgendwo dauerhaft läuft (gratis möglich, siehe unten Teil B).

- **Teil A (sofort, offline):** Spiel auf Netlify droppen → auf der
  Netlify-Adresse gegen **Bots** spielen. Geht ohne deinen PC, jederzeit.
- **Teil B (Multiplayer):** Server gratis auf Render deployen, seine URL in
  das Netlify-Paket eintragen, erneut droppen → dann geht **echtes
  Multiplayer** über die Netlify-Adresse, auch ohne deinen PC.

---

## Teil A: Jetzt spielen (Offline gegen Bots, ~2 Minuten)

1. Netlify-Konto anlegen (gratis): [app.netlify.com](https://app.netlify.com)
   — mit GitHub, Google oder E-Mail.
2. **Netlify Drop öffnen:** [app.netlify.com/drop](https://app.netlify.com/drop)
3. Diese Datei per Drag & Drop auf die Seite ziehen:
   **`dist\BRAWL-ARENA-netlify.zip`**
   (Alternativ: den ganzen Ordner `dist\netlify\` ziehen — die ZIP ist einfacher,
   `index.html` liegt darin direkt in der Wurzel, wie Netlify es braucht.)
4. Warten, bis der Upload fertig ist. Netlify zeigt dir eine Adresse wie
   `https://dein-spiel-xyz.netlify.app` → **anklicken und spielen!** 🎮
5. Optional umbenennen: Im Netlify-Dashboard bei der Site →
   **Site settings → General → Site details → Change site name**
   (z. B. `brawl-arena`) → Adresse wird `https://brawl-arena.netlify.app`.

Im Menü zeigt die Pill „Offline-Modus – Spiel gegen Bots“ an. Das ist richtig
so für diese Version. Fortschritt speichert das Spiel dann im Browser des
jeweiligen Spielers (nicht über alle Geräte synchron).

## Teil B: Multiplayer dazuschalten (Server auf Render, gratis)

Nur einmal einrichten (~10 Minuten, Details in `README.md` Abschnitt 2):

1. Ordner `BRAWL-ARENA\` auf GitHub hochladen.
2. Render: **New → Blueprint** → Repo wählen → **Apply**
   (`render.yaml` im Projekt richtet alles ein, inkl. Persistent Disk für
   Konten). Am Ende steht die Server-Adresse, z. B.
   `https://brawl-arena-server.onrender.com`.
   Test: Adresse + `/health` im Browser muss `{"ok":true,…}` zeigen.
3. **Netlify-Paket mit dieser URL bauen** (im Ordner `BRAWL-ARENA\`):

   ```bat
   node build.js --server-url=https://DEINE-RENDER-ADRESSE
   ```

4. Neue ZIP erzeugen (PowerShell):

   ```powershell
   Compress-Archive -Path dist\netlify\* -DestinationPath dist\BRAWL-ARENA-netlify.zip -Force
   ```

5. **Erneut auf Netlify droppen:** Entweder als neue Site droppen, oder in der
   bestehenden Site: **Deploys → Trigger deploy → Deploy manually** →
   `BRAWL-ARENA-netlify.zip` hochladen.
6. Fertig: Auf der Netlify-Adresse „Spielen → Schnellspiel“ startet echte
   Online-Partien (nach ~6 Sek. füllen Bots auf, wenn zu wenig Spieler da sind).
   Dein PC muss dafür **nicht** laufen.

> Hinweis: Der gratis Render-Server schläft nach Inaktivität ein; der erste
> Spieler wartet dann ggf. ~1 Minute, bis er aufwacht (danach normal schnell).
> Für sofortige Verfügbarkeit eine kleine bezahlte Render-Instanz nehmen.

## Wenn etwas klemmt

- **Netlify-Adresse zeigt 404 / leere Seite:** ZIP falsch gepackt? Es muss
  `index.html` **in der ZIP-Wurzel** liegen (nicht in einem Unterordner).
  Unsere mitgelieferte ZIP ist korrekt aufgebaut.
- **Im Spiel steht „Server nicht erreichbar“:** Entweder ist es die
  Offline-Version (Normalzustand, Bots spielen geht trotzdem), oder beim
  Multiplayer-Paket stimmt die URL nicht / der Render-Server schläft
  (prüfen: `https://DEINE-RENDER-ADRESSE/health`). URL immer mit `https://`
  eintragen.
- **Fortschritt weg nach Browserwechsel:** Offline-Version speichert nur im
  selben Browser. Mit Multiplayer (Teil B) + Gast-/Login-Konto wird der
  Fortschritt serverseitig gespeichert.
