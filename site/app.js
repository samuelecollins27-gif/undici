"use strict";
{
/* ---------- costanti ---------- */
const ROLES = ["P", "D", "C", "A"];
const STD_MODULES = ["3-4-3", "3-5-2", "4-3-3", "4-4-2", "4-5-1", "5-3-2", "5-4-1"];
// tutti i moduli usati nelle leghe (difensori-centrocampisti-attaccanti); attivi di default solo quelli classici
const MODULES = ["3-3-4", "3-4-3", "3-5-2", "3-6-1", "4-2-4", "4-3-3", "4-4-2", "4-5-1", "5-2-3", "5-3-2", "5-4-1", "6-2-2", "6-3-1"];
const ROLE_NAME = { P: "Portieri", D: "Difensori", C: "Centrocampisti", A: "Attaccanti" };
// valori di default Leghe Fantacalcio (classic)
const DEFAULTS = {
  bm: { gol: 3, ass: 1, amm: -0.5, esp: -1, rigSb: -3, rigPar: 3, golSub: -1, cs: 1 },
  cs: true, md: true, odds: true, cap: "leghe", home: null, mods: STD_MODULES.slice(),
  // modificatore difesa e fattore capitano della lega di sam: [da voto, punti]
  mdBands: [[6, 1], [6.25, 2], [6.5, 3], [6.75, 4], [7, 5], [7.25, 6]], mdBase: 0, mdMin: 4,
  capBands: [[5.5, -0.5], [6, 0], [6.5, 0.5], [7, 1]], capBase: -1,
  g1: 66, gStep: 6, fc: 0
};
const BM_LABELS = [["gol", "Gol segnato (anche su rigore)"], ["ass", "Assist"], ["amm", "Ammonizione"], ["esp", "Espulsione"], ["rigSb", "Rigore sbagliato"], ["rigPar", "Rigore parato"], ["golSub", "Gol subito (portiere)"], ["cs", "Porta imbattuta (portiere)"]];
// modificatore difesa standard e modificatore capitano Leghe
// valori della lega di sam (Leghe Fantacalcio)
const MD_BANDS_ = () => [[-Infinity, S.mdBase || 0], ...S.mdBands.slice().sort((a, b) => a[0] - b[0])];
const CAP_BANDS_ = () => [[-Infinity, S.capBase ?? -1], ...S.capBands.slice().sort((a, b) => a[0] - b[0])];
// medie di ruolo usate quando un giocatore ha poche presenze
const BASE = { P: { g: 0, a: 0, amm: 0.04, mv: 6.1 }, D: { g: 0.04, a: 0.05, amm: 0.2, mv: 6.0 }, C: { g: 0.09, a: 0.1, amm: 0.2, mv: 6.0 }, A: { g: 0.25, a: 0.1, amm: 0.1, mv: 6.0 } };
const STATUS = { tit: [0.92, "Titolare"], dub: [0.55, "Ballottaggio"], pan: [0.2, "Panchina"], out: [0, "Fuori"] };
/* foto del giocatore da FotMob; se manca o non si carica resta lo spazio vuoto */
const face = (p, cls = "face") => p && p.fmid ? `<img class="${cls}" src="https://images.fotmob.com/image_resources/playerimages/${encodeURIComponent(p.fmid)}.png" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer" onerror="this.remove()">` : "";
const COLORS = {
  Atalanta: ["#1e71b8", "#000"], Bologna: ["#1a2f48", "#a21c26"], Cagliari: ["#002350", "#a50044"], Como: ["#1c3e72", "#fff"], Cremonese: ["#a1001c", "#9aa0a6"],
  Empoli: ["#00579c", "#fff"], Fiorentina: ["#482e92", "#fff"], Frosinone: ["#1a4fa0", "#fbe500"], Genoa: ["#ad0000", "#002550"], Inter: ["#0068a8", "#000"],
  Juventus: ["#111", "#fff"], Lazio: ["#87d8f7", "#0d1b33"], Lecce: ["#d71920", "#ffd700"], Milan: ["#c8102e", "#000"], Monza: ["#e4002b", "#fff"],
  Napoli: ["#12a0d7", "#fff"], Parma: ["#1b4594", "#ffd200"], Pisa: ["#003e7e", "#111"], Roma: ["#8e1f2f", "#f0bc42"], Sassuolo: ["#00a752", "#111"],
  Torino: ["#881f19", "#fff"], Udinese: ["#111", "#fff"], Venezia: ["#111", "#ff6a13"], Verona: ["#1a3b7a", "#ffd700"], Palermo: ["#e5a1b9", "#111"], Sampdoria: ["#1b5497", "#fff"]
};
const SAMPLE = ["Svilar|Roma", "Maignan|Milan", "Okoye|Udinese", "Bremer|Juventus", "Dimarco|Inter", "Di Lorenzo|Napoli", "Ndicka|Roma", "Tavares N.|Lazio", "Zappacosta|Atalanta", "Solet|Udinese", "Tomori|Milan", "McTominay|Napoli", "Barella|Inter", "Frattesi|Lazio", "Paz|Como", "Koopmeiners|Juventus", "Pulisic|Milan", "Pessina|Monza", "Ekkelenkamp|Udinese", "Malen|Roma", "Martinez L.|Inter", "Krstovic|Atalanta", "Thuram|Inter", "Zaccagni|Lazio", "Varela|Monza"];

/* ---------- utilità ---------- */
const $ = s => document.querySelector(s);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const nf = (d) => new Intl.NumberFormat("it-IT", { minimumFractionDigits: d, maximumFractionDigits: d });
const f1 = n => nf(1).format(n), f2 = n => nf(2).format(n);
const sgn = n => (n > 0 ? "+" : "") + f2(n);
const pct = n => Math.round(n * 100) + "%";
// percentuali che sommano sempre a 100 (metodo del resto maggiore)
const pct3 = a => { const r = a.map(x => x * 100), f = r.map(Math.floor); let left = 100 - f.reduce((s, x) => s + x, 0); r.map((x, i) => [x - f[i], i]).sort((x, y) => y[0] - x[0]).forEach(([, i]) => { if (left > 0) { f[i]++; left--; } }); return f.map(x => x + "%"); };
const norm = s => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim();
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const short = t => (t || "").slice(0, 3).toUpperCase();
// "al 90%", ma "all'80%", "all'11%", "all'8%"
const alP = v => { const n = Math.round((v || 0) * 100); return (/^8/.test(String(n)) || n === 11 || n === 1 ? "all'" : "al ") + n + "%"; };
// articolo davanti al nome della squadra: "contro il Como", "contro la Roma", "contro l'Inter"
const ART_F = new Set(["Roma", "Lazio", "Juventus", "Fiorentina", "Cremonese", "Salernitana", "Sampdoria", "Reggiana", "Spal", "Ternana"]);
const art = t => /^[AEIOUaeiou]/.test(t || "") ? "l'" + t : (ART_F.has(t) ? "la " : (/^(Sp|St|Sc|Z|Ps|Gn)/.test(t || "") ? "lo " : "il ")) + t;
const vsTxt = m => m ? `${m.home ? "in casa contro" : "in trasferta contro"} ${art(m.opp)}` : "non gioca";
const store = {
  get(k, d) { try { const v = JSON.parse(localStorage.getItem(k)); return v ?? d; } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } }
};
const pois = (l, k) => { let p = Math.exp(-l); for (let i = 1; i <= k; i++) p *= l / i; return p; };
// CDF normale (Abramowitz-Stegun)
const ncdf = x => { const t = 1 / (1 + 0.2316419 * Math.abs(x)); const d = 0.3989423 * Math.exp(-x * x / 2); const p = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274)))); return x > 0 ? 1 - p : p; };
// valore atteso di una funzione a fasce con voto ~ N(mu, sd)
const bandEV = (mu, sd, bands) => { let ev = 0; for (let i = 0; i < bands.length; i++) { const lo = bands[i][0], hi = i + 1 < bands.length ? bands[i + 1][0] : Infinity; const p = (hi === Infinity ? 1 : ncdf((hi - mu) / sd)) - (lo === -Infinity ? 0 : ncdf((lo - mu) / sd)); ev += p * bands[i][1]; } return ev; };

/* ---------- stato ---------- */
let DATA = null, PL = [], BYID = new Map(), CTX = {};
let S = Object.assign(structuredClone(DEFAULTS), store.get("ff-settings", {}));
S.bm = Object.assign({}, DEFAULTS.bm, S.bm || {});
// impostazioni del modello definitive (sam 17/12): quote e vantaggio casa sempre ai valori di default
S.odds = true; S.home = null;
// versione e parametri del modello (scritto come JSON: gli script lo leggono da qui per salvarlo nei blocchi di giornata).
// Cambiarli vale solo per le giornate non ancora iniziate: quelle bloccate usano i parametri salvati in data/lock/<giornata>.json.
// v1.2 (21/12): subMix = quota di chi non parte titolare che entra comunque e prende voto (dallo Storico della 16ª, ridotta),
// absFix = infortunati e squalificati mai preferiti a chi può giocare. Le giornate già bloccate (16 = v1.0, 17 = v1.1) non cambiano.
// v1.3 (22/12, sam: "anche chi è dato al 55-60% ma può rendere tanto deve pesare", caso Frattesi alla 16ª):
// realSubs = l'undici si sceglie contando i cambi veri dalla panchina, per tutti allo stesso modo (vedi chooseReal); subBoost = gol e assist al minuto
// di chi entra a partita in corso (alla 16ª i 61 subentrati con voto hanno fatto +0,42 rispetto al previsto; correzione volutamente piccola, è una giornata sola).
const MODEL_PARAMS = {"version": "v1.3", "resW": 0.4, "dynamicSub": true, "subMix": 0.25, "absFix": true, "realSubs": true, "subBoost": 1.3};
// una giornata bloccata usa solo i suoi parametri: le opzioni nate dopo restano spente (senza, la v1.0 prendeva subMix della v1.2)
const MP_OFF = { resW: 0.6, dynamicSub: false, subMix: 0, absFix: false, realSubs: false, subBoost: 1 };
const MP = () => DATA && DATA.modelParams ? Object.assign({}, MP_OFF, DATA.modelParams) : MODEL_PARAMS;
let ROSA = store.get("ff-rosa", null); // [{id,name,team,st?,role?}]
let OPP = store.get("ff-rosa-opp", []);
let SEL = null;

/* ---------- modello squadre ---------- */
function buildContext() {
  const T = DATA.teams, names = Object.keys(T);
  let gf = 0, gp = 0, hg = 0, hn = 0, ag = 0, an = 0;
  for (const t of names) { gf += T[t].gf; gp += T[t].gp; hg += T[t].hgf || 0; hn += T[t].hgp || 0; ag += T[t].agf || 0; an += T[t].agp || 0; }
  const avg = gp ? gf / gp : 1.35;
  // fattore campo della Serie A calcolato dai gol di quest'anno: quanto segna in più chi gioca in casa
  const hAvg = hn ? hg / hn : avg * 1.1, aAvg = an ? ag / an : avg * 0.9;
  const autoH = clamp(Math.sqrt(hAvg / aAvg), 1, 1.3);
  const H = S.home || autoH;
  const rate = (t, k) => {
    const x = T[t]; if (!x || !x.gp) return 1;
    const season = x[k] / x.gp;
    const l5 = x.l5gp ? x["l5" + k] / x.l5gp : season;
    return (0.7 * season + 0.3 * l5) / avg;
  };
  // rendimento in casa o fuori della singola squadra, rispetto alla media di casa o fuori del campionato (pesa il 30%)
  const venue = (t, k, home) => {
    const x = T[t], n = x && (home ? x.hgp : x.agp); if (!n) return rate(t, k);
    const v = (home ? x["h" + k] : x["a" + k]) / n;
    const ref = (k === "gf") === home ? hAvg : aAvg; // gol fatti in casa ~ media casa; gol subiti in casa ~ media trasferta
    const w = 0.3 * Math.min(1, n / 7);
    return (1 - w) * rate(t, k) + w * (v / ref);
  };
  // forze avvicinate un po' alla media: con 15 partite gli estremi sono in parte fortuna
  // (senza, Inter-Lecce dava 3,3 gol attesi all'Inter, più di quanto dicono di solito i bookmaker)
  const vs = (t, k, home) => Math.pow(venue(t, k, home), 0.82);
  const games = {};
  for (const f of DATA.fixtures) {
    if (f.round !== DATA.round) continue;
    let lh = clamp(avg * vs(f.home, "gf", true) * vs(f.away, "ga", false) * H, 0.2, 4.5);
    let la = clamp(avg * vs(f.away, "gf", false) * vs(f.home, "ga", true) / H, 0.2, 4.5);
    const mlh = lh, mla = la;
    // quote dei bookmaker: pesano per il 60% (di solito sono più precise del solo modello statistico)
    const o = S.odds !== false && f.odds;
    if (o) { lh = 0.4 * lh + 0.6 * o.lh; la = 0.4 * la + 0.6 * o.la; }
    let w = 0, d = 0, l = 0;
    for (let i = 0; i < 10; i++) for (let j = 0; j < 10; j++) { const p = pois(lh, i) * pois(la, j); if (i > j) w += p; else if (i === j) d += p; else l += p; }
    if (o) { w = 0.4 * w + 0.6 * o.h; d = 0.4 * d + 0.6 * o.d; l = 0.4 * l + 0.6 * o.a; }
    const g = { f, lh, la, w, d, l, mlh, mla, odds: o || null };
    games[f.home] = { g, home: true, opp: f.away, xf: lh, xa: la, w, d, l, date: f.date };
    games[f.away] = { g, home: false, opp: f.home, xf: la, xa: lh, w: l, d, l: w, date: f.date };
  }
  // rigori a partita per squadra in Serie A (dai rigori calciati in stagione)
  const pens = (DATA.players || []).reduce((a, p) => a + (p.rigT || 0), 0);
  const pen = gp ? clamp(pens / gp, 0.05, 0.25) : 0.12;
  CTX = { avg, rate, games, autoH, H, pen };
}

/* ---------- modello giocatore ---------- */
function playProb(p) {
  if (p.st && STATUS[p.st]) return STATUS[p.st][0];
  // infortunato o squalificato secondo le ultime notizie: fuori, a meno che la formazione ufficiale lo metta in distinta
  // (21/12: prima contava solo titP, e una fonte o uno stato vecchio potevano rimetterlo nell'undici consigliato)
  const uff = p.titSrc && p.titSrc.uff;
  if (p.abs && uff !== "tit" && uff !== "pan") return 0;
  if (p.titP != null) return clamp(p.titP, 0, 0.97);
  if (p.lineup && STATUS[p.lineup]) return STATUS[p.lineup][0];
  const t = DATA.teams[p.team];
  if (p.pv != null && t && t.gp) return clamp((p.pv / t.gp) * 0.95, 0.05, 0.85);
  return 0.5;
}

// partita di coppa europea entro 3 giorni e mezzo da quella di campionato
function cupNear(team, date) {
  const d = Date.parse(date); if (!d || !DATA.cups) return null;
  return DATA.cups.find(c => c.team === team && Math.abs(Date.parse(c.date) - d) < 3.5 * 864e5) || null;
}
// minuti medi a partita (FotMob) sulle presenze
const avgMin = p => p.xgMin && p.pv ? clamp(p.xgMin / p.pv, 10, 93) : null;

// valore del giocatore in una partita, se gioca. subIn = entra a partita in corso (circa mezz'ora)
function evalCore(p, m, subIn) {
  const b = BASE[p.role] || BASE.C, bm = S.bm;
  const am = avgMin(p), minF = am ? clamp(am / 90, 0.3, 1) : 0.85;
  const pv = p.pv || 0, K = 4;
  const teamRate = (DATA.teams[p.team]?.gf || 0) / (DATA.teams[p.team]?.gp || 1) || CTX.avg;
  // quanto è più facile/difficile del solito: la media gol della squadra viene avvicinata a quella del campionato,
  // altrimenti chi gioca in un attacco prolifico viene penalizzato troppo in ogni partita appena più dura
  const mult = clamp(m.xf / (0.6 * teamRate + 0.4 * CTX.avg), 0.5, 1.8);
  // gol e assist ogni 90 minuti giocati, avvicinati alla media del ruolo quando i minuti sono pochi
  // (chi segna 2 gol in 70 minuti non diventa un bomber): è come partire da 900 minuti "da giocatore medio"
  const n90 = p.xgMin ? p.xgMin / 90 : pv * minF;
  // peso della media di ruolo: pieno (900 minuti) per chi ha giocato poco, si riduce per chi ha già tanti minuti
  // (con 1000 minuti i suoi numeri dicono già molto: McTominay non va trattato come un centrocampista qualunque)
  const M0 = 10 * clamp(1 - n90 / 20, 0.3, 1);
  const shrink = (x, base) => (x + base * M0) / (n90 + M0);
  const g0 = b.g / 0.8, a0 = b.a / 0.8;
  // i rigori si contano a parte: chi li tira ne avrà altri, chi ne ha segnato uno non è per questo un bomber
  const penT = p.rigT || 0, penS = p.rigS || 0;
  let g90 = shrink(Math.max(0, (p.gf || 0) - penS), g0), a90 = shrink(p.ass || 0, a0);
  if (p.xg != null && p.xgMin) g90 = 0.4 * g90 + 0.6 * shrink(Math.max(0, p.xg - 0.76 * penT), g0);
  if (p.xa != null && p.xaMin) a90 = 0.5 * a90 + 0.5 * (p.xa + a0 * M0) / (p.xaMin / 90 + M0);
  else if (p.kp != null && p.kpMin) a90 = 0.6 * a90 + 0.4 * (p.kp * 0.12 + a0 * M0) / (p.kpMin / 90 + M0);
  // minuti attesi in questa partita: i suoi minuti medi, almeno 72 se le probabili lo danno titolare
  // se entra dalla panchina gioca circa mezz'ora
  const eMin = subIn ? 0.33 : Math.max(minF, (p.titP ?? 0) >= 0.6 || p.lineup === "tit" ? 0.8 : 0);
  // rigorista: più rigori ha già tirato, più siamo sicuri che tocchi a lui (con un solo rigore conta un terzo)
  const penSure = p.rigorista ? Math.min(1, penT / 3) : 0;
  const penG = penSure * (CTX.pen || 0.12) * 0.78 * Math.min(1, eMin / 0.9);
  const sb = subIn ? MP().subBoost : 1; // v1.3: chi entra rende un po' di più al minuto
  const gpm = g90 * eMin * sb + penG, apm = a90 * eMin * sb;
  const xG = gpm * mult, xA = apm * mult;
  const cs = Math.exp(-m.xa);
  const res = MP().resW * (m.w - m.l); // peso della partita (0.6 dal 15/12, ridotto a 0.4 il 18/12 su richiesta di sam: gonfiava i favoriti)
  // media voto: conta quante partite "intere" ha giocato, non solo le presenze (gli spezzoni pesano meno)
  const wv = Math.min(pv, n90 + 1);
  let mv = p.mv ? (p.mv * wv + b.mv * 4) / (wv + 4) : b.mv;
  // forma: voti delle ultime giornate rispetto alla media stagionale
  const formAdj = p.mv && p.form != null && p.formN >= 2 ? clamp(0.4 * (p.form - p.mv) * Math.min(1, p.formN / 5), -0.35, 0.35) : 0;
  // casa/fuori: pesa poco, i voti sono pochi
  const hv = m.home ? p.mvH : p.mvA, hn = m.home ? p.nH : p.nA;
  const haAdj = p.mv && hv != null && hn >= 3 ? clamp(0.25 * (hv - p.mv) * Math.min(1, hn / 7), -0.2, 0.2) : 0;
  mv += formAdj + haAdj;
  let pure = mv + res;
  if (p.role === "P") pure += 0.3 * (cs - 0.3);
  if (p.role === "D") pure += 0.25 * (cs - 0.3);
  // chi dovrebbe segnare più del solito prende anche un voto più alto
  pure += 0.8 * (xG - gpm) + 0.3 * (xA - apm);
  // chi entra a partita in corso prende voti più vicini al 6 (meno tempo per incidere, nel bene e nel male)
  if (subIn) pure = 6 + 0.5 * (pure - 6);
  const parts = [["Voto", pure]];
  parts.push(["Gol", xG * bm.gol], ["Assist", xA * bm.ass]);
  const KC = 10; // cartellini: con poche presenze due gialli pesavano troppo
  const amm = ((p.amm || 0) + b.amm * KC) / (pv + KC), espR = ((p.esp || 0) + 0.01 * KC) / (pv + KC);
  const sm = !!MP().subMix; // dalla v1.2 chi entra a partita in corso rischia meno cartellini e rigori
  parts.push(["Cartellini", (amm * bm.amm + espR * bm.esp) * (subIn && sm ? 0.5 : 1)]);
  if (p.rigT) { const miss = ((p.rigT - (p.rigS || 0)) + 0) / (pv + K); if (miss > 0) parts.push(["Rigori sbagliati", miss * bm.rigSb * (sm ? Math.min(1, eMin / 0.9) : 1)]); }
  if (p.role === "P") {
    parts.push(["Gol subiti", m.xa * bm.golSub]);
    if (S.cs) parts.push(["Porta imbattuta", cs * bm.cs]);
    // rigori parati: rari e molto casuali, quindi forte spinta verso la media (circa 0,2 rigori a partita, parato uno su cinque)
    const RPK = 40, rp = ((p.rp || 0) + 0.04 * RPK) / (pv + RPK);
    parts.push(["Rigori parati", rp * bm.rigPar]);
  }
  const bonus = parts.slice(1).reduce((s, x) => s + x[1], 0);
  return { fv: pure + bonus, pure, bonus, parts, xG, xA, cs, mult, teamRate, am, formAdj, haAdj, penG: penG * mult, eMin, n90 };
}

function evaluate(p) {
  const m = CTX.games[p.team], mp = MP();
  let pp = playProb(p);
  if (!m) return { pts: 0, fv: 0, pure: 0, bonus: 0, pp, m: null, parts: [], note: "Non gioca in questa giornata" };
  // coppe: rischio turnover, solo se la probabilità non l'hai fissata tu
  const cup = cupNear(p.team, m.date);
  if (cup && !p.st && p.role !== "P") pp *= 0.94;
  const uff = p.titSrc && p.titSrc.uff;
  // in panchina nella formazione ufficiale: la sua probabilità è già quella di entrare
  const subIn = uff === "pan";
  const A = evalCore(p, m, subIn);
  // fantavoto se entra dalla panchina (mezz'ora circa): sempre calcolato, serve anche alla scheda
  const B = p.role === "P" ? null : subIn ? A : evalCore(p, m, true);
  // v1.2 (21/12, dallo Storico della 16ª): chi non parte titolare entra spesso a partita in corso e prende voto.
  // Con le probabili il 30-50% ha preso voto nel 56% dei casi (non nel 35%), i titolari al 90% nel 98%.
  // pp resta la probabilità di partire titolare; pSub = probabilità di entrare dalla panchina (q, ridotto rispetto ai dati: una sola giornata).
  let pSub = 0;
  if (mp.subMix && B && !uff && !p.st && !p.abs && pp >= 0.2) pSub = mp.subMix * clamp((pp - 0.2) / 0.1, 0, 1) * (1 - pp);
  const pv = pp + pSub; // probabilità di prendere voto
  const fv = pv > 0 && pSub > 0 ? (pp * A.fv + pSub * B.fv) / pv : A.fv;
  // se non gioca entra un panchinaro dello stesso ruolo (o l'altro portiere): chi è forte ma in ballottaggio
  // non perde tutto il suo valore. Valore tipico del cambio, un po' sotto un titolare scarso del ruolo.
  const SUB = { P: 4.5, D: 5.0, C: 5.1, A: 5.2 }[p.role] ?? 5;
  // se non gioca dipendi dalla panchina (che può non giocare a sua volta, e per il portiere è spesso il suo vice):
  // un piccolo sconto evita di schierare chi gioca al 10% davanti al titolare quando i numeri sono quasi pari
  const DEP = 0.3;
  let pts = pp * A.fv + pSub * (B ? B.fv : 0) + (SUB - DEP) * (1 - pv);
  // v1.2: chi è sicuramente fuori (infortunato, squalificato, non convocato) non deve mai battere chi può giocare
  if (mp.absFix && pv <= 0) pts -= 0.5;
  return { ...A, pts, sub: SUB, fv, fvStart: A.fv, fvSub: B ? B.fv : null, bonusSub: B ? B.bonus : null, pStart: pp, pSub, pp: pv, m, cup };
}

