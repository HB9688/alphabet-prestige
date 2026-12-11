// © 2026 HB9688 – All rights reserved. See LICENSE.
// Simulation eines aktiven Spielers – gemeinsam genutzt von sim.html und tune.html.
(function (AP) {
  AP.fmtT = function (t) { const m = Math.floor(t / 60), s = Math.floor(t % 60); return m + ':' + String(s).padStart(2, '0'); };

  // stopAt: Upgrade-ID (erster Kauf) oder 'reset:B' usw. Gibt Zeitpunkte zurück.
  // snapshotAt: Ereignis (wie stopAt), nach dem der komplette Zustand als r.snapshot gemerkt wird.
  // from: so ein Snapshot – die Simulation läuft dann ab diesem Punkt weiter (für schnelles Tuning späterer Stufen).
  AP.simulate = function (opts) {
    const maxTime = opts.maxTime || 6 * 3600;
    const f = opts.from;
    const g = AP.createGame(f ? JSON.parse(f.state) : null);
    // „Bester Reset-Zeitpunkt“ des Nutzer-Spielstils („resetten, wenn ‚Next reset‘ langsamer steigt“) – hier in der
    // Simulation, nicht im Spiel (das Spiel hat diese Reset-Hilfe noch nicht; Idee für später, siehe CLAUDE.md).
    // Reset lohnt sich, sobald der Zuwachs des Gewinns pro Sekunde unter den Durchschnitt Gewinn ÷ Zeit seit dem letzten
    // Reset fällt. Zuwachs = Steigung vom vorletzten Messpunkt; Messpunkte nur bei gestiegenem Gewinn, frühestens alle
    // 0,5 s (B/C/D wachsen sprunghaft, nur bei Resets darunter); fällt der Gewinn (Kauf senkt Multiplikatoren), neu messen.
    const bestSamples = {};
    const bestNow = L => {
      const lr = s.layers[L].lastReset, ts = s.time - lr, raw = g.rawGain(L);
      let sm = bestSamples[L];
      if (!sm || sm.lr !== lr || raw.lt(sm.last.raw)) { const p0 = { t: s.time, raw }; sm = bestSamples[L] = { lr, prev: p0, last: p0 }; }
      if (raw.gt(sm.last.raw) && s.time - sm.last.t >= 0.5) { sm.prev = sm.last; sm.last = { t: s.time, raw }; }
      if (ts < 0.5 || raw.lt(1) || sm.prev === sm.last || s.time <= sm.prev.t) return false;
      return raw.sub(sm.prev.raw).div(s.time - sm.prev.t).lt(raw.div(ts));
    };
    const exportBest = () => JSON.stringify(bestSamples);
    if (f && f.best) {
      const pt = p => ({ t: p.t, raw: AP.D(p.raw) });
      Object.entries(JSON.parse(f.best)).forEach(([L, v]) => { const prev = pt(v.prev); bestSamples[L] = { lr: v.lr, prev, last: v.prev.t === v.last.t ? prev : pt(v.last) }; });
    }
    const s = g.state;
    const dt = opts.dt || 0.5;
    const log = [];
    const firstReset = f ? Object.assign({}, f.firstReset) : {};
    const lastManual = f ? Object.assign({}, f.lastManual) : {};
    let snapshot = null, snapNext = false;
    const Ls = [...g.LAYER_KEYS].reverse(); // höchste Stufe zuerst
    const bought = f ? Object.assign({}, f.bought) : {};
    let stop = false;
    const note = (key, text) => { if (opts.log) log.push(AP.fmtT(s.time) + '  ' + text); if (key === opts.stopAt) stop = true; if (key === opts.snapshotAt) snapNext = true; };
    const resets = f && f.resets ? Object.assign({}, f.resets) : {};
    const doReset = (L, gain) => {
      g.reset(L);
      lastManual[L] = s.time;
      resets[L] = (resets[L] || 0) + 1;
      if (!(L in firstReset)) { firstReset[L] = s.time; note('reset:' + L, 'erster ' + L + '-Reset (+' + gain + ')'); }
    };

    // Spielstil 'hb' (Standard in sim.html) bildet den Nutzer nach (Durchlauf 0.8.1, Handy):
    //  - Kettenreset: bevor eine Stufe resettet wird, erst alle Stufen darunter von unten nach oben resetten
    //    (solange sie noch nicht 100 % passiv erzeugen) – das vergrößert die Quelle und damit den Gewinn
    //  - A sehr oft (ab Gewinn ≥ rA · Bestand), höhere Stufen ab Gewinn ≥ rH · Bestand oder wenn das nächste Upgrade bezahlbar wird
    //  - erster Reset einer Stufe erst, wenn der Gewinn die ersten firstAhead Upgrades bezahlt
    //  - mindestens gap Sekunden zwischen zwei Resets derselben Stufe
    // Spielstil 'double' (alt): jede Stufe einzeln bei Verdopplung, höchste zuerst (zum Vergleich).
    const style = opts.style || 'double';
    const P = Object.assign({ rA: 0.1, rH: 0.25, gap: 2, firstAhead: 2 }, opts.params || {});
    const K = g.LAYER_KEYS, Dec = AP.Decimal;
    // Stufe läuft automatisch (seit 0.9.0: Auto-Reset zum besten Zeitpunkt statt 100 % passiver Erzeugung)
    // Stufe läuft schon voll automatisch (100 % passive Erzeugung) → nicht mehr einzeln resetten (Protokoll: Spam fiel dann um ~90 %)
    const passiveFull = L => g.maxOf('passive:' + L) >= 0.999;
    const costAhead = (L, n) => { const ord = AP.UPGRADE_ORDER[L], i = g.count(L); let c = new Dec(0); for (let k = i; k < Math.min(i + n, ord.length); k++) c = c.add(AP.UPGRADES[ord[k]].cost); return c; };
    const wants = L => {
      if (!g.canReset(L) || s.time - (lastManual[L] ?? -99) < P.gap) return false;
      const gain = g.gain(L), amt = g.amt(L);
      if (L === 'A') return gain.gte(Dec.max(1, amt.mul(P.rA)));
      if (passiveFull(L)) return false;
      if (!s.layers[L].resets) return g.count(L) > 0 || gain.gte(costAhead(L, P.firstAhead));
      const next = g.nextId(L), cost = next ? AP.UPGRADES[next].cost : null;
      return gain.gte(Dec.max(1, amt.mul(P.rH))) || !!(cost && amt.lt(cost) && amt.add(gain).gte(cost));
    };
    const hbResets = () => {
      for (let i = K.length - 1; i >= 1; i--) {
        const L = K[i];
        if (!g.isUnlocked(L) || !wants(L)) continue;
        for (let j = 0; j < i; j++) { const M = K[j]; if (!passiveFull(M) && g.canReset(M)) doReset(M, g.gain(M)); }
        if (g.canReset(L)) doReset(L, g.gain(L));
        return;
      }
      if (wants('A')) doReset('A', g.gain('A'));
    };

    // Spielstil 'rate' (Nutzer, eigene Beschreibung 28.11.): „Ich resette, wenn ‚Next reset‘ langsamer steigt“ –
    // also sobald Gewinn ÷ Zeit seit dem letzten Reset dieser Stufe nicht mehr wächst (Höchstwert überschritten).
    //  - minGap: Mindestabstand zwischen Resets einer Stufe (Protokoll ~0,3 s); minGapA: in Stufe A (nur A frei) ~2,5 s
    //  - drop: Reset erst, wenn die Rate um diesen Anteil unter ihren Höchstwert seit dem letzten Reset fällt
    //  - grindUntil/grindAhead: solange von der obersten Stufe weniger als grindUntil[L] Upgrades gekauft sind (Protokoll: B 5, C/D 10–11),
    //    resettet sie nur, wenn der Gewinn die nächsten grindAhead Upgrades bezahlt (Schübe am Stufenanfang)
    //  - Kettenreset: vor einem Reset werden alle Stufen darunter von unten nach oben eingesammelt
    const R = Object.assign({ minGap: 0.3, minGapA: 2.5, drop: 0, grindUntil: { B: 5, C: 10, D: 10 }, grindAhead: 2 }, opts.params || {});
    const peak = {}, peakAt = {};
    const rateWants = (L, top) => {
      if (!g.canReset(L) || s.time - (lastManual[L] ?? -99) < (top === 'A' ? R.minGapA : R.minGap)) return false;
      // volle passive Erzeugung: nicht mehr einzeln resetten (Protokoll: Spam fällt dann um ~90 %), nur noch per Kettenreset
      if (passiveFull(L)) return false;
      const gain = g.gain(L);
      // group: Spieler wartet in der obersten Stufe, bis der Reset die ganze Gruppe bezahlt – erste Gruppe nur xA
      // (erster Reset der neuen Stufe), danach Dreiergruppen xB–xD, xE–xG, … (Dreier-Regel des Nutzers)
      if (R.group && L === top && L !== 'A') { const i = g.count(L), end = i === 0 ? 1 : Math.min(1 + Math.floor((i - 1) / 3) * 3 + 3, 26); return gain.gte(costAhead(L, end - i)); }
      if (L === top && L !== 'A' && g.count(L) < (typeof R.grindUntil === 'object' ? (R.grindUntil[L] ?? 0) : R.grindUntil)) return gain.gte(costAhead(L, R.grindAhead));
      // Auslöser 2: das nächste Upgrade wird durch den Reset bezahlbar (bei sehr starkem Wachstum fällt die Rate nie)
      const amt = g.amt(L), next = g.nextId(L), cost = next ? AP.UPGRADES[next].cost : null;
      if (cost && amt.lt(cost) && amt.add(gain).gte(cost)) return true;
      // sonst: wie der grüne Knopf im Spiel (game.bestNow – „Next reset“ steigt langsamer als im Schnitt)
      return bestNow(L);
    };
    const rateResets = () => {
      let top = 'A';
      K.forEach(L => { if (g.isUnlocked(L)) top = L; });
      for (let i = K.length - 1; i >= 0; i--) {
        const L = K[i];
        if (!g.isUnlocked(L) || !rateWants(L, top)) continue;
        for (let j = 0; j < i; j++) { const M = K[j]; if (g.canReset(M)) doReset(M, g.gain(M)); }
        doReset(L, g.gain(L));
        return;
      }
    };
    while (s.time < maxTime && !stop) {
      // Snapshot am Anfang des nächsten Durchlaufs → Weiterrechnen ab hier ist exakt gleich
      if (snapNext) { snapshot = { state: JSON.stringify(s), lastManual: Object.assign({}, lastManual), bought: Object.assign({}, bought), firstReset: Object.assign({}, firstReset), resets: Object.assign({}, resets), best: exportBest() }; snapNext = false; }
      for (const L of Ls) {
        if (!g.isUnlocked(L)) continue;
        let id;
        while ((id = g.nextId(L)) && g.buy(id)) {
          if (!(id in bought)) { bought[id] = s.time; note(id, id + '  (' + AP.UPGRADES[id].name + ')'); }
        }
      }
      if (style === 'hb') hbResets(); else if (style === 'rate') rateResets(); else for (const L of Ls) {
        if (!g.canReset(L) || g.hasKind('autoreset:' + L)) continue;
        if (s.time - (lastManual[L] ?? -99) < 2) continue;
        const gain = g.gain(L), amt = g.amt(L);
        const next = g.nextId(L);
        const cost = next ? AP.UPGRADES[next].cost : null;
        // Werte sind Decimal: Verdopplung oder nächstes Upgrade wird durch den Reset bezahlbar
        if (gain.gte(AP.Decimal.max(1, amt)) || (cost && amt.lt(cost) && amt.add(gain).gte(cost))) doReset(L, gain);
      }
      g.tick(dt);
      if (opts.onStep) opts.onStep(g, s);
      if (s.tease) break;
    }
    // endet die Simulation genau am Snapshot-Ereignis, entspricht der Zustand hier dem Anfang des nächsten Durchlaufs
    if (snapNext) snapshot = { state: JSON.stringify(s), lastManual: Object.assign({}, lastManual), bought: Object.assign({}, bought), firstReset: Object.assign({}, firstReset), resets: Object.assign({}, resets), best: exportBest() };
    return { log, bought, firstReset, resets, end: s.time, points: s.points, done: stop, snapshot };
  };
})(globalThis.AP = globalThis.AP || {});
