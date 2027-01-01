# Bibel hören (grandma_app)

Sehr einfache Vorlese-Seite für ein iPad, gedacht für eine ältere Person, die mit Technik wenig anfangen kann.
Sie läuft als Web-App vom Home-Bildschirm und wird mit dem Geführten Zugriff gesperrt.

- Live: https://josiastrobel.github.io/grandma_app/ (GitHub Pages, Branch `main`, Ordner `/`)
- **Alles auf `main` landet sofort auf dem iPad.** Neues auf einem eigenen Branch entwickeln, erst nach dem Test mergen.
- Kein Build-Schritt, keine Abhängigkeiten: reines HTML, CSS und JavaScript. Texte und Bezeichner sind deutsch.

## Dateien

| Datei | Zweck |
|---|---|
| `index.html` | Die ganze App (Oberfläche, Wiedergabe, Import, Nachrichten) |
| `sw.js` | Service Worker: erst Netz, sonst Zwischenspeicher, damit die App offline startet |
| `worker/worker.js` | Cloudflare Worker, reicht zwei Feeds der Freien Presse weiter. Änderungen müssen von Hand bei Cloudflare eingefügt werden |
| `stimme-test.html` | Testseite für die Piper-Stimme „Thorsten“, nicht Teil der App (zurückgestellt) |
| `stimme/engine.js` | Modul-Worker: Text zu WAV auf dem Gerät (Piper, onnxruntime-web) |
| `stimme/*` (Rest) | Unveränderte Fremddateien: onnxruntime-web 1.20.1, @diffusionstudio/piper-wasm 1.0.0 (enthält espeak-ng) |

## Regeln für die Bedienung

- Rechts Start/Stopp (grün/rot), links „Anderes Buch“, darunter „Nachrichten“ (gelb, beim Vorlesen rot). Keine Menüs, kein Scrollen, keine weiteren Flächen ohne Rücksprache.
- „Anderes Buch“ rotiert durch alle Bücher in Bibelreihenfolge, stoppt die Wiedergabe und sagt den Namen an.
- Der Stand wird je Buch gespeichert (beim Stopp, alle 3 Sekunden und beim Verlassen). Am Buchende: anhalten, nächstes Buch bereitstellen.
- Bibel und Nachrichten laufen nie gleichzeitig.
- Tippen zählt beim Loslassen, auch wenn der Finger verrutscht; 700 ms Sperre gegen Doppeltippen.
- Einstellungen sind versteckt: 4 Sekunden auf den Buchnamen drücken.
- Dort je Buch: Stand anzeigen, zu einem Kapitel springen (Kapitelanfang) oder „Von vorn“ (Stand löschen, mit Sicherheitsabfrage).
- Fehler werden in einfachen Worten angesagt. Die App darf nie stumm hängen bleiben.

## Daten

- IndexedDB `bibel-hoeren`: `stuecke` (Angaben zu jedem Kapitel) und `ton` (Blobs). Die ID ist `Buch|Dateiname`.
- localStorage `bibel-hoeren`: Stand, Tempo, Stimme, Worker-Adresse. `bibel-hoeren-news`: letzte Überschriften als Reserve für denselben Tag.
- **Datenbankname, Schema und IDs nicht ohne Migration ändern**, sonst sind Bücher und Lesestände auf dem iPad weg.
- Import: ZIP oder MP3, z. B. `Markus 1.mp3`. Die Zuordnung zum Buch steckt in `BUECHER` und `buchFuer()`.
- Die Aufnahmen stammen von diehoerbibel.com und sind nur für privaten Gebrauch. **Keine Audiodateien ins Repo.**

## Nachrichten

- Feeds: `/reichenbach` und `/vogtland` am Worker. Erlaubter Ursprung ist nur `https://josiastrobel.github.io`, von localhost aus schlägt der Abruf deshalb fehl.
- Worker-Adresse: https://frosty-river-8754.josias-strobel.workers.dev (wird in den Einstellungen der App eingetragen).
- Gelesen werden nur Überschriften: alles von heute, höchstens 12 je Gebiet; bei weniger als 5 aufgefüllt mit den letzten Tagen. Doppelte entfallen.
- Überschriften nicht ins Repo schreiben oder anderswo veröffentlichen.

## iPadOS-Eigenheiten

- Ton und Sprache müssen direkt in der Berührung starten, sonst bleiben sie stumm. Deshalb wird die Begrüßung gesprochen, bevor der Feed da ist.
- `speechSynthesis` meldet das Satzende nicht immer: eine Zeitgrenze in `sprich()` fängt das ab, und das Utterance-Objekt bleibt global gehalten.
- Safari zeigt Webseiten nur vorinstallierte Stimmen; auf dem iPad ist das allein „Anna“.
- Web Audio wird vom Stummschalter unterdrückt, daher `<audio>` mit WAV verwenden.
- Safari und die Web-App auf dem Home-Bildschirm haben getrennte Speicher. Wird das Symbol gelöscht, sind die Daten weg.
- GitHub Pages erlaubt keine WASM-Threads, daher `numThreads = 1`.

## Stand und nächste Schritte

- Entscheidung (01.01.2027): Nachrichten und Ansagen bleiben bei der Systemstimme „Anna“.
- Stimme „Thorsten“ ist zurückgestellt. `stimme-test.html` und `stimme/` bleiben für später im Repo; `index.html` lädt sie nicht.
- Falls später doch gewechselt wird: Thorsten (Qualität high) mit `stimme-test.html` auf dem iPad prüfen, dann in `index.html` einbauen (immer einen Satz vorausberechnen, Anna als Reserve). Sonst mittlere Qualität oder Azure Speech (Tarif F0) über den Worker, Schlüssel nur als Cloudflare-Secret `AZURE_KEY`.

## Lokal testen

`python3 -m http.server 8000`, dann http://localhost:8000. Auf dem iPad geht es nur über HTTPS, also über GitHub Pages.
Nach Änderungen prüfen: Import, Start/Stopp, Stand nach Neuladen, Buchwechsel, Kapitelübergang, Nachrichten starten und stoppen, Start ohne Internet.