// difficoltà della partita: per portieri e difensori conta quanti gol si rischia di subire,
// per centrocampisti e attaccanti la probabilità di vittoria e quanti gol si dovrebbero segnare
// Giudizio partita: mette insieme tutti i dati di entrambe le squadre
//  - esito previsto (vittoria/sconfitta), che usa attacco e difesa di tutte e due, stagione e ultime 5, casa/trasferta
//  - gol che la squadra dovrebbe fare (per chi attacca) e subire (per chi difende), rispetto alla media del campionato
//  - classifica (punti a partita) e forma (punti nelle ultime 5)
function teamInfo(t) {
  const x = DATA.teams[t] || {}, gp = x.gp || 1;
  const order = Object.keys(DATA.teams).sort((a, b) => (DATA.teams[b].pts - DATA.teams[a].pts) || ((DATA.teams[b].gf - DATA.teams[b].ga) - (DATA.teams[a].gf - DATA.teams[a].ga)));
  const f5 = String(x.form || "").slice(-5);
  const fp = [...f5].reduce((s, c) => s + (c === "V" ? 3 : c === "N" ? 1 : 0), 0);
  return { pos: order.indexOf(t) + 1, ppg: (x.pts || 0) / gp, gf: (x.gf || 0) / gp, ga: (x.ga || 0) / gp, f5, fp, n5: f5.length || 1 };
}
function difficulty(p, e) {
  const m = e.m; if (!m) return null;
  const A = teamInfo(p.team), B = teamInfo(m.opp), avg = CTX.avg;
  const res = m.w - m.l;                                         // -1..1
  const table = clamp((A.ppg - B.ppg) / 1.5, -1, 1);
  const form = clamp((A.fp / A.n5 - B.fp / B.n5) / 2, -1, 1);
  const att = clamp((m.xf - avg) / avg, -1, 1), def = clamp((avg - m.xa) / avg, -1, 1);
  const isDef = p.role === "P" || p.role === "D";
  const role = isDef ? def : p.role === "C" ? 0.5 * att + 0.5 * def : att;
  // per portieri e difensori conta soprattutto quanti gol si rischia di prendere
  const score = isDef ? 0.25 * res + 0.15 * table + 0.1 * form + 0.5 * role : 0.35 * res + 0.2 * table + 0.15 * form + 0.3 * role;
  let lvl = score >= 0.2 ? "e" : score <= -0.2 ? "h" : "m";
  // "facile" solo se i gol attesi sono davvero favorevoli
  if (lvl === "e" && (isDef ? m.xa > avg * 0.72 : p.role === "A" ? m.xf < avg * 1.1 : m.xf < avg * 1.05 && m.xa > avg * 0.8)) lvl = "m";
  if (lvl === "m" && (isDef ? m.xa >= avg * 1.4 : p.role === "A" && m.xf <= avg * 0.6)) lvl = "h";
  const focus = isDef ? `dovrebbe subire ${f1(m.xa)} gol (porta inviolata ${pct(Math.exp(-m.xa))})` : `dovrebbe segnare ${f1(m.xf)} gol e subirne ${f1(m.xa)}`;
  const text = `${esc(p.team)} ${focus}`;
  const row = (t, I) => `${esc(t)} ${I.pos}ª, ${f1(I.gf)} gol fatti e ${f1(I.ga)} subiti a partita, ${I.fp} punti nelle ultime ${I.n5}`;
  const detail = [row(p.team, A), row(m.opp, B), `${esc(p.team)} vince nel ${pct(m.w)} dei casi, pareggia nel ${pct(m.d)}, perde nel ${pct(m.l)}. ${esc(p.team)} ${focus}.`];
  return { lvl, text, detail, score };
}
const LVL = { e: "Partita facile", m: "Partita media", h: "Partita difficile" };
function diff(p, e) {
  const d = difficulty(p, e); if (!d) return "";
  return `<span class="chip ${d.lvl}">${LVL[d.lvl]}</span>${d.text}`;
}

/* ---------- ottimizzazione ---------- */
function mdEV(xi) {
  const gk = xi.find(x => x.p.role === "P"); const ds = xi.filter(x => x.p.role === "D");
  if (!gk || ds.length < (S.mdMin || 4)) return 0;
  const top = ds.map(x => x.e.pure).sort((a, b) => b - a).slice(0, 3);
  const mu = (gk.e.pure + top.reduce((s, x) => s + x, 0)) / 4;
  const prob = [gk, ...ds.slice(0, 4)].reduce((s, x) => s * x.e.pp, 1);
  return bandEV(mu, 0.38, MD_BANDS_()) * clamp(prob * 1.3, 0, 1);
}
function capEV(x) {
  if (S.cap === "leghe") return bandEV(x.e.pure, { P: 0.75, D: 0.6, C: 0.7, A: 0.85 }[x.p.role] || 0.7, CAP_BANDS_()) * x.e.pp;
  if (S.cap === "doppio") return Math.max(0, x.e.bonus) * x.e.pp;
  return 0;
}
function optimize(list) {
  const by = {}; for (const r of ROLES) by[r] = list.filter(x => x.p.role === r).sort((a, b) => b.e.pts - a.e.pts);
  let best = null;
  for (const mo of MODULES.filter(m => S.mods.includes(m))) {
    const [d, c, a] = mo.split("-").map(Number), need = { P: 1, D: d, C: c, A: a };
    if (ROLES.some(r => by[r].length < need[r])) continue;
    const xi = ROLES.flatMap(r => by[r].slice(0, need[r]));
    const base = xi.reduce((s, x) => s + x.e.pts, 0);
    const md = S.md ? mdEV(xi) : 0;
    const caps = S.cap === "no" ? [] : xi.map(x => ({ x, v: capEV(x) })).sort((a, b) => b.v - a.v);
    const cap = caps[0] || null, vice = caps[1] || null;
    const tot = base + md + (cap ? cap.v : 0);
    if (!best || tot > best.tot) best = { mo, xi, base, md, cap, vice, tot, need, by };
  }
  if (best) finish(best, list);
  return best;
}

// valori tipici del ruolo tra i titolari probabili della giornata: servono a dire cosa alza o abbassa il fantavoto
function roleRef(r) {
  if (!CTX.ref) CTX.ref = {};
  if (CTX.ref[r]) return CTX.ref[r];
  const rows = PL.filter(p => p.role === r && CTX.games[p.team] && !p.abs && playProb(p) >= 0.5).map(p => { const e = evaluate(p); return { fm: p.fm || 0, bo: e.xG + e.xA, cs: e.cs || 0, d: (difficulty(p, e) || {}).score || 0 }; });
  const med = k => { const v = rows.map(x => x[k]).sort((a, b) => a - b); return v.length ? v[Math.floor(v.length / 2)] : 0; };
  return CTX.ref[r] = { fm: med("fm"), bo: med("bo"), cs: med("cs"), d: med("d") };
}
// Dal 22/12 (sam) niente indice né "Valuta": decide l'algoritmo, chi è nell'undici si schiera e gli altri sono in panchina.
function finish(best, list) {
  for (const x of list) x.close = null;
  // scelta per poco (si dice solo nella scheda): l'ultimo dentro e il primo fuori dello stesso ruolo quasi alla pari (meno di 0,2 punti attesi)
  for (const r of ROLES) {
    const k = best.need[r], inn = best.by[r][k - 1], out = best.by[r][k];
    if (inn && out && !out.p.abs && out.e.pp > 0.3 && inn.e.pts - out.e.pts < 0.2) { inn.close = out; out.close = inn; }
  }
  if (best.md !== undefined) {
    const gk = best.xi.find(x => x.p.role === "P"), ds = best.xi.filter(x => x.p.role === "D");
    if (gk && ds.length >= (S.mdMin || 4)) { const top = ds.map(x => x.e.pure).sort((a, b) => b - a).slice(0, 3); const mu = (gk.e.pure + top.reduce((s, v) => s + v, 0)) / 4; best.mdP = 1 - ncdf((6 - mu) / 0.38); }
  }
}
// dal 22/12 (sam) si mostra solo la probabilità di giocare: il fantavoto previsto resta dentro l'algoritmo e nello Storico
const srcTxt = t => { const K = { tit: "titolare", pan: "panchina", no: "non c'è" }; if (t.uff) return `Formazione ufficiale: ${t.uff === "tit" ? "titolare" : t.uff === "pan" ? "in panchina" : "non convocato"}`; return [t.fc != null ? `Fantacalcio ${pct(t.fc)}` : "", t.gz ? `Gazzetta ${K[t.gz]}` : "", t.sk ? `Sky ${K[t.sk]}` : ""].filter(Boolean).join(" · "); };
const ppTxt = x => x && x.e && x.e.m && !x.p.abs ? pct(x.e.pp) : "–";


/* ---------- rosa ---------- */
function resolve(entry) {
  if (BYID.has(entry.id)) return BYID.get(entry.id);
  const n = norm(entry.name), t = entry.team;
  // nome identico nella sua squadra; se non c'è più, nome identico altrove (ha cambiato squadra in Serie A), solo se è uno solo
  const same = PL.filter(p => norm(p.name) === n && (!entry.role || p.role === entry.role));
  const here = same.find(p => p.team === t); if (here) return here;
  if (t && same.length === 1) return same[0];
  const cands = PL.filter(p => (!t || p.team === t) && (norm(p.name) === n || norm(p.name).startsWith(n.split(" ")[0] + " ") || n.startsWith(norm(p.name).split(" ")[0])));
  return cands.length ? cands[0] : null;
}
function rosaPlayers(arr = ROSA) {
  const out = [];
  for (const r of arr) {
    const base = resolve(r);
    const p = base ? Object.assign({}, base) : { id: r.id, name: r.name, team: r.team, role: r.role || "C", missing: true };
    // stato scelto a mano: se nel frattempo è arrivata la notizia dell'infortunio o della squalifica vale la notizia,
    // a meno che lo stato sia stato scelto dopo l'ultimo aggiornamento dei dati
    if (r.st && !(p.abs && !(r.stAt > Date.parse(DATA.updated || 0)))) p.st = r.st;
    else if (r.st) p.stOld = r.st;
    if (r.role) p.role = r.role;
    p.key = r.id;
    out.push(p);
  }
  return out;
}
function saveRosa() { if (MODE !== "top") store.set("ff-rosa", ROSA); }
function addPlayer(p) {
  if (MODE === "top") { setMode("custom"); setTimeout(renderLeague); }
  if (ROSA.some(r => r.id === p.id)) return false;
  ROSA.push({ id: p.id, name: p.name, team: p.team }); saveRosa(); return true;
}
function findByText(txt) {
  const [a, b] = txt.split(",").map(s => s.trim());
  const n = norm(a), t = b ? norm(b) : null;
  const pool = PL.filter(p => !t || norm(p.team).startsWith(t));
  const words = n.split(" ");
  // "Lautaro Martinez" o "Nuno Tavares" -> "Martinez L." / "Tavares N."
  const byInitial = pool.find(p => { const [sur, ini] = norm(p.name).split(" "); return ini && ini.length <= 2 && words.includes(sur) && words.some(w => w !== sur && w.startsWith(ini)); });
  return pool.find(p => norm(p.name) === n) || pool.find(p => norm(p.name).startsWith(n)) || byInitial || pool.find(p => norm(p.name).split(" ").includes(n)) || pool.find(p => words.includes(norm(p.name).split(" ")[0])) || null;
}

const ABS = { inf: "Infortunato", squ: "Squalificato" };
const absIcon = p => p.abs === "inf"
  ? `<span class="ab inf" title="Infortunato" role="img" aria-label="Infortunato"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M6 2h4v4h4v4h-4v4H6v-4H2V6h4z"/></svg></span>`
  : p.abs === "squ" ? `<span class="ab squ" title="Squalificato" role="img" aria-label="Squalificato"></span>`
  : p.diff ? `<span class="ab dif" title="Diffidato: con un'ammonizione salta la prossima" role="img" aria-label="Diffidato"></span>` : "";

/* ---------- file della lega (Excel "rose" scaricato dal sito di Leghe Fantacalcio) ---------- */
async function unzip(buf, want) {
  const dv = new DataView(buf), u8 = new Uint8Array(buf), out = {};
  let e = u8.length - 22; while (e >= 0 && dv.getUint32(e, true) !== 0x06054b50) e--;
  if (e < 0) throw new Error("non è un file Excel valido");
  let o = dv.getUint32(e + 16, true); const n = dv.getUint16(e + 10, true);
  for (let i = 0; i < n; i++) {
    const meth = dv.getUint16(o + 10, true), cs = dv.getUint32(o + 20, true), nl = dv.getUint16(o + 28, true), el = dv.getUint16(o + 30, true), cl = dv.getUint16(o + 32, true), lo = dv.getUint32(o + 42, true);
    const name = new TextDecoder().decode(u8.subarray(o + 46, o + 46 + nl));
    if (want.test(name)) {
      const start = lo + 30 + dv.getUint16(lo + 26, true) + dv.getUint16(lo + 28, true), data = u8.slice(start, start + cs);
      out[name] = meth === 0 ? new TextDecoder().decode(data) : await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream("deflate-raw"))).text();
    }
    o += 46 + nl + el + cl;
  }
  return out;
}
async function readXlsx(file) {
  const f = await unzip(await file.arrayBuffer(), /^xl\/(sharedStrings\.xml|worksheets\/sheet1\.xml)$/);
  const xml = t => new DOMParser().parseFromString(t || "<x/>", "application/xml");
  const ss = [...xml(f["xl/sharedStrings.xml"]).getElementsByTagName("si")].map(si => [...si.getElementsByTagName("t")].map(t => t.textContent).join(""));
  const rows = [];
  for (const row of xml(f["xl/worksheets/sheet1.xml"]).getElementsByTagName("row")) {
    const r = [];
    for (const c of row.getElementsByTagName("c")) {
      const ref = c.getAttribute("r") || "", col = [...ref.replace(/\d+/g, "")].reduce((a, ch) => a * 26 + ch.charCodeAt(0) - 64, 0) - 1;
      const t = c.getAttribute("t"), v = c.getElementsByTagName("v")[0];
      r[col] = t === "s" ? ss[+v?.textContent] : t === "inlineStr" ? [...c.getElementsByTagName("t")].map(x => x.textContent).join("") : v ? v.textContent : "";
    }
    rows.push(r);
  }
  return rows;
}
const num = v => { const n = parseFloat(String(v ?? "").replace(",", ".")); return Number.isFinite(n) ? n : null; };
function parseLeague(rows) {
  const h = rows.findIndex(r => r && r.some((v, j) => /^costo$/i.test(String(r[j + 1] || "").trim()) && String(v || "").trim()));
  if (h < 0) return null;
  const teams = {};
  rows[h].forEach((v, j) => {
    if (!/^costo$/i.test(String(rows[h][j + 1] || "").trim()) || !String(v || "").trim()) return;
    const names = [];
    for (let r = h + 1; r < rows.length; r++) { const x = String((rows[r] || [])[j] || "").trim(); if (!x || /^totale$/i.test(x)) break; names.push(x); }
    if (names.length) { teams[String(v).trim()] = names; }
  });
  return Object.keys(teams).length ? { teams } : null;
}
// nomi del file della lega -> giocatori (stessi nomi di Fantacalcio.it; ruolo dalla posizione se la rosa è 3-8-8-6)
function matchNames(names) {
  const roleAt = i => names.length === 25 ? (i < 3 ? "P" : i < 11 ? "D" : i < 19 ? "C" : "A") : null;
  const found = [], miss = [], seen = new Set();
  names.forEach((n, i) => {
    const r = roleAt(i), k = norm(n);
    let c = PL.filter(p => norm(p.name) === k);
    if (c.length > 1 && r) c = c.filter(p => p.role === r).concat(c.filter(p => p.role !== r));
    const p = c.sort((a, b) => (b.pv || 0) - (a.pv || 0))[0] || findByText(n);
    if (p && !seen.has(p.id)) { seen.add(p.id); found.push(p); } else if (!p) miss.push(n);
  });
  return { found, miss };
}
let LEGA = store.get("ff-lega", null);
// "top": squadra consigliata della giornata · "lega": una squadra del file della lega · "custom": rosa salvata nel browser
let MODE = store.get("ff-mode", null);
const ROLE_N = { P: 3, D: 8, C: 8, A: 6 };
function topRoster() {
  const all = PL.filter(p => CTX.games[p.team] && !p.abs).map(p => ({ p, e: evaluate(p) }));
  return ROLES.flatMap(r => all.filter(x => x.p.role === r).sort((a, b) => b.e.pts - a.e.pts).slice(0, ROLE_N[r])).map(x => ({ id: x.p.id, name: x.p.name, team: x.p.team }));
}
function setMode(m) { MODE = m; store.set("ff-mode", m); }
const fileChip = (name, at) => `<span class="chip${at ? " ok" : ""}">${name} ${at ? new Date(at).toLocaleDateString("it-IT", { day: "numeric", month: "short" }) : "da caricare"}</span>`;
function renderLeague() {
  const box = $("#lega"); if (!box) return;
  const T = LEGA && LEGA.teams ? Object.keys(LEGA.teams) : [];
  const me = MODE === "lega" && LEGA && LEGA.me ? LEGA.me : MODE === "custom" ? "__custom" : "__top";
  const meOpts = (me === "__top" ? `<option value="" selected disabled>Scegli la tua squadra</option>` : "")
    + (MODE === "custom" ? `<option value="__custom" selected>La mia rosa</option>` : "")
    + T.map(t => `<option${t === me ? " selected" : ""}>${esc(t)}</option>`).join("");  // la lega si sceglie solo da Impostazioni (sam 21/12): qui solo le squadre della lega attiva
  const isTop = MODE === "top";
  const tog = `<div class="lg-tog" role="group" aria-label="Quale squadra vedere">${isTop ? `<button type="button" data-m="mine">La mia squadra</button>` : `<label class="lg-sel on"><span class="vh">La tua squadra</span><select id="lega-me">${meOpts}</select></label>`}<button type="button" data-m="top" aria-pressed="${isTop}" class="${isTop ? "on" : ""}">⭐ <span class="lt-l">Squadra della </span><span class="lt-s">giornata</span></button></div>`;
  const files = T.length ? `<div class="lega-files">${fileChip("Rose", LEGA.at)}${fileChip("Calendario", LEGA.calAt)}<label class="lg2-up">Aggiorna i file<input type="file" class="vh lega-file" accept=".xlsx" multiple></label></div>` : "";
  const ls = $("#lega-set"); if (ls) ls.innerHTML = (T.length ? `<b>File della tua lega</b><span>Rose scaricate dal sito di Leghe Fantacalcio</span>${files}` : `<b>File della tua lega</b><span>Non ancora caricati: puoi farlo da Formazione.</span>`) + compsHtml() + (typeof leaguesHtml === "function" ? leaguesHtml() : "");
  box.innerHTML = T.length ? `${tog}${isTop ? `<p class="lg-top">I migliori undici della giornata in tutta la Serie A. Per i consigli sulla tua rosa scegli "La mia squadra".</p>` : ""}${files}<p class="muted small" id="lega-msg" role="status"></p>`
    : `<div class="lega-in"><div><b>Hai il file della tua lega?</b><span class="muted small">Sul sito di Leghe Fantacalcio (va bene anche dal browser del telefono, non dall'app) scarica l'Excel delle rose e caricalo qui. Poi scegli la tua squadra, senza password.</span></div>
      ${MODE === "custom" ? `<label>Squadra<select id="lega-me"><option value="__top">⭐ Squadra della giornata</option><option value="__custom" selected>La mia rosa</option></select></label>` : ""}
      <label class="btn sm">Carica il file delle rose<input type="file" class="vh lega-file" accept=".xlsx" multiple></label></div><p class="muted small" id="lega-msg" role="status"></p>`;
  const sp = $("#sfida-pick");
  if (sp) sp.innerHTML = T.length ? `${LEGA.comps && LEGA.comps.length > 1 ? `<div class="comp-tog" role="group" aria-label="Competizione">${LEGA.comps.map(c => `<button type="button" data-comp="${esc(c.id)}" aria-pressed="${c.id === LEGA.comp}">${esc(c.name)}</button>`).join("")}</div>` : ""}<label class="lega-in"><span><b>Avversario di giornata</b></span><select id="lega-opp"><option value="">Nessuno</option>${T.filter(t => t !== LEGA.me || MODE !== "lega").map(t => `<option${t === LEGA.opp ? " selected" : ""}>${esc(t)}</option>`).join("")}</select></label>`
    : `<p class="muted">Carica il file della tua lega in <a href="#formazione">Formazione</a> e qui potrai scegliere il tuo avversario.</p>`;
}
// calendario esportato da Leghe: blocchi "Nª Giornata lega" / "Mª Giornata serie a", righe casa, punti, punti, fuori, risultato
function parseCalendar(rows) {
  const out = [];
  for (let r = 0; r < rows.length; r++) {
    const row = rows[r] || [];
    row.forEach((v, c) => {
      const m = String(v || "").match(/(\d+)\s*ª?\s*giornata lega/i); if (!m) return;
      const sm = String(row[c + 2] || "").match(/(\d+)\s*ª?\s*giornata serie a/i);
      for (let k = r + 1; k < rows.length; k++) {
        const x = rows[k] || [], h = String(x[c] || "").trim(), a = String(x[c + 3] || "").trim();
        if (!h || /giornata/i.test(h) || !a) break;
        const res = String(x[c + 4] || "").trim(), played = /^\d+\s*-\s*\d+$/.test(res);
        out.push({ lr: +m[1], sr: sm ? +sm[1] : null, h, a, hs: played ? num(x[c + 1]) : null, as: played ? num(x[c + 2]) : null, played });
      }
    });
  }
  return out.length ? out : null;
}
/* ---------- competizioni della stessa lega (22/12, sam: campionato senza bonus casa, Champions con +1) ----------
   Rose e regole sono della lega; bonus casa, calendario e avversario sono di ogni competizione.
   I valori della competizione attiva stanno direttamente in LEGA (e il bonus casa in S.fc), quelli delle altre in LEGA.comps. */
