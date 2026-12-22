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

Am Handy gibt es einen Steuerkreis und Tasten.

## Aufbau

- `js/levels.js`: Level als Textkarten. Die Legende steht oben in der Datei.
- `js/engine.js`: Spielregeln ohne Grafik, fester Takt von 60 Schritten pro Sekunde.
- `js/main.js`: Grafik, Eingabe und Ton.
- `test/solve.js`: Ein Bot spielt jedes Level durch. Start mit `node test/solve.js`. Neue Level brauchen dort einen Eintrag in `PLANS`.
