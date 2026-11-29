// © 2026 HB9688 – All rights reserved. See LICENSE.
// Darstellung: Tabs, Panel, Upgrade-Feld, Sprache, Spielschleife.
(function (AP) {
  const $ = id => document.getElementById(id);
  const t = AP.t;
  const LOCK_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>';
  // Desktop: 8 sichtbar (5 gekauft + 3 offen). Mobil (< 760 px): 2 sichtbar (1 gekauft + 1 offen; alle gekauft: die letzten 2).
  const MOBILE = window.matchMedia('(max-width: 760px)');
  const TOUCH = window.matchMedia('(hover: none) and (pointer: coarse)');
  const listView = () => MOBILE.matches ? { visible: 2, bought: 1 } : { visible: 8, bought: 5 };

  // Spielstände vor 0.10.0 (Version < 2) passen nicht zum Umbau: Sicherung anlegen, neu starten, Hinweis zeigen
  const OLD_KEY = 'alphabetPrestige.save.v1.old';
  const loaded = AP.loadSaved();
  const oldSave = loaded && !(loaded.version >= 2) ? loaded : null;
  if (oldSave) { try { if (!localStorage.getItem(OLD_KEY)) localStorage.setItem(OLD_KEY, JSON.stringify(oldSave)); } catch (e) { /* ignorieren */ } }
  let game = AP.createGame(loaded);
  if (oldSave && oldSave.lang) game.state.lang = oldSave.lang; // Sprache bleibt
  let skipSave = false;
  AP.lang = game.state.lang === 'de' ? 'de' : 'en'; // Englisch = Primärsprache

  // ---------- Zahlenformat ----------
  // akzeptiert Zahl oder Decimal; ab 1e6 wissenschaftlich („1,23e45“, auch weit über 1e308)
  function fmt(n, digits) {
    const d = AP.D(n);
    if (!isFinite(d.mantissa) || !isFinite(d.exponent)) return '–';
    const locale = AP.lang === 'en' ? 'en-US' : 'de-DE';
    if (d.abs().lt(1e6)) {
      const x = d.toNumber(), a = Math.abs(x);
      const dg = digits !== undefined ? digits : (a < 100 && x % 1 !== 0 ? 1 : 0);
      return x.toLocaleString(locale, { minimumFractionDigits: 0, maximumFractionDigits: dg });
    }
    let e = d.exponent, m = Math.abs(d.mantissa);
    if (m.toFixed(2) === '10.00') { m = 1; e += 1; } // Rundung 9,999 → 1,00e(e+1)
    const ms = (d.mantissa < 0 ? '-' : '') + m.toFixed(2);
    return (AP.lang === 'en' ? ms : ms.replace('.', ',')) + 'e' + e;
  }
  const fmtAmt = n => { const d = AP.D(n); return fmt(d.lt(1e6) ? d.add(1e-9).floor() : d); };

  function hexToRgba(hex, a) {
    const v = parseInt(hex.slice(1), 16);
    return 'rgba(' + (v >> 16 & 255) + ',' + (v >> 8 & 255) + ',' + (v & 255) + ',' + a + ')';
  }

  // ---------- Stufe / Farben ----------
  document.documentElement.style.setProperty('--gradient', 'linear-gradient(90deg,' + AP.PALETTE.join(',') + ')');

  function setStage(L) {
    const c = AP.colorOf(L);
    const root = document.documentElement.style;
    root.setProperty('--stage', c);
    root.setProperty('--stage-soft', hexToRgba(c, 0.12));
  }

  // ---------- Sprache ----------
  function applyLang() {
    document.documentElement.lang = AP.lang;
    document.querySelectorAll('[data-i18n]').forEach(el => { el.textContent = t(el.dataset.i18n); });
    document.querySelectorAll('#langSwitch button').forEach(b => {
      b.classList.toggle('active', b.dataset.lang === AP.lang);
      b.setAttribute('aria-pressed', b.dataset.lang === AP.lang);
    });
    $('langSwitch').setAttribute('aria-label', t('language'));
    $('gearBtn').setAttribute('aria-label', t('settings'));
    $('gearBtn').title = t('settings');
    $('statsBtn').setAttribute('aria-label', t('stats'));
    $('statsBtn').title = t('stats');
    applyPause();
    $('statsClose').setAttribute('aria-label', t('close'));
    ['info', 'help'].forEach(k => {
      $(k + 'Btn').setAttribute('aria-label', t(k)); $(k + 'Btn').title = t(k);
      $(k + 'Close').setAttribute('aria-label', t('close'));
    });
    renderInfo();
    renderHelp();
    statsKey = '';
    tabsKey = '';
    rows.forEach(r => { r.last = ''; });
  }
  document.querySelectorAll('#langSwitch button').forEach(b => b.addEventListener('click', () => {
    AP.lang = b.dataset.lang;
    game.state.lang = AP.lang;
    applyLang();
    render();
  }));

  // ---------- Tabs ----------
  let tabsKey = '';
  function renderTabs() {
    const s = game.state;
    const key = s.unlocked.join('') + '|' + s.tab + '|' + s.tease + '|' + AP.lang;
    if (key === tabsKey) return;
    tabsKey = key;
    const nav = $('tabs');
    nav.innerHTML = '';
    s.unlocked.forEach(L => {
      const b = document.createElement('button');
      b.className = 'tab' + (L === s.tab ? ' active' : '');
      b.setAttribute('role', 'tab');
      b.setAttribute('aria-selected', L === s.tab);
      b.style.setProperty('--tab-color', AP.colorOf(L));
      b.dataset.layer = L;
      b.innerHTML = '<span class="letter">' + L + '</span><span class="long">· Prestige</span>';
      b.addEventListener('click', () => switchTab(L));
      nav.appendChild(b);
    });
    const last = s.unlocked[s.unlocked.length - 1];
    const nextL = AP.LETTERS[AP.LETTERS.indexOf(last) + 1];
    if (nextL) {
      const lock = document.createElement('div');
      lock.className = 'tab locked';
      const soon = !game.LAYERS[nextL] && !!s.tease;
      lock.title = soon ? t('lockSoon', { L: nextL }) : t('lockBy', { id: last + 'Z' });
      lock.innerHTML = LOCK_SVG + '<span class="letter">' + nextL + '</span>' + (soon ? '<span class="long">' + t('soon') + '</span>' : '');
      nav.appendChild(lock);
    }
  }

  function switchTab(L) {
    game.state.tab = L;
    setStage(L);
    buildUpgrades(L);
    renderTabs();
    render();
  }

  // ---------- Upgrade-Feld ----------
  let rows = [];
  let msRows = []; // Meilensteine der Stufe als ★-Einträge oben in der Liste
  let scrollKey = '';
  function buildUpgrades(L) {
    const box = $('upgrades');
    box.innerHTML = '';
    scrollKey = '';
    msRows = AP.MILESTONES.filter(m => m.layer === L).map(m => {
      const el = document.createElement('div');
      el.className = 'up milestone-row';
      el.innerHTML = '<div class="id">★</div>' +
        '<div><div class="name"></div><div class="desc"></div></div>' +
        '<div class="ms-status"></div>';
      box.appendChild(el);
      return { m, el, name: el.querySelector('.name'), desc: el.querySelector('.desc'), status: el.querySelector('.ms-status'), last: '' };
    });
    rows = AP.UPGRADE_ORDER[L].map(id => {
      const u = AP.UPGRADES[id];
      const el = document.createElement('div');
      el.className = 'up';
      el.innerHTML = '<div class="id">' + id + '</div>' +
        '<div><div class="name"></div><div class="desc"></div><div class="eff"></div></div>' +
        '<button class="btn"></button>';
      const btn = el.querySelector('button');
      btn.addEventListener('click', () => { if (game.buy(id)) render(); });
      box.appendChild(el);
      return { id, u, el, name: el.querySelector('.name'), desc: el.querySelector('.desc'), eff: el.querySelector('.eff'), btn, last: '' };
    });
  }

  // Zeigt die letzten gekauften und die nächsten offenen Upgrades (siehe listView).
  function positionUpgrades(L, nextIdx) {
    const view = listView();
    const key = L + nextIdx + (MOBILE.matches ? 'm' : 'd');
    if (key === scrollKey) return;
    const first = !scrollKey;
    scrollKey = key;
    const box = $('upgrades');
    // Meilenstein-Zeilen stehen vor den Upgrades und zählen bei der Position mit
    const all = box.children, at = nextIdx + msRows.length;
    const start = Math.max(0, Math.min(at - view.bought, all.length - view.visible));
    const row = all[start];
    const top = row.offsetTop;
    if (first) { box.style.scrollBehavior = 'auto'; box.scrollTop = top; box.style.scrollBehavior = ''; }
    else box.scrollTop = top;
  }

  // Effektwert passend zur Upgrade-Art formatieren
  function fmtEffect(kind, v) {
    if (kind === 'base') return '+' + fmt(v, 2) + t('pointsPerSec');
    if (kind === 'points' || kind.startsWith('gain:')) return '×' + fmt(v, 2);
    if (kind === 'pow') return '^' + fmt(v, 3);
    if (kind.startsWith('passive:')) return fmt(AP.D(v).mul(100), 1) + t('perSec');
    return '';
  }

  function effectText(id) {
    const u = AP.UPGRADES[id];
    if (u.kind === 'mod') {
      // Querverweis: Effekt des Ziels, vor dem Kauf als „vorher → nachher“
      const target = AP.UPGRADES[u.target];
      const v = game.effect(u.target);
      if (v === null) return '';
      if (game.has(id)) return t('modCurrent', { id: u.target }) + fmtEffect(target.kind, v);
      const after = u.op === 'pow' ? v.pow(u.value) : v.mul(u.value);
      return t('modCurrent', { id: u.target }) + fmtEffect(target.kind, v) + ' → ' + fmtEffect(target.kind, after);
    }
    const v = game.effect(id);
    return v === null ? '' : fmtEffect(u.kind, v);
  }

  // Beschreibung; bei Querverweisen steht hinter der Ziel-ID deren eigener Effekt, z. B. „Effekt von BM (B-Gewinn ×2) ×2“
  function descText(u) {
    const d = AP.upDesc(u);
    if (u.kind !== 'mod') return d;
    return d.replace(u.target, u.target + ' (' + AP.upDesc(AP.UPGRADES[u.target]) + ')');
  }

  function updateUpgrades(L) {
    const next = game.nextId(L);
    const nextIdx = next ? AP.UPGRADES[next].index : 26;
    rows.forEach(r => {
      const owned = game.has(r.id);
      const known = owned || r.u.index <= Math.max(nextIdx + 2, game.state.revealed[L]);
      const can = game.canBuy(r.id);
      const cls = 'up' + (r.u.kind.startsWith('unlock:') ? ' unlock' : '') +
        (owned ? ' bought' : '') + (r.id === next ? ' next ' + (can ? 'can' : 'cant') : '') + (!known ? ' unknown' : '');
      if (r.el.className !== cls) r.el.className = cls;
      const name = known ? AP.upName(r.u) : t('unknown');
      const desc = known ? descText(r.u) : t('unknownDesc');
      const eff = known ? effectText(r.id) : '';
      const btn = owned ? t('bought') : known ? (r.u.cost.eq(0) ? t('free') : fmt(r.u.cost) + ' ' + L) : t('unknown');
      const key = name + desc + eff + btn + can;
      if (key === r.last) return;
      r.last = key;
      r.name.textContent = name;
      r.desc.textContent = desc;
      r.desc.title = desc;
      r.eff.textContent = eff ? (owned ? t('current') : t('wouldBe')) + eff : '';
      r.btn.textContent = btn;
      r.btn.disabled = !can;
    });
    msRows.forEach(r => {
      const done = game.milestoneReached(r.m.id);
      const key = AP.lang + done;
      if (key === r.last) return;
      r.last = key;
      r.el.className = 'up milestone-row' + (done ? ' bought' : '');
      r.name.textContent = t('ms' + r.m.id + 'Name');
      r.desc.textContent = r.desc.title = t('ms' + r.m.id + 'Desc');
      r.status.textContent = t(done ? 'msDone' : 'msOpen');
    });
    $('upTitle').textContent = t(msRows.length ? 'upgradesMs' : 'upgrades', { L });
    $('upCount').textContent = t('boughtCount', { n: game.count(L) });
    $('doneNote').textContent = L === game.LAYER_KEYS[game.LAYER_KEYS.length - 1] && game.state.tease ? t('doneNote', { L: game.state.tease }) : '';
    positionUpgrades(L, nextIdx);
  }

  // Knopftext: voller Text (mit Gewinn), solange er hineinpasst, sonst Kurzform (z. B. „A-Prestige“).
  // Die Entscheidung hängt nur vom Textmuster und der Knopfbreite ab (zwischengespeichert) – so springt nichts hin und her.
  const fitCache = {};
  function fitText(el, full, short) {
    // gemessen wird das Muster mit „0“ statt jeder Ziffer (breiteste Ziffer) – dann passt jeder echte Wert dieses Musters
    const pattern = full.replace(/\d/g, '0');
    const key = el.id + '|' + pattern + '|' + el.clientWidth;
    if (!(key in fitCache)) {
      el.textContent = pattern;
      fitCache[key] = el.scrollWidth <= el.clientWidth;
    }
    const txt = fitCache[key] ? full : short;
    if (el.textContent !== txt) el.textContent = txt;
  }

  // ---------- Panel ----------
  function sourceName(L) {
    const src = game.LAYERS[L].source;
    return src ? t('layerPoints', { L: src }) : t('pointsLower');
  }

  function render() {
    game.normalize();
    const s = game.state;
    const L = s.tab;
    $('points').textContent = fmtAmt(s.points);
    $('rate').textContent = '+' + fmt(game.pointRate(), 1) + ' /s';
    $('layerLabel').textContent = t('layerPoints', { L });
    $('layerAmt').textContent = fmtAmt(game.amt(L));

    // Stufe mit laufender Erzeugung (Tor xZ gekauft): „+x A /s – automatisch“ statt „Nächster Reset“
    const gen = game.generating(L);
    $('passive').textContent = gen ? t('genLine', { v: fmt(game.genRate(L), 1), L }) : '';
    $('resetInfo').hidden = gen;

    const gain = game.gain(L);
    const cfg = game.LAYERS[L];
    const src = game.sourceAmt(L);
    $('gain').textContent = '+' + fmt(gain) + ' ' + L;
    $('bar').style.width = (Math.min(1, game.progress(L)) * 100).toFixed(1) + '%';
    // Bedarf der nächsthöheren Stufe statt der eigenen Zeile – erst wenn diese Stufe frei ist und
    // das Freischalt-Upgrade (xZ) dieses Durchgangs gekauft oder bezahlbar ist
    const H = game.LAYER_KEYS[game.LAYER_KEYS.indexOf(L) + 1];
    const gate = AP.UPGRADES[AP.UPGRADE_ORDER[L][25]];
    const showNext = H && game.isUnlocked(H) && (game.has(gate.id) || game.amt(L).gte(gate.cost));
    $('req').textContent = showNext ? '' : src.lt(cfg.req)
      ? t('needs', { req: fmt(cfg.req), src: sourceName(L), have: fmtAmt(src) })
      : t('nextAt', { n: fmt(game.nextTarget(L)), L, next: fmt(game.nextAt(L)), src: sourceName(L), have: fmtAmt(src) });
    $('reqNext').textContent = showNext
      ? t('nextAt', { n: fmt(game.nextTarget(H)), L: H, next: fmt(game.nextAt(H)), src: sourceName(H), have: fmtAmt(game.sourceAmt(H)) })
      : '';
    const btn = $('resetBtn');
    const lower = AP.LETTERS.slice(0, AP.LETTERS.indexOf(L)).split('').map(x => t('resetsLower', { L: x })).join('');
    const gainTxt = gain.gte(1) ? ' (+' + fmt(gain) + ')' : '';
    fitText(btn, gen ? t('autoRunning', { L }) : t('prestige', { L }) + gainTxt, gen ? t('autoRunning', { L }) : t('prestige', { L }));
    btn.disabled = !game.canReset(L);
    btn.title = gen ? t('autoRunningTip', { id: L + 'Z', L }) : t('resets', { lower }) + gainTxt + ' – ' + t('shortcut', { k: L });
    hintBtn(btn, L);

    // Zweiter Knopf (1/3) für die Stufe darunter: auf jedem Tab mit Vorstufe immer sichtbar (kein Springen
    // zwischen einem und zwei Knöpfen – vom Nutzer gewünscht), aktiv sobald dort ein Reset möglich ist
    const P = game.LAYER_KEYS[game.LAYER_KEYS.indexOf(L) - 1];
    const prevBtn = $('resetPrevBtn');
    prevBtn.hidden = !P;
    if (P) {
      const pg = game.gain(P);
      const pTxt = pg.gte(1) ? ' (+' + fmt(pg) + ')' : '';
      const pGen = game.generating(P);
      fitText(prevBtn, pGen ? t('prevAuto', { L: P }) : pg.gte(1) ? '+' + fmt(pg) + ' ' + P : t('prestige', { L: P }), pGen ? t('prevAuto', { L: P }) : t('prestige', { L: P }));
      prevBtn.disabled = !game.canReset(P);
      prevBtn.title = pGen ? t('autoRunningTip', { id: P + 'Z', L: P }) : t('prestige', { L: P }) + pTxt + ' – ' + t('shortcut', { k: P });
      prevBtn.setAttribute('aria-label', t('prestige', { L: P }) + pTxt);
      hintBtn(prevBtn, P);
    } else hintBtn(prevBtn, null);

    const canAutoBuy = game.hasKind('autobuy:' + L);
    $('autoBuyRow').hidden = !canAutoBuy;
    if (canAutoBuy) $('autoBuy').checked = !!s.auto['buy' + L];
    const canAutoReset = game.hasKind('autoreset:' + L) && !gen;
    $('autoResetRow').hidden = !canAutoReset;
    if (canAutoReset) $('autoReset').checked = !!s.auto['reset' + L];

    updateUpgrades(L);
    renderTabs();
    document.querySelectorAll('.tab[data-layer]').forEach(tab => {
      const M = tab.dataset.layer;
      tab.classList.toggle('pulse', M !== L && s.layers[M].resets === 0 && game.canReset(M));
    });
  }

  // Reset-Hilfe (hint:X): Knopf dezent rot, solange Warten sich lohnt, grün zum besten Zeitpunkt (game.bestNow)
  function hintBtn(el, M) {
    // bei eingeschaltetem Auto-Reset keine Färbung mehr (vom Nutzer gewünscht)
    const autoOn = !!M && game.hasKind('autoreset:' + M) && game.state.auto['reset' + M];
    const on = !!M && !autoOn && game.hasKind('hint:' + M) && game.canReset(M);
    const best = on && game.bestNow(M);
    el.classList.toggle('reset-best', best);
    el.classList.toggle('reset-wait', on && !best);
    if (on) el.title += ' – ' + t(best ? 'hintBest' : 'hintWait');
  }

  // ---------- Hinweis „Neue Version“ (alter Spielstand vor 0.10.0) ----------
  if (oldSave) {
    $('versionOverlay').hidden = false;
    $('versionExport').addEventListener('click', () => {
      const text = btoa(unescape(encodeURIComponent(JSON.stringify(oldSave))));
      try { navigator.clipboard.writeText(text); } catch (e) { /* ignorieren */ }
      prompt(t('exportPrompt'), text);
    });
    $('versionOk').addEventListener('click', () => { $('versionOverlay').hidden = true; game.save(); });
  }

  // ---------- Steuerung ----------
  $('resetBtn').addEventListener('click', () => { if (game.reset(game.state.tab)) render(); });
  $('resetPrevBtn').addEventListener('click', () => {
    const P = game.LAYER_KEYS[game.LAYER_KEYS.indexOf(game.state.tab) - 1];
    if (P && game.reset(P)) render();
  });
  $('autoBuy').addEventListener('change', e => { game.state.auto['buy' + game.state.tab] = e.target.checked; });
  $('autoReset').addEventListener('change', e => { game.state.auto['reset' + game.state.tab] = e.target.checked; });

  function showSaved(ok) {
    const locale = AP.lang === 'en' ? 'en-US' : 'de-DE', now = new Date();
    const text = ok ? t('saved', { t: now.toLocaleTimeString(locale) }) : t('saveFail');
    $('saveInfo').textContent = text;
    // oben: voller Text (Desktop) und Kurzform „✓ 07:55“ (Handy, wenig Platz neben Info/Hilfe/Sprache)
    const short = ok ? '✓ ' + now.toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }) : '✗';
    $('saveInfoTop').innerHTML = '<span class="full"></span><span class="short"></span>';
    $('saveInfoTop').firstChild.textContent = text;
    $('saveInfoTop').lastChild.textContent = short;
    $('saveInfoTop').title = text;
  }

  // Das Menü blendet sich 5 s nach dem Öffnen bzw. nach der letzten Aktion darin selbst aus.
  const MENU_TIMEOUT = 5000;
  let menuTimer = 0;
  function armMenuTimer() {
    clearTimeout(menuTimer);
    if (!$('settingsMenu').hidden) menuTimer = setTimeout(() => toggleMenu(false), MENU_TIMEOUT);
  }
  function toggleMenu(open) {
    if (open) closePanels('menu');
    $('settingsMenu').hidden = !open;
    armMenuTimer();
    $('gearBtn').setAttribute('aria-expanded', open);
  }
  $('gearBtn').addEventListener('click', e => { e.stopPropagation(); toggleMenu($('settingsMenu').hidden); });
  ['click', 'pointerdown', 'keydown'].forEach(ev => $('settingsMenu').addEventListener(ev, armMenuTimer));
  // Immer nur ein Fenster offen: Zahnrad-Menü, Statistik, Info oder Hilfe
  function closePanels(except) {
    if (except !== 'menu' && !$('settingsMenu').hidden) toggleMenu(false);
    if (except !== 'stats' && !$('statsPanel').hidden) toggleStats(false);
    if (except !== 'info') toggleSide('info', false);
    if (except !== 'help') toggleSide('help', false);
  }
  document.addEventListener('click', e => {
    if ($('settings').contains(e.target) || $('topRight').contains(e.target)) return;
    if (!$('settingsMenu').contains(e.target)) toggleMenu(false);
    if (!$('statsPanel').contains(e.target)) toggleStats(false);
    ['info', 'help'].forEach(k => { if (!$(k + 'Panel').contains(e.target)) toggleSide(k, false); });
  });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') closePanels(); });

  // ---------- Info & Hilfe (Fenster oben rechts) ----------
  function toggleSide(k, open) {
    if (open) closePanels(k);
    $(k + 'Panel').hidden = !open;
    $(k + 'Btn').setAttribute('aria-expanded', open);
  }
  ['info', 'help'].forEach(k => {
    $(k + 'Btn').addEventListener('click', e => { e.stopPropagation(); toggleSide(k, $(k + 'Panel').hidden); });
    $(k + 'Close').addEventListener('click', () => toggleSide(k, false));
  });
  const esc = x => String(x).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  function renderInfo() {
    const locale = AP.lang === 'de' ? 'de-DE' : 'en-US';
    const date = d => new Date(d + 'T12:00:00').toLocaleDateString(locale, { day: 'numeric', month: 'short', year: 'numeric' });
    $('infoBody').innerHTML =
      '<p class="credits">' + esc(t('credits', { a: '\u0000' })).replace('\u0000', '<strong>' + esc(AP.AUTHOR) + '</strong>') + '</p>' +
      '<p class="sub copyright">' + esc(t('copyright', { y: AP.COPYRIGHT_YEAR, a: AP.AUTHOR })) + '</p>' +
      '<div class="version">' + esc(t('version', { v: AP.VERSION })) + '</div>' +
      '<h3>' + esc(t('changelog')) + '</h3>' +
      '<ul class="changelog">' + AP.CHANGELOG.map(c =>
        '<li><b>' + esc(c.v) + '</b> <span class="sub">' + esc(date(c.date)) + '</span><br>' + esc(c[AP.lang] || c.en) + '</li>').join('') + '</ul>';
  }
  function renderHelp() {
    const keyboard = !(MOBILE.matches || TOUCH.matches); // Tastenkürzel nur mit Tastatur zeigen
    $('helpBody').innerHTML = (AP.HELP[AP.lang] || AP.HELP.en).filter(sec => keyboard || !sec.keys).map(sec =>
      '<h3>' + esc(sec.title) + '</h3><ul>' + sec.lines.map(l => '<li>' + esc(l) + '</li>').join('') + '</ul>').join('');
  }
  MOBILE.addEventListener('change', renderHelp);

  // Tastenkürzel: Buchstabe einer freigeschalteten Stufe = Prestige-Reset dieser Stufe (A, B, C …)
  document.addEventListener('keydown', e => {
    if (e.ctrlKey || e.altKey || e.metaKey || e.repeat) return;
    if (e.target.closest && e.target.closest('input, textarea, select, [contenteditable]')) return;
    const L = e.key.length === 1 ? e.key.toUpperCase() : '';
    if (!game.LAYERS[L] || !game.isUnlocked(L)) return;
    e.preventDefault();
    if (game.reset(L)) render();
  });

  // ---------- Pause ----------
  function applyPause() {
    const p = !!game.state.paused;
    document.body.classList.toggle('is-paused', p);
    $('pausedInfo').hidden = !p;
    $('pauseOverlay').hidden = !p;
    // Handy/Touch ohne Tastatur: kein Hinweis auf die Leertaste
    $('pausedText').textContent = t(MOBILE.matches || TOUCH.matches ? 'pausedTextTouch' : 'pausedTextDesk');
    $('pauseBtn').setAttribute('aria-pressed', p);
    $('pauseBtn').title = t(p ? 'resume' : 'pause') + ' – ' + t('spaceKey');
    $('pauseBtn').setAttribute('aria-label', t(p ? 'resume' : 'pause'));
  }
  function togglePause() {
    game.state.paused = !game.state.paused;
    logEv('p', T(), game.state.paused ? 1 : 0);
    applyPause();
    game.save();
    render();
  }
  $('pauseBtn').addEventListener('click', togglePause);
  $('resumeBtn').addEventListener('click', togglePause);
  MOBILE.addEventListener('change', applyPause);
  // Leertaste = Pause. In der Capture-Phase abfangen, damit sie weder scrollt noch einen fokussierten Knopf auslöst.
  const isSpace = e => e.key === ' ' || e.code === 'Space';
  const inField = e => e.target.closest && e.target.closest('input, textarea, select, [contenteditable]');
  document.addEventListener('keydown', e => {
    if (!isSpace(e) || inField(e) || e.ctrlKey || e.altKey || e.metaKey) return;
    e.preventDefault();
    if (e.repeat) return;
    if (!$('welcomeOverlay').hidden) { closeWelcome(); return; } // Leertaste schließt erst das Willkommensfenster
    togglePause();
  }, true);
  document.addEventListener('keyup', e => { if (isSpace(e) && !inField(e)) e.preventDefault(); }, true);

  // ---------- Statistik ----------
  let statsKey = '';
  function toggleStats(open) {
    if (open) closePanels('stats');
    $('statsPanel').hidden = !open;
    $('statsBtn').setAttribute('aria-expanded', open);
    if (open) renderStats();
  }
  $('statsBtn').addEventListener('click', e => { e.stopPropagation(); toggleStats($('statsPanel').hidden); });
  $('statsClose').addEventListener('click', () => toggleStats(false));

  function fmtTime(sec) {
    if (sec === null || sec < 0 || !isFinite(sec)) return '–';
    sec = Math.floor(sec);
    const d = Math.floor(sec / 86400), h = Math.floor(sec % 86400 / 3600), m = Math.floor(sec % 3600 / 60), x = sec % 60;
    if (d) return d + ' d ' + h + ' h';
    if (h) return h + ' h ' + m + ' min';
    if (m) return m + ' min ' + x + ' s';
    return x + ' s';
  }
  function renderStats() {
    if ($('statsPanel').hidden) return;
    const s = game.state, st = s.stats;
    const rows = list => '<dl>' + list.map(([k, v]) => '<dt>' + k + '</dt><dd>' + v + '</dd>').join('') + '</dl>';
    let html = '<h3>' + t('stGeneral') + '</h3>' + rows([
      [t('stPlayTime'), fmtTime(s.time)],
      [t('stPointsTotal'), fmt(st.pointsTotal)],
      [t('stPointsMax'), fmt(st.pointsMax)],
      [t('stRate'), fmt(game.pointRate(), 1)],
      [t('stBuys'), fmt(st.buys)],
      [t('stUnlocked'), s.unlocked.join(' · ')]
    ]);
    game.LAYER_KEYS.filter(L => game.isUnlocked(L)).forEach(L => {
      const lay = s.layers[L];
      html += '<h3>' + t('stLayer', { L }) + '</h3>' + rows([
        [t('stResets'), fmt(lay.resets)],
        [t('stTotal', { L }), fmtAmt(lay.total)],
        [t('stBest'), st.bestGain[L].gt(0) ? '+' + fmt(st.bestGain[L]) + ' ' + L : '–'],
        [t('stFastest'), fmtTime(st.fastest[L])],
        [t('stFirst'), fmtTime(st.firstReset[L])],
        [t('stSince'), lay.resets ? fmtTime(game.timeSince(L)) : '–'],
        [t('stUpgrades'), game.count(L) + ' / 26']
      ]);
    });
    if (st.since > 0) html += '<div class="note">' + t('stNote', { t: fmtTime(st.since) }) + '</div>';
    if (html !== statsKey) { statsKey = html; $('statsBody').innerHTML = html; }
  }
  $('saveBtn').addEventListener('click', () => showSaved(game.save()));
  $('exportBtn').addEventListener('click', () => {
    const text = game.exportSave();
    try { navigator.clipboard.writeText(text); } catch (e) { /* ignorieren */ }
    prompt(t('exportPrompt'), text);
  });
  $('importBtn').addEventListener('click', () => {
    const text = prompt(t('importPrompt'));
    if (!text) return;
    try {
      game = AP.createGame(AP.decodeSave(text));
      hookLog(game);
      game.save();
      AP.lang = game.state.lang === 'de' ? 'de' : 'en'; // Englisch = Primärsprache
      applyLang();
      switchTab(game.state.unlocked.includes(game.state.tab) ? game.state.tab : 'A');
    } catch (e) { alert(t('invalid')); }
  });
  $('hardResetBtn').addEventListener('click', () => {
    if (!confirm(t('confirmReset'))) return;
    skipSave = true;
    AP.clearSave();
    try { localStorage.removeItem(LOG_KEY); } catch (e) { /* ignorieren */ }
    location.reload();
  });
  window.addEventListener('beforeunload', () => { if (!skipSave) game.save(); });
  // Handy: beim Wegwechseln speichern (beforeunload kommt dort oft nicht) – hält auch lastSeen aktuell
  document.addEventListener('visibilitychange', () => { if (document.hidden && !skipSave) game.save(); });
  window.addEventListener('pagehide', () => { if (!skipSave) game.save(); });

  // ---------- Testprotokoll (nur Testadressen, wie debug) ----------
  // Zeichnet Resets, Käufe, Pausen, Fensterwechsel und alle 15 s einen Zwischenstand auf, damit sich der echte
  // Spielstil auswerten lässt (Balance). Liegt getrennt vom Spielstand in localStorage, Export als JSON-Datei.
  // Offline-Fortschritt ist hier standardmäßig aus (Häkchen im Zahnrad-Menü), damit das Bild sauber bleibt.
  const TEST_HOSTS = ['localhost', '127.0.0.1', 'raw.githack.com'];
  const IS_TEST = location.protocol === 'file:' || TEST_HOSTS.includes(location.hostname);
  const LOG_KEY = 'alphabetPrestige.log.v1', TEST_KEY = 'alphabetPrestige.test.v1';
  const testCfg = (() => { try { return Object.assign({ offline: false }, JSON.parse(localStorage.getItem(TEST_KEY) || '{}')); } catch (e) { return { offline: false }; } })();
  const offlineAllowed = () => !IS_TEST || testCfg.offline;
  const newLog = () => ({
    format: 'alphabet-prestige-log', v: 1, created: new Date().toISOString(),
    legend: {
      open: '[t, Datum, s seit letztem Speichern, Breite, Touch]',
      r: '[t, Stufe, Gewinn, Bestand vorher, Quelle, a=Auto-Reset]',
      b: '[t, Upgrade, m=manuell|a=Auto-Kauf (Auto-Käufe nur beim ersten Mal)]',
      s: '[t, Wanduhr s seit Protokollstart, Punkte, Bestände A.., gekaufte Upgrades je Stufe]',
      h: '[t, 1=Fenster versteckt|0=sichtbar]', p: '[t, 1=Pause|0=weiter]',
      gap: '[t, Lücke s, angerechnet s]', away: '[t, weg s, angerechnet s]'
    },
    ev: [], seen: {}
  });
  let tlog = null;
  if (IS_TEST) {
    try { tlog = JSON.parse(localStorage.getItem(LOG_KEY) || 'null'); } catch (e) { tlog = null; }
    if (!tlog || tlog.format !== 'alphabet-prestige-log') tlog = newLog();
  }
  const T = () => Math.round(game.state.time * 10) / 10;
  const num = d => AP.D(d).toExponential(3);
  function logEv(...a) { if (tlog) tlog.ev.push(a); }
  function logSave() { if (!tlog || skipSave) return; try { localStorage.setItem(LOG_KEY, JSON.stringify(tlog)); } catch (e) { /* voll: ignorieren */ } }
  let lastSnap = -1e9, logStart = tlog ? Date.parse(tlog.created) : 0;
  function logSnap(force) {
    if (!tlog || (!force && game.state.time - lastSnap < 15)) return;
    lastSnap = game.state.time;
    const st = game.state;
    logEv('s', T(), Math.round((Date.now() - logStart) / 1000), num(st.points),
      game.LAYER_KEYS.map(L => num(st.layers[L].amt)), game.LAYER_KEYS.map(L => game.count(L)));
  }
  function hookLog(g) {
    if (!tlog) return;
    g.onEvent = (type, d) => {
      if (type === 'reset') { if (d.auto) logEv('r', T(), d.L, num(d.gain), num(d.had), num(d.src), 'a'); else logEv('r', T(), d.L, num(d.gain), num(d.had), num(d.src)); }
      else if (type === 'buy') {
        if (d.auto && tlog.seen[d.id]) return;
        tlog.seen[d.id] = 1;
        logEv('b', T(), d.id, d.auto ? 'a' : 'm');
      }
    };
  }
  hookLog(game);
  if (IS_TEST) {
    $('testCard').hidden = false;
    $('offlineChk').checked = testCfg.offline;
    $('offlineChk').addEventListener('change', () => {
      testCfg.offline = $('offlineChk').checked;
      try { localStorage.setItem(TEST_KEY, JSON.stringify(testCfg)); } catch (e) { /* ignorieren */ }
    });
    $('logExportBtn').addEventListener('click', () => {
      logSnap(true); logSave();
      const out = Object.assign({ game: AP.VERSION, exported: new Date().toISOString(), lang: AP.lang, offline: testCfg.offline }, tlog);
      delete out.seen;
      const blob = new Blob([JSON.stringify(out)], { type: 'application/json' });
      const a = document.createElement('a');
      const d = new Date(), pad = x => String(x).padStart(2, '0');
      a.href = URL.createObjectURL(blob);
      a.download = 'alphabet-prestige-log-' + d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate()) + '-' + pad(d.getHours()) + pad(d.getMinutes()) + '.json';
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 10000);
    });
    $('logClearBtn').addEventListener('click', () => {
      if (!confirm(t('confirmLogClear'))) return;
      tlog = newLog(); logStart = Date.parse(tlog.created); lastSnap = -1e9;
      hookLog(game); logSnap(true); logSave();
    });
    document.addEventListener('visibilitychange', () => { logEv('h', T(), document.hidden ? 1 : 0); if (document.hidden) logSave(); });
    window.addEventListener('pagehide', logSave);
  }
  function renderLogInfo() {
    if (!tlog || $('settingsMenu').hidden) return;
    const d = new Date(tlog.created);
    $('logInfo').textContent = t('logInfo', { n: tlog.ev.length, d: d.toLocaleDateString(AP.lang) + ' ' + d.toLocaleTimeString(AP.lang, { hour: '2-digit', minute: '2-digit' }) });
  }

  // ---------- Offline-Fortschritt ----------
  function closeWelcome() { $('welcomeOverlay').hidden = true; }
  $('welcomeOk').addEventListener('click', closeWelcome);
  document.addEventListener('keydown', e => { if (e.key === 'Escape') closeWelcome(); });
  // Verpasste Zeit nachrechnen; ab minShow Sekunden das Fenster „Willkommen zurück“ zeigen
  function applyAway(seconds, minShow) {
    if (!(seconds > 0) || game.state.paused) return;
    // max. 8 h Abwesenheit, angerechnet mit OFFLINE_RATE (50 %) als Spielzeit; im Testprotokoll abschaltbar
    const counted = offlineAllowed() ? Math.min(seconds, AP.OFFLINE_MAX) * AP.OFFLINE_RATE : 0;
    logEv('away', T(), Math.round(seconds), Math.round(counted));
    if (!counted) return;
    const gain = game.catchUp(counted);
    if (!gain || seconds < minShow) return;
    $('welcomeText').textContent = t('awayFor', { t: fmtTime(seconds), g: fmtTime(counted) });
    const items = [];
    if (gain.points.gt(0)) items.push('+' + fmt(gain.points) + ' ' + t('pointsLower'));
    game.LAYER_KEYS.forEach(L => { if (gain[L].gte(0.5)) items.push('+' + fmtAmt(gain[L]) + ' ' + L); });
    $('welcomeGains').innerHTML = '';
    (items.length ? items : [t('offlineNone')]).forEach(x => { const li = document.createElement('li'); li.textContent = x; $('welcomeGains').appendChild(li); });
    $('welcomeCap').hidden = seconds <= AP.OFFLINE_MAX;
    $('welcomeCap').textContent = t('offlineCap');
    closePanels();
    $('welcomeOverlay').hidden = false;
    render();
  }

  // ---------- Schleife ----------
  let last = performance.now();
  let saveTimer = 0;
  setInterval(() => {
    const now = performance.now();
    let dt = (now - last) / 1000;
    last = now;
    saveTimer += dt;
    // lange Lücke (> 5 min, z. B. gesperrtes Handy): wie Offline-Fortschritt nachrechnen (50 % Tempo) mit Fenster
    if (dt > 5) logEv('gap', T(), Math.round(dt), dt > 300 ? '–' : Math.round(dt));
    if (dt > 300) applyAway(dt, 300); // Hintergrund-Tab (Browser drosselt auf ~1 Schritt/min) läuft bis 5 min voll weiter
    else while (dt > 0) { const step = Math.min(dt, 0.5); game.tick(step); dt -= step; }
    if (saveTimer >= 10) { saveTimer = 0; showSaved(game.save()); logSave(); }
    logSnap();
    renderLogInfo();
    render();
    renderStats();
  }, 50);

  // ---------- Debug (Konsole) ----------
  // Nur zum Testen: lokale Datei, localhost, Vorschau-Link raw.githack.com.
  // Überall sonst (GitHub Pages, galaxy.click, itch.io …, eingebettet oder hochgeladen) gibt es kein window.debug.
  if (IS_TEST) window.debug = {
    get game() { return game; },
    unlock(L) {
      const s = game.state;
      AP.LETTERS.slice(0, AP.LETTERS.indexOf(L) + 1).split('').forEach(x => { if (game.LAYERS[x] && !s.unlocked.includes(x)) s.unlocked.push(x); });
      render();
    },
    add(L, n) { if (L === 'P') game.state.points = game.state.points.add(n); else game.state.layers[L].amt = game.state.layers[L].amt.add(n); render(); }
  };

  applyLang();
  switchTab(game.state.unlocked.includes(game.state.tab) ? game.state.tab : 'A');
  // Beim Öffnen: Zeit seit dem letzten Speichern anrechnen (Fenster ab 1 min Abwesenheit)
  logEv('open', T(), new Date().toISOString(), game.state.lastSeen ? Math.round((Date.now() - game.state.lastSeen) / 1000) : null, innerWidth, 'ontouchstart' in window ? 1 : 0);
  if (game.state.lastSeen) applyAway((Date.now() - game.state.lastSeen) / 1000, 60);
  logSnap(true);
})(globalThis.AP = globalThis.AP || {});