const COMP_KEYS = ["cal", "calAt", "opp", "oppRound"];
const compCur = () => LEGA && LEGA.comps && LEGA.comps.find(c => c.id === LEGA.comp);
const compId = () => "c" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
const isSmv = () => /smv[\s_-]?domina/i.test((LEGA && LEGA.title) || "");
// il +1 vale solo per la Champions di SMV Domina (sam, 22/12): tutte le altre competizioni partono senza bonus
const compFc = name => isSmv() && /champion/i.test(name || "") ? 1 : 0;
function compInit() {
  if (!LEGA || !LEGA.teams || (LEGA.comps && LEGA.comps.length)) return;
  LEGA.comps = [{ id: "c1", name: "Campionato" }]; LEGA.comp = "c1";
  if (isSmv()) { // la lega di sam: campionato senza bonus casa, Champions con +1
    LEGA.comps.push({ id: "c2", name: "Champions", fc: compFc("Champions") });
    if (S.fc) { S.fc = 0; store.set("ff-settings", S); }
  }
  store.set("ff-lega", LEGA);
}
function compAdd(name, fc = compFc(name)) {
  compInit(); const c = { id: compId(), name: String(name || "").trim().slice(0, 30) || `Competizione ${LEGA.comps.length + 1}`, fc };
  LEGA.comps.push(c); store.set("ff-lega", LEGA); return c;
}
// mette da parte i dati della competizione attiva e carica quelli dell'altra (senza ridisegnare)
function compLoad(id) {
  const old = compCur(), c = LEGA.comps.find(x => x.id === id); if (!c || c === old) return;
  if (old) { for (const k of COMP_KEYS) old[k] = LEGA[k]; old.fc = S.fc; old.venue = store.get("ff-venue", "casa"); }
  for (const k of COMP_KEYS) { if (c[k] != null) LEGA[k] = c[k]; else delete LEGA[k]; }
  LEGA.opp ??= "";
  LEGA.comp = id; S.fc = c.fc || 0;
  store.set("ff-venue", c.venue || "casa"); store.set("ff-settings", S); store.set("ff-lega", LEGA);
}
function switchComp(id) {
  if (!LEGA || !LEGA.comps || id === LEGA.comp) return;
  compLoad(id); applyLeagueTeam("opp"); renderSettings(); renderLeague(); autoOpponent(); renderDuel(); renderFixtures();
}
// a quale competizione appartiene un file: Leghe scrive il nome in cima ("Calendario <competizione>")
function compForFile(title) {
  compInit(); if (!LEGA || !LEGA.comps || !title) return;
  const k = norm(title), words = n => norm(n).split(" ").filter(w => w.length > 3);
  let c = LEGA.comps.find(x => x.file === k) || LEGA.comps.slice(1).find(x => !x.file && words(x.name).some(w => k.includes(w)));
  if (!c) {
    const cup = /champion|coppa|\bcup\b|europa|conference|supercoppa|playoff/.test(k), main = LEGA.comps[0];
    c = !main.file && !cup ? main : compAdd(title);
  }
  c.file = k; compLoad(c.id);
}
function compsHtml() {
  if (!LEGA || !LEGA.teams || !LEGA.comps) return "";
  const many = LEGA.comps.length > 1;
  return `<div class="lgs lgs-c"><b>Competizioni di questa lega</b><span>Stesse rose, ma ognuna ha il suo bonus casa e il suo calendario. ${many ? "I file vanno da soli in quella giusta, dal nome scritto dentro." : "Aggiungine una se giocate anche una coppa."}</span>
    <ul>${LEGA.comps.map((c, i) => { const on = c.id === LEGA.comp; return `<li class="${on ? "on" : ""}"><button type="button" class="lgs-pick" data-comp="${esc(c.id)}" aria-pressed="${on}">${esc(c.name)}</button><label class="comp-fc">Bonus casa <input type="number" min="0" max="10" step="0.5" inputmode="decimal" data-compfc="${esc(c.id)}" value="${on ? S.fc || 0 : c.fc || 0}"></label>${i ? `<button type="button" data-compdel="${esc(c.id)}" aria-label="Togli ${esc(c.name)}">Togli</button>` : ""}</li>`; }).join("")}</ul>
    <div class="comp-add"><input type="text" id="comp-name" maxlength="30" placeholder="Nome, per esempio Coppa" aria-label="Nome della nuova competizione"><button type="button" class="lgs-ok" data-compadd>Aggiungi</button></div></div>`;
}
function applyCalendar(cal) {
  LEGA = LEGA || { teams: null };
  const T = LEGA.teams ? Object.keys(LEGA.teams) : [];
  const key = n => T.find(t => norm(t) === norm(n)) || n;
  LEGA.cal = cal.map(m => ({ ...m, h: key(m.h), a: key(m.a) })); LEGA.calAt = Date.now(); LEGA.oppRound = null;
  store.set("ff-lega", LEGA);
  autoOpponent();
}
// avversario e campo della giornata presi dal calendario della lega
function autoOpponent() {
  if (!LEGA || !LEGA.cal || !LEGA.me || !DATA || LEGA.oppRound === DATA.round) return;
  const m = LEGA.cal.find(x => x.sr === DATA.round && (x.h === LEGA.me || x.a === LEGA.me));
  if (!m) { // in una coppa può non esserci una partita ogni giornata: non resta l'avversario della volta prima
    if (LEGA.comps && LEGA.comps.length > 1 && LEGA.opp) { LEGA.opp = ""; LEGA.oppRound = null; store.set("ff-lega", LEGA); applyLeagueTeam("opp"); renderLeague(); }
    return;
  }
  const opp = m.h === LEGA.me ? m.a : m.h;
  if (!LEGA.teams || !LEGA.teams[opp]) return;
  LEGA.opp = opp; LEGA.oppRound = DATA.round; store.set("ff-lega", LEGA);
  store.set("ff-venue", m.h === LEGA.me ? "casa" : "fuori");
  applyLeagueTeam("opp"); renderLeague();
}
// uno o più file di Leghe insieme (rose e calendario): si riconoscono da soli, prima le rose
async function loadLeagueFiles(files, msgEl) {
  const out = $("#lega-msg") && $("#lega-msg").isConnected ? $("#lega-msg") : msgEl;
  const got = [], bad = [];
  let R = null; const CAL = []; let TITLE = "", FNAME = "", RNAME = "";
  for (const f of files) {
    try {
      const rows = f.rows || await readXlsx(f);
      // nome della lega: Leghe lo scrive in cima al file ("Calendario <nome>"); altrimenti dal nome del file
      let own = ""; for (const r of rows.slice(0, 3)) { const m = String((r || []).find(v => v) || "").match(/^(?:classifica|calendario|rose)\s+(.+)$/i); if (m) { own ||= m[1].trim(); TITLE ||= own; } }
      let fn = f.name.replace(/\.xlsx$/i, "").replace(/\s*(\(\d+\)|\s\d)$/, "").replace(/[-_ ]rosters?[-_ ]\d+.*$/i, "").replace(/[_-]+/g, " ").replace(/\b(rose|rosa|rosters?|classifica|calendario|export|lega|\d{6,})\b/gi, "").replace(/\s+/g, " ").trim();
      fn = fn.replace(/\b(\d\d|\d{4}) (\d\d)\b/, "$1/$2").replace(/^./, c => c.toUpperCase());
      if (fn && !FNAME) FNAME = fn;
      const cal = parseCalendar(rows); if (cal) { CAL.push([own, cal]); continue; }
      const pl = parseLeague(rows); if (pl) { R = { teams: pl.teams }; if (fn && !f.rows) RNAME = fn; continue; }
      bad.push(f.name);
    } catch (e) { bad.push(f.name); }
  }
  if (R) {
    const { teams } = R;
    // stessa lega (file aggiornato) se ha più di metà delle squadre in comune; altrimenti si riparte da zero
    { // più leghe: se il file è di un'altra lega già salvata si passa a quella, altrimenti se ne crea una nuova
      const ov = T => T.filter(t => teams[t]).length * 2 > Math.max(T.length, Object.keys(teams).length);
      const curT = LEGA && LEGA.teams ? Object.keys(LEGA.teams) : [];
      if (!(curT.length && ov(curT))) {
        const hit = LEGHE.find(l => l.id !== LEGA_ID && l.lega && l.lega.teams && ov(Object.keys(l.lega.teams)));
        if (hit) switchLeague(hit.id, true); else if (curT.length) newLeague();
      }
      NEW_LEAGUE = false;
    }
    const oldT = LEGA && LEGA.teams ? Object.keys(LEGA.teams) : [], newT = Object.keys(teams);
    const same = oldT.length && oldT.filter(t => teams[t]).length * 2 > Math.max(oldT.length, newT.length);
    const keep = same ? LEGA : {};
    LEGA = { teams, title: keep.title, cal: keep.cal, calAt: keep.calAt, at: Date.now(), me: keep.me && teams[keep.me] ? keep.me : "", opp: keep.opp && teams[keep.opp] ? keep.opp : "", oppRound: keep.oppRound, comps: keep.comps, comp: keep.comp };
    const solo = !LEGA.me && newT.length === 1; if (solo) LEGA.me = newT[0]; // lega con una sola squadra (rosa di un amico): si apre subito
    if (!LEGA.me && MODE === "lega") { setMode("top"); ROSA = topRoster(); render(); }
    if (!LEGA.opp) { OPP = []; store.set("ff-rosa-opp", OPP); }
    store.set("ff-lega", LEGA);
    if (LEGA.me && (MODE === "lega" || solo)) applyLeagueTeam("me");
    if (LEGA.opp) applyLeagueTeam("opp");
    got.push(`rose di ${newT.length} squadre`);
  }
  // nome lega: sempre dal nome del file delle rose di Leghe (scelta di sam), altrimenti dal calendario o da un altro file
  if (LEGA && (RNAME || ((TITLE || FNAME) && !LEGA.title))) { LEGA.title = (RNAME || TITLE || FNAME).slice(0, 40); store.set("ff-lega", LEGA); }
  compInit(); const back = LEGA && LEGA.comp; // dopo aver sistemato i file si torna alla competizione che si stava guardando
  const cn = () => LEGA.comps && LEGA.comps.length > 1 ? ` ${compCur().name}` : "";
  for (const [t, cal] of CAL) { compForFile(t); applyCalendar(cal); got.push(`calendario${cn()} (${cal.filter(x => !x.played).length} partite da giocare)`); }
  if (back && LEGA.comp !== back) switchComp(back);
  renderLeague();
  const m = $("#lega-msg") || out;
  if (m) m.textContent = (got.length ? `Caricati: ${got.join(", ")}.` : "") + (bad.length ? ` Non riconosco ${bad.join(", ")}: da Leghe servono solo l'Excel delle rose e quello del calendario.` : "") + (R && !(MODE === "lega" && LEGA.me) ? " Scegli la tua squadra qui sopra." : "");
  if (R && MODE !== "lega") { const sel = $("#lega-me"); if (sel) sel.focus(); }
}
const loadLeagueFile = (f, msgEl) => loadLeagueFiles([f], msgEl);
window.FF = Object.assign(window.FF || {}, { loadFiles: f => loadLeagueFiles(f) }); // usato dai test
function applyLeagueTeam(which) {
  const t = LEGA[which], names = t ? LEGA.teams[t] : null;
  if (which === "opp") {
    OPP = names ? matchNames(names).found.map(p => ({ id: p.id, name: p.name, team: p.team })) : []; store.set("ff-rosa-opp", OPP); renderDuel(); renderFixtures();
    $("#opp-msg").textContent = ""; return;
  }
  if (!names) return;
  const r = matchNames(names);
  setMode("lega");
  ROSA = r.found.map(p => ({ id: p.id, name: p.name, team: p.team })); saveRosa(); render();
  const m = $("#lega-msg"); if (m) m.textContent = r.miss.length ? `Non trovati: ${r.miss.join(", ")}.` : "";
}
function chooseMe(v) {
  if (v && v.startsWith("__lg:")) { switchLeague(v.slice(5)); return; }
  if (v === "__top") { setMode("top"); ROSA = topRoster(); render(); renderLeague(); return; }
  if (v === "__custom") { setMode("custom"); ROSA = store.get("ff-rosa", []); render(); renderLeague(); return; }
  LEGA.me = v; LEGA.oppRound = null; store.set("ff-lega", LEGA); applyLeagueTeam("me"); renderLeague(); autoOpponent();
}
window.FF = Object.assign(window.FF || {}, { importText(text) { const r = parseRoster(text); setMode("custom"); ROSA = r.found.map(p => ({ id: p.id, name: p.name, team: p.team })); saveRosa(); render(); return r.found.length; } });

/* ---------- import rosa dall'app ---------- */
function parseRoster(text) {
  // CSV esportato dall'app Leghe: Ruolo;Nome;Squadra;...
  const lines0 = text.replace(/^\uFEFF/, "").split(/\r?\n/).filter(l => l.trim());
  const head = (lines0[0] || "").split(/[;\t,]/).map(h => norm(h));
  const iN = head.indexOf("nome"), iS = head.indexOf("squadra");
  if (iN >= 0 && iS >= 0) {
    const sep = lines0[0].includes(";") ? ";" : lines0[0].includes("\t") ? "\t" : ",";
    const found = [], miss = [], seen = new Set();
    for (const l of lines0.slice(1)) {
      const c = l.split(sep); const n = (c[iN] || "").trim(), t = (c[iS] || "").trim(); if (!n) continue;
      const p = findByText(n + ", " + t) || findByText(n);
      if (p) { if (!seen.has(p.id)) { seen.add(p.id); found.push(p); } } else miss.push(n);
    }
    return { found, miss };
  }
  const teamByCode = new Map();
  for (const t of Object.keys(DATA.teams)) { teamByCode.set(norm(t), t); teamByCode.set(norm(short(t)), t); }
  const found = [], miss = [], seen = new Set();
  let last = null; // ultimo nome senza squadra, per abbinare una squadra scritta sulla riga dopo
  for (const raw of text.split(/\n+/)) {
    let words = raw.replace(/[\t|;]+/g, " ").split(/\s+/).filter(Boolean);
    let tm = null;
    words = words.filter(w => {
      const n = norm(w);
      if (!n || /^[0-9.,%€+-]+$/.test(w)) return false;            // quotazioni, numeri
      if (/^(p|d|c|a|por|dc|dd|ds|e|m|t|w|pc)$/i.test(n) && words.length > 1) return false; // ruoli
      if (teamByCode.has(n)) { tm = teamByCode.get(n); return false; }
      return true;
    });
    const name = words.join(" ").replace(/^[-•*]\s*/, "").trim();
    if (!name || name.length < 2) { if (tm && last && !last.p) { last.p = findByText(last.name + ", " + tm); } continue; }
    last = { name, p: findByText(tm ? name + ", " + tm : name) };
    if (!last.p && tm) last.p = findByText(name);
    if (last.p) { if (!seen.has(last.p.id)) { seen.add(last.p.id); found.push(last.p); } }
    else if (!/rosa|giocator|crediti|ruolo|squadra|quot/i.test(name)) miss.push(name);
  }
  return { found, miss };
}

