# Echo Heist

Schleichspiel, in dem du mit dir selbst zusammenarbeitest: Du stiehlst Diamanten aus einem Museum, springst in der Zeit zurück, und deine früheren Durchläufe laufen als Echos mit. Sieht dich ein Echo, gibt es ein Zeitparadox.

## Spielen

`index.html` im Browser öffnen. Es muss nichts installiert werden.

| Aktion | Taste |
| --- | --- |
| Laufen | Pfeiltasten oder WASD |
| Zeitsprung (Durchlauf als Echo speichern) | E oder Enter |
| Pfeifen (lockt Wachen an) | Leertaste |
| Durchlauf neu starten | R |
| Letztes Echo löschen | Z |
| Nahkamera an/aus (nur 3D) | C |

Am Handy gibt es einen Steuerkreis und Tasten.

## Welten, Ränge und Shop

26 Level in vier Welten: Museum, Bank, Mafia-Villa und Geheimlabor. Sterne schalten die nächste Welt frei. Der Rang hängt von der Zeit des letzten Durchlaufs ab: Legende bis zur Zielzeit (`par`), Gold bis zum 1,3-Fachen, Silber bis zum 1,7-Fachen, sonst Bronze. Für Ränge gibt es Münzen, mit denen man im Shop Hüte, Outfits, Echo-Farben, Vans und Spuren kauft. Alles wird nur im eigenen Browser gespeichert.

## Duo online

Zwei Spieler rauben gemeinsam ein Level aus. Einer erstellt einen Raum, der andere tritt mit dem Code oder dem Einladungslink bei. Jeder Zeitsprung gilt für beide und macht zwei Echos. Gewonnen ist erst, wenn die Beute im Van liegt und beide wieder drin sind.

Der Browser, in dem der Raum erstellt wurde, rechnet das Spiel. Der Server in `server/` (Cloudflare Worker mit Durable Object) reicht nur Nachrichten weiter und speichert nichts.

- Server hochladen: `cd server && npx wrangler deploy`, danach die Adresse als `wss://…` bei `SERVER` in `js/duo.js` eintragen. Ist sie leer, zeigt das Spiel den Duo-Modus nicht an.
- Lokal testen: `cd server && npx wrangler dev --var DEV:1`, das Spiel über einen lokalen Webserver öffnen und `?duo=ws://localhost:8787` anhängen.

## Admin-Bereich

`#admin` an die Adresse hängen, zum Beispiel `index.html#admin`. Dort lassen sich alle Level öffnen, Münzen setzen, Artikel geben, Level unsichtbar oder in anderem Tempo testen und der Spielstand sichern. Das wirkt nur auf den eigenen Browser und ist kein Schutz: Wer die Adresse kennt, kann es für sich selbst auch öffnen.

## Aufbau

Nach jeder Änderung an Skripten oder Styles die Versionsnummer erhöhen: `VERSION` in `js/main.js`, dazu `version` und alle `?v=` in `index.html`. Sonst mischen Browser alte und neue Dateien. `node test/solve.js` prüft das.

- `js/meta.js`: Ränge, Münzen, Freischaltung und Shop-Artikel, ohne Grafik.
- `js/models3d.js`: Figuren, Hüte, Vans und Beute in 3D, dazu die Shop-Vorschau.
- `js/levels.js`: Welten und Level als Textkarten. Die Legende steht oben in der Datei.
- `js/engine.js`: Spielregeln ohne Grafik, fester Takt von 60 Schritten pro Sekunde.
- `js/view3d.js`: 3D-Ansicht mit three.js. `js/view2d.js`: Ansicht von oben, auch Ersatz ohne WebGL.
- `js/main.js`: Ablauf, Eingabe und Ton.
- `lib/`: three.js 0.160.1 (MIT-Lizenz), liegt bei, damit das Spiel offline läuft.
- `test/solve.js`: Ein Bot spielt jedes Level durch. Start mit `node test/solve.js`. Neue Level brauchen dort einen Eintrag in `PLANS`.
