# CLAUDE.md – Alphabet Prestige

Browser-Idle-/Prestige-Spiel. Jeder Buchstabe A–Z ist eine Prestigestufe mit je 26 Upgrades. Aktuell spielbar: **A bis D**. Der Nutzer schreibt Deutsch – antworte auf Deutsch.

## Spielausrichtung (vom Nutzer festgelegt)

- **Incremental-Spiel, kein Idle-Spiel.** Ziel ist Spaß: Man soll immer etwas tun können. **Keine reinen Echtzeit-Wartezeiten als Mechanik** (keine Timer, Forschungen oder Aufträge, bei denen man nur warten kann).
- **Offline-Fortschritt ist sekundär:** Abwesenheit zählt mit 50 % Tempo (max. 8 h); kurze Lücken (Fensterwechsel, Hintergrund-Tab, Schritte bis 5 min) laufen voll weiter. Das Spiel darf nicht hauptsächlich offline vorankommen.
- **Neue Stufen ab E:** deutlich länger als D und mit einer neuen, aktiven Mechanik, ohne die xZ **nicht erreichbar** ist – per Simulation nachweisen (Spieler ohne Mechanik erreicht xZ nie).

## Technik – feste Regeln

- **Kein Build, keine Abhängigkeiten, keine ES-Module, kein `fetch`.** Das Spiel muss per Doppelklick auf `index.html` (file://) laufen. Alle Skripte sind klassische `<script>`-Dateien und hängen an den globalen Namensraum `globalThis.AP`.
- Ladereihenfolge in `index.html`: `lib/break_infinity.min.js` → `palette.js` → `i18n.js` → `info.js` → `upgrades.js` → `game.js` → `ui.js` (Tools: Bibliothek ebenfalls zuerst).
- `game.js` enthält nur Logik ohne DOM, damit die Balance-Tools in `tools/` sie wiederverwenden können. DOM-Code gehört nach `ui.js`.
- **Große Zahlen:** Punkte, Stufenpunkte, Gewinne, Kosten, `req` und Upgrade-Effekte sind `Decimal` aus **break_infinity.js** (`js/lib/`, MIT, unverändert, Lizenzkopf in der Datei). **Nie** mit `< > + - * /` verrechnen (`valueOf` liefert Text!) – immer `.lt/.gte/.add/.mul/.pow/.log10()` bzw. `AP.D(x)`. `.log10()` liefert eine normale Zahl. Zeiten, Zähler, Anteile (`passive`, `keep`) bleiben `Number`. Gespeichert wird Decimal als Text; `merge()` wandelt beim Laden zurück (alte Spielstände mit Zahlen funktionieren). Kosten in `COSTS` als Zahl oder Text (`'1.2e400'`). `game.normalize()` wandelt versehentlich gesetzte Zahlen (z. B. aus der Konsole) um.
- **Spielstände nicht kaputt machen:** gespeichert wird in `localStorage` unter `alphabetPrestige.save.v1`. Neue State-Felder in `defaultState()` ergänzen – `merge()` füllt sie bei alten Spielständen auf. Upgrade-IDs nie umbenennen oder umsortieren, ohne eine Migration einzubauen.

## Deployment

- Repository: `HB9688/alphabet-prestige` (öffentlich). **GitHub Pages** veröffentlicht `main` (Wurzelverzeichnis) unter https://hb9688.github.io/alphabet-prestige/.
- Alles, was auf `main` landet, ist ~1 Minute später live. Vor dem Merge auf `main` im Browser testen.
- **Lizenz:** alle Rechte vorbehalten (`LICENSE`, © 2026 HB9688). Keine Open-Source-Lizenz hinzufügen, keinen fremden Code und keine Assets mit unklarer Lizenz einbauen. Einzige Fremdkomponente: `js/lib/break_infinity.min.js` (MIT, © 2019 Timothy Stiles) – in `LICENSE` vermerkt. Neue Dateien bekommen den Kopfkommentar `© 2026 HB9688 – All rights reserved. See LICENSE.`
- **Cache:** GitHub Pages lässt Browser Dateien ~10 min zwischenspeichern. Neues `index.html` mit altem `ui.js` aus dem Cache bricht das Spiel (keine Tabs/Upgrades). Deshalb hängen CSS und Skripte in `index.html` mit `?v=N` an – **bei jeder Änderung an CSS/JS die Zahl überall um 1 erhöhen.**

## Versionen

- Schema **0.MINOR.PATCH**, Stand in `AP.VERSION` (`js/info.js`). 1.0 erst bei einem größeren Meilenstein.
- **Bei jedem Merge auf `main` die Version erhöhen:** PATCH bei Kleinigkeiten/Fixes (kein Eintrag), MINOR bei größeren Änderungen – dann oben in `AP.CHANGELOG` einen **kurzen** Eintrag in EN und DE ergänzen (z. B. „Balancing angepasst, Komfort-Funktionen ergänzt“, keine Einzelheiten).
- Unabhängig davon weiterhin `?v=N` (Cache) bei jeder CSS/JS-Änderung erhöhen.
- Hilfe-Texte (`AP.HELP` in `js/info.js`) bei neuen Tastenkürzeln oder Mechaniken mitpflegen; Abschnitte mit `keys: true` erscheinen nur mit Tastatur (nicht Handy/Touch).

## Design – vom Nutzer festgelegt

- **Farben:** die 26 Töne aus `farbverlauf.txt` (A = `#FFF4E6` … Z = `#6B1200`), gespiegelt in `js/palette.js`. **Palette exakt so verwenden**, auch wenn späte Stufen auf Schwarz dunkel wirken – der Nutzer hat das ausdrücklich so gewählt. Ändert sich `farbverlauf.txt`, `palette.js` mitziehen.
- **Hintergrund** dunkelgrau bis schwarz. **Schriftfarbe** im Inhalt = Farbe der aktiven Stufe (`--stage`, gesetzt in `ui.js`).
- **Überschrift** „Alphabet Prestige“ mit Verlauf über alle 26 Farben, genau auf Textbreite (`display:inline-block`), darunter eine weiche Palettenleiste.
- **Tabs** wie Browser-Tabs, einer pro freigeschalteter Stufe, plus ein Schloss-Tab für die nächste. Tabs werden schmaler, je mehr Stufen frei sind; bei wenig Platz nur der Buchstabe.
- **Layout (Desktop):** links ein hinterlegtes Feld mit der Upgrade-Liste, rechts das feste Panel (Punkte, Stufenpunkte, Reset) – kurzer Mausweg zwischen Reset- und Kaufen-Knopf. Mobil untereinander: Panel oben, Upgrades darunter. Upgrade-Liste: **immer 8 Einträge sichtbar – die letzten 5 gekauften und die nächsten 3 offenen**; **mobil (< 760 px) nur 2 – das zuletzt gekaufte und das nächste offene (alle gekauft: die letzten 2)**; alle 26 per Scrollen erreichbar. Nach einem Kauf scrollt die Liste automatisch nach.
- **Zahnrad-Menü (Desktop und mobil):** Speichern/Export/Import/Neu starten liegen im Zahnrad-Menü oben links (Zeile mit DE | EN), daneben das Statistik-Icon und „Gespeichert …“ (mobil aus Platzgründen nur „✓ 07:55“, voller Text als Tooltip). Das Menü schiebt den Inhalt nach unten und blendet sich 5 s nach dem Öffnen bzw. nach der letzten Aktion darin aus.
- **Mobil (< 760 px):** Punkte-Felder kompakter.
- **Pause:** Knopf rechts neben dem Statistik-Icon (Pause-/Play-Symbol). Pausiert hält `state.paused` die Spielzeit, jede Erzeugung, Käufe und Resets an (`tick`, `canBuy`, `canReset` in `game.js`); Spielfeld gedimmt, daneben „Pausiert“, mittig ein Hinweis-Fenster („Spiel pausiert“, wie man fortsetzt, Knopf „Fortsetzen“; Hinweis auf die Leertaste nur am Desktop, nicht mobil/Touch). Bleibt nach Neuladen erhalten. Tastenkürzel: **Leertaste** (nicht P – P wird später eine Prestigestufe).
- **Info & Hilfe:** oben rechts links neben EN | DE ein Info-Knopf (Urheber „A game by HB9688 – developed with the help of Claude (Anthropic)“, ©-Hinweis, Version, Versionsgeschichte – bewusst **kein** Link zum Quellcode) und ein Hilfe-Knopf „?“ (Ziel, Tastenkürzel nur am Desktop, Tipps). Am Desktop schweben die Fenster rechts, mobil schieben sie den Inhalt nach unten. Es ist immer nur ein Fenster offen (Zahnrad-Menü, Statistik, Info, Hilfe); Esc, × oder Klick daneben schließen.
- **Statistik:** Diagramm-Icon oben links rechts neben dem Zahnrad. Öffnet ein Feld mit Spielzeit, Punkten, Käufen und je Stufe Resets/Bestwerten (mobil schiebt es den Inhalt nach unten, am Desktop schwebt es). Zähler liegen in `state.stats` (`game.js`); neue Statistik-Werte dort ergänzen und in `renderStats()` (`ui.js`) anzeigen.
- **Auto-Kauf:** Häkchen „Auto-Kauf“ im Kopf der Upgrade-Liste zwischen „X-Upgrades“ und „n / 26 gekauft“ (sobald freigeschaltet). Ein Feld „Automatisierung“ gibt es nicht mehr.
- **Reset-Hilfe / Auto-Reset:** Mit `hint:X` leuchten der Prestige-Knopf von X und der kleine Knopf „+… X“ auf dem Tab darüber im **Neon-Stil** (leuchtender Rand, Schein außen, Leuchten von unten innen – vom Nutzer per Beispielbild gewünscht; Form der Knöpfe unverändert): rot (`.reset-wait`, schwächer) bzw. grün (`.reset-best`). Ist der Auto-Reset der Stufe frei **und** eingeschaltet, entfällt die Färbung. Häkchen „Auto-Reset“ rechts neben der Überschrift „Nächster Reset“ im Panel (`.reset-head`), sobald `autoreset:X` frei ist; „Auto-Kauf“ bleibt im Listenkopf. (Bis 0.9.0: passive Erzeugung mit „+x A /s“.)
- **Reset-Anzeige:** Unter dem Balken steht der Bedarf für den nächsten Punkt (ab Gewinn 100 feste Zielstufen 100 → 200 → 500 …). Ist die nächsthöhere Stufe frei **und** das Freischalt-Upgrade (xZ) dieses Durchgangs gekauft oder bezahlbar, steht dort stattdessen der Bedarf für deren nächsten Punkt.
- **Reset-Knöpfe:** Auf jedem Tab mit einer Stufe darunter stehen **immer** zwei Knöpfe: Prestige der aktuellen Stufe (2/3) und Reset der Stufe darunter (1/3, z. B. „+1,2e16 A“, ausgegraut wenn kein Gewinn möglich). Auf Tab A nur der Prestige-Knopf. Vom Nutzer gewünscht: kein Springen zwischen einem und zwei Knöpfen. Passt der Text mit Gewinn nicht in den Knopf (sehr große Zahlen), steht nur „A-Prestige“ da; der Gewinn steht dann im Tooltip (`fitText()` in `ui.js`, entscheidet nach Textmuster und Knopfbreite).
- **Tastenkürzel:** Buchstabe einer freigeschalteten Stufe (A, B, C …) löst deren Prestige-Reset aus, unabhängig vom aktiven Tab (nicht in Eingabefeldern, nicht mit Strg/Alt/Cmd, kein Dauerfeuer beim Gedrückthalten). Hinweis im Tooltip der Prestige-Knöpfe.
- **Sprache:** **Englisch ist Primärsprache** (Standard für neue Spieler, Fallback in `AP.t()`), Deutsch zweite Sprache. Umschalter **EN | DE** oben rechts. Bestehende Spielstände behalten ihre gespeicherte Sprache. **Jeder neue sichtbare Text braucht beide Sprachen** – UI-Texte in `AP.STRINGS` (`js/i18n.js`), englische Upgrade-Texte in `AP.UPGRADE_EN` (gleiche Reihenfolge wie in `upgrades.js`); statische Texte in `index.html` auf Englisch.

## Upgrades – Konventionen

- IDs: Stufenbuchstabe + Position, also AA…AZ, BA…BZ. Kauf nur der Reihe nach (immer das nächste ungekaufte).
- Das letzte Upgrade jeder Stufe (`xZ`, kind `unlock:X`) schaltet die nächste Stufe frei.
- Mehr als 2 Upgrades nach dem nächsten offenen werden als „???“ angezeigt. Einmal aufgedeckte bleiben auch nach Resets sichtbar (`state.revealed`).
- Effekt-Arten (`kind`) sind oben in `js/upgrades.js` dokumentiert: `base`, `points`, `pow`, `gain:X`, `mod`, `keep:X`, `autobuy:X`, `hint:X`, `autoreset:X`, `passive:X` (ungenutzt), `unlock:X`.
- **Querverweise** auf frühere Upgrades über `kind: 'mod'` mit `target`, `op` (`mul`/`pow`) und `value`, z.B. CE: „Effekt von AR ×5“. Wird ein Upgrade verschoben, alle `target`-Verweise und Beschreibungen (DE + EN) prüfen.
- Kosten stehen in `COSTS` am Ende von `upgrades.js`, Reset-Formeln (`req`, `exp`) in `LAYERS` in `game.js`.

## Spielmechanik

- AA ist kostenlos und erzeugt 1 Punkt/s. A-Reset ab 10 Punkten: Gewinn `floor((Quelle/req)^exp × Multiplikatoren)`.
- Ein Reset der Stufe X setzt Punkte und alle niedrigeren Stufen (Punkte und Upgrades) zurück; `keep:`-Upgrades behalten die ersten N Upgrades.
- **Meilensteine** (`MILESTONES` in `game.js`): dauerhafte Boni ab einer Bedingung, überstehen jeden Reset; wirken als Pseudo-Upgrades in `bought()` mit normalen Effekt-Arten. Bisher **D1**: ab dem ersten D-Reset Auto-Kauf A und 1 % A-Erzeugung (wie BG und CD, vom Nutzer gewünscht, damit das Neuspielen von A–C nach dem ersten D-Reset nicht zäh wird). Anzeige als **★-Eintrag oben in der Upgrade-Liste** der Stufe (gleiches Kachel-Design, gestrichelt solange offen, „✓ erreicht“ wie ein gekauftes Upgrade); die Liste heißt dann „X-Upgrades & Meilensteine“ (vom Nutzer so gewünscht, spart Platz am Handy). Texte `ms<ID>Name`/`ms<ID>Desc`, `msDone`/`msOpen`, `upgradesMs` in `AP.STRINGS`. „n / 26 gekauft“ zählt nur Upgrades.
- **Anfang jeder Stufe B–D:** xA–xK kosten von Hand 1,1,1,1,2,2,2,3,3,4,5 (Schübe: mehrere Upgrades pro Reset, vom Nutzer gewünscht), `req` so getunt, dass xK nach ~12–15 min gekauft wird; xL–xZ getunt auf gleichmäßige Abstände. (Bis 0.8.1: D `req` 1e9, DN ×3 statt ×10 gegen explodierende passive C-Erzeugung – DN ist seit 0.9.0 „C-Strom“ C-Gewinn ×3.)
- **Neue Stufe hinzufügen:** Buchstabe in `LAYER_KEYS` und `LAYERS` (`game.js`), Liste + `COSTS` in `upgrades.js`, englische Texte in `AP.UPGRADE_EN`, Torschalter `xZ` der Vorstufe ohne „(folgt bald)“. Alles andere (Tabs, Statistik, Tastenkürzel, Reset-Hilfe, Auto-Reset, Auto-Kauf, „Stufe X folgt bald“ über `state.tease`) läuft über `LAYER_KEYS`.
- **Offline-Fortschritt:** Beim Öffnen und nach langen Lücken (> 5 min) rechnet `game.catchUp()` die verpasste Zeit nach – höchstens 8 h (`AP.OFFLINE_MAX`), angerechnet mit 50 % Tempo (`AP.OFFLINE_RATE`; Schleifenschritte ≤ 5 min – z. B. gedrosselter Hintergrund-Tab – laufen voll), nicht während der Pause, ohne manuelle Resets (Erzeugung, Auto-Kauf, Auto-Reset). `lastSeen` wird bei jedem `save()` gesetzt; gespeichert wird alle 10 s sowie bei `visibilitychange`/`pagehide`/`beforeunload`. Danach erscheint das Fenster „Welcome back“ mit den Zuwächsen.
- Verlauf der Automatisierung (seit 0.9.0, Design vom Nutzer – **keine passive Erzeugung mehr**): zuerst Auto-Kauf (BG für A, CI für B, DF für C), dann **Reset-Hilfe** `hint:X` („X-Gespür“: Reset-Knöpfe von X dezent rot = noch warten, grün = bester Zeitpunkt; BH für A, CD für B, DD für C – bewusst nicht ganz am Stufenanfang, wo man lieber Schübe sammelt), dann **Auto-Reset zum besten Zeitpunkt** `autoreset:X` („X-Automatik“, BJ/CF/DH; Häkchen „Auto-Reset“ im Kopf der Upgrade-Liste, `s.auto.resetX`). Meilenstein D1: Auto-Kauf A + A-Gespür + A-Automatik dauerhaft. Upgrades behalten: BC/BK (A), CC/CK (B), DC/DJ (C). `passive:X` ist im Code noch vorhanden, wird aber nicht mehr genutzt.
- **Bester Reset-Zeitpunkt** (`game.bestNow(L)`, Idee des Nutzers): Reset lohnt sich, sobald der aktuelle Zuwachs des Gewinns pro Sekunde unter den Durchschnitt Gewinn ÷ Zeit seit dem letzten Reset fällt; frühestens 0,5 s nach dem Reset. Zuwachs = Steigung vom **vorletzten Messpunkt** bis jetzt; Messpunkte nur, wenn der (ungerundete) Gewinn gestiegen ist, frühestens alle 0,5 s – nötig, weil B/C/D **sprunghaft** wachsen (B nur bei A-Resets). Ein festes 0,5-s-Fenster meldete zwischen zwei Sprüngen fälschlich „jetzt“ (Nutzer-Test 0.9.0: B in 14 min statt 55). Ergebnis: A grün nach ~3 s, B nach ~13 s (4–5 A-Resets).
- **AN „Geduld“** (seit 0.9.0, Idee und Grundformel vom Nutzer): Punkte × `3·(1−e^−t)²`, t = Sekunden seit dem letzten A-Reset (0,5 s ×0,46 · 1 s ×1,2 · 2 s ×2,25 · max ×3). Zweck: Kurz nach einem A-Reset lohnt sich Warten, der beste Reset-Zeitpunkt liegt bei ~2 s statt bei 0,1 s. Wichtig: Die Kurve muss am Anfang **schneller als linear** steigen (daher quadriert) – sonst bleibt wegen des Wurzel-Gewinns Spammen am besten (nachgerechnet: `3·(1−e^−t)` allein wirkt nicht). ×10 war dem Nutzer zu viel.

## Balance

**Zielzeiten (vom Nutzer festgelegt, 0.9.0):** für einen aktiven Spieler wie den Nutzer A–D ca. **4 h** – A 40 / B 55 / C 65 / D 80 min. Am Stufenanfang Schübe (mehrere Upgrades pro Reset, Wartezeit möglichst ≤ 4 min), ab xL gleichmäßig ohne Zusammenbruch am Ende. Spam soll nicht nötig sein: wer nur alle ~2 s resettet, darf höchstens ~30 % länger brauchen.

**Spielstil des Nutzers** (aus seinem Testprotokoll 0.8.1 vom 28.11. und eigener Beschreibung): „Ich resette, wenn ‚Next reset‘ langsamer steigt“ – also beim Höchstwert von Gewinn ÷ Zeit seit dem letzten Reset; vorher die Stufen darunter einsammeln (Kettenreset); eine neue Stufe erst resetten, wenn es für 2+ Upgrades reicht. Im Protokoll 72 Resets/min (untere Stufen alle 0,3–1 s, oberste alle 2–5 s), AZ 26 / BZ 48 / CZ 72 / DZ 87 min. Ab voller passiver Erzeugung fiel der Spam einer Stufe um ~90 % → seit 0.9.0 ersetzen Reset-Hilfe und Auto-Reset zum besten Zeitpunkt die passive Erzeugung, AN „Geduld“ belohnt kurzes Warten.

| Meilenstein | Ziel | Modell `rate` (0.9.0: AN neu, Reset-Hilfe + Auto-Reset) | `rate`, Reset nur alle 2 s |
|---|---|---|---|
| AZ | 40 min | 39 min | 38 min |
| BZ | 1:35 h | 1:36 h | 1:37 h |
| CZ | 2:40 h | 2:34 h | 2:33 h |
| DZ | 4:00 h | 3:54 h | 3:52 h |

Das Modell `rate` traf das Protokoll 0.8.1 auf ~15–20 % (eher etwas langsamer als der Nutzer). Vor dem neuen AN war „nur alle 2 s“ +13 % langsamer, „alle 4 s“ +34 %; mit AN `3·(1−e^−t)²` ist Spammen kein Vorteil mehr. Resets gesamt im Modell ~10.000 statt ~20.000 (A alle 1–2,6 s, oberste Stufe alle 3–4 s). Bekannte Restpunkte: `req` von C (31) und D (120) ist so niedrig, dass der erste Reset CA–CJ bzw. DA–DH auf einmal kauft; vor DI bleibt eine Wartezeit von ~11 min – sie hängt am Wachstum direkt nach dem Freischalten, nicht an den Kosten (Muster getestet). Das alte Modell `hb` (Schwelle +25 %) spielt deutlich schlechter und taugt nicht als Vergleich für „ruhige Spieler“ – dafür `rate` mit `minGap` 2–4 nehmen. Grund für den Vorteil häufiger Resets: Der Gewinn wächst nur mit der 4. Wurzel der Quelle, viele kleine Resets bringen mehr als wenige große.

**Workflow nach Änderungen an Effekten oder Kosten:**
1. Im Projektordner einen Server starten: `py -m http.server 8123`
2. `http://localhost:8123/tools/sim.html` → Zeiten prüfen. Zeigt Zusammenfassung, eine Tabelle je Stufe (Abstand zwischen den Käufen, ◀ = über 5 min, Anzahl Resets) und den Verlauf. Standard ist `style=rate` (dt 0.1); `?style=hb` bzw. `?style=double` zeigen ältere Modelle; Parameter per URL, z. B. `?minGap=2&minGapA=2`. Testprotokolle des Nutzers wertet `tools/log.html` aus (JSON hineinziehen) – gleiche Tabelle wie sim.html.
3. Bei Abweichungen `tools/tune.html` öffnen (Standard `style=rate`; stellt B und C neu ein; `?all` stellt auch A neu ein; `?layers=D` nur Stufe D – rechnet ab einem Snapshot bei CZ, A–C bleiben unberührt; `&fixreq=D` behält `req`, `&fromid=DL&int=100,6` stellt nur ab DL ein). Dauert einige Minuten bis zu einer halben Stunde. Schneller (~30 s) für spätere Upgrades einer Stufe: schrittweise von Upgrade zu Upgrade mit `AP.simulate({ from: snapshot, snapshotAt })` rechnen. Ergebnis (`window.tuneResult`) in `COSTS` und `LAYERS[..].req` übernehmen, dann erneut `sim.html`.
4. Die Simulation (`tools/simcore.js`) kennt drei Spielstile: **`rate`** (Standard, Nutzer): Reset, sobald Gewinn ÷ Zeit seit dem letzten Reset der Stufe fällt oder das nächste Upgrade bezahlbar wird; vorher Kettenreset aller Stufen darunter; Stufen mit aktivem Auto-Reset nicht einzeln (macht `tick()` wie im Spiel); die oberste Stufe B/C/D resettet bis zum 5./10./10. Upgrade erst, wenn der Gewinn 2 Upgrades bezahlt (`grindUntil`, `grindAhead`); Mindestabstand `minGap` 0,3 s (in Stufe A `minGapA` 2,5 s). Reset-Entscheidung = `game.bestNow()` (also genau der grüne Knopf) bzw. „nächstes Upgrade wird bezahlbar“ – damit traf das Modell den Nutzer-Test 0.9.0 (B ~14 min, erster C-Reset kauft CA–CL). **`hb`**: Schwellen (A +10 %, sonst +25 %), Abstand 2 s. **`double`** (alt): jede Stufe einzeln bei Verdopplung.
5. Zum Neu-Einstellen aller Kosten mit `rate` gibt es noch kein Browser-Werkzeug; 0.9.0 wurde mit einem Node-Skript schrittweise eingestellt (A: Abstand 15 s + 6,75 s je Upgrade; B–D: `req` so, dass xK zur Zielzeit kommt, danach gleichmäßig).

## Testen

- **`debug` gibt es nur auf Testadressen** (file://, localhost, raw.githack.com – Liste `TEST_HOSTS` in `ui.js`); auf GitHub Pages und jeder Spieleplattform (eingebettet oder hochgeladen) ist es aus. Neue Testadresse? In `TEST_HOSTS` eintragen.
- Im Browser öffnen; in der Konsole: `debug.unlock('C')`, `debug.add('A', 1e6)` oder `debug.add('A', '1e500')` (`'P'` für Punkte), `debug.game` für den State (Werte sind Decimal: `debug.game.state.points.toString()`).
- **Testprotokoll** (nur Testadressen, Feld „Test log“ im Zahnrad-Menü): zeichnet Resets (Gewinn, Bestand, Quelle), manuelle Käufe (Auto-Käufe nur beim ersten Mal), Pausen, Fensterwechsel, Lücken und alle 15 s einen Zwischenstand auf; liegt getrennt vom Spielstand unter `alphabetPrestige.log.v1`, „Export log“ lädt eine JSON-Datei herunter, „Neu starten“ löscht es mit. **Offline-Fortschritt ist auf Testadressen standardmäßig aus** (Häkchen „Offline progress“, gespeichert unter `alphabetPrestige.test.v1`) – Offline-Tests auf file:// müssen es einschalten. Der Nutzer spielt damit auf raw.githack.com; das Protokoll dient der Balance-Auswertung seines Spielstils.
- **Testlinks für den Nutzer immer mit Commit-Hash** schicken (`https://raw.githack.com/HB9688/alphabet-prestige/<voller Hash>/index.html`), nicht nur mit Branch-Namen: Beim Branch-Link lieferten Handy-Cache bzw. raw.githack.com noch Stunden später die alte Version (Nutzer spielte 0.8.1 statt 0.9.0). Kontrolle: Version im Info-Fenster.
- Test-Spielstände danach mit „Neu starten“ oder `localStorage.clear()` entfernen.
- Desktop- und Handybreite (< 760 px) prüfen.
