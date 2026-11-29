// © 2026 HB9688 – All rights reserved. See LICENSE.
// Datengetriebene Upgrade-Definitionen.
// kind:
//   'base'      – Punkte pro Sekunde (additiv)
//   'points'    – Multiplikator auf Punkte/s
//   'pow'       – Exponent auf Punkte/s
//   'gain:X'    – Multiplikator auf den Reset-Gewinn der Stufe X
//   'mod'       – verändert den Effekt eines anderen Upgrades (target, op 'mul'|'pow', value)
//   'keep:X'    – Anzahl der X-Upgrades (von vorne), die beim Reset einer höheren Stufe erhalten bleiben
//   'autobuy:X' – schaltet Auto-Kauf für Stufe X frei
//   'hint:X'    – Reset-Knöpfe von X zeigen den besten Reset-Zeitpunkt (rot → grün, game.bestNow)
//   'autoreset:X' – setzt X automatisch zum besten Zeitpunkt zurück (game.bestNow)
//   'genmul:X'  – Erzeugung von X × Wert (Erzeugung startet mit dem Tor-Upgrade xZ, Feld gen: 'X')
//   'passive:X' – Anteil des Reset-Gewinns von X, der pro Sekunde passiv gutgeschrieben wird (seit 0.9.0 ungenutzt)
//   'unlock:X'  – schaltet die nächste Prestigestufe X frei
// effect(g) liefert den Basiswert; g ist die Spiel-API (siehe game.js).
(function (AP) {
  // Bestände (g.amt, g.points) sind Decimal: .add/.pow/.sqrt/.log10 benutzen; .log10() liefert eine normale Zahl.
  const Decimal = globalThis.Decimal;
  // Stärke der ersten Upgrades von B und C (sehr billig, sollen die nächsten Durchläufe deutlich beschleunigen;
  // per Simulation eingestellt – Balance-Tools dürfen AP.EARLY ändern)
  const EARLY = AP.EARLY = AP.EARLY || { BA: 100, BC: 3, CA: 1e4, CC: 3 };

  const A = [
    { name: 'Generator', kind: 'base', effect: () => 1, desc: 'Erzeugt 1 Punkt pro Sekunde' },
    { name: 'Verdopplung', kind: 'points', effect: () => 2, desc: 'Punkte ×2' },
    { name: 'A-Resonanz', kind: 'points', effect: g => g.amt('A').add(1).pow(0.3), desc: 'Punkte steigen mit deinen A-Punkten' },
    { name: 'Erste Ernte', kind: 'gain:A', effect: () => 1.5, desc: 'A-Gewinn ×1,5' },
    { name: 'Verdreifachung', kind: 'points', effect: () => 3, desc: 'Punkte ×3' },
    { name: 'Selbstbezug', kind: 'points', effect: g => g.points.add(10).log10(), desc: 'Punkte steigen mit sich selbst' },
    { name: 'Doppelte Ernte', kind: 'gain:A', effect: () => 2, desc: 'A-Gewinn ×2' },
    { name: 'Sammlung', kind: 'points', effect: g => 1 + 0.25 * g.count('A'), desc: 'Punkte +25 % je gekauftem A-Upgrade' },
    { name: 'Echo', kind: 'mod', target: 'AB', op: 'mul', value: 2, desc: 'Effekt von AB ×2' },
    { name: 'Punkt-Dünger', kind: 'gain:A', effect: g => 1 + g.points.add(1).log10() / 5, desc: 'A-Gewinn steigt mit deinen Punkten' },
    { name: 'Fünffach', kind: 'points', effect: () => 5, desc: 'Punkte ×5' },
    { name: 'Verstärkte Resonanz', kind: 'mod', target: 'AC', op: 'pow', value: 1.4, desc: 'Effekt von AC ^1,4' },
    { name: 'Dreifache Ernte', kind: 'gain:A', effect: () => 3, desc: 'A-Gewinn ×3' },
    { name: 'Geduld', kind: 'points', effect: g => 3 * Math.pow(1 - Math.exp(-g.timeSince('A')), 2), desc: 'Punkte bis ×3 – steigt in den ersten Sekunden nach einem A-Reset' },
    { name: 'Zehnfach', kind: 'points', effect: () => 10, desc: 'Punkte ×10' },
    { name: 'Erntehelfer', kind: 'gain:A', effect: g => Math.sqrt(g.count('A')), desc: 'A-Gewinn × Wurzel der gekauften A-Upgrades' },
    { name: 'Vierfach', kind: 'points', effect: () => 4, desc: 'Punkte ×4' },
    { name: 'A-Kern', kind: 'points', effect: g => g.amt('A').add(1).pow(0.15), desc: 'Punkte steigen erneut mit deinen A-Punkten' },
    { name: 'Fünffache Ernte', kind: 'gain:A', effect: () => 5, desc: 'A-Gewinn ×5' },
    { name: 'Großes Echo', kind: 'mod', target: 'AE', op: 'mul', value: 5, desc: 'Effekt von AE ×5' },
    { name: 'Fünfundzwanzig', kind: 'points', effect: () => 25, desc: 'Punkte ×25' },
    { name: 'A-Zins', kind: 'gain:A', effect: g => 1 + g.amt('A').add(1).log10(), desc: 'A-Gewinn steigt mit deinen A-Punkten' },
    { name: 'Potenz', kind: 'pow', effect: () => 1.05, desc: 'Punkte/s ^1,05' },
    { name: 'Zehnfache Ernte', kind: 'gain:A', effect: () => 10, desc: 'A-Gewinn ×10' },
    { name: 'Hundertfach', kind: 'points', effect: () => 100, desc: 'Punkte ×100' },
    { name: 'Tor zu B', kind: 'unlock:B', gen: 'A', desc: 'Schaltet die Prestigestufe B frei – ab jetzt werden A-Punkte automatisch erzeugt (kein A-Reset mehr); deine A-Punkte werden dafür verbraucht' }
  ];

  // B: beschleunigt den A-Durchlauf und erhöht die A-Erzeugung (0.10.0, Grundprinzip des Nutzers)
  const B = [
    // BA beschleunigt sofort den nächsten A-Durchlauf (Nutzer: erstes Upgrade = Beschleuniger), Auto-Käufer gleich danach
    { name: 'B-Ernte', kind: 'gain:A', effect: () => EARLY.BA, desc: 'A-Gewinn ×' + EARLY.BA },
    { name: 'Automat A', kind: 'autobuy:A', desc: 'Kauft A-Upgrades automatisch' },
    { name: 'B-Bonus', kind: 'gain:B', effect: () => EARLY.BC, desc: 'B-Gewinn ×' + EARLY.BC },
    { name: 'Sammlerstolz', kind: 'mod', target: 'AH', op: 'mul', value: 3, desc: 'Effekt von AH ×3' },
    { name: 'B-Resonanz', kind: 'points', effect: g => g.amt('B').add(1).sqrt(), desc: 'Punkte steigen mit deinen B-Punkten' },
    { name: 'B-Dünger', kind: 'gain:A', effect: g => g.amt('B').add(1).pow(0.3), desc: 'A-Gewinn steigt mit deinen B-Punkten' },
    { name: 'A-Gespür', kind: 'hint:A', desc: 'Der A-Prestige-Knopf zeigt den besten Reset-Zeitpunkt (rot → grün)' },
    { name: 'A-Fluss', kind: 'genmul:A', effect: () => 2, desc: 'A-Erzeugung ×2' },
    { name: 'Quadratischer Selbstbezug', kind: 'mod', target: 'AF', op: 'pow', value: 2, desc: 'Effekt von AF ^2' },
    { name: 'A-Automatik', kind: 'autoreset:A', desc: 'Setzt A automatisch zum besten Zeitpunkt zurück' },
    { name: 'Doppelte B-Ernte', kind: 'gain:B', effect: () => 2, desc: 'B-Gewinn ×2' },
    { name: 'Upgrade-Masse', kind: 'points', effect: g => 1 + g.count('A') + g.count('B'), desc: 'Punkte × (1 + gekaufte A- und B-Upgrades)' },
    { name: 'Kernspaltung', kind: 'mod', target: 'AR', op: 'mul', value: 3, desc: 'Effekt von AR ×3' },
    { name: 'A-Strom', kind: 'genmul:A', effect: () => 5, desc: 'A-Erzeugung ×5' },
    { name: 'B-Fünfzigfach', kind: 'points', effect: () => 50, desc: 'Punkte ×50' },
    { name: 'B-Fünffachernte', kind: 'gain:A', effect: () => 5, desc: 'A-Gewinn ×5' },
    { name: 'A-Echo in B', kind: 'gain:B', effect: g => 1 + g.amt('A').add(1).log10() / 10, desc: 'B-Gewinn steigt mit deinen A-Punkten' },
    { name: 'Tiefe Resonanz', kind: 'mod', target: 'BE', op: 'pow', value: 1.5, desc: 'Effekt von BE ^1,5' },
    { name: 'B-Kern', kind: 'points', effect: g => g.amt('B').add(1).pow(0.25), desc: 'Punkte steigen erneut mit deinen B-Punkten' },
    { name: 'Dreifache B-Ernte', kind: 'gain:B', effect: () => 3, desc: 'B-Gewinn ×3' },
    { name: 'Hundert-Echo', kind: 'mod', target: 'AY', op: 'mul', value: 10, desc: 'Effekt von AY ×10' },
    { name: 'B-Zins', kind: 'gain:A', effect: g => g.amt('B').add(1).pow(0.2), desc: 'A-Gewinn steigt erneut mit deinen B-Punkten' },
    { name: 'Tausendfach', kind: 'points', effect: () => 1000, desc: 'Punkte ×1000' },
    { name: 'A-Flut', kind: 'genmul:A', effect: () => 10, desc: 'A-Erzeugung ×10' },
    { name: 'Fünffache B-Ernte', kind: 'gain:B', effect: () => 5, desc: 'B-Gewinn ×5' },
    { name: 'Tor zu C', kind: 'unlock:C', gen: 'B', desc: 'Schaltet die Prestigestufe C frei – ab jetzt werden B-Punkte automatisch erzeugt (kein B-Reset mehr); deine B-Punkte werden dafür verbraucht' }
  ];

  // C: beschleunigt die A- und B-Durchläufe und erhöht die A- und B-Erzeugung
  const C = [
    { name: 'C-Ernte', kind: 'gain:A', effect: () => EARLY.CA, desc: 'A-Gewinn ×10.000' }, // beschleunigt A und damit B (per Simulation: B-Gewinn reichte nicht)
    { name: 'Automat B', kind: 'autobuy:B', desc: 'Kauft B-Upgrades automatisch' },
    { name: 'C-Bonus', kind: 'gain:C', effect: () => EARLY.CC, desc: 'C-Gewinn ×' + EARLY.CC },
    { name: 'B-Gespür', kind: 'hint:B', desc: 'Der B-Prestige-Knopf zeigt den besten Reset-Zeitpunkt (rot → grün)' },
    { name: 'Kernfusion', kind: 'mod', target: 'AR', op: 'mul', value: 5, desc: 'Effekt von AR ×5' },
    { name: 'B-Fluss', kind: 'genmul:B', effect: () => 2, desc: 'B-Erzeugung ×2' },
    { name: 'C-Resonanz', kind: 'points', effect: g => g.amt('C').add(1), desc: 'Punkte × (C-Punkte + 1)' },
    { name: 'C-Dünger', kind: 'gain:B', effect: g => g.amt('C').add(1).sqrt(), desc: 'B-Gewinn steigt mit deinen C-Punkten' },
    { name: 'B-Automatik', kind: 'autoreset:B', desc: 'Setzt B automatisch zum besten Zeitpunkt zurück' },
    { name: 'A-Zehnfachernte', kind: 'gain:A', effect: () => 10, desc: 'A-Gewinn ×10' },
    { name: 'Doppelte C-Ernte', kind: 'gain:C', effect: () => 2, desc: 'C-Gewinn ×2' },
    { name: 'B-Strom', kind: 'gain:B', effect: () => 5, desc: 'B-Gewinn ×5' },
    { name: 'C-Tausendfach', kind: 'points', effect: () => 1000, desc: 'Punkte ×1000' },
    { name: 'A-Quelle', kind: 'genmul:A', effect: () => 10, desc: 'A-Erzeugung ×10' },
    { name: 'Zehntausendfach', kind: 'points', effect: () => 1e4, desc: 'Punkte ×10.000' },
    { name: 'Massenquadrat', kind: 'mod', target: 'BL', op: 'pow', value: 2, desc: 'Effekt von BL ^2' },
    { name: 'C-Hundertfachernte', kind: 'gain:A', effect: () => 100, desc: 'A-Gewinn ×100' },
    { name: 'C-Zehnfachernte', kind: 'gain:B', effect: () => 10, desc: 'B-Gewinn ×10' },
    { name: 'B-Echo in C', kind: 'gain:C', effect: g => 1 + g.amt('B').add(1).log10() / 5, desc: 'C-Gewinn steigt mit deinen B-Punkten' },
    { name: 'B-Quelle', kind: 'genmul:B', effect: () => 5, desc: 'B-Erzeugung ×5' },
    { name: 'Große Potenz', kind: 'pow', effect: () => 1.1, desc: 'Punkte/s ^1,1' },
    { name: 'Dreifache C-Ernte', kind: 'gain:C', effect: () => 3, desc: 'C-Gewinn ×3' },
    { name: 'Potenz-Echo', kind: 'mod', target: 'AW', op: 'pow', value: 2, desc: 'Effekt von AW ^2' },
    { name: 'C-Zins', kind: 'gain:B', effect: g => g.amt('C').add(1).pow(0.3), desc: 'B-Gewinn steigt erneut mit deinen C-Punkten' },
    { name: 'Fünffache C-Ernte', kind: 'gain:C', effect: () => 5, desc: 'C-Gewinn ×5' },
    { name: 'Tor zu D', kind: 'unlock:D', gen: 'C', desc: 'Schaltet die Prestigestufe D frei (folgt bald) – ab jetzt werden C-Punkte automatisch erzeugt; deine C-Punkte werden dafür verbraucht' }
  ];

  // Summe aller gekauften Upgrades (für DY)
  const allBought = g => g.LAYER_KEYS.reduce((n, L) => n + g.count(L), 0);

  const Dl = [
    { name: 'Millionenfach', kind: 'points', effect: () => 1e6, desc: 'Punkte ×1.000.000' },
    { name: 'C-Gedächtnis', kind: 'keep:C', effect: () => 13, desc: 'CA–CM bleiben beim D-Reset erhalten' },
    { name: 'Doppelte D-Ernte', kind: 'gain:D', effect: () => 2, desc: 'D-Gewinn ×2' },
    { name: 'C-Gespür', kind: 'hint:C', desc: 'Der C-Prestige-Knopf zeigt den besten Reset-Zeitpunkt (rot → grün)' },
    { name: 'D-Ernte', kind: 'gain:C', effect: () => 2, desc: 'C-Gewinn ×2' },
    { name: 'Automat C', kind: 'autobuy:C', desc: 'Kauft C-Upgrades automatisch' },
    { name: 'D-Resonanz', kind: 'points', effect: g => g.amt('D').add(1), desc: 'Punkte × (D-Punkte + 1)' },
    { name: 'C-Automatik', kind: 'autoreset:C', desc: 'Setzt C automatisch zum besten Zeitpunkt zurück' },
    { name: 'D-Dünger', kind: 'gain:C', effect: g => g.amt('D').add(1).sqrt(), desc: 'C-Gewinn steigt mit deinen D-Punkten' },
    { name: 'Totales C-Gedächtnis', kind: 'keep:C', effect: () => 26, desc: 'Alle C-Upgrades bleiben beim D-Reset erhalten' },
    { name: 'Zehnfach-Echo', kind: 'mod', target: 'AO', op: 'mul', value: 10, desc: 'Effekt von AO ×10' },
    { name: 'D-Potenz', kind: 'pow', effect: () => 1.05, desc: 'Punkte/s ^1,05' },
    { name: 'C-Echo in D', kind: 'gain:D', effect: g => 1 + g.amt('C').add(1).log10() / 5, desc: 'D-Gewinn steigt mit deinen C-Punkten' },
    { name: 'C-Strom', kind: 'gain:C', effect: () => 3, desc: 'C-Gewinn ×3' },
    { name: 'D-Bonus', kind: 'points', effect: () => 1e3, desc: 'Punkte ×1000' },
    { name: 'A-Flut', kind: 'gain:A', effect: () => 1e3, desc: 'A-Gewinn ×1000' },
    { name: 'B-Flut', kind: 'gain:B', effect: () => 100, desc: 'B-Gewinn ×100' },
    { name: 'Resonanz-Echo', kind: 'mod', target: 'CG', op: 'pow', value: 1.5, desc: 'Effekt von CG ^1,5' },
    { name: 'Dreifache D-Ernte', kind: 'gain:D', effect: () => 3, desc: 'D-Gewinn ×3' },
    { name: 'D-Kern', kind: 'points', effect: g => g.amt('D').add(1).sqrt(), desc: 'Punkte steigen erneut mit deinen D-Punkten' },
    { name: 'Tausend-Echo', kind: 'mod', target: 'BW', op: 'mul', value: 10, desc: 'Effekt von BW ×10' },
    { name: 'D-Zins', kind: 'gain:C', effect: g => g.amt('D').add(1).pow(0.3), desc: 'C-Gewinn steigt erneut mit deinen D-Punkten' },
    { name: 'Riesenpotenz', kind: 'mod', target: 'CU', op: 'pow', value: 1.5, desc: 'Effekt von CU ^1,5' },
    { name: 'Fünffache D-Ernte', kind: 'gain:D', effect: () => 5, desc: 'D-Gewinn ×5' },
    { name: 'Upgrade-Universum', kind: 'points', effect: g => Math.pow(1 + allBought(g), 2), desc: 'Punkte × (1 + alle gekauften Upgrades)²' },
    { name: 'Tor zu E', kind: 'unlock:E', desc: 'Schaltet die Prestigestufe E frei (folgt bald)' }
  ];

  // Kosten in Punkten der jeweiligen Stufe. 0.10.0 (Node-Tuner tuneRuns2): erstes Upgrade 1, dann Dreiergruppen nach der
  // Dreier-Regel des Nutzers (Gruppensumme = Gewinn eines Durchlaufs bei T1+3 min, gleich verteilt, nie fallend); D vorerst nicht im Spiel.
  const COSTS = {
    A: [0, 1, 4, 8, 10, 33, 57, 160, 450, 940, 2000, 8400, 2.1e4, 1e5, 1.7e5, 1.1e6, 8.1e6, 2.5e7, 2.1e8, 2.5e9, 1e10, 1.5e11, 7.1e12, 3.3e13, 1.3e15, 7.3e16],
    B: [1, 16, 16, 16, 79, 79, 79, 79, 79, 79, 500, 500, 500, 7900, 7900, 7900, 8.6e5, 8.6e5, 8.6e5, 6.2e7, 6.2e7, 6.2e7, 3e10, 3e10, 3e10, 1.8e14],
    C: [1, 1, 1, 1, 4, 4, 4, 27, 27, 27, 120, 120, 120, 1.4e4, 1.4e4, 1.4e4, 2.6e6, 2.6e6, 2.6e6, 2.9e11, 2.9e11, 2.9e11, 5.4e19, 5.4e19, 5.4e19, 8.1e34],
    D: [1, 1, 1, 1, 2, 2, 2, 3, 3, 4, 5, 6, 19, 110, 1500, 4100, 7100, 7100, 1.3e4, 1.8e5, 3.7e5, 5.1e5, 5.1e5, 5.1e5, 3.1e7, 3.1e7]
  };

  AP.UPGRADES = {};
  AP.UPGRADE_ORDER = {};
  // Stufe D (alter Entwurf Dl) ist vorerst nicht im Spiel – wird nach dem Umbau von A–C neu gebaut
  [['A', A], ['B', B], ['C', C]].forEach(([layer, list]) => {
    AP.UPGRADE_ORDER[layer] = [];
    list.forEach((u, i) => {
      const id = layer + AP.LETTERS[i];
      u.id = id;
      u.layer = layer;
      u.index = i;
      u.cost = new Decimal(COSTS[layer][i]); // Zahl oder Text wie '1e400'
      AP.UPGRADES[id] = u;
      AP.UPGRADE_ORDER[layer].push(id);
    });
  });
  AP.COSTS = COSTS;
})(globalThis.AP = globalThis.AP || {});