/* ---------- scheda giocatore ---------- */
function openCard(key, opener) {
  const all = ((LAST && LAST.list) || []).concat(EXTRA); const x = all.find(y => y.p.key === key); if (!x) return;
  const best = LAST.best, p = x.p, e = x.e, m = e.m, d = difficulty(p, e);
  const inXI = best && best.xi.includes(x);
  const sameRole = best ? best.by[p.role] : [];
  const k = best ? best.need[p.role] : 0;
  const rival = inXI ? sameRole[k] : sameRole[k - 1];
  const nd = v => v == null ? `<span class="muted">n.d.</span>` : v;
  const stat = (l, v, t) => `<div class="st"${t ? ` title="${esc(t)}"` : ""}><span>${l}</span><b>${v}</b></div>`;
  const why = [];
  if (p.abs) why.push(`${ABS[p.abs]} secondo le ultime notizie: non si può schierare.`);
  else if (m) {
    why.push(`${m.home ? "In casa contro" : "In trasferta contro"} ${esc(m.opp)}: ${d.detail.map(x => x.replace(/\.$/, "")).join("; ")}.`);
    if (p.titSrc && p.titSrc.uff) why.push(srcTxt(p.titSrc) + "."); else why.push(p.titP != null || p.lineup ? `Probabili formazioni: gioca ${alP(e.pp)}${p.lineup === "dub" ? ", è in ballottaggio" : p.lineup === "pan" ? ", parte dalla panchina" : ""}.` : `Probabilità di giocare stimata dalle presenze: ${pct(e.pp)}.`);
    if (p.role === "P") why.push(`Porta imbattuta prevista nel ${pct(e.cs)} dei casi. Gol subiti attesi: ${f2(m.xa)}.`);
    else if (p.role === "D") why.push(`Porta inviolata nel ${pct(e.cs)} dei casi.`);
    else why.push(`In questa partita: ${f2(e.xG)} gol attesi e ${f2(e.xA)} assist attesi.`);
    if (p.form != null && p.formN >= 2 && Math.abs(e.formAdj) >= 0.05) why.push(`Forma: media voto ${f2(p.form)} nelle ultime ${p.formN} giornate con voto, contro ${f2(p.mv)} in stagione, quindi ${e.formAdj > 0 ? "è in un buon momento" : "è in calo"}.`);
    if (Math.abs(e.haAdj) >= 0.03) why.push(`${m.home ? "In casa" : "Fuori casa"} ha media voto ${f2(m.home ? p.mvH : p.mvA)}, ${e.haAdj > 0 ? "meglio" : "peggio"} della sua media.`);
    if (e.am && e.am < 75) why.push(`Gioca in media ${Math.round(e.am)} minuti a partita: meno tempo per fare bonus.`);
    if (e.cup && p.role !== "P") why.push(`${esc(p.team)} gioca in ${e.cup.comp} ${Date.parse(e.cup.date) < Date.parse(m.date) ? "pochi giorni prima" : "pochi giorni dopo"}: un po' di rischio turnover.`);
    if (p.rigorista) why.push("È il rigorista della squadra.");
    if (p.diff) why.push("È diffidato: se viene ammonito salta la prossima giornata.");
    if (best && best.cap && best.cap.x === x) why.push("È il capitano consigliato: ha il rendimento atteso migliore per la fascia.");
  }
  // cosa spinge il fantavoto su o giù, rispetto al titolare tipico del ruolo
  const R = roleRef(p.role), fac = [];
  if (m && !p.abs) {
    const sgn = (v, t) => v > t ? "up" : v < -t ? "down" : "eq";
    fac.push(["Partita", d ? sgn(d.score - R.d, 0.08) : "eq", d ? `vittoria ${pct(m.w)}, ${p.role === "P" || p.role === "D" ? `porta inviolata ${pct(e.cs)}` : `gol attesi della squadra ${f2(m.xf)}`}` : ""]);
    fac.push(["Rendimento", sgn((p.fm || 0) - R.fm, 0.15), `fantamedia ${p.fm ? f2(p.fm) : "–"}, i titolari del ruolo ${f2(R.fm)}${p.form != null ? `; forma ${f2(p.form)}` : ""}`]);
    if (p.role === "P") fac.push(["Porta imbattuta", sgn(e.cs - R.cs, 0.03), `imbattibilità prevista ${pct(e.cs)}; i portieri titolari ${pct(R.cs)}`]);
    else fac.push(["Bonus attesi", sgn(e.xG + e.xA - R.bo, Math.max(0.02, R.bo * 0.15)), `gol + assist attesi ${f2(e.xG + e.xA)}, i titolari del ruolo ${f2(R.bo)}`]);
    fac.push(["Minuti", e.pp >= 0.85 && !(e.am < 65) ? "up" : e.pp >= 0.6 ? "eq" : "down", `gioca ${alP(e.pp)}${e.am ? `, ${Math.round(e.am)} minuti a partita` : ""}${e.cup && p.role !== "P" ? `, c'è la ${e.cup.comp}` : ""}`]);
  }
  const ARW = { up: ["▲", "aiuta"], down: ["▼", "pesa"], eq: ["●", "nella media"] };
  const facHtml = fac.length ? `<ul class="fac">${fac.map(([l, k, t]) => `<li class="${k}"><span class="fa" aria-label="${ARW[k][1]}">${ARW[k][0]}</span><b>${l}</b><span class="muted small">${t}</span></li>`).join("")}</ul>` : "";
  const c = COLORS[p.team] || ["#0b3d91", "#fff"];
  const RN = { P: "portieri", D: "difensori", C: "centrocampisti", A: "attaccanti" }[p.role];
  // il verdetto in una frase: lo dà l'algoritmo, titolare o panchina
  const mine = !!best && LAST.list.includes(x), rosa = MODE === "top" ? "della giornata" : "della tua rosa";
  const vk = !mine ? "" : inXI ? "s" : "p";
  const verdict = !mine ? (p.abs ? `Non gioca: è ${ABS[p.abs].toLowerCase()}.` : !m ? "La sua squadra non gioca in questa giornata." : "")
    : inXI ? (p.abs || !m || e.pp < 0.35 ? `Schieralo, ma rischia di non giocare: nel suo ruolo non hai di meglio.`
      : x.close ? `Schieralo: è nell'undici migliore ${rosa}, per poco davanti a ${esc(x.close.p.name)}.` : `Schieralo: è nell'undici migliore ${rosa}.`)
    : p.abs ? `Panchina: è ${ABS[p.abs].toLowerCase()}.` : !m ? "Panchina: la sua squadra non gioca in questa giornata."
      : e.pp < 0.35 ? `Panchina: probabilmente non gioca (${alP(e.pp)}).`
        : x.close ? `Panchina, per poco: nell'undici c'è ${esc(x.close.p.name)}.` : `Panchina: nell'undici migliore ${rosa} c'è chi rende di più.`;
  // ultime giornate: fantavoto vero
  const rounds = Object.keys(VOTES).map(Number).sort((a, b) => b - a).slice(0, 6).reverse();
  const lastV = p.fid ? rounds.map(r => { const v = voteOf(r, p.fid); return { r, v: v && v[0] !== 55 ? v[1] : null }; }) : [];
  const lastHtml = lastV.some(z => z.v != null) ? `<div class="c2-last">${lastV.map(z => `<div class="c2-lv${z.v == null ? " sv" : z.v >= 7 ? " hi" : z.v < 6 ? " lo" : ""}"><span class="c2-lb" style="height:${z.v == null ? 6 : clamp((z.v - 3) / 9, 0.08, 1) * 64}px"></span><b>${z.v == null ? "–" : f1(z.v)}</b><span>${z.r}ª</span></div>`).join("")}</div><p class="muted small">Fantavoto vero delle ultime giornate; il trattino vuol dire che non ha preso voto.</p>` : "";
  const grp = (t, items) => `<div class="c2-grp"><h5>${t}</h5><div class="cd-stats">${items.join("")}</div></div>`;
  // scheda leggera (21/12, sam): in vista solo le cose che decidono, il resto in "Dettagli"
  const ok = m && !p.abs;
  const stK = p.abs ? ["bad", ABS[p.abs]] : p.st ? ["own", STATUS[p.st][1] + " (scelto da te)"] : p.diff ? ["warn", "Diffidato"] : !m ? ["mute", "Non gioca"] : ["good", "Disponibile"];
  const stSub = p.abs ? (p.stOld ? "il tuo stato manuale è più vecchio della notizia" : "dalle ultime notizie") : p.diff ? "se ammonito salta la prossima" : p.titSrc && p.titSrc.uff ? "formazione ufficiale" : "";
  const kpi = (k, v, sub, cls = "") => `<div class="c3-k ${cls}"><span class="k">${k}</span><b>${v}</b>${sub ? `<span class="c3-s">${sub}</span>` : ""}</div>`;
  const tSub = !ok ? "" : (e.pSub > 0.005 ? `titolare ${pct(e.pStart)}, se no può entrare` : p.titSrc ? srcTxt(p.titSrc) : p.titP != null || p.lineup ? "dalle probabili" : "stimato dalle presenze");
  const kpiHtml = `<div class="c3-kpi">
      ${kpi("Gioca", ok ? pct(e.pp) : "–", tSub, "fv " + vk)}
      ${kpi("Stato", `<span class="c3-st ${stK[0]}">${esc(stK[1])}</span>`, stSub)}
    </div>`;
  const matchHtml = m ? `<div class="c3-match">${d ? `<span class="chip ${d.lvl}">${LVL[d.lvl]}</span>` : ""}<span><b>${esc(vsTxt(m))}</b><span class="muted small"> · ${p.role === "P" || p.role === "D" ? `porta inviolata ${pct(e.cs)}, subisce ${f1(m.xa)} gol attesi` : `vittoria ${pct(m.w)}, ${f1(m.xf)} gol attesi della squadra`}</span></span></div>` : "";
  const mini = (l, v, t) => `<div class="c3-m"${t ? ` title="${esc(t)}"` : ""}><span>${l}</span><b>${v}</b></div>`;
  const keyHtml = `<div class="c3-mini">${p.role === "P"
      ? [mini("Media voto", p.mv ? f2(p.mv) : "–"), mini("Fantamedia", p.fm ? f2(p.fm) : "–"), mini("Gol subiti", p.gs ?? "–", "In stagione"), mini("Imbattibilità", m ? pct(e.cs) : "–", "Prevista in questa partita")].join("")
      : [mini("Media voto", p.mv ? f2(p.mv) : "–"), mini("Fantamedia", p.fm ? f2(p.fm) : "–"), mini("xG", p.xg != null ? f1(p.xg) : "–", "Gol attesi in stagione"), mini("xA", p.xa != null ? f1(p.xa) : "–", "Assist attesi in stagione")].join("")}</div>`;
  $("#card").innerHTML = `<div class="cd-head" style="background:${c[0]};color:${c[1]}">${face(p, "face big")}<span class="rb ${p.role}">${p.role}</span><div><h3>${absIcon(p)}${esc(p.name)}</h3><div>${esc(p.team)}</div></div>
      <button class="cd-x" id="card-x" aria-label="Chiudi">×</button></div>
    <div class="cd-body c3">
      ${kpiHtml}
      ${verdict ? `<p class="c2-v ${vk} c3-verd">${verdict}</p>` : ""}
      ${matchHtml}
      ${keyHtml}
      ${lastHtml ? `<h4>Ultime giornate</h4>${lastHtml}` : ""}
      <details class="c2-how c3-more"><summary>Dettagli e calcolo</summary>
        ${facHtml ? `<h4>Cosa pesa nella scelta</h4>${facHtml}` : ""}
        <h4>Perché</h4><ul class="cd-why">${why.map(w => `<li>${w}</li>`).join("")}</ul>
        <h4>Stagione</h4>
        ${grp("Rendimento", [stat("Presenze", nd(p.pv)), stat("Minuti a partita", avgMin(p) ? Math.round(avgMin(p)) : nd(null)), stat("Forma", p.form != null ? f2(p.form) : nd(null), "Media voto nelle ultime giornate con voto"), stat("Casa / fuori", p.mvH != null || p.mvA != null ? `${p.mvH != null ? f2(p.mvH) : "–"} / ${p.mvA != null ? f2(p.mvA) : "–"}` : nd(null), "Media voto in casa e fuori")])}
        ${p.role === "P" ? grp("Porta", [stat("Rigori parati", nd(p.rp))]) : grp("Bonus", [stat("Gol", nd(p.gf)), stat("Assist", nd(p.ass)), stat("Occasioni create", nd(p.kp), "Passaggi che portano a un tiro"), stat("Rigori segnati", p.rigT ? `${p.rigS || 0} su ${p.rigT}` : "0")])}
        ${grp("Disciplina", [stat("Ammonizioni", nd(p.amm)), stat("Espulsioni", nd(p.esp))])}
        <p>L'algoritmo stima quanto può rendere ogni giocatore (voto, gol, assist, cartellini, porta imbattuta, avversario) e quanto è probabile che giochi, poi sceglie l'undici che rende di più nel complesso.</p>
      </details>
      <div class="cmp-pick"><label for="cmp-sel">Confronta con un altro giocatore della rosa</label>
        <select id="cmp-sel"><option value="">Scegli…</option>${all.filter(y => y !== x).sort((a, b) => (b.p.role === p.role) - (a.p.role === p.role) || ROLES.indexOf(a.p.role) - ROLES.indexOf(b.p.role) || b.e.pts - a.e.pts).map(y => `<option value="${esc(y.p.key)}">${y.p.role} · ${esc(y.p.name)}</option>`).join("")}</select></div>
    </div>`;
  const dlg = $("#card-dlg"); if (!dlg.open) dlg.showModal(); $("#card-x").focus();
  $("#card-x").onclick = () => dlg.close();
  const cs = $("#cd-st"); if (cs) cs.onchange = () => { const r = ROSA.find(r => r.id === key); if (!r) return; if (cs.value) { r.st = cs.value; r.stAt = Date.now(); } else { delete r.st; delete r.stAt; } saveRosa(); render(); openCard(key, opener); };
  $("#cmp-sel").onchange = ev => { if (ev.target.value) openCompare(key, ev.target.value); };
  if (opener) dlg._opener = opener;
}

// confronto diretto tra due giocatori
function openCompare(ka, kb) {
  const all = (LAST && LAST.list) || [];
  const A = all.find(y => y.p.key === ka), B = all.find(y => y.p.key === kb); if (!A || !B) return;
  const pr = ncdf((A.e.pts - B.e.pts) / 1.3), win = pr >= 0.5 ? A : B, wp = Math.max(pr, 1 - pr);
  const ctx = x => { const m = x.e.m; return m ? `${esc(vsTxt(m))}` : "non gioca questa giornata"; };
  const def = x => x.p.role === "P" || x.p.role === "D";
  const rows = [
    ["Gioca", x => x.e.pp, pct],
    ["Vittoria della squadra", x => x.e.m ? x.e.m.w : null, pct],
    ...(A.p.role === "P" && B.p.role === "P" ? [] : [["Gol attesi in partita", x => x.p.role === "P" ? null : x.e.xG, v => v == null ? "–" : f2(v)],
    ["Assist attesi in partita", x => x.p.role === "P" ? null : x.e.xA, v => v == null ? "–" : f2(v)]]),
    ...(def(A) || def(B) ? [["Porta inviolata", x => def(x) ? x.e.cs : null, v => v == null ? "–" : pct(v)]] : []),
    ["Media voto", x => x.p.mv, v => v ? f2(v) : "–"],
    ["Fantamedia", x => x.p.fm, v => v ? f2(v) : "–"],
    ["Presenze", x => x.p.pv, v => v ?? "–"],
    ["Gol", x => x.p.gf, v => v ?? 0],
    ["Assist", x => x.p.ass, v => v ?? 0],
    ["xG stagione", x => x.p.xg, v => v != null ? f1(v) : "–"],
    ["xA stagione", x => x.p.xa, v => v != null ? f1(v) : "–"],
    ["Occasioni create", x => x.p.kp, v => v ?? "–"],
    ["Ammonizioni", x => x.p.amm != null ? -x.p.amm : null, (v, x) => x.p.amm ?? 0],
  ];
  const cell = (r, x, o) => { const v = r[1](x), w = r[1](o); const better = v != null && w != null && v > w + 1e-9; return `<td class="${better ? "bt" : ""}">${r[2](v, x)}</td>`; };
  const head = x => { const c = COLORS[x.p.team] || ["#0b3d91", "#fff"]; return `<th style="background:${c[0]};color:${c[1]}"><span class="rb ${x.p.role}">${x.p.role}</span> ${absIcon(x.p)}${esc(x.p.name)}<div class="small">${ctx(x)}</div></th>`; };
  const why = [];
  if (A.e.pp !== B.e.pp && Math.abs(A.e.pp - B.e.pp) >= 0.1) why.push(`${esc((A.e.pp > B.e.pp ? A : B).p.name)} ha più probabilità di giocare (${pct(Math.max(A.e.pp, B.e.pp))} contro ${pct(Math.min(A.e.pp, B.e.pp))}).`);
  if (Math.abs(A.e.xG + A.e.xA - B.e.xG - B.e.xA) >= 0.05) why.push(`${esc((A.e.xG + A.e.xA > B.e.xG + B.e.xA ? A : B).p.name)} ha più occasioni di bonus in questa partita (gol e assist attesi).`);
  $("#card").innerHTML = `<div class="cd-head" style="background:var(--azz,#0b3d91);color:#fff"><div><h3>Confronto</h3><div>${esc(A.p.name)} o ${esc(B.p.name)}?</div></div>
      <button class="cd-x" id="card-x" aria-label="Chiudi">×</button></div>
    <div class="cd-body">
      <div class="cmp-verdict"><div class="duel-num">${pct(wp)}</div><div><b>Schiera ${esc(win.p.name)}</b><div class="muted small">${wp < 0.58 ? "È quasi un testa a testa: la differenza è piccola." : wp < 0.75 ? "Scelta abbastanza chiara." : "Scelta netta."}</div></div></div>
      ${why.length ? `<ul class="cd-why">${why.map(w => `<li>${w}</li>`).join("")}</ul>` : ""}
      <div class="cmp-wrap"><table class="cmp"><thead><tr><th></th>${head(A)}${head(B)}</tr></thead>
      <tbody>${rows.map(r => `<tr><th scope="row">${r[0]}</th>${cell(r, A, B)}${cell(r, B, A)}</tr>`).join("")}</tbody></table></div>
      <p class="muted small">In verde il valore migliore. La percentuale in alto dice quanto siamo sicuri della scelta, con gli stessi calcoli dei consigli.</p>
      <div class="row-btns"><button class="btn ghost" id="cmp-a">Scheda di ${esc(A.p.name)}</button><button class="btn ghost" id="cmp-b">Scheda di ${esc(B.p.name)}</button></div>
    </div>`;
  $("#card-x").onclick = () => $("#card-dlg").close(); $("#card-x").focus();
  $("#cmp-a").onclick = () => openCard(ka); $("#cmp-b").onclick = () => openCard(kb);
}

/* ---------- render ---------- */

function render() {
  const dm = $("#demo"); if (dm) dm.hidden = true;
  const list = rosaPlayers().map(p => ({ p, e: evaluate(p) }));
  const best = optimizeB(list.filter(x => !x.p.missing));
  renderPitch(best); renderBoard(best); renderBench(best, list); renderTopNote();
  LAST = { best, list }; renderDuel(); renderFixtures(); if (MODE !== "top") saveHistory(best, list); try { renderHistory(); } catch (e) { }
}

/* ---------- verifica del modello: dati salvati prima della giornata contro i voti veri ---------- */
async function renderVerify() {
  const el = $("#verify-out"); if (!el) return;
  try { if (await rebuildHistory()) renderHistory(); } catch (e) { }
  let idx = [];
  try { const r = await fetch("data/snap/index.json", { cache: "no-cache" }); if (r.ok) idx = await r.json(); } catch (e) { }
  const rounds = idx.filter(r => VOTES[r]).sort((a, b) => b - a).slice(0, 8);
  if (!rounds.length) {
    el.innerHTML = `<div class="h-empty"><b>La prima verifica su tutta la Serie A arriva dopo la ${DATA.round}ª giornata.</b></div>`;
    return;
  }
  // scarica prima tutti gli snapshot: DATA si scambia solo nel ciclo sincrono qui sotto, così nessun altro render vede dati vecchi
  const snaps = {};
  for (const r of rounds) { try { snaps[r] = await (await fetch(`data/snap/${r}.json`, { cache: "no-cache" })).json(); } catch (e) { } }
  // parametri del modello di ogni giornata: dal blocco pre-partita (se c'è), così lo Storico non cambia quando il modello migliora
  for (const r of rounds) { if (!snaps[r]) continue; const mp = await lockParams(r); if (mp) snaps[r].modelParams = mp; }
  const keep = { DATA, CTX }, res = [];
  for (const r of rounds) {
    try {
      const snap = snaps[r]; if (!snap) continue;
      DATA = snap; buildContext();
      const V = VOTES[r], rows = [];
      for (const p of snap.players) { if (!ROLES.includes(p.role) || !CTX.games[p.team]) continue; const e = evaluate(p); const vv = p.fid && V[p.fid]; rows.push({ p, e, v: vv && vv[0] !== 55 ? vv[1] : null, mv: vv && vv[0] !== 55 ? vv[0] : null, took: !!vv }); }
      // calibrazione: per fascia di probabilità, quanti hanno preso voto davvero; scarti per reparto e per esito previsto
      const cal = CAL_BINS.map(([a, b]) => { const l = rows.filter(x => x.e.pp >= a && x.e.pp < b); return { n: l.length, pred: l.reduce((s, x) => s + x.e.pp, 0), real: l.filter(x => x.took).length }; });
      const rb = {}; for (const x of rows) if (x.v != null) { const k = rb[x.p.role] ??= { n: 0, d: 0, pred: 0, real: 0 }; k.n++; k.pred += x.e.fv; k.real += x.v; }
      const fb = {}; for (const x of rows) if (x.mv != null) { const r = x.e.m.w - x.e.m.l, k = r >= 0.25 ? "fav" : r <= -0.25 ? "und" : "eq", F = fb[k] ??= { n: 0, pred: 0, real: 0 }; F.n++; F.pred += x.e.pure; F.real += x.mv; }
      const sure = rows.filter(x => x.e.pp >= 0.7), out = rows.filter(x => x.e.pp <= 0.3);
      let ok = 0, n = 0;
      for (const ro of ROLES) {
        const pl = rows.filter(x => x.p.role === ro && x.v != null);
        for (let i = 0; i < pl.length; i++) for (let j = i + 1; j < pl.length; j++) {
          const a = pl[i], b = pl[j]; if (Math.abs(a.e.fv - b.e.fv) < 0.25 || a.v === b.v) continue;
          n++; if ((a.e.fv > b.e.fv) === (a.v > b.v)) ok++;
        }
      }
      // squadra della giornata: l'undici che il modello avrebbe consigliato su tutta la Serie A, contro il meglio possibile
      let day = null;
      try {
        const bd = optimize(rows);
        if (bd) {
          const used = new Set(); let tot = 0, pred = 0, vp = 0, vr = 0, vn = 0;
          for (const x of bd.xi) {
            pred += x.e.pts; let y = x;
            if (y.v == null) y = bd.by[x.p.role].slice(bd.need[x.p.role]).find(z => !used.has(z) && z.v != null);
            if (y) { used.add(y); tot += y.v; }
            if (x.v != null) { vp += x.e.pure; vr += x.mv; vn++; }
          }
          let best = 0, bestMo = "";
          for (const mo of S.mods) { const [d, c, a] = mo.split("-").map(Number), need = { P: 1, D: d, C: c, A: a }; let t = 0, ok = true;
            for (const ro of ROLES) { const v = rows.filter(x => x.p.role === ro && x.v != null).map(x => x.v).sort((p, q) => q - p).slice(0, need[ro]); if (v.length < need[ro]) ok = false; t += v.reduce((s, x) => s + x, 0); }
            if (ok && t > best) { best = t; bestMo = mo; } }
          day = { tot, best, bestMo, pred, mo: bd.mo, vp: vn ? vp / vn : null, vr: vn ? vr / vn : null };
        }
      } catch (e) { console.error(e); }
      // i 30 più consigliati contro gli altri che hanno giocato
      const played = rows.filter(x => x.v != null).sort((a, b) => b.e.pts - a.e.pts);
      const top = played.slice(0, 30), avgV = l => l.reduce((s, x) => s + x.v, 0) / (l.length || 1);
      const mae = played.length ? played.reduce((s, x) => s + Math.abs(x.e.fv - x.v), 0) / played.length : null, predAvg = played.length ? played.reduce((s, x) => s + x.e.fv, 0) / played.length : null;
      res.push({ r, ver: snap.modelParams && snap.modelParams.version, pairs: n ? ok / n : null, n, sureP: sure.length ? sure.filter(x => x.v != null).length / sure.length : null, outP: out.length ? out.filter(x => x.v != null).length / out.length : null, top: avgV(top), all: avgV(played), cnt: played.length, mae, predAvg, cal, rb, fb, day, votoP: played.length ? played.reduce((s, x) => s + x.e.pure, 0) / played.length : null, votoR: played.length ? played.reduce((s, x) => s + x.mv, 0) / played.length : null });
    } catch (e) { }
  }
  DATA = keep.DATA; buildContext(); VRES = res; renderHistory(); // ora si conoscono le versioni del modello delle giornate
  renderVersionSummary(res);
  if (!res.length) { el.innerHTML = `<p class="muted">Non riesco a leggere i dati salvati delle giornate passate.</p>`; return; }
  const avg = k => { const l = res.filter(x => x[k] != null); return l.reduce((s, x) => s + x[k], 0) / (l.length || 1); };
  const hv = $("#home-verify"), last = res[0];
  if (hv && last && last.pairs != null) {
    hv.innerHTML = `<span class="k">Quanto ci ha preso, ${last.r}ª giornata</span>
      <div class="hv"><span class="hv-n">${pct(last.pairs)}</span><span class="hv-t">dei testa a testa tra giocatori dello stesso ruolo indovinati. A caso sarebbe il 50%.</span></div>
      <span class="muted small">I 30 più consigliati hanno preso ${f2(last.top)} di media, contro ${f2(last.all)} di tutti.${res.length > 1 ? ` Media delle ultime ${res.length}: ${pct(avg("pairs"))}.` : ""}</span>`;
    hv.hidden = false;
  }
  const sgnT = d => `<span class="${Math.abs(d) < 0.1 ? "" : d > 0 ? "pos" : "neg"}">${Math.abs(d) < 0.05 ? "0" : (d > 0 ? "+" : "−") + f2(Math.abs(d))}</span>`;
  el.innerHTML = `<div class="ver-sum">
      <div><div class="k">Fantavoto: previsto / vero</div><div class="duel-num">${f2(avg("predAvg"))} <small>/ ${f2(avg("all"))}</small></div><div class="muted small">media di tutti i giocatori che hanno preso voto. Errore medio sul singolo: ±${f2(avg("mae"))}.</div></div>
      <div><div class="k">Voto in pagella: previsto / vero</div><div class="duel-num">${f2(avg("votoP"))} <small>/ ${f2(avg("votoR"))}</small></div><div class="muted small">senza bonus e malus.</div></div>
      <div><div class="k">I 30 più consigliati</div><div class="duel-num">${f2(avg("top"))}</div><div class="muted small">fantavoto medio vero, contro ${f2(avg("all"))} di tutti.</div></div>
    </div>
    ${calHtml(res)}
    <table class="tbl ver"><thead><tr><th>Giornata</th><th class="n">Fantavoto<br><small>prev. / vero</small></th><th class="n">Errore</th><th class="n">Voto<br><small>prev. / vero</small></th></tr></thead><tbody>
    ${res.map(x => `<tr><td>${x.r}ª${x.ver ? ` <span class="muted small" title="Versione del modello usata per questa giornata">${esc(x.ver)}</span>` : ""}</td><td class="n">${x.predAvg != null ? `${f2(x.predAvg)} / ${f2(x.all)}` : "–"}</td><td class="n">${x.mae != null ? "±" + f2(x.mae) : "–"}</td><td class="n">${x.votoP != null ? `${f2(x.votoP)} / ${f2(x.votoR)}` : "–"}</td></tr>`).join("")}</tbody></table>`;
}

/* Storico: scostamenti del modello su tutta la Serie A (21/12) per reparto ed esito previsto; la calibrazione delle probabilità non si mostra più (sam) */
const CAL_BINS = [[0.01, 0.2], [0.2, 0.4], [0.4, 0.6], [0.6, 0.8], [0.8, 1.01]];
function calHtml(res) {
  const sum = (f) => res.reduce((acc, x) => { f(acc, x); return acc; }, {});
  const cal = CAL_BINS.map((b, i) => res.reduce((a, x) => { const c = x.cal && x.cal[i]; if (c) { a.n += c.n; a.pred += c.pred; a.real += c.real; } return a; }, { n: 0, pred: 0, real: 0 }));
  const rb = sum((a, x) => { for (const [k, v] of Object.entries(x.rb || {})) { const t = a[k] ??= { n: 0, pred: 0, real: 0 }; t.n += v.n; t.pred += v.pred; t.real += v.real; } });
  const fb = sum((a, x) => { for (const [k, v] of Object.entries(x.fb || {})) { const t = a[k] ??= { n: 0, pred: 0, real: 0 }; t.n += v.n; t.pred += v.pred; t.real += v.real; } });
  const dTxt = (d) => `<span class="${Math.abs(d) < 0.1 ? "" : d > 0 ? "pos" : "neg"}">${Math.abs(d) < 0.05 ? "0" : (d > 0 ? "+" : "−") + f2(Math.abs(d))}</span>`;
  const n = res.length, few = n < 4 ? `<p class="muted small">Con ${n === 1 ? "una sola giornata" : n + " giornate"} questi scarti sono in buona parte caso: diventano affidabili dopo 4-5 giornate.</p>` : "";
  return `<div class="cal-grid">
    <div><h3>Fantavoto per reparto</h3><table class="tbl ver"><thead><tr><th>Reparto</th><th class="n">Previsto</th><th class="n">Vero</th><th class="n">Scarto</th></tr></thead><tbody>
      ${ROLES.filter(r => rb[r]).map(r => { const t = rb[r]; return `<tr><td>${ROLE_NAME[r]} <span class="muted small">(${t.n})</span></td><td class="n">${f2(t.pred / t.n)}</td><td class="n">${f2(t.real / t.n)}</td><td class="n">${dTxt((t.real - t.pred) / t.n)}</td></tr>`; }).join("")}</tbody></table>
      <p class="muted small">Tra chi ha preso voto. Scarto positivo: il modello li ha sottovalutati.</p></div>
    <div><h3>Voto in pagella per esito previsto</h3><table class="tbl ver"><thead><tr><th>Squadra</th><th class="n">Previsto</th><th class="n">Vero</th><th class="n">Scarto</th></tr></thead><tbody>
      ${[["fav", "Favorita"], ["eq", "Equilibrio"], ["und", "Sfavorita"]].filter(([k]) => fb[k]).map(([k, l]) => { const t = fb[k]; return `<tr><td>${l} <span class="muted small">(${t.n})</span></td><td class="n">${f2(t.pred / t.n)}</td><td class="n">${f2(t.real / t.n)}</td><td class="n">${dTxt((t.real - t.pred) / t.n)}</td></tr>`; }).join("")}</tbody></table>
      <p class="muted small">Se le favorite hanno scarto negativo, il modello le sopravvaluta.</p></div>
  </div>${few}`;
}

/* ---------- storico: consigli contro voti reali ---------- */
/* Storico per lega e per squadra (21/12, sam): prima era uno solo per dispositivo, e cambiando lega
   il consiglio di una squadra sovrascriveva quello dell'altra nella stessa giornata. */
let HALL = store.get("ff-hist", null), VOTES = {}, HRES = {};
// lega: solo da Impostazioni; squadra: quella scelta nella Formazione (con "squadra della giornata" resta l'ultima scelta)
const histTeam = () => MODE !== "custom" && LEGA && LEGA.me ? LEGA.me : "La mia rosa";
const histKey = () => `${typeof LEGA_ID === "string" ? LEGA_ID : "l1"}|${histTeam()}`;
function histAll() {
  if (HALL) return HALL;
  // il vecchio storico unico va alla lega e alla squadra che hanno più giocatori in comune con quel consiglio
  HALL = {}; const old = store.get("ff-history", {});
  for (const [r, h] of Object.entries(old || {})) {
    if (!h || !h.xi) continue;
    const names = [...h.xi, ...(h.bench || [])].map(x => norm(x.name));
    let key = null, top = 0;
    for (const l of (typeof LEGHE !== "undefined" ? LEGHE : [])) for (const [t, list] of Object.entries((l.lega && l.lega.teams) || {})) {
      const set = new Set((list || []).map(n => norm(typeof n === "string" ? n : n && n.name)));
      const hit = names.filter(n => set.has(n)).length; if (hit > top) { top = hit; key = `${l.id}|${t}`; }
    }
    (HALL[top >= 8 ? key : histKey()] ??= {})[r] = h;
  }
  store.set("ff-hist", HALL);
  return HALL;
}
const HIST_ = (k = histKey()) => histAll()[k] ??= {};
const histLabel = k => { const [id, t] = k.split("|"); const l = typeof LEGHE !== "undefined" && LEGHE.find(x => x.id === id); return l && LEGHE.length > 1 ? `${t} · ${lgName(l)}` : t; };
/* Storico stabile (21/12, sam): il consiglio di una giornata è l'ultimo calcolato PRIMA del calcio d'inizio della prima partita,
   con le formazioni ufficiali di quella partita se già uscite. Per questo, a giornata iniziata:
   - un consiglio salvato con dati più vecchi viene ricalcolato con il blocco di giornata (data/lock) e la STESSA rosa che aveva allora
     (nomi salvati nel consiglio), così scambi fatti dopo e file aggiornati non lo spostano;
   - un consiglio mancante si ricostruisce con la rosa attuale solo se il file rose è stato caricato prima di quel calcio d'inizio
     (se no la rosa potrebbe già contenere scambi successivi e il risultato sarebbe falso). */
async function rebuildHistory() {
  if (typeof LEGHE === "undefined") return false;
  const all = histAll(), cand = Object.keys(VOTES).map(Number).filter(r => r >= 16);
  if (DATA && !cand.includes(DATA.round)) cand.push(DATA.round);
  const locks = {};
  for (const r of cand) { try { const x = await fetch(`data/lock/${r}.json`, { cache: "no-cache" }); if (x.ok) { const L = await x.json(); if (L && Array.isArray(L.players)) locks[r] = L; } } catch (e) { } }
  const kick = r => { const L = locks[r]; return L ? Math.min(...(L.fixtures || []).filter(f => f.round === r).map(f => Date.parse(f.date)).filter(Boolean)) : Infinity; };
  const jobs = [];
  for (const [k, hist] of Object.entries(all)) for (const [rs, h] of Object.entries(hist)) {
    const r = +rs, L = locks[r]; if (!L || h.lk || !(Date.now() >= kick(r))) continue;
    if (Date.parse(L.updated || 0) > Date.parse(h.at || 0)) { const l = LEGHE.find(x => x.id === k.split("|")[0]); jobs.push({ k, r, kind: "stale", l, h }); }
  }
  for (const l of LEGHE) { const lg = l.lega; if (!lg || !lg.me || !lg.teams || !lg.teams[lg.me]) continue;
    const k = `${l.id}|${lg.me}`;
    for (const r of cand) if (locks[r] && Date.now() >= kick(r) && !(all[k] && all[k][r]) && (lg.at || 0) <= kick(r)) jobs.push({ k, r, kind: "miss", l }); }
  if (!jobs.length) return false;
  const keep = { DATA, PL, BYID, CTX, S, MODE, LAST }; let n = 0;
  try {
    for (const { l, k, r, kind, h } of jobs) {
      const L = locks[r];
      DATA = L; PL = L.players.filter(p => ROLES.includes(p.role)); BYID = new Map(PL.map(p => [p.id, p]));
      S = Object.assign(structuredClone(DEFAULTS), (l && l.rules) || {}); S.bm = Object.assign({}, DEFAULTS.bm, S.bm || {}); S.odds = true; S.home = null;
      if (h && h.mods) S.mods = h.mods.slice();
      MODE = "lega"; buildContext();
      let found;
      if (kind === "stale") {
        const byF = new Map(PL.filter(p => p.fid).map(p => [p.fid, p])), seen = new Set(); found = [];
        for (const x of [...h.xi, ...h.bench]) { const p = (x.fid && byF.get(x.fid)) || PL.find(q => q.role === x.role && norm(q.name) === norm(x.name)); if (p && !seen.has(p.id)) { seen.add(p.id); found.push(p); } }
        if (found.length < Math.max(11, (h.xi.length + h.bench.length) - 3)) continue; // rosa non ritrovata nel blocco: meglio non toccarlo
      } else found = matchNames(l.lega.teams[l.lega.me]).found;
      const list = found.map(p => ({ p: Object.assign({}, p, { key: p.id }), e: null })); list.forEach(x => x.e = evaluate(x.p));
      const best = optimizeB(list); if (!best) continue;
      const inXI = new Set(best.xi.map(x => x.p.key));
      const pack = x => ({ fid: x.p.fid || null, name: x.p.name, role: x.p.role, pts: +(x.e.pts || 0).toFixed(2), fv: +(x.e.fv || 0).toFixed(2), pp: Math.round((x.e.pp || 0) * 100), vp: +(x.e.pure || 0).toFixed(2) });
      (all[k] ??= {})[r] = { at: L.updated || new Date().toISOString(), lk: true, ver: MP().version, mo: best.mo, cap: best.cap ? best.cap.x.p.name : null, mods: S.mods.slice(), rebuilt: kind === "miss",
        xi: best.xi.map(pack), bench: ROLES.flatMap(ro => best.by[ro].filter(x => !inXI.has(x.p.key))).map(pack) };
      n++;
    }
  } catch (e) { console.error(e); }
  ({ DATA, PL, BYID, CTX, S, MODE, LAST } = keep); buildContext();
  if (n) store.set("ff-hist", HALL);
  return n > 0;
}
function saveHistory(best, list) {
  if (!best || !DATA) return;
  const first = DATA.fixtures.filter(f => f.round === DATA.round).map(f => Date.parse(f.date)).sort((a, b) => a - b)[0];
  if (!first || Date.now() > first) return; // a giornata iniziata il consiglio resta quello salvato
  if (HIST_()[DATA.round] && HIST_()[DATA.round].lk) return;
  const inXI = new Set(best.xi.map(x => x.p.key));
  const pack = x => ({ fid: x.p.fid || null, name: x.p.name, role: x.p.role, pts: +(x.e.pts || 0).toFixed(2), fv: +(x.e.fv || 0).toFixed(2), pp: Math.round((x.e.pp || 0) * 100), vp: +(x.e.pure || 0).toFixed(2) });
  HIST_()[DATA.round] = { at: new Date().toISOString(), ver: MP().version, mo: best.mo, cap: best.cap ? best.cap.x.p.name : null, mods: S.mods.slice(),
    xi: best.xi.map(pack), bench: ROLES.flatMap(r => best.by[r].filter(x => !inXI.has(x.p.key))).map(pack) };
  store.set("ff-hist", HALL);
}
function renderHistory() {
  const el = $("#hist-out"); if (!el) return;
  const all = histAll(), HIST = all[histKey()] || {}; HRES = {};
  // squadra scelta adesso e senza consiglio salvato per giornate già giocate: lo si ricostruisce (una volta sola per squadra)
  const hk = histKey(); REBT[hk] ??= 0;
  if (REBT[hk] < 1 && Object.keys(VOTES).length) { REBT[hk] = 1; rebuildHistory().then(ch => { if (ch && histKey() === hk) renderHistory(); }).catch(() => { }); }
  const rounds = Object.keys(HIST).map(Number).filter(r => VOTES[r]).sort((a, b) => b - a);
  if (!rounds.length) {
    el.innerHTML = `<div class="h-empty"><b>Il primo confronto arriva dopo la ${DATA.round}ª giornata.</b><span class="muted small">Quando escono i voti vedrai quanti punti ha fatto l'undici consigliato e quanti ne potevi fare.</span></div>`;
    renderHistSummary(); return;
  }
  const cards = rounds.map(r => {
    const h = HIST[r], V = VOTES[r];
    const fv = x => (x.fid && V[x.fid] && V[x.fid][0] !== 55) ? V[x.fid][1] : null;
    const pg = x => (x.fid && V[x.fid] && V[x.fid][0] !== 55) ? V[x.fid][0] : null; // voto in pagella
    const used = new Set(); let tot = 0, vpS = 0, vrS = 0, vn = 0;
    const recR = { P: 0, D: 0, C: 0, A: 0 };
    const rows = h.xi.map(x => {
      let v = fv(x), sub = null;
      if (v == null) { sub = h.bench.find(b => b.role === x.role && !used.has(b.name) && fv(b) != null); if (sub) { used.add(sub.name); v = fv(sub); } }
      tot += v ?? 0; recR[x.role] += v ?? 0;
      if (x.vp != null && pg(x) != null) { vpS += x.vp; vrS += pg(x); vn++; }
      const cls = v == null ? "sv" : v >= 7 ? "hi" : v < 6 ? "lo" : "";
      return `<li class="${cls}"><span class="rb ${x.role}">${x.role}</span><span class="h-nm">${esc(x.name)}${sub ? `<small>→ ${esc(sub.name)}</small>` : ""}${h.cap === x.name ? ` <span class="cap">C</span>` : ""}</span><b>${v != null ? f1(v) : "s.v."}</b></li>`;
    });
    // la migliore formazione col senno di poi, tra i giocatori della rosa che hanno preso voto
    const pool = [...h.xi, ...h.bench].filter(x => fv(x) != null);
    let bestTot = 0, bestMo = "", bestR = null;
    for (const mo of (h.mods || S.mods)) { const [d, c, a] = mo.split("-").map(Number), need = { P: 1, D: d, C: c, A: a }; let t = 0, ok = true; const tr = {};
      for (const ro of ROLES) { const v = pool.filter(x => x.role === ro).map(fv).sort((p, q) => q - p).slice(0, need[ro]); if (v.length < need[ro]) ok = false; tr[ro] = v.reduce((s, x) => s + x, 0); t += tr[ro]; }
      if (ok && t > bestTot) { bestTot = t; bestMo = mo; bestR = tr; } }
    const gap = bestTot - tot, resa = bestTot ? tot / bestTot : 0;
    const pred = h.xi.every(x => x.pts != null) ? h.xi.reduce((s, x) => s + x.pts, 0) : null;
    HRES[r] = { tot, best: bestTot, pred, vp: vn ? vpS / vn : null, vr: vn ? vrS / vn : null };
    const roleHtml = bestR ? `<div class="h-roles">${ROLES.map(ro => { const g = recR[ro] - bestR[ro]; return `<div class="h-role"><span class="rb ${ro}">${ro}</span><span class="h-bar"><i style="width:${bestR[ro] ? clamp(recR[ro] / bestR[ro], 0, 1) * 100 : 100}%"></i></span><b class="${g < -1.5 ? "neg" : ""}">${Math.abs(g) < 0.05 ? "pieno" : (g > 0 ? "+" : "−") + f1(Math.abs(g))}</b></div>`; }).join("")}</div>` : "";
    const missed = h.bench.filter(b => fv(b) != null).sort((a, b) => fv(b) - fv(a)).slice(0, 3);
    return `<article class="hist">
      <header class="hist-h"><span class="h-round">${r}ª</span><div><b>${esc(h.mo)}</b><span class="muted small">${h.cap ? "capitano " + esc(h.cap) : ""}${(h.ver || LOCKP[r]) ? ` · modello ${esc(h.ver || LOCKP[r])}` : ""}${h.rebuilt ? ` · ricostruito dai dati del calcio d'inizio` : h.lk ? ` · con le ufficiali del calcio d'inizio` : ""}</span></div>
        <span class="h-gap ${!bestTot ? "" : gap < 3 ? "ok" : "bad"}">${!bestTot ? "n.d." : gap <= 0.05 ? "Perfetta" : "−" + f1(gap)}</span></header>
      <div class="h-score"><div><span class="k">Consigliata</span><b>${f1(tot)}</b></div><div class="h-meter" role="img" aria-label="Resa ${pct(resa)}"><i style="width:${resa * 100}%"></i><span>${pct(resa)} del possibile</span></div><div class="r"><span class="k">Ideale${bestMo ? " " + bestMo : ""}</span><b>${f1(bestTot)}</b></div></div>
      <p class="h-line">${pred != null ? `Il modello prevedeva <b>${f1(pred)}</b>, hai fatto <b>${f1(tot)}</b>. ` : ""}${vn ? `Voto medio dei titolari: previsto <b>${f2(vpS / vn)}</b>, vero <b>${f2(vrS / vn)}</b>.` : ""}</p>
      ${roleHtml}
      <details class="h-more"><summary>Undici e panchina</summary><ol class="h-xi">${rows.join("")}</ol>
      ${missed.length ? `<p class="muted small">Migliori rimasti in panchina: ${missed.map(b => `${esc(b.name)} ${f1(fv(b))}`).join(", ")}</p>` : ""}</details></article>`;
  });
  el.innerHTML = cards.join("");
  renderHistSummary();
}
/* riepilogo: quanto si è avvicinato il modello all'ideale, per la squadra della giornata (tutta la Serie A) e per la squadra scelta */
let VRES = [], REBT = {};
function renderHistSummary() {
  const el = $("#hist-sum"); if (!el) return;
  const l = typeof LEGHE !== "undefined" && LEGHE.find(x => x.id === LEGA_ID);
  const who = `<div class="h-ctx"><b>${esc(histTeam())}</b>${l && LEGHE.length > 1 ? ` · ${esc(lgName(l))}` : ""}<span class="muted small">Cambi lega da Impostazioni e squadra dalla Formazione.</span></div>`;
  const rs = [...new Set([...VRES.map(x => x.r), ...Object.keys(HRES).map(Number)])].sort((a, b) => b - a);
  if (!rs.length) { el.innerHTML = who; return; }
  const D = Object.fromEntries(VRES.map(x => [x.r, x.day]));
  const agg = (get) => { const l = rs.map(get).filter(x => x && x.best); if (!l.length) return null; const m = f => { const v = l.map(f).filter(x => x != null); return v.length ? v.reduce((s, x) => s + x, 0) / v.length : null; };
    const t = l.reduce((s, x) => s + x.tot, 0), b = l.reduce((s, x) => s + x.best, 0);
    return { n: l.length, tot: m(x => x.tot), best: m(x => x.best), resa: b ? t / b : 0, pred: m(x => x.pred), vp: m(x => x.vp), vr: m(x => x.vr) }; };
  const A = agg(r => D[r]), B = agg(r => HRES[r]);
  const dl = (d) => `<span class="${Math.abs(d) < 0.5 ? "" : d > 0 ? "pos" : "neg"}">${Math.abs(d) < 0.05 ? "0" : (d > 0 ? "+" : "−") + f1(Math.abs(d))}</span>`;
  const card = (t, sub, a) => `<div class="hs-card"><span class="k">${t}</span>${a ? `<b class="hs-big">${f1(a.tot)}</b><span class="hs-sub">fantavoti veri dell'undici consigliato${a.pred != null ? `, il modello ne prevedeva ${f1(a.pred)} (${dl(a.tot - a.pred)})` : ""}</span>
      <div class="hs-n">${a.vp != null ? `<div><span>Voto previsto</span><b>${f2(a.vp)}</b></div><div><span>Voto vero</span><b>${f2(a.vr)}</b></div>` : ""}<div><span>Ideale</span><b>${f1(a.best)}</b><small>${pct(a.resa)}</small></div></div>` : `<span class="hs-sub">${sub}</span><span class="muted small">Ancora nessuna giornata completa con voti.</span>`}</div>`;
  el.innerHTML = who + `<div class="hs-grid">${card("Squadra della giornata", "l'undici migliore di tutta la Serie A", A)}${card("La tua squadra", "l'undici della tua rosa", B)}</div>
    <table class="tbl ver hs-tbl"><thead><tr><th>Giornata</th><th class="n">Squadra della giornata<br><small>previsto / vero</small></th><th class="n">La tua squadra<br><small>previsto / vero</small></th></tr></thead><tbody>
    ${rs.map(r => { const d = D[r], h = HRES[r], c = x => x && x.best ? `${x.pred != null ? f1(x.pred) : "–"} / <b>${f1(x.tot)}</b> <small class="muted">${pct(x.tot / x.best)} dell'ideale</small>` : "–"; return `<tr><td>${r}ª</td><td class="n">${c(d)}</td><td class="n">${c(h)}</td></tr>`; }).join("")}</tbody></table>
    <p class="muted small">L'ideale è la formazione migliore possibile col senno di poi: per la Serie A intera è sempre molto alto, quindi conta più quanto si avvicina il previsto al vero.${rs.length < 4 ? ` Con ${rs.length === 1 ? "una sola giornata" : rs.length + " giornate"} sono numeri ancora ballerini.` : ""}</p>`;
}
let LAST = null;
window.FF = window.FF || {}; Object.defineProperty(window.FF, "last", { get: () => LAST }); window.FF.bench = () => LAST && LAST.best ? benchOrder(LAST.best) : []; // usato dal promemoria Telegram

/* ---------- sfida contro l'avversario ---------- */
// punteggio di squadra previsto: chi non gioca viene sostituito da un panchinaro da circa 5,5
function teamScore(best) {
  if (!best) return null;
  let s = 0; for (const x of best.xi) s += x.e.pp * x.e.fv + (1 - x.e.pp) * 5.5;
  return s + (best.md || 0) + (best.cap ? best.cap.v : 0);
}
const goals = pts => pts < S.g1 ? 0 : Math.floor((pts - S.g1) / S.gStep) + 1;
// strategia per la sfida: quanto può oscillare il fantavoto di un giocatore (bonus, gol subiti, rischio che non giochi)
function spread(x) {
  const e = x.e; if (!e.m || !e.pp) return 0;
  const bm = S.bm, pp = e.pp;
  let v = 0.36 + bm.gol * bm.gol * (e.xG || 0) + bm.ass * bm.ass * (e.xA || 0);
  if (x.p.role === "P") v += (bm.golSub || -1) ** 2 * (e.m.xa || 1) + (bm.cs || 1) ** 2 * e.cs * (1 - e.cs);
  return Math.sqrt(pp * v + pp * (1 - pp) * (e.fv - 5) ** 2);
}
// sfavorito: meglio chi può fare il colpo; favorito: meglio chi è sicuro. Si cambiano solo le scelte vicine.
function strategy(pw) {
  if (!LAST || !LAST.best) return null;
  const mode = pw < 0.45 ? "risk" : pw > 0.55 ? "safe" : null;
  if (!mode) return { mode };
  const lam = mode === "risk" ? 0.35 : -0.25;
  const copies = LAST.list.map(x => ({ p: x.p, e: { ...x.e, pts: x.e.pts + lam * spread(x) }, orig: x }));
  const alt = optimize(copies); if (!alt) return { mode, swaps: [] };
  const inB = new Set(LAST.best.xi.map(x => x.p.key)), inA = new Set(alt.xi.map(x => x.p.key));
  const outs = LAST.best.xi.filter(x => !inA.has(x.p.key)), ins = alt.xi.filter(x => !inB.has(x.p.key)).map(x => x.orig);
  const swaps = [];
  for (const i of ins) { const k = outs.findIndex(o => o.p.role === i.p.role); const o = k >= 0 ? outs.splice(k, 1)[0] : outs.shift(); swaps.push({ i, o }); }
  return { mode, swaps, mo: alt.mo !== LAST.best.mo ? alt.mo : null };
}
function strategyHtml(st, pw, short) {
  if (!st) return "";
  if (!st.mode) return short ? "" : `<div class="strat eq"><b>Partita equilibrata</b><p>Siete quasi alla pari: va benissimo la formazione consigliata, senza rischiare di più né di meno.</p></div>`;
  const risk = st.mode === "risk";
  const why = x => risk ? `più occasioni di bonus (${x.p.role === "P" ? `porta imbattuta ${pct(x.e.cs)}` : `${f2(x.e.xG + x.e.xA)} gol+assist attesi`})` : `più sicuro (gioca ${alP(x.e.pp)})`;
  const sw = st.swaps.map(({ i, o }) => `<li><span class="sw-in" title="Entra">${esc(i.p.name)}</span><span class="sw-x" aria-label="al posto di">⇄</span><span class="sw-out" title="Esce">${o ? esc(o.p.name) : "–"}</span><span class="sw-why">${why(i)}</span></li>`).join("");
  if (short) return st.swaps.length ? `<span class="tz-strat">${risk ? "Sei sfavorito: rischia" : "Sei favorito: vai sul sicuro"}, ${esc(st.swaps[0].i.p.name)} al posto di ${st.swaps[0].o ? esc(st.swaps[0].o.p.name) : "–"}${st.swaps.length > 1 ? ` e altri ${st.swaps.length - 1}` : ""}</span>` : "";
  return `<div class="strat ${st.mode}"><b>${risk ? `Sei sfavorito (${pct(pw)}): conviene rischiare` : `Sei favorito (${pct(pw)}): conviene andare sul sicuro`}</b>
    <p>${risk ? "Per ribaltare il pronostico servono bonus: nelle scelte in bilico meglio chi può segnare o fare assist, anche se è un po' meno sicuro." : "Ti basta non sbagliare: nelle scelte in bilico meglio chi gioca di sicuro e prende un voto stabile, anche se fa meno bonus."}</p>
    ${st.swaps.length ? `<ul class="strat-sw">${sw}</ul>${st.mo ? `<p class="muted small">Con questi cambi il modulo diventa ${st.mo}.</p>` : ""}` : `<p class="muted small">La formazione consigliata è già la più adatta: nessun cambio.</p>`}</div>`;
}
function renderDuel() {
  const el = $("#duel-out"); if (!el) return;
  const mine = LAST && LAST.best;
  const ol = rosaPlayers(OPP).filter(p => !p.missing).map(p => ({ p, e: evaluate(p) }));
  const ob = optimizeB(ol);
  const tz = $("#home-duel");
  const teaser = (html) => { if (tz) { tz.innerHTML = html; tz.hidden = !html; } };
  if (!OPP.length) { el.innerHTML = `<p class="muted">Importa la rosa del tuo avversario di giornata per vedere chi è favorito.</p>`; teaser(MODE === "top" ? "" : `<span class="k">Sfida di giornata</span><b>Scegli il tuo avversario</b><span class="muted small">e scopri chi è favorito</span>`); return; }
  if (!mine || !ob) { el.innerHTML = `<p class="muted">Servono due rose complete per un modulo ammesso.</p>`; teaser(""); return; }
  const venue = store.get("ff-venue", "casa");
  const a = teamScore(mine) + (venue === "casa" ? (S.fc || 0) : 0), b = teamScore(ob) + (venue === "fuori" ? (S.fc || 0) : 0), SD = 9;
  const pw = ncdf((a - b) / SD);
  const ga = goals(a), gb = goals(b);
  // esito in gol (vinci, pari, perdi) dalle soglie della lega: punteggi delle due squadre ~ normali indipendenti
  const out3 = (() => { const sd = SD / Math.SQRT2, st = 0.5, n = Math.ceil(4 * sd / st); let W = 0, D = 0, L = 0, tot = 0; const pd = k => Math.exp(-((k * st) ** 2) / (2 * sd * sd));
    for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) { const w = pd(i) * pd(j), g1 = goals(a + i * st), g2 = goals(b + j * st); tot += w; if (g1 > g2) W += w; else if (g1 < g2) L += w; else D += w; }
    return [W / tot, D / tot, L / tot]; })();
  const P3 = pct3(out3);
  const oppName = LEGA && LEGA.opp ? LEGA.opp : "il tuo avversario";
    teaser(`<span class="k">Sfida di giornata${LEGA && LEGA.comps && LEGA.comps.length > 1 ? " · " + esc(compCur().name) : ""}${venue === "casa" && LEGA && LEGA.oppRound ? ", in casa" : venue === "fuori" && LEGA && LEGA.oppRound ? ", fuori casa" : ""}</span>
    <b>Contro ${esc(oppName)}</b>
    <span class="tz-bar" role="img" aria-label="Vinci ${P3[0]}"><i style="width:${out3[0] * 100}%"></i></span>
    <span class="tz-row"><span><b class="tz-n">${P3[0]}</b> vittoria · ${P3[1]} pari</span><span class="muted small">${P3[2]} sconfitta</span></span>`);
  const meN = LEGA && LEGA.me && MODE === "lega" ? LEGA.me : "La tua squadra", opN = LEGA && LEGA.opp ? LEGA.opp : "Avversario";
  el.innerHTML = `<div class="score" aria-label="Risultato previsto ${ga} a ${gb}"><div class="sc-t"><span>${esc(meN)}</span><small>${venue === "casa" ? "in casa" : venue === "fuori" ? "fuori casa" : ""}</small></div><div class="sc-n">${ga}<i>–</i>${gb}</div><div class="sc-t r"><span>${esc(opN)}</span><small>${venue === "fuori" ? "in casa" : venue === "casa" ? "fuori casa" : ""}</small></div></div>
    <div class="duel-bar d3" role="img" aria-label="Vinci ${P3[0]}, pareggio ${P3[1]}, perdi ${P3[2]}"><div class="w" style="flex:${out3[0]} 1 0"><b>Tu ${P3[0]}</b></div><div class="d" style="flex:${out3[1]} 1 0"><b>Pari ${P3[1]}</b></div><div class="l" style="flex:${out3[2]} 1 0"><b>Avv. ${P3[2]}</b></div></div>
    <p class="muted small">Probabilità di vincere, pareggiare o perdere la sfida in gol, con entrambe le formazioni consigliate. I gol seguono le soglie della lega: ${String(S.g1).replace(".", ",")} punti per il primo gol, poi uno ogni ${String(S.gStep).replace(".", ",")}.</p>
    ${S.fc ? `<label class="lbl" for="venue">Nella sfida di Fantacalcio giochi</label><select id="venue"><option value="casa"${venue === "casa" ? " selected" : ""}>In casa (+${f1(S.fc)} a te)</option><option value="fuori"${venue === "fuori" ? " selected" : ""}>Fuori casa (+${f1(S.fc)} all'avversario)</option><option value="neutro"${venue === "neutro" ? " selected" : ""}>Campo neutro</option></select>` : ""}
    ${pairsHtml(mine, ob, meN, opN)}`;
  const vs = $("#venue"); if (vs) vs.onchange = () => { store.set("ff-venue", vs.value); renderDuel(); };
}

/* ---------- render ---------- */

function fig(x, best) {
  const p = x.p, c = COLORS[p.team] || ["#0b3d91", "#fff"], m = x.e.m;
  const isC = best.cap && best.cap.x === x, isV = best.vice && best.vice.x === x;
  return `<button class="fig${SEL === p.key ? " on" : ""}" data-k="${esc(p.key)}" aria-label="${esc(p.name)}, titolare, gioca ${alP(x.e.pp)}">
    <span class="tm" style="background:${c[0]};color:${c[1]}">${m ? (m.home ? crestImg(p.team) + `<i class="tvs">–</i>` + crestImg(m.opp) : crestImg(m.opp) + `<i class="tvs">–</i>` + crestImg(p.team)) : esc(p.team)}</span>
    <span class="rl">${p.role}</span>${isC ? '<span class="arm" title="Capitano">C</span>' : isV ? '<span class="arm v" title="Vice">V</span>' : ""}
    <span class="fr">${face(p)}</span><span class="nm${p.name.length > 12 ? " xl" : p.name.length > 9 ? " l" : ""}">${absIcon(p)}${esc(p.name)}</span>
    <span class="vs">${m ? "gioca " + alP(x.e.pp) : "non gioca"}</span></button>`;
}
function renderPitch(best) {
  const el = $("#pitch"); el.querySelectorAll(".prow,.empty-p").forEach(n => n.remove());
  if (!best) {
    el.insertAdjacentHTML("beforeend", `<div class="empty-p"><b>Serve una rosa completa.</b><br>Per un modulo ti servono almeno 1 portiere, 3 difensori, 3 centrocampisti e 1 attaccante in base ai moduli ammessi. Aggiungi giocatori qui sotto o carica la rosa di esempio.</div>`);
    return;
  }
  el.insertAdjacentHTML("beforeend", ["A", "C", "D", "P"].map(r => `<div class="prow">${best.xi.filter(x => x.p.role === r).map(x => fig(x, best)).join("")}</div>`).join(""));
}
function renderBoard(best) {
  const el = $("#board");
  if (!best) { el.innerHTML = `<div class="big"><span class="k">Modulo consigliato</span><span class="num">–</span></div>`; return; }
  const capTxt = S.cap === "no" ? "Disattivato" : esc(best.cap.x.p.name);
  const capSub = S.cap === "no" ? "" : `vice ${esc(best.vice ? best.vice.x.p.name : "–")}`;
  const mdOn = S.md && best.need.D >= (S.mdMin || 4);
  el.innerHTML = `
    <div class="big"><div><div class="k">Modulo</div><div class="num">${best.mo}</div></div></div>
    <div><div class="k">Capitano</div><div class="v">${capTxt}<small>${capSub}</small></div></div>
    <div><div class="k">Mod. difesa<span class="k-m"> · prob. bonus</span></div><div class="v">${S.md ? (mdOn ? (best.mdP != null ? pct(best.mdP) : "–") : "Non attivo") : "Disattivato"}<small>${S.md ? (mdOn ? "che scatti almeno +1" : "serve la difesa a 4 o 5") : "attivalo nelle regole"}</small></div></div>`;
}
// voto di un giocatore in una giornata: se ha cambiato squadra, il voto è sotto la squadra di allora
function voteOf(r, fid) {
  const V = VOTES[r]; if (!V || !fid) return null; if (V[fid]) return V[fid];
  const s = "/" + fid.split("/")[1]; if (PL.filter(p => p.fid && p.fid.endsWith(s)).length !== 1) return null;
  const k = Object.keys(V).filter(k => k.endsWith(s)); return k.length === 1 ? V[k[0]] : null;
}
function benchOrder(best) {
  const inXI = new Set(best.xi.map(x => x.p.key));
  return ROLES.flatMap(r => benchSort(best.by[r].filter(x => !inXI.has(x.p.key))));
}
function benchSort(l) {
  // ordine della panchina come va messo su Leghe: un panchinaro entra solo se gioca (chi non ha voto viene saltato),
  // quindi conta il fantavoto SE gioca, non pesato sulla probabilità; chi gioca poco (<25%) va in fondo.
  // A parità (entro 0,15) passa avanti chi porta più bonus: dalla panchina serve chi può segnare o fare assist.
  const bKey = x => !x.e.m || x.p.abs ? -99 : (x.e.pp < 0.25 ? -50 : 0) + x.e.fv;
  const bSort = (a, b) => { const d = bKey(b) - bKey(a); return Math.abs(d) > 0.15 ? d : (b.e.bonus || 0) - (a.e.bonus || 0) || d; };
  return l.slice().sort(bSort);
}
function renderBench(best, list) {
  const el = $("#bench");
  if (!best) { el.innerHTML = ""; return; }
  const bench = benchOrder(best);
  const note = x => x.p.abs ? ABS[x.p.abs] : !x.e.m ? "non gioca" : "gioca " + alP(x.e.pp);
  const li = x => { const n = note(x); return `<li tabindex="0" role="button" data-k="${esc(x.p.key)}" class="${x.p.abs || !x.e.m ? "out" : ""}" aria-label="Scheda di ${esc(x.p.name)}${n ? ", " + n : ""}"><b>${absIcon(x.p)}${esc(x.p.name)}</b><span class="n2">${ppTxt(x)}</span></li>`; };
  el.innerHTML = bench.length ? `<h3>Panchina</h3><p class="bn-lead">Ordine di subentro. La percentuale è la probabilità che giochi.</p><div class="bn2">${ROLES.map(r => { const b = bench.filter(x => x.p.role === r); return b.length ? `<div class="bg2"><span class="rb ${r}">${r}</span><ol class="bl2">${b.map(li).join("")}</ol></div>` : ""; }).join("")}</div>` : "";
}

function crest(t, c) {
  c = c || COLORS[t] || ["#0b3d91", "#fff"];
  const dot = `<span class="tc" style="background:${c[0]};box-shadow:inset 0 0 0 2px ${c[1]}33"></span>`;
  const id = DATA.crests?.[t];
  if (!id) return dot;
  return `<span class="crest"><img src="https://images.fotmob.com/image_resources/logo/teamlogo/${encodeURIComponent(id)}.png" alt="" loading="lazy" onerror="this.parentNode.outerHTML='${dot.replace(/"/g, "&quot;")}'"></span>`;
}
function renderFixtures() {
  const seen = new Set(), out = [];
  for (const [t, g] of Object.entries(CTX.games)) { if (seen.has(g.g)) continue; seen.add(g.g); out.push(g.g); }
  out.sort((a, b) => (a.f.date || "").localeCompare(b.f.date || ""));
  const form = t => (DATA.teams[t]?.form || "").slice(-5).split("").map(c => `<i class="${c}">${c}</i>`).join("");
  const fmt = d => d ? new Date(d).toLocaleString("it-IT", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "";
  const day = d => d ? new Date(d).toLocaleDateString("it-IT", { weekday: "long", day: "numeric", month: "long" }) : "Data da definire";
  const hh = d => d ? new Date(d).toLocaleTimeString("it-IT", { hour: "2-digit", minute: "2-digit" }) : "";
  const dots = t => (DATA.teams[t]?.form || "").slice(-5).split("").map(c => `<i class="${c}"></i>`).join("");
  const formLbl = t => { const f = (DATA.teams[t]?.form || "").slice(-5); return f ? `ultime 5: ${f.split("").map(c => ({ V: "vittoria", N: "pareggio", P: "sconfitta" })[c]).join(", ")}` : ""; };
  const row = (t, xg, p, fav) => { const c = COLORS[t] || ["#0b3d91", "#fff"]; return `<div class="tr${fav ? " fav" : ""}">
      ${crest(t, c)}<b class="tn">${esc(t)}</b>
      <span class="fd" title="${formLbl(t)}" aria-label="${formLbl(t)}">${dots(t)}</span>
      <span class="tx">${f1(xg)}</span><span class="tp">${p}</span></div>`; };
  const mine = (LAST && LAST.list) || [], inXI = new Set(LAST && LAST.best ? LAST.best.xi.map(x => x.p.key) : []);
  const opp = (typeof OPP !== "undefined" && OPP.length ? rosaPlayers(OPP).filter(p => !p.missing) : []);
  const oppN = LEGA && LEGA.opp ? LEGA.opp : "Avversario";
  const who = (t1, t2) => {
    const my = MODE === "top" ? [] : mine.filter(x => x.p.team === t1 || x.p.team === t2).sort((a, b) => b.e.pts - a.e.pts);
    const op = opp.filter(p => p.team === t1 || p.team === t2);
    return { my, op };
  };
  const chip = (p, extra, on) => `<button type="button" class="mx-p${on ? " on" : ""}" data-k="${esc(p.key || p.id)}"><span class="rb ${p.role}">${p.role}</span>${esc(p.name)}${extra}</button>`;
  // giocatori divisi per squadra di Serie A: prima quelli di casa, poi quelli in trasferta
  const byTeam = (arr, P, ch, f) => [f.home, f.away].map(t => { const a = arr.filter(x => P(x).team === t); return a.length ? `<div class="mx-tm">${crest(t)}<span class="mx-tn">${esc(t)}</span></div><div class="mx-row">${a.map(ch).join("")}</div>` : ""; }).join("");
  let html = `<p class="fx-leg"><span><span class="fd"><i class="V"></i><i class="N"></i><i class="P"></i></span> Forma: ultime 5 partite, la più recente a destra (verde vinta, grigio pari, rosso persa)</span><span><span class="pb2 lg"><i class="w"></i><i class="d"></i><i class="l"></i></span> Barra: vince la squadra di casa, pareggio, vince quella in trasferta</span></p>`, last = "";
  for (const g of out) {
    const dd = day(g.f.date); if (dd !== last) { html += `<h3 class="fx-day">${esc(dd)}</h3>`; last = dd; }
    const top = Math.max(g.w, g.l), W = who(g.f.home, g.f.away), P = pct3([g.w, g.d, g.l]);
    html += `<article class="mc2">
      <div class="mh"><span class="mtime">${esc(hh(g.f.date))}</span><span class="ml"><span>gol attesi</span><span>vince</span></span></div>
      ${row(g.f.home, g.lh, P[0], g.w === top && g.w > g.d)}
      ${row(g.f.away, g.la, P[2], g.l === top && g.l > g.d)}
      <div class="pb2" role="img" aria-label="Vittoria ${esc(g.f.home)} ${P[0]}, pareggio ${P[1]}, vittoria ${esc(g.f.away)} ${P[2]}"><i class="w" style="width:${g.w * 100}%"></i><i class="d" style="width:${g.d * 100}%"></i><i class="l" style="width:${g.l * 100}%"></i></div>
      <div class="mf"><span>Pareggio <b>${P[1]}</b></span>${W.my.length || W.op.length ? `<button type="button" class="mx-t" aria-expanded="false">${[W.my.length ? `${W.my.length} tuo${W.my.length > 1 ? "i" : ""}` : "", W.op.length ? `${W.op.length} dell'avversario` : ""].filter(Boolean).join(" · ")}</button>` : ""}</div>
      ${W.my.length || W.op.length ? `<div class="mx" hidden>${W.my.length ? `<div class="mx-g"><span class="mx-k">I tuoi</span>${byTeam(W.my, x => x.p, x => chip(x.p, ` <b>${ppTxt(x)}</b>`, inXI.has(x.p.key)), g.f)}</div>` : ""}${W.op.length ? `<div class="mx-g"><span class="mx-k">${esc(oppN)}</span>${byTeam(W.op, p => p, p => chip(p, "", false), g.f)}</div>` : ""}</div>` : ""}
    </article>`;
  }
  $("#fx").innerHTML = out.length ? html : `<p class="muted">Nessuna partita trovata per la prossima giornata.</p>`;
}

function renderSources() {
  const d = new Date(DATA.updated);
  $("#upd").textContent = `Ultimo aggiornamento: ${d.toLocaleString("it-IT", { dateStyle: "long", timeStyle: "short" })}. I dati si aggiornano da soli ogni giorno.` + (DATA.seed ? " Questi sono i dati iniziali inseriti a mano." : "");
  const s = DATA.sources || {};
  const names = { fixtures: "Calendario e risultati", stats: "Voti, fantamedie, gol e cartellini", xg: "Expected goals", kp: "Assist attesi e occasioni create", odds: "Quote dei bookmaker (media di Bet365, Pinnacle, Betfair e altri)", lineups: "Probabili formazioni, infortunati e squalificati", lineups2: "Probabili formazioni (seconda fonte)", lineups3: "Probabili formazioni (terza fonte)", official: "Formazioni ufficiali (circa un'ora prima di ogni partita)", votes: "Voti delle giornate giocate (storico)" };
  $("#src").innerHTML = Object.entries(names).map(([k, n]) => { const x = s[k] || {}; return `<li><b><span class="dot${x.ok ? "" : " ko"}"></span>${n}</b><span class="muted small">${x.url ? `<a href="${esc(x.url)}" rel="noopener">${esc(x.name || x.url)}</a>` : esc(x.name || "non disponibile")}${x.note ? " · " + esc(x.note) : ""}</span></li>`; }).join("");
}

function renderHeader() {
  const dates = DATA.fixtures.filter(f => f.round === DATA.round).map(f => new Date(f.date)).sort((a, b) => a - b);
  const fmt = d => d.toLocaleDateString("it-IT", { day: "numeric", month: "long" });
  $("#title").textContent = `Chi schiero alla ${DATA.round}ª?`;
  let when = "";
  if (dates.length) {
    const a = dates[0], z = dates[dates.length - 1];
    when = a.getMonth() === z.getMonth() ? `dal ${a.getDate()} al ${fmt(z)}` : `dal ${fmt(a)} al ${fmt(z)}`;
    if (a.toDateString() === z.toDateString()) when = `il ${fmt(a)}`;
  }
  $("#subtitle").textContent = when ? `Si gioca ${when}.` : `Serie A ${DATA.season}`;
  $("#g-title").textContent = `Le partite della ${DATA.round}ª giornata`;
  renderCountdown();
}

/* ---------- impostazioni ---------- */
function renderSettings() {
  const sgn = v => (v > 0 ? "+" : "") + String(v).replace(".", ",");
  $("#bm").innerHTML = BM_LABELS.map(([k, l]) => `<label>${l}<input type="number" step="0.5" data-bm="${k}" value="${S.bm[k]}"></label>`).join("");
  $("#mods").innerHTML = MODULES.map(m => `<label><input type="checkbox" data-mod="${m}"${S.mods.includes(m) ? " checked" : ""}>${m}${STD_MODULES.includes(m) ? ' <span class="std" title="Modulo classico">•</span>' : ""}</label>`).join("");
  const bands = (k) => S[k].map(([v, p], i) => `<div class="band">da voto <input type="number" step="0.25" data-band="${k}" data-i="${i}" data-j="0" value="${v}"> vale <input type="number" step="0.5" data-band="${k}" data-i="${i}" data-j="1" value="${p}"> <button type="button" class="x" data-del="${k}" data-i="${i}" aria-label="Togli fascia">×</button></div>`).join("");
  $("#md-bands").innerHTML = bands("mdBands"); $("#cap-bands").innerHTML = bands("capBands");
  $("#o-mdmin").value = S.mdMin; $("#o-mdbase").value = S.mdBase; $("#o-capbase").value = S.capBase;
  $("#o-g1").value = S.g1; $("#o-gstep").value = S.gStep; $("#o-fc").value = S.fc;
  $("#o-cs").checked = S.cs; $("#o-odds").checked = S.odds !== false; $("#o-md").checked = S.md; $("#o-cap").value = S.cap;
  $("#o-home-auto").checked = !S.home; $("#o-home").disabled = !S.home; $("#o-home").value = (S.home || (CTX && CTX.autoH) || 1.1).toFixed(2);
  homeHelp(); capHelp();
}
function homeHelp() {
  const h = S.home || (CTX && CTX.autoH) || 1.1, up = Math.round((h - 1) * 100), dn = Math.round((1 - 1 / h) * 100);
  $("#home-help").textContent = `Riguarda le partite vere di Serie A, non la sfida della tua lega. ${S.home ? "Impostato a mano" : "Quest'anno in Serie A"}: ${h.toFixed(2).replace(".", ",")}, cioè la squadra di casa segna circa il ${up}% in più del solito e quella in trasferta il ${dn}% in meno. In più conta come ogni squadra rende in casa e fuori. Cambia gol attesi, probabilità di vittoria e porta inviolata.`;
}
function capHelp() {
  const b = CAP_BANDS_().slice(1).map(([v, p]) => `${String(v).replace(".", ",")} ${p > 0 ? "+" : p < 0 ? "−" : ""}${String(Math.abs(p)).replace(".", ",")}`).join(", ");
  $("#cap-help").textContent = S.cap === "leghe" ? `Sul voto del capitano (senza bonus e malus). Se il capitano non prende voto conta il vice. Suggeriamo chi ha il voto previsto più alto e più sicuro.` : S.cap === "doppio" ? "Bonus e malus del capitano contano doppio: suggeriamo chi ha più bonus attesi." : "";
  $("#cap-edit").hidden = S.cap !== "leghe";
}
function saveSettings() { store.set("ff-settings", S); buildContext(); renderFixtures(); render(); }

/* ---------- ricerca ---------- */
let SUG = [], ACT = -1;
function suggest() {
  const q = norm($("#q").value), box = $("#sugg");
  if (!q) { box.hidden = true; $("#q").setAttribute("aria-expanded", "false"); return; }
  const inR = new Set(ROSA.map(r => r.id));
  const words = q.split(" ");
  SUG = PL.map(p => { const n = norm(p.name), t = norm(p.team); let s = 0;
      if (n.startsWith(q)) s = 3; else if (n.split(" ").some(w => w.startsWith(q))) s = 2; else if (words.every(w => (n + " " + t).includes(w))) s = 1;
      return { p, s }; })
    .filter(x => x.s).sort((a, b) => b.s - a.s || (b.p.fm || 0) - (a.p.fm || 0)).slice(0, 12).map(x => x.p);
  ACT = SUG.length ? 0 : -1;
  box.innerHTML = SUG.length ? SUG.map((p, i) => `<li role="option" id="s-${i}" data-i="${i}" aria-selected="${i === ACT}" class="${inR.has(p.id) ? "in" : ""}"><span class="rb ${p.role}">${p.role}</span><span>${absIcon(p)}<b>${esc(p.name)}</b> <span class="muted">${esc(p.team)}</span></span><span class="muted small">${inR.has(p.id) ? "già in rosa" : p.abs ? ABS[p.abs] : p.fm ? "FM " + f2(p.fm) : ""}</span></li>`).join("")
    : `<li class="no">Nessun giocatore trovato. Prova con il cognome o il nome della squadra.</li>`;
  box.hidden = false; $("#q").setAttribute("aria-expanded", "true");
  $("#q").setAttribute("aria-activedescendant", ACT >= 0 ? "s-" + ACT : "");
}
function moveAct(d) {
  if (!SUG.length) return; ACT = (ACT + d + SUG.length) % SUG.length;
  document.querySelectorAll("#sugg li[role=option]").forEach((li, i) => li.setAttribute("aria-selected", i === ACT));
  const li = document.getElementById("s-" + ACT); if (li) li.scrollIntoView({ block: "nearest" });
  $("#q").setAttribute("aria-activedescendant", "s-" + ACT);
}
function pick(i) {
  const p = SUG[i]; if (!p) return;
  addPlayer(p); $("#q").value = ""; $("#sugg").hidden = true; $("#q").setAttribute("aria-expanded", "false"); $("#q").focus(); render();
}

/* ---------- eventi ---------- */
function bind() {
  $("#q")?.addEventListener("input", suggest);
  $("#q")?.addEventListener("focus", () => { if ($("#q").value) suggest(); });
  $("#q")?.addEventListener("keydown", e => {
    if (e.key === "ArrowDown") { e.preventDefault(); if ($("#sugg").hidden) suggest(); else moveAct(1); }
    else if (e.key === "ArrowUp") { e.preventDefault(); moveAct(-1); }
    else if (e.key === "Enter") { e.preventDefault(); if (ACT >= 0) pick(ACT); }
    else if (e.key === "Escape") { $("#sugg").hidden = true; $("#q").setAttribute("aria-expanded", "false"); }
  });
  $("#sugg")?.addEventListener("mousedown", e => { const li = e.target.closest("li[data-i]"); if (li) { e.preventDefault(); pick(+li.dataset.i); } });
  document.addEventListener("click", e => { if (!$("#sugg")) return; if (!e.target.closest("#combo")) { $("#sugg").hidden = true; $("#q").setAttribute("aria-expanded", "false"); } });

  $("#lega").addEventListener("click", e => {
    const b = e.target.closest(".lg-tog [data-m]"); if (!b) return;
    if (b.dataset.m === "top") { if (MODE !== "top") chooseMe("__top"); return; }
    if (MODE !== "top") return;
    const T = LEGA && LEGA.teams ? Object.keys(LEGA.teams) : [];
    if (LEGA && LEGA.me && T.includes(LEGA.me)) chooseMe(LEGA.me);
    else if (T.length === 1) chooseMe(T[0]);
    else if (!T.length && store.get("ff-rosa", []).length) chooseMe("__custom");
    else { MODE_PICK = true; renderLeagueMine(T); }
  });
  $("#lega").addEventListener("change", e => {
    if (e.target.classList.contains("lega-file")) { const fs = [...e.target.files]; if (fs.length) loadLeagueFiles(fs); e.target.value = ""; return; }
    if (e.target.id === "lega-me") chooseMe(e.target.value);
  });
  $("#sfida-pick").addEventListener("change", e => { if (e.target.id === "lega-opp") { LEGA.opp = e.target.value; if (DATA) LEGA.oppRound = DATA.round; store.set("ff-lega", LEGA); applyLeagueTeam("opp"); } });

  $("#pitch").addEventListener("click", e => {
    const b = e.target.closest(".fig"); if (!b) return; openCard(b.dataset.k, b);
  });
  $("#card-dlg").addEventListener("click", e => { if (e.target.id === "card-dlg") e.target.close(); });
  $("#card-dlg").addEventListener("close", e => { const o = e.target._opener; if (o && document.contains(o)) o.focus(); });
  $("#bench").addEventListener("click", e => { const it = e.target.closest("li[data-k]"); if (it) openCard(it.dataset.k, it); });
  $("#bench").addEventListener("keydown", e => { if ((e.key === "Enter" || e.key === " ") && e.target.matches("[role=button]")) { e.preventDefault(); e.target.click(); } });
  $("#bm").addEventListener("input", e => { const k = e.target.dataset.bm; if (!k) return; const v = parseFloat(e.target.value); if (!isNaN(v)) { S.bm[k] = v; saveSettings(); } });
  $("#mods").addEventListener("change", e => { const m = e.target.dataset.mod; if (!m) return; S.mods = MODULES.filter(x => x === m ? e.target.checked : S.mods.includes(x)); saveSettings(); });
  $("#o-cs").addEventListener("change", e => { S.cs = e.target.checked; saveSettings(); });
  $("#o-odds").addEventListener("change", e => { S.odds = e.target.checked; saveSettings(); });
  $("#o-md").addEventListener("change", e => { S.md = e.target.checked; saveSettings(); });
  $("#o-cap").addEventListener("change", e => { S.cap = e.target.value; capHelp(); saveSettings(); });
  $("#o-home").addEventListener("change", e => { const v = parseFloat(e.target.value); if (v >= 1 && v <= 1.4) { S.home = v; saveSettings(); homeHelp(); } });
  $("#o-home-auto").addEventListener("change", e => { S.home = e.target.checked ? null : +(CTX.autoH || 1.1).toFixed(2); saveSettings(); renderSettings(); });
  const num = (id, k, lo, hi) => $(id).addEventListener("change", e => { const v = parseFloat(e.target.value); if (!isNaN(v) && v >= lo && v <= hi) { S[k] = v; saveSettings(); } });
  num("#o-mdmin", "mdMin", 3, 6); num("#o-mdbase", "mdBase", -10, 10); num("#o-capbase", "capBase", -10, 10);
  num("#o-g1", "g1", 30, 100); num("#o-gstep", "gStep", 1, 20); num("#o-fc", "fc", 0, 10);
  $("#regole").addEventListener("change", e => { const t = e.target; if (!t.dataset.band) return; const v = parseFloat(t.value); if (isNaN(v)) return; S[t.dataset.band][+t.dataset.i][+t.dataset.j] = v; saveSettings(); });
  $("#regole").addEventListener("click", e => {
    const d = e.target.closest("[data-del]"), a = e.target.closest("[data-add]");
    if (d) { S[d.dataset.del].splice(+d.dataset.i, 1); saveSettings(); renderSettings(); }
    if (a) { const k = a.dataset.add === "md" ? "mdBands" : "capBands", L = S[k], last = L[L.length - 1] || [6, 0]; L.push([last[0] + 0.25, last[1] + (k === "mdBands" ? 1 : 0.5)]); saveSettings(); renderSettings(); }
  });
  $("#reset").addEventListener("click", () => { S = structuredClone(DEFAULTS); saveSettings(); renderSettings(); });
}

/* ---------- avvio ---------- */
async function start() {
  try {
    const r = await fetch("data/data.json", { cache: "no-cache" });
    if (!r.ok) throw new Error("HTTP " + r.status);
    DATA = await r.json();
    if (r.headers.get("x-undici-cache")) setTimeout(refreshData, 2500);
    // giornata iniziata: si mostra la formazione consigliata com'era al calcio d'inizio (dati in data/lock/<giornata>.json),
    // così le ufficiali delle partite dopo o un aggiornamento notturno non la cambiano. Risultati e calendario restano quelli nuovi.
    DATA = await lockRound(DATA); // rete lenta: mostrati i dati salvati, si aggiornano appena arrivano
  } catch (e) {
    $("#subtitle").textContent = "Non riesco a caricare i dati (" + e.message + "). Ricarica la pagina tra poco.";
    return;
  }
  PL = DATA.players.filter(p => ROLES.includes(p.role));
  BYID = new Map(PL.map(p => [p.id, p]));
  if (!MODE) setMode(Array.isArray(ROSA) && ROSA.length ? "custom" : "top");
  if (!Array.isArray(ROSA)) ROSA = [];
  // ricollega i giocatori salvati se l'id è cambiato con l'aggiornamento dati
  for (const r of [...ROSA, ...OPP]) { const p = resolve(r); if (p && p.id !== r.id) { r.id = p.id; r.name = p.name; r.team = p.team; } }
  store.set("ff-rosa-opp", OPP);
  saveRosa();
  try { const r = await Promise.race([fetch("data/storico.json", { cache: "no-cache" }), new Promise((_, no) => setTimeout(() => no(), 4000))]); if (r.ok) VOTES = await r.json(); } catch (e) { }
  for (const r in VOTES) for (const k in VOTES[r]) if (VOTES[r][k][0] >= 50) delete VOTES[r][k]; // 55 = senza voto
  buildContext(); if (MODE === "top") ROSA = topRoster(); renderHeader(); renderSettings(); renderFixtures(); renderSources(); bind(); renderLeague(); autoOpponent(); render(); renderHistory(); renderVerify();
}
start();
if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});


// scheda anche per giocatori fuori dalla tua rosa
let EXTRA = [];
function openCard2(key, opener) {
  const all = (LAST && LAST.list) || [];
  if (!all.find(y => y.p.key === key) && !EXTRA.find(y => y.p.key === key)) {
    const q = PL.find(q => q.id === key); if (q) { const p = { ...q, key: q.id }, e = evaluate(p); EXTRA.push({ p, e }); }
  }
  openCard(key, opener);
}

/* ---------- schermate: una sezione alla volta, scelta dall'indirizzo (#rosa, #sfida…) ---------- */
/* ---------- contatore visite anonimo (nessun dato personale: solo numeri) ---------- */
const CNT = "https://abacus.jasoncameron.dev", CNS = "undici-sam-fanta";
const hit = k => { if (/^(localhost|127\.)/.test(location.hostname)) return; try { fetch(`${CNT}/hit/${CNS}/${k}`).catch(() => { }); } catch (e) { } };
function countVisit() {
  try {
    if (!sessionStorage.getItem("ff-cnt")) {
      sessionStorage.setItem("ff-cnt", "1");
      hit("visite"); hit("giorno-" + new Date().toISOString().slice(0, 10));
      if (!localStorage.getItem("ff-seen")) { localStorage.setItem("ff-seen", "1"); hit("persone"); }
    }
  } catch (e) { }
}
const seenViews = new Set();
function countView(v) { if (seenViews.has(v)) return; seenViews.add(v); hit("sezione-" + v); }
const VIEW_TAB = { regole: "impostazioni", fonti: "impostazioni", altro: "impostazioni" };
function route() {
  const secs = [...document.querySelectorAll("main > section[data-view]")], views = secs.map(x => x.dataset.view);
  let v = location.hash.slice(1) || "formazione"; if (v === "altro") v = "impostazioni"; if (v === "rosa") v = "formazione"; if (!views.includes(v)) v = "formazione";
  const changed = document.body.dataset.view !== v;
  secs.forEach(x => x.hidden = x.dataset.view !== v);
  document.body.dataset.view = v;
  document.querySelectorAll(".nav a, .tabbar a").forEach(a => { const t = a.getAttribute("href").slice(1); if (t === v || (a.dataset.tab && a.dataset.tab === (VIEW_TAB[v] || v))) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current"); });
  const cur = document.querySelector(".nav a[aria-current]"); if (cur) cur.scrollIntoView({ block: "nearest", inline: "center" });
  if (changed) window.scrollTo(0, 0);
  countView(v);
}
// mercato e classifica tolti (22/12, sam): si puliscono anche i dati che avevano salvato
for (const k of ["ff-mercato", "ff-classifica", "ff-owner", "ff-sort", "ff-open"]) localStorage.removeItem(k);
addEventListener("hashchange", route);
countVisit();
route();

/* ---------- stemmi, conto alla rovescia, sfida a coppie ---------- */
function crestImg(t) {
  const id = DATA.crests?.[t];
  if (!id) return `<span class="ct">${esc(short(t))}</span>`;
  return `<img class="ci" src="https://images.fotmob.com/image_resources/logo/teamlogo/${encodeURIComponent(id)}.png" alt="${esc(t)}" loading="lazy" onerror="this.outerHTML='<span class=&quot;ct&quot;>${esc(short(t))}</span>'">`;
}
let CD_T = null;
function renderCountdown() {
  const el = $("#cdown"); if (!el) return;
  const ds = DATA.fixtures.filter(f => f.round === DATA.round && f.date).map(f => new Date(f.date)).sort((a, b) => a - b);
  const draw = () => {
    if (!ds.length) { el.hidden = true; return; }
    const now = Date.now(), first = ds[0], last = ds[ds.length - 1];
    const when = first.toLocaleDateString("it-IT", { weekday: "short", day: "numeric", month: "short" }) + ", " + first.toLocaleTimeString("it-IT", { hour: "2-digit", minute: "2-digit" });
    if (now < first) {
      const m = Math.floor((first - now) / 6e4), d = Math.floor(m / 1440), h = Math.floor(m % 1440 / 60), mm = m % 60;
      const left = d ? `${d} g ${h} h` : h ? `${h} h ${mm} min` : `${mm} min`;
      el.className = "cdown" + (m < 180 ? " soon" : "");
      el.innerHTML = `<span class="cd-dot"></span><span>Schiera entro <b>${esc(when)}</b></span><span class="cd-left">mancano ${left}</span>${dataAge()}`;
    } else if (now < +last + 2.5 * 36e5) {
      el.className = "cdown live"; el.innerHTML = `<span class="cd-dot"></span><span>Giornata in corso: la formazione è chiusa</span>${dataAge()}`;
    } else { el.hidden = true; return; }
    el.hidden = false;
  };
  draw(); clearInterval(CD_T); CD_T = setInterval(draw, 30000);
}
function pairsHtml(mine, ob, meN, opN) {
  const capOf = (best, x) => best.cap && best.cap.x === x ? ` <span class="cap">C</span>` : "";
  const cell = (best, x, side) => x ? `<button type="button" class="pl ${side}" data-k="${esc(x.p.key || x.p.id)}"><b>${absIcon(x.p)}${esc(x.p.name)}${capOf(best, x)}</b><small><span class="vl">${x.e.m ? esc(vsTxt(x.e.m)) : "non gioca"}</span><span class="vsh">${x.e.m ? `vs ${esc(x.e.m.opp)} (${x.e.m.home ? "C" : "T"})` : "non gioca"}</span></small></button>` : `<span class="pl ${side} none">–</span>`;
  let rows = "";
  for (const r of ROLES) {
    const A = mine.xi.filter(x => x.p.role === r).sort((x, y) => y.e.pts - x.e.pts), B = ob.xi.filter(x => x.p.role === r).sort((x, y) => y.e.pts - x.e.pts);
    for (let i = 0; i < Math.max(A.length, B.length); i++) {
      const x = A[i], y = B[i];
      rows += `<div class="pr">${cell(mine, x, "me")}<span class="pv me">${x ? ppTxt(x) : ""}</span><span class="rb ${r}">${r}</span><span class="pv op">${y ? ppTxt(y) : ""}</span>${cell(ob, y, "op")}</div>`;
    }
  }
  return `<div class="pairs">
    <div class="ph"><div><span class="k">${esc(meN)}</span><b>${mine.mo}</b><small>cap. ${esc(mine.cap ? mine.cap.x.p.name : "–")}</small></div><div class="r"><span class="k">${esc(opN)}</span><b>${ob.mo}</b><small>cap. ${esc(ob.cap ? ob.cap.x.p.name : "–")}</small></div></div>
    <p class="pw-sum">La percentuale è la probabilità che il giocatore giochi.</p>
    ${rows}</div>`;
}
$("#duel-out")?.addEventListener("click", e => { const b = e.target.closest(".pl[data-k]"); if (b) openCard2(b.dataset.k, b); });
$("#lega-set")?.addEventListener("change", e => { if (e.target.classList.contains("lega-file")) { const fs = [...e.target.files]; if (fs.length) loadLeagueFiles(fs); e.target.value = ""; } });
$("#fx")?.addEventListener("click", e => {
  const t = e.target.closest(".mx-t"); if (t) { const m = t.closest(".mc2").querySelector(".mx"); m.hidden = !m.hidden; t.setAttribute("aria-expanded", String(!m.hidden)); t.closest(".mc2").classList.toggle("open", !m.hidden); return; }
  const p = e.target.closest(".mx-p[data-k]"); if (p) openCard2(p.dataset.k, p);
});
document.body.classList.remove("loading");
/* ---------- età dei dati e novità dall'ultima volta ---------- */
function dataAge() {
  const t = Math.max(Date.parse(DATA.updated) || 0, Date.parse(DATA.checked) || 0); if (!t) return ""; // checked = ultimo controllo delle formazioni ufficiali
  const m = Math.max(0, Math.round((Date.now() - t) / 6e4));
  const txt = m < 60 ? `${m} min fa` : m < 1440 ? `${Math.round(m / 60)} h fa` : `${Math.round(m / 1440)} g fa`;
  return `<span class="cd-upd${m > 1440 ? " old" : ""}" title="Ultimo controllo di probabili, formazioni ufficiali e statistiche">aggiornato ${txt}</span>`;
}
function renderNews(list) {
  const el = $("#news"); if (!el) return;
  if (!list || !list.length || MODE === "top") { el.hidden = true; return; }
  const now = Date.now(), snap = { t: now, round: DATA.round, upd: DATA.updated, pp: {} };
  for (const x of list) snap.pp[x.p.key] = [Math.round(x.e.pp * 100), x.p.abs || ""];
  let st = store.get("ff-news", null);
  // la base resta quella di almeno 6 ore fa, così le novità restano visibili per tutta la giornata
  if (!st || !st.base || DATA.round > st.base.round) st = { base: snap, cur: snap };
  else if (DATA.round < st.base.round) return;
  else if (now - st.cur.t > 6 * 36e5) st = { base: st.cur, cur: snap };
  else st.cur = snap;
  store.set("ff-news", st);
  const b = st.base.pp, ch = [];
  if (st.base.upd !== DATA.updated) for (const x of list) {
    const o = b[x.p.key]; if (!o) continue;
    const [pp, abs] = snap.pp[x.p.key];
    if (abs && abs !== o[1]) ch.push({ x, w: 2, t: `${esc(x.p.name)} ${ABS[abs] ? ABS[abs].toLowerCase() : "fuori"}`, c: "dn" });
    else if (Math.abs(pp - o[0]) >= 15) ch.push({ x, w: Math.abs(pp - o[0]) / 100, t: `${esc(x.p.name)} ${o[0]}% → ${pp}%`, c: pp > o[0] ? "up" : "dn" });
  }
  if (!ch.length) { el.hidden = true; return; }
  ch.sort((a, b) => b.w - a.w);
  const ago = now - st.base.t, when = ago < 20 * 36e5 && new Date(st.base.t).getDate() !== new Date().getDate() ? "Da ieri" : ago < 36e5 * 3 ? "Ultime novità" : "Dall'ultima volta";
  el.innerHTML = `<span class="nw-k">${when}</span>${ch.slice(0, 4).map(c => `<button type="button" class="nw ${c.c}" data-k="${esc(c.x.p.key)}"><i aria-hidden="true">${c.c === "up" ? "▲" : "▼"}</i>${c.t}</button>`).join("")}${ch.length > 4 ? `<span class="nw-more">e altri ${ch.length - 4}</span>` : ""}`;
  el.hidden = false;
  el.onclick = e => { const k = e.target.closest(".nw"); if (k) openCard(k.dataset.k, k); };
}
let MODE_PICK = false;
function renderLeagueMine(T) {
  // nessuna squadra scelta finora: al posto di "La mia squadra" compare subito l'elenco delle squadre della lega
  const box = $("#lega");
  box.querySelector(".lg-top")?.remove();
  const b = box.querySelector('.lg-tog [data-m="mine"]'); const t = box.querySelector('.lg-tog [data-m="top"]');
  if (t) { t.classList.remove("on"); t.setAttribute("aria-pressed", "false"); }
  if (b) b.outerHTML = `<label class="lg-sel on"><span class="vh">La tua squadra</span><select id="lega-me"><option value="" selected disabled>Scegli la squadra</option>${T.map(t => `<option>${esc(t)}</option>`).join("")}</select></label>`;
  const sel = box.querySelector("#lega-me"); sel.focus(); if (FINE.matches) setTimeout(() => openLgMenu(sel)); else try { sel.showPicker(); } catch (_) { }
}

// menu squadre su PC: elenco nello stile del sito al posto della tendina grigia di Windows
const FINE = { get matches() { return !matchMedia("(pointer:coarse)").matches; } };
function closeLgMenu() { document.querySelector(".lg-menu")?.remove(); }
addEventListener("hashchange", closeLgMenu);
function openLgMenu(sel) {
  closeLgMenu();
  const wrap = sel.closest(".lg-sel"); if (!wrap) return;
  const opts = [...sel.options].filter(o => !o.disabled);
  const m = document.createElement("div"); m.className = "lg-menu"; m.setAttribute("role", "listbox");
  m.innerHTML = opts.map(o => `<button type="button" role="option" data-v="${esc(o.value)}" aria-selected="${o.selected && sel.value === o.value}">${esc(o.text)}</button>`).join("");
  const r = wrap.getBoundingClientRect();
  m.style.left = r.left + "px"; m.style.top = (r.bottom + window.scrollY + 6) + "px"; m.style.minWidth = r.width + "px";
  document.body.appendChild(m);
  (m.querySelector('[aria-selected="true"]') || m.querySelector("button"))?.focus();
  m.addEventListener("click", e => { const b = e.target.closest("button[data-v]"); if (!b) return; closeLgMenu(); if (sel.value !== b.dataset.v || !sel.value) { sel.value = b.dataset.v; sel.dispatchEvent(new Event("change", { bubbles: true })); } });
  m.addEventListener("keydown", e => {
    const bs = [...m.querySelectorAll("button")], k = bs.indexOf(document.activeElement);
    if (e.key === "ArrowDown") { e.preventDefault(); bs[Math.min(k + 1, bs.length - 1)].focus(); }
    else if (e.key === "ArrowUp") { e.preventDefault(); bs[Math.max(k - 1, 0)].focus(); }
    else if (e.key === "Escape") { closeLgMenu(); sel.focus(); }
  });
}
document.addEventListener("mousedown", e => {
  const sel = e.target.closest("#lega-me");
  if (sel && FINE.matches) { e.preventDefault(); document.querySelector(".lg-menu") ? closeLgMenu() : openLgMenu(sel); return; }
  if (!e.target.closest(".lg-menu")) closeLgMenu();
});
window.addEventListener("resize", closeLgMenu);

function renderTopNote() {
  // nella squadra della giornata spiega che quei giocatori non sono la rosa di chi guarda
  let el = $("#top-note");
  if (!el) { el = document.createElement("div"); el.id = "top-note"; el.className = "top-note"; $("#lega-wrap")?.after(el); }
  if (MODE !== "top") { el.hidden = true; return; }
  const hasLega = LEGA && LEGA.teams && Object.keys(LEGA.teams).length;
  el.innerHTML = `<span class="tn-i" aria-hidden="true">⭐</span><span><b>Squadra della giornata</b>I migliori undici di tutta la Serie A. ${hasLega ? "Scegli la tua squadra dal menu qui sopra per vedere la tua." : "Carica il file della tua lega per vedere la tua."}</span>`;
  el.hidden = false;
}

/* ---------- più leghe: ognuna con i suoi file e le sue regole ---------- */
const RULE_KEYS = ["bm", "cs", "md", "cap", "mods", "mdBands", "mdBase", "mdMin", "capBands", "capBase", "g1", "gStep", "fc"];
const pickRules = () => structuredClone(Object.fromEntries(RULE_KEYS.map(k => [k, S[k]])));
let LEGHE = store.get("ff-leghe", null), LEGA_ID = store.get("ff-lega-id", null), NEW_LEAGUE = false;
if (!Array.isArray(LEGHE) || !LEGHE.length) { LEGHE = [{ id: "l1", name: "", lega: LEGA, rules: pickRules() }]; LEGA_ID = "l1"; }
if (!LEGHE.some(l => l.id === LEGA_ID)) LEGA_ID = LEGHE[0].id;
for (const o of [LEGA, ...LEGHE.map(l => l.lega)].flatMap(l => l ? [l, ...(l.comps || [])] : [])) for (const k of ["pts", "fp", "stAt", "stG", "costs"]) delete o[k];
const curLeague = () => LEGHE.find(l => l.id === LEGA_ID);
const lgName = l => (l.lega && l.lega.title) || (l.lega && l.lega.me ? `Lega di ${l.lega.me}` : `Lega ${LEGHE.indexOf(l) + 1}`);
const saveLeghe = () => { store._set("ff-leghe", LEGHE); store._set("ff-lega-id", LEGA_ID); };
store._set = store.set;
store.set = function (k, v) {
  this._set(k, v);
  const c = curLeague(); if (!c) return;
  if (k === "ff-lega") { c.lega = v; saveLeghe(); }
  else if (k === "ff-settings") { c.rules = pickRules(); saveLeghe(); }
};
saveLeghe();
function newLeague() {
  const id = "l" + Date.now().toString(36);
  LEGHE.push({ id, name: "", lega: null, rules: pickRules() });
  LEGA_ID = id; LEGA = null; saveLeghe(); store._set("ff-lega", null);
}
function switchLeague(id, quiet) {
  const l = LEGHE.find(x => x.id === id); if (!l || id === LEGA_ID) return;
  LEGA_ID = id; saveLeghe();
  LEGA = l.lega || null; store._set("ff-lega", LEGA); compInit();
  const base = structuredClone(DEFAULTS);
  for (const k of RULE_KEYS) S[k] = structuredClone(l.rules && l.rules[k] !== undefined ? l.rules[k] : base[k]);
  store._set("ff-settings", S);
  if (quiet) return;
  OPP = []; store._set("ff-rosa-opp", OPP);
  buildContext(); renderSettings();
  if (LEGA && LEGA.me && LEGA.teams && LEGA.teams[LEGA.me]) { LEGA.oppRound = null; applyLeagueTeam("me"); if (LEGA.opp) applyLeagueTeam("opp"); }
  else { setMode("top"); ROSA = topRoster(); render(); }
  renderLeague(); autoOpponent(); renderDuel(); renderFixtures();
  renderHistory();
}
function leaguesHtml() {
  const many = LEGHE.length > 1;
  return `<div class="lgs"><b>Le tue leghe</b><span>Ogni lega ha i suoi file e le sue regole, salvati su questo dispositivo.</span>
    <ul>${LEGHE.map(l => `<li class="${l.id === LEGA_ID ? "on" : ""}"><button type="button" class="lgs-pick" data-id="${esc(l.id)}" aria-pressed="${l.id === LEGA_ID}">${esc(lgName(l))}</button>
${many ? `<button type="button" class="lgs-del" data-id="${esc(l.id)}" aria-label="Togli ${esc(lgName(l))}">Togli</button>` : ""}</li>`).join("")}</ul>
    <div class="lgs-add"><label class="lg2-up">+ Aggiungi un'altra lega<input type="file" class="vh lega-file lega-new" accept=".xlsx" multiple></label>
    <label class="lg2-up">📷 Aggiungi da screenshot<input type="file" class="vh shot-in" accept="image/*" multiple></label></div>
    <div id="shot-box" hidden></div></div>`;
}
$("#lega-set")?.addEventListener("click", e => {
  const b = e.target.closest("button[data-id]"); if (!b) return;
  const l = LEGHE.find(x => x.id === b.dataset.id); if (!l) return;
  if (b.classList.contains("lgs-pick")) { switchLeague(l.id); return; }
  if (b.classList.contains("lgs-ren")) {
    // rinomina sul posto: il nome diventa un campo di testo, Invio o tocco fuori salva
    const li = b.closest("li");
    li.innerHTML = `<input class="lgs-in" type="text" maxlength="40" value="${esc(lgName(l))}" aria-label="Nome della lega" enterkeyhint="done"><button type="button" class="lgs-ok">Salva</button>`;
    const inp = li.querySelector("input"); inp.focus(); inp.select();
    let done = false;
    const save = () => { if (done) return; done = true; const n = inp.value.trim(); l.name = n.slice(0, 40); saveLeghe(); renderLeague(); };
    inp.addEventListener("keydown", ev => { if (ev.key === "Enter") { ev.preventDefault(); save(); } else if (ev.key === "Escape") { done = true; renderLeague(); } });
    inp.addEventListener("blur", () => setTimeout(save, 150));
    li.querySelector(".lgs-ok").addEventListener("click", save);
    return;
  }
  if (b.classList.contains("lgs-del")) {
    if (!confirm(`Togliere "${lgName(l)}" e le sue regole da questo dispositivo?`)) return;
    const wasCur = l.id === LEGA_ID; LEGHE = LEGHE.filter(x => x !== l);
    if (wasCur) { LEGA_ID = null; switchLeague(LEGHE[0].id); } else { saveLeghe(); renderLeague(); }
  }
});
$("#lega-set")?.addEventListener("change", e => { if (e.target.classList.contains("lega-new")) NEW_LEAGUE = true; }, true);
// i nomi delle regole dicono a quale lega si riferiscono
document.addEventListener("click", e => {
  const b = e.target.closest("[data-comp],[data-compdel],[data-compadd]"); if (!b || !LEGA) return;
  if (b.dataset.comp) return switchComp(b.dataset.comp);
  if (b.dataset.compadd !== undefined) { const n = $("#comp-name").value.trim(); if (!n) { $("#comp-name").focus(); return; } compAdd(n); renderLeague(); return; }
  const c = LEGA.comps.find(x => x.id === b.dataset.compdel); if (!c || !confirm(`Togliere "${c.name}" con il suo calendario?`)) return;
  if (c.id === LEGA.comp) switchComp(LEGA.comps[0].id);
  LEGA.comps = LEGA.comps.filter(x => x !== c); store.set("ff-lega", LEGA); renderLeague();
});
document.addEventListener("change", e => {
  const id = e.target.dataset && e.target.dataset.compfc; if (!id || !LEGA) return;
  const v = clamp(parseFloat(e.target.value) || 0, 0, 10), c = LEGA.comps.find(x => x.id === id); if (!c) return;
  c.fc = v; store.set("ff-lega", LEGA); e.target.value = v;
  if (id === LEGA.comp) { S.fc = v; renderSettings(); saveSettings(); }
});
function rulesFor() { const f = $("#o-fc-l"); if (f) f.textContent = LEGA && LEGA.comps && LEGA.comps.length > 1 ? `Fattore campo, ${compCur().name}` : "Fattore campo della lega"; const h = $("#regole .sec-head h2"); if (h) h.textContent = LEGHE.length > 1 ? `Regole di ${lgName(curLeague())}` : "Regole della tua lega"; }
compInit();
const _rl = renderLeague; renderLeague = function () { _rl(); rulesFor(); };

{ // barra in basso che si toglie di mezzo mentre scorri in giù
  let y0 = scrollY;
  addEventListener("scroll", () => { const y = scrollY, d = y - y0; if (Math.abs(d) < 8) return; document.body.classList.toggle("tb-hide", d > 0 && y > 120 && y + innerHeight < document.documentElement.scrollHeight - 40); y0 = y; }, { passive: true });
  addEventListener("hashchange", () => document.body.classList.remove("tb-hide"));
}

/* ---------- squadra da screenshot: il testo si legge sul telefono (Tesseract, file nel sito), niente viene inviato ---------- */
let OCR = null, SHOT = null;
function loadScript(src) { return new Promise((ok, ko) => { const s = document.createElement("script"); s.src = src; s.onload = ok; s.onerror = () => ko(new Error("non riesco a caricare " + src)); document.head.appendChild(s); }); }
async function ocrWorker(msg) {
  if (OCR) return OCR;
  msg("Preparo la lettura delle immagini (solo la prima volta, circa 6 MB)…");
  if (!window.Tesseract) await loadScript("vendor/ocr/tesseract.min.js");
  const base = new URL("vendor/ocr/", location.href).href;
  OCR = await Tesseract.createWorker("eng", 1, { workerPath: base + "worker.min.js", corePath: base + "core", langPath: base + "lang", gzip: true });
  return OCR;
}
// immagine pronta per la lettura: ingrandita, in grigi, testo scuro su fondo chiaro
async function prepImage(file) {
  const bmp = await createImageBitmap(file);
  const k = Math.min(2, 2400 / Math.max(bmp.width, bmp.height)) || 1;
  const c = document.createElement("canvas"); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
  const g = c.getContext("2d"); g.drawImage(bmp, 0, 0, c.width, c.height);
  const d = g.getImageData(0, 0, c.width, c.height), a = d.data; let sum = 0;
  for (let i = 0; i < a.length; i += 4) { const y = 0.299 * a[i] + 0.587 * a[i + 1] + 0.114 * a[i + 2]; a[i] = y; sum += y; }
  const dark = sum / (a.length / 4) < 128;
  for (let i = 0; i < a.length; i += 4) { let y = a[i]; if (dark) y = 255 - y; y = Math.max(0, Math.min(255, (y - 128) * 1.6 + 128)); a[i] = a[i + 1] = a[i + 2] = y; }
  g.putImageData(d, 0, 0);
  return c;
}
const lev = (a, b) => { if (Math.abs(a.length - b.length) > 2) return 9; const m = []; for (let i = 0; i <= a.length; i++) { m[i] = [i]; for (let j = 1; j <= b.length; j++) m[i][j] = i ? Math.min(m[i - 1][j] + 1, m[i][j - 1] + 1, m[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)) : j; } return m[a.length][b.length]; };
// trova i giocatori di Serie A nel testo letto: nome intero, poi cognome con un errore di lettura al massimo; la squadra sotto il nome scioglie i doppioni
function shotMatch(text) {
  const lines = text.split(/\n+/).map(l => ({ raw: l, n: " " + norm(l) + " " })).filter(l => l.n.trim());
  const teams = Object.keys(DATA.teams || {}).map(t => [t, norm(t)]);
  const teamNear = i => { for (const k of [i, i + 1, i + 2]) { const l = lines[k]; if (!l) continue; const t = teams.find(([, n]) => l.n.includes(" " + n + " ")); if (t) return t[0]; } return null; };
  const byName = PL.map(p => ({ p, n: norm(p.name), sur: norm(p.name).split(" ").filter(w => w.length > 2)[0] || norm(p.name) }));
  const found = new Map();
  lines.forEach((l, i) => {
    const words = l.n.trim().split(" ");
    let cand = byName.filter(x => l.n.includes(" " + x.n + " "));
    const tm = teamNear(i);
    // con un errore di lettura vale solo se sotto c'è la sua squadra
    if (!cand.length && tm) cand = byName.filter(x => x.p.team === tm && x.sur.length >= 5 && words.some(w => w.length >= 4 && lev(w, x.sur) <= 1));
    if (!cand.length) return;
    const best = Math.max(...cand.map(x => x.n.length)); cand = cand.filter(x => x.n.length >= best - 2);
    if (tm && cand.some(x => x.p.team === tm)) cand = cand.filter(x => x.p.team === tm);
    if (cand.length > 1) cand.sort((a, b) => (b.p.pv || 0) - (a.p.pv || 0));
    const p = cand[0].p; if (!found.has(p.id)) found.set(p.id, p);
  });
  // nome della squadra e della lega dall'intestazione della pagina di Leghe
  const at = re => lines.findIndex(l => re.test(l.raw));
  const iCr = at(/credit/i), iDet = at(/dettaglio\s+squadra/i);
  const clean = s => String(s || "").replace(/[^\p{L}\p{N} '.&-]/gu, " ").replace(/\s+\d+\s*$/, "").replace(/\s+/g, " ").trim().replace(/^(?:[^\p{L}\p{N}]+|\p{Ll}\s+(?=\p{Lu}))/u, "");
  const team = iCr > 0 ? clean(lines[iCr - 1].raw) : "", league = iDet > 0 ? clean(lines[iDet - 1].raw) : "";
  return { players: [...found.values()], team, league };
}
async function readShots(files) {
  const box = $("#shot-box"); box.hidden = false;
  const msg = t => { box.innerHTML = `<p class="muted small" role="status">${esc(t)}</p>`; };
  try {
    const w = await ocrWorker(msg);
    const acc = SHOT && SHOT.players ? SHOT : { players: [], team: "", league: "" };
    let n = 0;
    for (const f of files) {
      msg(`Leggo lo screenshot ${++n} di ${files.length}…`);
      const r = await w.recognize(await prepImage(f));
      const m = shotMatch(r.data.text);
      for (const p of m.players) if (!acc.players.some(x => x.id === p.id)) acc.players.push(p);
      acc.team ||= m.team; acc.league ||= m.league;
    }
    SHOT = acc; renderShot();
  } catch (e) { msg("Non sono riuscito a leggere le immagini: " + e.message); }
}
function renderShot() {
  const box = $("#shot-box"); if (!box || !SHOT) return;
  const need = { P: 3, D: 8, C: 8, A: 6 };
  const by = r => SHOT.players.filter(p => p.role === r);
  box.hidden = false;
  box.innerHTML = `<div class="shot">
    <b>Controlla la squadra letta dagli screenshot</b>
    <label>Squadra<input id="shot-team" type="text" maxlength="40" value="${esc(SHOT.team)}" placeholder="Nome della squadra"></label>
    <label>Lega<input id="shot-league" type="text" maxlength="40" value="${esc(SHOT.league)}" placeholder="Nome della lega"></label>
    ${ROLES.map(r => `<div class="shot-r"><span class="rb ${r}">${r}</span><span class="shot-n${by(r).length === need[r] ? " ok" : ""}">${by(r).length}/${need[r]}</span>${by(r).map(p => `<button type="button" class="shot-p" data-id="${esc(p.id)}" aria-label="Togli ${esc(p.name)}">${esc(p.name)} <small>${esc(short(p.team))}</small> ×</button>`).join("")}</div>`).join("")}
    <label>Manca qualcuno?<input id="shot-add" type="text" list="shot-dl" placeholder="Scrivi il cognome e sceglilo"></label>
    <datalist id="shot-dl">${PL.map(p => `<option value="${esc(p.name)} (${esc(p.team)})">`).join("")}</datalist>
    <p class="muted small">Puoi aggiungere altri screenshot della stessa squadra con "📷 Aggiungi da screenshot".</p>
    <div class="shot-act"><button type="button" class="btn sm" id="shot-ok"${SHOT.players.length ? "" : " disabled"}>Crea la squadra</button><button type="button" class="lg2-up" id="shot-no">Annulla</button></div>
  </div>`;
}
$("#lega-set")?.addEventListener("change", e => {
  if (e.target.classList.contains("shot-in")) { const fs = [...e.target.files]; e.target.value = ""; if (fs.length) readShots(fs); return; }
  if (e.target.id === "shot-add") {
    const v = e.target.value, p = PL.find(p => `${p.name} (${p.team})` === v);
    if (p && SHOT && !SHOT.players.some(x => x.id === p.id)) { SHOT.players.push(p); renderShot(); $("#shot-add")?.focus(); }
  }
  if (e.target.id === "shot-team" && SHOT) SHOT.team = e.target.value;
  if (e.target.id === "shot-league" && SHOT) SHOT.league = e.target.value;
});
$("#lega-set")?.addEventListener("click", e => {
  const x = e.target.closest(".shot-p"); if (x && SHOT) { SHOT.players = SHOT.players.filter(p => String(p.id) !== x.dataset.id); renderShot(); return; }
  if (e.target.id === "shot-no") { SHOT = null; $("#shot-box").hidden = true; return; }
  if (e.target.id === "shot-ok" && SHOT) {
    const team = ($("#shot-team").value || "").trim() || "Squadra da screenshot", league = ($("#shot-league").value || "").trim();
    const ps = ROLES.flatMap(r => SHOT.players.filter(p => p.role === r));
    // stesso formato del file rose di Leghe: si riusa tutto il caricamento delle leghe
    const rows = [[`Rose ${league || team}`], [], [team, "costo"], ...ps.map(p => [p.name, 1]), ["totale", ps.length]];
    SHOT = null; $("#shot-box").hidden = true;
    NEW_LEAGUE = true; loadLeagueFiles([{ name: `${league || team}.xlsx`, rows }]);
  }
});

/* dati salvati mostrati per lentezza della rete: appena arrivano quelli nuovi si ridisegna */
async function refreshData(n = 0) {
  try {
    const r = await fetch("data/data.json?f=" + Date.now(), { cache: "no-store" });
    if (!r.ok) throw 0;
    let d = await r.json(); d = await lockRound(d);
    if (!d || (d.updated === DATA.updated && d.checked === DATA.checked)) return;
    DATA = d; PL = DATA.players.filter(p => ROLES.includes(p.role)); BYID = new Map(PL.map(p => [p.id, p]));
    for (const x of [...ROSA, ...OPP]) { const p = resolve(x); if (p && p.id !== x.id) { x.id = p.id; x.name = p.name; x.team = p.team; } }
    buildContext(); if (MODE === "top") ROSA = topRoster(); renderHeader(); renderFixtures(); renderSources(); render();
    toast("Dati aggiornati");
  } catch (e) { if (n < 3) setTimeout(() => refreshData(n + 1), 5000 * (n + 1)); }
}

/* ---------- stessi dati su più dispositivi: link con i dati compressi nella parte dopo # (non arriva a nessun server) ---------- */
const SYNC_SKIP = new Set(["ff-seen", "ff-news", "ff-open"]);
const b64u = u8 => { let s = ""; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode(...u8.subarray(i, i + 0x8000)); return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); };
const ub64 = t => { const s = atob(t.replace(/-/g, "+").replace(/_/g, "/")); const u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u; };
const zip = async (txt, dir) => new Uint8Array(await new Response((dir ? new Blob([txt]) : new Blob([txt])).stream().pipeThrough(dir ? new CompressionStream("deflate-raw") : new DecompressionStream("deflate-raw"))).arrayBuffer());
async function syncMake() {
  const o = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k.startsWith("ff-") && !SYNC_SKIP.has(k)) o[k] = localStorage.getItem(k); }
  const z = await zip(JSON.stringify({ v: 1, at: Date.now(), d: o }), true);
  return location.origin + location.pathname + "#sync=" + b64u(z);
}
async function syncRead(link) {
  const m = String(link).match(/#sync=([A-Za-z0-9_-]+)/); if (!m) throw new Error("link non valido");
  const j = JSON.parse(new TextDecoder().decode(await zip(ub64(m[1]), false)));
  if (!j || !j.d) throw new Error("link non valido"); return j;
}
function syncApply(j) {
  for (let i = localStorage.length - 1; i >= 0; i--) { const k = localStorage.key(i); if (k.startsWith("ff-") && !SYNC_SKIP.has(k)) localStorage.removeItem(k); }
  for (const k in j.d) localStorage.setItem(k, j.d[k]);
  location.replace(location.pathname + "#formazione"); location.reload();
}
function syncAsk(j) {
  const box = $("#sync-out"); if (!box) return;
  const n = (() => { try { return (JSON.parse(j.d["ff-leghe"] || "[]") || []).length; } catch (e) { return 0; } })();
  const when = new Date(j.at).toLocaleString("it-IT", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
  box.hidden = false;
  box.innerHTML = `<p>Dati dall'altro dispositivo (${n ? n + (n === 1 ? " lega" : " leghe") + ", " : ""}salvati il ${esc(when)}). Prendono il posto di quelli di questo dispositivo.</p><div class="sync-row"><button type="button" class="btn" id="sync-ok">Usa questi dati</button><button type="button" class="btn ghost" id="sync-no">Annulla</button></div>`;
  $("#sync-ok").onclick = () => syncApply(j);
  $("#sync-no").onclick = () => { box.hidden = true; box.innerHTML = ""; };
  box.scrollIntoView({ block: "center" });
}
{
  const mk = $("#sync-make"), out = $("#sync-out");
  if (mk) mk.addEventListener("click", async () => {
    try {
      const url = await syncMake();
      out.hidden = false;
      out.innerHTML = `<p>Link pronto. Mandalo all'altro dispositivo (per esempio a te stesso su WhatsApp o Telegram) e aprilo lì. Contiene solo i dati di questo sito.</p><div class="sync-row"><input type="text" readonly value="${esc(url)}"><button type="button" class="btn" id="sync-copy">${navigator.share && !FINE_PTR() ? "Condividi" : "Copia"}</button></div>`;
      $("#sync-copy").onclick = async e => {
        try { if (navigator.share && !FINE_PTR()) await navigator.share({ title: "Undici", url }); else { await navigator.clipboard.writeText(url); e.target.textContent = "Copiato"; } }
        catch (err) { out.querySelector("input").select(); }
      };
    } catch (e) { out.hidden = false; out.textContent = "Non riesco a creare il link su questo browser."; }
  });
  const ld = $("#sync-load");
  if (ld) ld.addEventListener("click", async () => { try { syncAsk(await syncRead($("#sync-paste").value)); } catch (e) { out.hidden = false; out.textContent = "Il link non è valido: copialo di nuovo per intero."; } });
  const fromHash = () => {
    if (!/^#sync=/.test(location.hash)) return;
    const h = location.hash; history.replaceState(null, "", location.pathname + "#impostazioni"); route();
    syncRead(h).then(syncAsk).catch(() => { if (out) { out.hidden = false; out.textContent = "Il link non è valido: copialo di nuovo per intero."; } });
  };
  fromHash(); addEventListener("hashchange", fromHash);
}
function FINE_PTR() { return !matchMedia("(pointer:coarse)").matches; }

/* cambio dalla panchina dinamico: se un titolare non gioca entra il miglior panchinaro vero dello stesso ruolo,
   non un valore fisso. SUB resta come riserva se non c'è nessuno in panchina o nella squadra della giornata. */
function optimizeB(list) {
  const b1 = optimize(list); if (!b1 || MODE === "top" || !MP().dynamicSub) return b1;
  const inXI = new Set(b1.xi), DEP = 0.3, bench = {}, hard = MP().absFix;
  for (const x of list) {
    if (inXI.has(x) || x.p.abs || !x.e.m || !(x.e.pp > 0)) continue;
    const v = x.e.fv * x.e.pp + x.e.sub * (1 - x.e.pp);
    if (bench[x.p.role] == null || v > bench[x.p.role]) bench[x.p.role] = v;
  }
  for (const x of list) {
    if (!x.e.m || bench[x.p.role] == null) continue;
    // v1.2: chi è sicuramente fuori non prende il valore del miglior panchinaro, se no un infortunato
    // poteva restare nell'undici "coperto" dal cambio e scavalcare un titolare sano
    if (hard && (x.p.abs || !(x.e.pp > 0))) continue;
    const alt = inXI.has(x) ? bench[x.p.role] : x.e.sub; // per i panchinari resta il valore fisso
    x.e.pts0 ??= x.e.pts; x.e.pts = x.e.pts0 - (x.e.sub - DEP) * (1 - x.e.pp) + (alt - DEP) * (1 - x.e.pp); x.e.subV = alt;
  }
  return MP().realSubs ? chooseReal(list) : optimize(list);
}
/* v1.3: valore atteso di un reparto con i cambi veri: chi non prende voto lascia il posto al primo panchinaro del ruolo che gioca.
   Fino alla v1.2 solo chi era già nell'undici contava sul panchinaro vero, gli altri su un valore fisso più basso:
   un giocatore forte dato al 60% partiva svantaggiato rispetto a uno sicuro ma scarso. */
function roleValue(inn, bench) {
  const RISK = 0.3; // piccolo prezzo per ogni possibile assenza: a parità si preferisce chi gioca di sicuro
  let v = 0, d = [1]; // d[k] = probabilità che restino k posti da coprire
  for (const x of inn) {
    const p = x.e.m ? x.e.pp : 0; v += p * x.e.fv - RISK * (1 - p);
    const n = Array(d.length + 1).fill(0); d.forEach((q, k) => { n[k] += q * p; n[k + 1] += q * (1 - p); }); d = n;
  }
  for (const x of bench) {
    const p = x.e.pp; v += (1 - d[0]) * p * x.e.fv;
    for (let k = 1; k < d.length; k++) { d[k - 1] += d[k] * p; d[k] *= 1 - p; }
  }
  return v;
}
function chooseReal(list) {
  const ok = x => x.e.m && !x.p.abs && x.e.pp > 0, R = {};
  for (const r of ROLES) {
    const all = list.filter(x => x.p.role === r).sort((a, b) => b.e.pts - a.e.pts);
    // si provano tutte le combinazioni dei primi 10 del ruolo che possono giocare; gli indisponibili entrano solo se mancano giocatori
    const can = all.filter(ok), top = can.slice(0, 10), order = benchSort(can), sets = {};
    for (let m = 0; m < 1 << top.length; m++) {
      const inn = top.filter((_, i) => m >> i & 1), n = inn.length; if (n > 5) continue;
      const v = roleValue(inn, order.filter(x => !inn.includes(x)));
      if (!sets[n] || v > sets[n].v) sets[n] = { v, inn };
    }
    R[r] = n => { if (all.length < n) return null; const s = sets[Math.min(n, top.length)]; return { v: s.v, inn: [...s.inn, ...all.filter(x => !ok(x))].slice(0, n).sort((a, b) => b.e.pts - a.e.pts), all, order, s }; };
  }
  let best = null;
  for (const mo of MODULES.filter(m => S.mods.includes(m))) {
    const [d, c, a] = mo.split("-").map(Number), need = { P: 1, D: d, C: c, A: a }, g = {};
    if (ROLES.some(r => !(g[r] = R[r](need[r])))) continue;
    const xi = ROLES.flatMap(r => g[r].inn), base = ROLES.reduce((s, r) => s + g[r].v, 0), md = S.md ? mdEV(xi) : 0;
    const caps = S.cap === "no" ? [] : xi.map(x => ({ x, v: capEV(x) })).sort((a, b) => b.v - a.v), cap = caps[0] || null;
    const tot = base + md + (cap ? cap.v : 0);
    if (!best || tot > best.tot) best = { mo, xi, base, md, cap, vice: caps[1] || null, tot, need, g };
  }
  if (!best) return null;
  // valore di chi resta fuori = quanto si perderebbe mettendolo al posto del titolare giusto: così ordine, "per poco" e undici concordano
  best.by = {};
  for (const r of ROLES) {
    const { v, inn, all, order } = best.g[r], out = all.filter(x => !inn.includes(x)), low = Math.min(...inn.map(x => x.e.pts));
    for (const y of out) if (ok(y)) y.e.pts = low + Math.min(0, Math.max(...inn.map(x => { const t = inn.map(z => z === x ? y : z); return roleValue(t, order.filter(z => !t.includes(z))); })) - v);
      else y.e.pts = Math.min(y.e.pts, low - 0.5);
    best.by[r] = [...inn, ...out.sort((a, b) => b.e.pts - a.e.pts)];
  }
  delete best.g; finish(best, list);
  return best;
}

async function lockRound(live) {
  try {
    const first = Math.min(...live.fixtures.filter(f => f.round === live.round).map(f => Date.parse(f.date)).filter(Boolean));
    if (!(Date.now() >= first)) return live;
    const r = await fetch(`data/lock/${live.round}.json`, { cache: "no-cache" }); if (!r.ok) return live;
    const L = await r.json(); if (!L || L.round !== live.round || !Array.isArray(L.players)) return live;
    return { ...L, fixtures: live.fixtures, sources: live.sources, checked: live.checked, locked: true };
  } catch (e) { return live; }
}

/* versione del modello delle giornate bloccate (per lo Storico) */
const LOCKP = {};
async function lockParams(r) {
  try { const x = await (await fetch(`data/lock/${r}.json`, { cache: "no-cache" })).json(); if (x && x.modelParams) { LOCKP[r] = x.modelParams.version; return x.modelParams; } } catch (e) { }
  return null;
}

/* avviso discreto in basso: dati arrivati in background o nuova versione del sito */
function toast(msg, action) {
  let t = $("#toast"); if (!t) { t = document.createElement("div"); t.id = "toast"; t.setAttribute("role", "status"); document.body.appendChild(t); }
  t.innerHTML = `<span>${esc(msg)}</span>${action ? `<button type="button">${esc(action.label)}</button>` : ""}`;
  if (action) t.querySelector("button").onclick = action.run;
  t.classList.add("on"); clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove("on"), action ? 9000 : 3500);
}
/* nuova versione del sito (21/12, sam): niente avviso né pulsante, la pagina si ricarica da sola una volta.
   Il flag in sessionStorage evita i giri a vuoto: entro 2 minuti da una ricarica automatica non se ne fa un'altra.
   Se c'è una scheda aperta o si sta scrivendo, si aspetta che la pagina vada in secondo piano. */
function silentReload() {
  const K = "undici-autoreload", last = +sessionStorage.getItem(K) || 0;
  if (Date.now() - last < 120000) return;
  const busy = () => document.visibilityState === "visible" && (document.querySelector("dialog[open]") || /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName || ""));
  const go = () => { if (busy()) return false; sessionStorage.setItem(K, String(Date.now())); location.reload(); return true; };
  if (go()) return;
  const later = () => { if (go()) { document.removeEventListener("visibilitychange", later); clearInterval(t); } };
  const t = setInterval(later, 5000); document.addEventListener("visibilitychange", later);
}
if ("serviceWorker" in navigator) {
  const sw = navigator.serviceWorker, had = !!sw.controller;
  sw.addEventListener("controllerchange", () => { if (had) silentReload(); });
  sw.addEventListener("message", ev => { if (ev.data && ev.data.type === "undici-new") silentReload(); });
  // tornando sull'app (o ogni 15 minuti se resta aperta) si controlla se è uscita una versione nuova
  let lastCheck = Date.now();
  const check = () => { if (document.visibilityState !== "visible" || Date.now() - lastCheck < 60000) return; lastCheck = Date.now(); sw.controller?.postMessage({ type: "undici-check" }); };
  document.addEventListener("visibilitychange", check); setInterval(() => { lastCheck = 0; check(); }, 15 * 60000);
}

/* Storico: riepilogo per versione del modello (giornate concluse) */
function renderVersionSummary(res) {
  let el = $("#ver-sum"); const anchor = $("#verify-out"); if (!anchor) return;
  if (!el) { el = document.createElement("div"); el.id = "ver-sum"; el.className = "card ver-sum2"; anchor.parentNode.insertBefore(el, anchor); }
  const G = {};
  for (const x of res) { const H = histAll()[histKey()] || {}, v = x.ver || (H[x.r] && H[x.r].ver) || "senza versione"; (G[v] ??= []).push(x); }
  const keys = Object.keys(G); if (!keys.length) { el.hidden = true; return; }
  const mean = (l, f) => { const v = l.map(f).filter(n => n != null && isFinite(n)); return v.length ? v.reduce((s, n) => s + n, 0) / v.length : null; };
  el.hidden = false;
  el.innerHTML = `<h3>Come va ogni versione del modello</h3><div class="scroll"><table class="tbl ver"><thead><tr><th>Versione</th><th class="n">Giornate</th><th class="n">Fantavoto<br><small>reale / prev.</small></th><th class="n">Errore</th><th class="n">Resa</th></tr></thead><tbody>${keys.map(k => {
    const l = G[k], real = mean(l, x => x.all), pred = mean(l, x => x.predAvg), mae = mean(l, x => x.mae);
    const resa = mean(l, x => HRES[x.r] && HRES[x.r].best ? HRES[x.r].tot / HRES[x.r].best : null);
    return `<tr><td>${esc(k)}</td><td class="n">${l.length}</td><td class="n">${real != null ? f2(real) : "–"} / ${pred != null ? f2(pred) : "–"}</td><td class="n">${mae != null ? "±" + f2(mae) : "–"}</td><td class="n">${resa != null ? pct(resa) : "–"}</td></tr>`;
  }).join("")}</tbody></table></div><p class="muted small">Su tutti i giocatori che hanno preso voto. La resa è il fantavoto dell'undici consigliato diviso per il migliore possibile della tua rosa col senno di poi.</p>`;
}
}
