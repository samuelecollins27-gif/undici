// Scarica calendario, statistiche fantacalcio, xG e probabili formazioni
// e scrive site/data/data.json. Ogni fonte è indipendente: se una fallisce
// si tengono i dati della volta precedente per quella parte.
import fs from "node:fs/promises";
import path from "node:path";
import { pickRound, missingResults } from "./calendario-lib.mjs";
import { fetchResults } from "./ufficiali-lib.mjs";

const OUT = "site/data/data.json";
const RAW = process.env.RAW_DIR || "raw";
const UA = "Mozilla/5.0 (compatible; fanta-formazione/1.0; +https://github.com)";

const now = new Date();
const seasonStart = now.getUTCMonth() >= 6 ? now.getUTCFullYear() : now.getUTCFullYear() - 1;
const season = `${seasonStart}/${String(seasonStart + 1).slice(2)}`;

const log = (...a) => console.log("[update]", ...a);
const SPECIAL = { "ð": "d", "Ð": "D", "þ": "th", "Þ": "Th", "ø": "o", "Ø": "O", "æ": "ae", "Æ": "Ae", "ß": "ss", "đ": "d", "Đ": "D", "ł": "l", "Ł": "L", "ı": "i", "œ": "oe" };
const strip = s => String(s ?? "").replace(/[ðÐþÞøØæÆßđĐłŁıœ]/g, c => SPECIAL[c]).normalize("NFD").replace(/[̀-ͯ]/g, "");
const norm = s => strip(s).toLowerCase().replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim();
const slug = s => norm(s).replace(/ /g, "-");
const num = v => { if (v == null || v === "" || v === "-") return null; const n = parseFloat(String(v).replace(",", ".")); return Number.isFinite(n) ? n : null; };

// nomi squadra in forma corta italiana
const TEAM_ALIASES = {
  internazionale: "Inter", inter: "Inter", int: "Inter", "ac milan": "Milan", milan: "Milan", mil: "Milan",
  juventus: "Juventus", juv: "Juventus", "as roma": "Roma", roma: "Roma", rom: "Roma", lazio: "Lazio", "ss lazio": "Lazio", laz: "Lazio",
  napoli: "Napoli", "ssc napoli": "Napoli", nap: "Napoli", atalanta: "Atalanta", ata: "Atalanta", bologna: "Bologna", bol: "Bologna",
  fiorentina: "Fiorentina", fio: "Fiorentina", torino: "Torino", tor: "Torino", genoa: "Genoa", gen: "Genoa", cagliari: "Cagliari", cag: "Cagliari",
  lecce: "Lecce", lec: "Lecce", udinese: "Udinese", udi: "Udinese", sassuolo: "Sassuolo", sas: "Sassuolo", parma: "Parma", par: "Parma",
  como: "Como", com: "Como", venezia: "Venezia", ven: "Venezia", monza: "Monza", mon: "Monza", frosinone: "Frosinone", fro: "Frosinone",
  "hellas verona": "Verona", verona: "Verona", ver: "Verona", empoli: "Empoli", emp: "Empoli", cremonese: "Cremonese", cre: "Cremonese",
  pisa: "Pisa", pis: "Pisa", palermo: "Palermo", pal: "Palermo", sampdoria: "Sampdoria", sam: "Sampdoria", salernitana: "Salernitana", sal: "Salernitana",
  spezia: "Spezia", spe: "Spezia", bari: "Bari", bar: "Bari", "us lecce": "Lecce", "us sassuolo": "Sassuolo", "parma calcio 1913": "Parma"
};
function team(name) {
  const n = norm(name).replace(/\b(ac|as|ss|ssc|us|fc|calcio|1913|1907|1919|bc)\b/g, "").replace(/\s+/g, " ").trim();
  return TEAM_ALIASES[norm(name)] || TEAM_ALIASES[n] || (n ? n.replace(/\b\w/g, c => c.toUpperCase()) : name);
}

async function get(url, opts = {}) {
  const r = await fetch(url, { headers: { "user-agent": UA, "accept-language": "it-IT,it;q=0.9", ...(opts.headers || {}) }, redirect: "follow" });
  if (!r.ok) throw new Error(`${url} -> HTTP ${r.status}`);
  return opts.buffer ? Buffer.from(await r.arrayBuffer()) : r.text();
}
async function saveRaw(name, body) {
  try { await fs.mkdir(RAW, { recursive: true }); await fs.writeFile(path.join(RAW, name), body); } catch (e) { }
}

/* ---------- calendario e classifica ---------- */
async function fixtures() {
  const url = `https://fixturedownload.com/feed/json/serie-a-${seasonStart}`;
  const txt = await get(url); await saveRaw("fixtures.json", txt);
  const rows = JSON.parse(txt);
  const all = rows.map(r => ({
    round: r.RoundNumber, date: String(r.DateUtc).replace(" ", "T").replace(/Z?$/, "Z"),
    home: team(r.HomeTeam), away: team(r.AwayTeam),
    hs: r.HomeTeamScore ?? null, as: r.AwayTeamScore ?? null
  })).sort((a, b) => a.date.localeCompare(b.date));
  // il calendario può restare indietro di giorni sui risultati: quelli che mancano si prendono da ESPN
  const todo = missingResults(all); let filled = 0;
  if (todo.length) {
    try { for (const x of await fetchResults(todo, log)) { x.f.hs = x.hs; x.f.as = x.as; filled++; } } catch (e) { log("risultati ESPN", e.message); }
    log("risultati mancanti nel calendario", todo.length, "presi da ESPN", filled, todo.filter(f => f.hs == null).map(f => f.home + "-" + f.away).join(", "));
  }
  const teams = {};
  const T = t => (teams[t] ??= { gp: 0, pts: 0, gf: 0, ga: 0, hgp: 0, hgf: 0, hga: 0, agp: 0, agf: 0, aga: 0, res: [] });
  for (const f of all) {
    T(f.home); T(f.away);
    if (f.hs == null || f.as == null) continue;
    const h = T(f.home), a = T(f.away);
    h.gp++; a.gp++; h.gf += f.hs; h.ga += f.as; a.gf += f.as; a.ga += f.hs;
    h.hgp++; h.hgf += f.hs; h.hga += f.as; a.agp++; a.agf += f.as; a.aga += f.hs;
    const rh = f.hs > f.as ? "V" : f.hs === f.as ? "N" : "P", ra = rh === "V" ? "P" : rh === "P" ? "V" : "N";
    h.pts += rh === "V" ? 3 : rh === "N" ? 1 : 0; a.pts += ra === "V" ? 3 : ra === "N" ? 1 : 0;
    h.res.push([rh, f.hs, f.as]); a.res.push([ra, f.as, f.hs]);
  }
  for (const t of Object.values(teams)) {
    const l5 = t.res.slice(-5);
    t.l5gp = l5.length; t.l5gf = l5.reduce((s, x) => s + x[1], 0); t.l5ga = l5.reduce((s, x) => s + x[2], 0);
    t.form = t.res.map(x => x[0]).join(""); delete t.res;
  }
  const round = pickRound(all);
  const fx = all.filter(f => f.round === round || f.round === round + 1);
  return { url, round, fixtures: fx, teams, all, filled };
}

/* ---------- statistiche fantacalcio (tabella della pagina: voti, fantamedia, gol, assist, cartellini, rigori) ---------- */
const ent = h => String(h || "").replace(/&#x([0-9a-f]+);/gi, (_, x) => String.fromCodePoint(parseInt(x, 16))).replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(+d)).replace(/&amp;/g, "&").replace(/&apos;|&quot;/g, c => c === "&apos;" ? "'" : '"').replace(/&nbsp;/g, " ");
const txt = h => ent(String(h || "").replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();
// percorso squadra/giocatore dai link di fantacalcio.it, senza accenti
const dec = x => { try { return decodeURIComponent(x); } catch { return x; } };
const fidOf = (t, n) => slug(ent(dec(t))) + "/" + slug(ent(dec(n)));
async function stats() {
  const url = "https://www.fantacalcio.it/statistiche-serie-a";
  const html = await get(url); await saveRaw("stats.html", html);
  const players = [];
  for (const tr of html.match(/<tr class="player-row[\s\S]*?<\/tr>/gi) || []) {
    const role = (tr.match(/data-filter-role-classic="([pdca])"/i) || [])[1];
    const link = tr.match(/href="https:\/\/www\.fantacalcio\.it\/serie-a\/squadre\/([^/"]+)\/([^/"]+)\/(\d+)"[^>]*>([\s\S]*?)<\/a>/i);
    if (!role || !link) continue;
    const cell = k => { const m = tr.match(new RegExp('data-col-key="' + k + '"[^>]*>([\\s\\S]*?)</td>')); return m ? txt(m[1]) : null; };
    const rig = (cell("rig") || "0 / 0").split("/").map(x => num(x) || 0);
    const name = txt(link[4]), tm = team(ent(dec(link[1])).replace(/-/g, " "));
    players.push({
      id: slug(tm + " " + name), fid: fidOf(link[1], link[2]), name, team: tm, role: role.toUpperCase(),
      pv: num(cell("pg")) || 0, mv: num(cell("mv")), fm: num(cell("mfv")), gf: num(cell("gol")) || 0, gs: num(cell("gs")) || 0,
      rp: num(cell("rp")) || 0, rigS: rig[0], rigT: rig[1], ass: num(cell("ass")) || 0, amm: num(cell("amm")) || 0, esp: num(cell("esp")) || 0
    });
  }
  if (players.length < 200) throw new Error("tabella statistiche non riconosciuta: " + players.length + " giocatori");
  return { url, players };
}

/* ---------- xG (playerstats.football, primi giocatori per xG) ---------- */
// playerstats.football: la classifica di lega mostra solo i primi 50 (le pagine squadra hanno i valori a pagamento)
function psRows(html, forceTeam) {
  const rows = [];
  for (const tr of html.match(/<tr[\s\S]*?<\/tr>/gi) || []) {
    const nm = tr.match(/href="https:\/\/playerstats\.football\/player\/\d+"[^>]*>([\s\S]*?)<\/a>/i);
    const tm = tr.match(/href="https:\/\/playerstats\.football\/serie-a\/[a-z0-9-]+"[^>]*>([\s\S]*?)<\/a>/i);
    const tds = (tr.match(/<td[^>]*>([^<]*)<\/td>/gi) || []).map(t => txt(t));
    if (!nm || tds.length < 3) continue;
    const [mins, tot] = tds.slice(-3);
    const minutes = parseInt(mins.replace(/[^0-9]/g, ""), 10), x = parseFloat(tot);
    if (!Number.isFinite(minutes) || !Number.isFinite(x)) continue;
    rows.push({ raw: txt(nm[1]), team: forceTeam || (tm ? team(txt(tm[1])) : null), minutes, xg: x });
  }
  return rows;
}
/* ---------- xG, xA e occasioni create per tutti (FotMob, json pubblici delle statistiche di lega) ---------- */
async function fotmob() {
  const page = await get("https://www.fotmob.com/leagues/55/stats/serie");
  const season = (page.match(/data\.fotmob\.com\/stats\/55\/season\/(\d+)\//) || [])[1];
  if (!season) throw new Error("stagione FotMob non trovata");
  const list = async st => {
    const j = JSON.parse(await get(`https://data.fotmob.com/stats/55/season/${season}/${st}.json`));
    return (j.TopLists?.[0]?.StatList || []).map(r => ({ raw: r.ParticipantName, id: r.ParticiantId ?? r.ParticipantId ?? null, team: team(r.TeamName), tid: r.TeamId ?? null, minutes: r.MinutesPlayed, v: r.StatValue }));
  };
  const [mins, xg, xa, cc] = [await list("mins_played"), await list("expected_goals"), await list("expected_assists"), await list("total_att_assist")];
  if (mins.length < 100) throw new Error("elenco minuti FotMob troppo corto (" + mins.length + ")");
  log("fotmob stagione", season, "minuti", mins.length, "xg", xg.length, "xa", xa.length, "occasioni", cc.length);
  return { url: "https://www.fotmob.com/leagues/55/stats/serie", mins, xg, xa, cc };
}

async function xg(stat = "xg") {
  const url = "https://playerstats.football/serie-a/stats/" + stat;
  const html = await get(url); await saveRaw(stat + ".html", html);
  const rows = psRows(html);
  if (rows.length < 10) throw new Error("tabella " + stat + " non riconosciuta (" + rows.length + " righe)");
  log(stat, "righe", rows.length);
  return { url, rows };
}

/* ---------- probabili formazioni (fantacalcio.it, con percentuale di titolarità) ---------- */
async function lineups() {
  const url = "https://www.fantacalcio.it/probabili-formazioni-serie-a";
  const html = await get(url); await saveRaw("lineups.html", html);
  const map = new Map();
  const lists = html.split(/<ul class="player-list (starters|reserves)">/i);
  for (let i = 1; i < lists.length; i += 2) {
    const kind = lists[i].toLowerCase(), body = lists[i + 1].split(/<\/ul>\s*(?:<label|<\/div)/i)[0];
    for (const li of body.match(/<li class="player-item[\s\S]*?<\/li>/gi) || []) {
      const l = li.match(/serie-a\/squadre\/([^/"]+)\/([^/"]+)\/\d+/i);
      const pc = li.match(/progress-value">\s*(\d+)\s*%/i);
      if (!l) continue;
      const p = pc ? +pc[1] / 100 : (kind === "starters" ? 0.9 : 0.15);
      const fid = fidOf(l[1], l[2]);
      if (!map.has(fid)) map.set(fid, { kind, p });
    }
  }
  if (map.size < 150) throw new Error("probabili non riconosciute (" + map.size + " giocatori)");
  // infortunati e squalificati elencati sotto ogni partita
  const absent = new Map();
  const grab = (re, why) => { for (const m of html.matchAll(re)) for (const l of m[1].matchAll(/serie-a\/squadre\/([^/"]+)\/([^/"]+)\/\d+/gi)) { const f = fidOf(l[1], l[2]); if (!absent.has(f) || why === "inf") absent.set(f, why); } };
  grab(/<section class="injureds">([\s\S]*?)<\/section>/gi, "inf");
  // attenzione: anche i diffidati usano la lista "suspendeds-list", conta solo la sezione "suspendeds"
  grab(/<section class="suspendeds">([\s\S]*?)<\/section>/gi, "squ");
  // ogni giornata ha decine di assenti: nessuno vuol dire che la pagina è cambiata, meglio tenere quelli di prima
  if (!absent.size) throw new Error("elenco degli assenti non riconosciuto");
  const warned = new Set();
  for (const m of html.matchAll(/<section class="cautioneds">([\s\S]*?)<\/section>/gi)) for (const l of m[1].matchAll(/serie-a\/squadre\/([^/"]+)\/([^/"]+)\/\d+/gi)) warned.add(fidOf(l[1], l[2]));
  return { url, map, absent, warned };
}

/* ---------- seconda e terza fonte di probabili (ok di sam 17/12): Gazzetta e Sky Sport ---------- */
// restituiscono [{ team, name, kind: "tit" | "pan" }] per le partite pubblicate
async function lineupsGazzetta() {
  const url = "https://www.gazzetta.it/Calcio/prob_form/";
  const html = await get(url), out = [];
  for (const blk of html.split(/<div id="match-\d+" class="bck-box-match-details">/).slice(1)) {
    const teams = [...blk.matchAll(/class="details-team__name"[^>]*>([^<]+)</g)].map(m => team(txt(m[1])));
    if (teams.length < 2) continue;
    const lists = [...blk.matchAll(/<div class="lineup-team (is--home|is--away)">([\s\S]*?)<\/ul>/g)];
    for (const [, side, body] of lists) {
      const t = teams[side === "is--home" ? 0 : 1];
      for (const m of body.matchAll(/class="lineup-team__name">([^<]+)</g)) out.push({ team: t, name: txt(m[1]), kind: "tit" });
    }
    for (const m of blk.matchAll(/<p class="(?:[^"]*\s)?(is--home|is--away)">\s*<strong>Panchina:\s*<\/strong>([\s\S]*?)<\/p>/g)) {
      const t = teams[m[1] === "is--home" ? 0 : 1];
      for (const n of txt(m[2]).split(",")) { const nm = n.replace(/^\s*\d+\s*/, "").trim(); if (nm) out.push({ team: t, name: nm, kind: "pan" }); }
    }
  }
  return { url, rows: out };
}
async function lineupsSky(round) {
  const url = "https://sport.sky.it/calcio/serie-a/probabili-formazioni";
  const html = await get(url), out = [];
  const js = (html.match(/<script type="application\/json" data-props="true">([\s\S]*?)<\/script>/) || [])[1];
  if (!js) throw new Error("dati Sky non trovati");
  const d = JSON.parse(js);
  if (+d.round !== round) return { url, rows: [], note: `Sky ha ancora la ${d.round}ª giornata` };
  for (const m of d.matchList || []) for (const side of ["home", "away"]) {
    const T = m[side]; if (!T || !T.playerList) continue; const t = team(T.name);
    for (const p of T.playerList.startingLineup || []) if (p.fullName) out.push({ team: t, name: p.fullName, kind: "tit" });
    for (const p of T.playerList.substitutes || []) for (const n of String(p.fullName || "").split(",")) if (n.trim()) out.push({ team: t, name: n.trim(), kind: "pan" });
  }
  return { url, rows: out };
}

/* ---------- voti della giornata (fantacalcio.it) ---------- */
async function votes(want) {
  const url = "https://www.fantacalcio.it/voti-fantacalcio-serie-a" + (want ? `/${seasonStart}-${String(seasonStart + 1).slice(2)}/${want}` : "");
  const html = await get(url); if (!want) await saveRaw("voti.html", html);
  const t = (html.match(/<title>([\s\S]*?)<\/title>/i) || [])[1] || "";
  const h = html.match(/(\d{1,2})\s*(?:ª|a|°|&#xAA;|&#xB0;|&ordf;)?\s*giornata/i);
  const round = parseInt((t.match(/(\d{1,2})\s*(?:ª|a|°|&#xAA;|&#xB0;)?\s*giornata/i) || h || [])[1], 10);
  if (!round) throw new Error("giornata dei voti non trovata");
  const players = {};
  for (const tr of html.match(/<tr>\s*<td>\s*<div class="player-item cell">[\s\S]*?<\/tr>/gi) || []) {
    const l = tr.match(/serie-a\/squadre\/([^/"]+)\/([^/"]+)\/\d+/i);
    const g = tr.match(/player-grade[^"]*" data-value="([^"]*)"[\s\S]*?player-fanta-grade[^"]*" data-value="([^"]*)"/i);
    if (!l || !g) continue;
    const v = num(g[1]), fv = num(g[2]);
    if (v == null || v === 0 || v >= 50) continue; // senza voto (Fantacalcio.it usa 55 per s.v.)
    players[fidOf(l[1], l[2])] = [v, fv];
  }
  if (Object.keys(players).length < 100) throw new Error("voti non riconosciuti: " + Object.keys(players).length);
  if (want && round !== want) throw new Error(`chiesta la giornata ${want}, la pagina è della ${round}`);
  return { url, round, players };
}

/* ---------- coppe europee: partite delle squadre di Serie A a metà settimana ---------- */
async function cups(serieA) {
  const out = [], seen = [];
  for (const [comp, slug] of [["Champions League", "champions-league"], ["Europa League", "europa-league"], ["Conference League", "conference-league"]]) {
    for (const yr of [seasonStart, seasonStart + 1]) {
      const url = `https://fixturedownload.com/feed/json/${slug}-${yr}`;
      let rows; try { rows = JSON.parse(await get(url)); } catch (e) { log("coppe", url, e.message); continue; }
      if (!Array.isArray(rows) || !rows.length) continue;
      const dates = rows.map(r => Date.parse(String(r.DateUtc).replace(" ", "T").replace(/Z?$/, "Z"))).filter(Number.isFinite);
      if (!dates.some(d => Math.abs(d - now.getTime()) < 200 * 864e5)) continue; // stagione sbagliata
      let n = 0;
      for (const r of rows) {
        const date = String(r.DateUtc).replace(" ", "T").replace(/Z?$/, "Z");
        for (const t of [r.HomeTeam, r.AwayTeam]) { const tm = team(t); if (serieA.has(tm)) { out.push({ team: tm, date, comp }); n++; } }
      }
      seen.push(`${comp} ${yr}: ${rows.length} partite, ${n} di squadre italiane`);
      break;
    }
  }
  log("coppe", seen.join("; ") || "nessun calendario trovato");
  if (!seen.length) throw new Error("nessun calendario delle coppe");
  return out;
}

/* ---------- unione ---------- */
/* ---------- quote dei bookmaker (football-data.co.uk: media di Bet365, Pinnacle, Betfair, bwin e altri) ---------- */
function poisP(l, k) { let p = Math.exp(-l); for (let i = 1; i <= k; i++) p *= l / i; return p; }
function probs(lh, la) {
  let h = 0, d = 0, a = 0, o = 0;
  for (let i = 0; i < 11; i++) for (let j = 0; j < 11; j++) { const p = poisP(lh, i) * poisP(la, j); if (i > j) h += p; else if (i === j) d += p; else a += p; if (i + j > 2) o += p; }
  return { h, d, a, o };
}
// gol attesi per squadra che riproducono le quote (1X2 e over/under 2,5)
function fitGoals(m) {
  let best = null;
  for (let lh = 0.2; lh <= 4; lh += 0.02) for (let la = 0.2; la <= 4; la += 0.02) {
    const q = probs(lh, la), e = (q.h - m.h) ** 2 + (q.a - m.a) ** 2 + (q.d - m.d) ** 2 + (m.o != null ? (q.o - m.o) ** 2 : 0);
    if (!best || e < best.e) best = { e, lh, la };
  }
  return { lh: Math.round(best.lh * 100) / 100, la: Math.round(best.la * 100) / 100 };
}
async function odds() {
  const url = "https://www.football-data.co.uk/fixtures.csv";
  const csv = await get(url); await saveRaw("odds.csv", csv);
  const lines = csv.replace(/^﻿/, "").split(/\r?\n/).filter(Boolean);
  const head = lines[0].split(",");
  const col = k => head.indexOf(k);
  const res = {};
  for (const l of lines.slice(1)) {
    const c = l.split(","); if (c[0] !== "I1") continue;
    const num = k => { const v = parseFloat(c[col(k)]); return Number.isFinite(v) && v > 1 ? v : null; };
    const H = num("AvgH") || num("B365H"), D = num("AvgD") || num("B365D"), A = num("AvgA") || num("B365A");
    if (!H || !D || !A) continue;
    const s1 = 1 / H + 1 / D + 1 / A;
    const O = num("Avg>2.5") || num("B365>2.5"), U = num("Avg<2.5") || num("B365<2.5");
    const m = { h: 1 / H / s1, d: 1 / D / s1, a: 1 / A / s1, o: O && U ? (1 / O) / (1 / O + 1 / U) : null };
    const g = fitGoals(m);
    res[team(c[col("HomeTeam")]) + "|" + team(c[col("AwayTeam")])] = { q: [H, D, A], o25: O, u25: U, h: +m.h.toFixed(3), d: +m.d.toFixed(3), a: +m.a.toFixed(3), ov: m.o != null ? +m.o.toFixed(3) : null, ...g };
  }
  return { url, res };
}

async function main() {
  let prev = {};
  try { prev = JSON.parse(await fs.readFile(OUT, "utf8")); } catch (e) { }
  const sources = { ...(prev.sources || {}) };
  const stamp = now.toISOString();
  // failCount: esecuzioni fallite di fila (notify.mjs avvisa su Telegram alla seconda), si azzera quando la fonte torna ok
  const ok = (k, name, url, note) => { sources[k] = { ok: true, name, url, note, at: stamp, failCount: 0 }; };
  const ko = (k, e) => { log(k, "FALLITO:", e.message); sources[k] = { ...(sources[k] || {}), ok: false, note: "ultimo tentativo fallito, dati precedenti", at: stamp, failCount: ((sources[k] && sources[k].failCount) || 0) + 1 }; };

  let out = { ...prev, season, updated: stamp, seed: false };
  let allFx = [];
  delete sources.standings;

  try { const f = await fixtures(); Object.assign(out, { round: f.round, fixtures: f.fixtures, teams: f.teams }); allFx = f.all; out.schedule = f.all.filter(x => x.hs == null && x.round >= f.round).map(x => [x.round, x.home, x.away]); out.played = f.all.filter(x => x.hs != null && x.round >= f.round - 6).map(x => ({ round: x.round, home: x.home, away: x.away, hs: x.hs, as: x.as, date: x.date })); ok("fixtures", "fixturedownload.com", f.url, `${f.round}ª giornata` + (f.filled ? `, ${f.filled} risultati da ESPN` : "")); }
  catch (e) { ko("fixtures", e); if (!prev.fixtures) throw e; }

  // quote: le teniamo anche se il file del sito di quote non elenca più la partita
  try {
    const o = await odds(); let n = 0;
    for (const f of out.fixtures) {
      const k = f.home + "|" + f.away;
      const old = (prev.fixtures || []).find(x => x.home === f.home && x.away === f.away && x.odds);
      if (o.res[k]) { f.odds = o.res[k]; n++; } else if (old) f.odds = old.odds;
    }
    const tot = out.fixtures.filter(f => f.round === out.round).length, wo = out.fixtures.filter(f => f.round === out.round && f.odds).length;
    log("quote", Object.keys(o.res).length, "partite nel file, abbinate", n, "giornata", wo, "di", tot, Object.keys(o.res).join(" "));
    ok("odds", "football-data.co.uk", o.url, wo ? `quote per ${wo} partite su ${tot}` : "quote della giornata non ancora pubblicate");
  } catch (e) { ko("odds", e); }

  let players = prev.players || [];
  // copia dei giocatori dell'ultimo aggiornamento: la tabella delle statistiche li ricrea da zero, quindi se una fonte
  // non risponde i suoi dati (assenti, probabilità, xG, forma) vanno ripresi da qui, altrimenti sparirebbero
  const prevPl = prev.season === season ? structuredClone(prev.players || []) : [];
  const oldId = new Map(prevPl.map(p => [p.id, p])), oldName = new Map();
  for (const p of prevPl) oldName.set(p.role + p.name, oldName.has(p.role + p.name) ? null : p);
  const oldOf = p => oldId.get(p.id) || oldName.get(p.role + p.name) || null; // il secondo caso: ha cambiato squadra
  const keepOld = (...fields) => { for (const p of players) { const o = oldOf(p); if (o) for (const f of fields) if (o[f] != null) p[f] = o[f]; } };
  try { const s = await stats(); players = s.players; ok("stats", "Fantacalcio.it", s.url, `${players.length} giocatori`); }
  catch (e) { ko("stats", e); }

  const byKey = new Map(players.map(p => [p.team + "|" + slug(p.name), p]));
  const surname = n => slug(n).split("-").filter(w => w.length > 1).sort((a, b) => b.length - a.length)[0] || slug(n);
  const findP = (tm, raw) => {
    const s = slug(raw);
    if (byKey.has(tm + "|" + s)) return byKey.get(tm + "|" + s);
    const words = s.split("-");
    let cand = players.filter(p => (!tm || p.team === tm) && words.includes(surname(p.name)));
    // "Martinez L." vale solo per un nome che inizia con L
    const ini = p => { const m = p.name.match(/\s([A-Z][A-Za-z.]*\.)$/); return m ? m[1].split(".")[0].toLowerCase() : null; };
    if (cand.length > 1) cand = cand.filter(p => !ini(p) || words[0].startsWith(ini(p)));
    if (!cand.length && tm) { // "N'Dicka"/"Ndicka", "Del Prato"/"Delprato", "Floriani"/"Floriani Mussolini", "Valde"/"Valdepenas"
      const comp = x => x.replace(/-/g, "");
      const tail = comp(words.slice(1).join("-") || s);
      const base = p => comp(slug(p.name.replace(/\s[A-Z][A-Za-z.]*\.$/, "")));
      cand = players.filter(p => p.team === tm && tail.length >= 4 && (base(p) === tail || base(p).startsWith(tail) || tail.startsWith(base(p)) && base(p).length >= 4));
      if (cand.length !== 1) cand = [];
    }
    return cand.sort((a, b) => (b.pv || 0) - (a.pv || 0))[0];
  };

  for (const p of players) { p.xg = p.xgMin = p.xa = p.xaMin = p.kp = p.kpMin = null; }
  let fm = null;
  try { fm = await fotmob(); } catch (e) { log("fotmob", e.message); }
  if (!fm && prevPl.filter(p => p.xgMin != null).length > 100) {
    keepOld("xg", "xgMin", "xa", "xaMin", "kp", "kpMin", "fmid");
    ko("xg", new Error("FotMob non disponibile")); ko("kp", new Error("FotMob non disponibile"));
  } else if (fm) {
    // id FotMob delle squadre, per gli stemmi
    const crest = {};
    for (const r of fm.mins) if (r.team && r.tid && !crest[r.team]) crest[r.team] = r.tid;
    if (Object.keys(crest).length >= 15) out.crests = crest; else if (prev.crests) out.crests = prev.crests;
    log("stemmi squadre", Object.keys(crest).length);
    // chi ha giocato ma non compare in una classifica ha valore 0
    const cnt = { xg: 0, xa: 0, kp: 0 };
    const val = (lst) => { const m = new Map(); for (const r of lst) { const p = findP(r.team, r.raw); if (p) m.set(p, r.v); } return m; };
    const vx = val(fm.xg), va = val(fm.xa), vc = val(fm.cc);
    for (const r of fm.mins) {
      const p = findP(r.team, r.raw); if (!p || p.xgMin != null) continue;
      p.xgMin = p.xaMin = p.kpMin = r.minutes; if (r.id) p.fmid = r.id;
      p.xg = vx.get(p) ?? 0; p.xa = va.get(p) ?? 0; p.kp = vc.get(p) ?? 0;
      cnt.xg++;
    }
    // chi è ancora senza minuti (squadra scritta diversa, trasferimento): stesso cognome in tutta la lista, se è uno solo
    for (const p of players.filter(p => p.xgMin == null && (p.pv || 0) >= 1)) {
      const sn = surname(p.name);
      const hits = fm.mins.filter(r => slug(r.raw).split("-").includes(sn) || slug(r.raw).replace(/-/g, "").endsWith(sn.replace(/-/g, "")));
      if (hits.length === 1) { const r = hits[0]; p.xgMin = p.xaMin = p.kpMin = r.minutes; if (r.id) p.fmid = r.id; const k = x => x.raw === r.raw; p.xg = fm.xg.find(k)?.v ?? 0; p.xa = fm.xa.find(k)?.v ?? 0; p.kp = fm.cc.find(k)?.v ?? 0; log("minuti abbinati per cognome", p.name, "->", r.raw, r.team); }
      else log("senza minuti", p.name, p.team, "candidati", hits.map(r => r.raw + "/" + r.team).join(", ") || "nessuno");
    }
    const miss = fm.mins.filter(r => r.minutes >= 400 && !findP(r.team, r.raw)).map(r => r.raw + " (" + r.team + ")");
    const withId = players.filter(p => p.fmid);
    log("foto fotmob: giocatori con id", withId.length);
    if (withId[0]) { try { const r = await fetch(`https://images.fotmob.com/image_resources/playerimages/${withId[0].fmid}.png`, { method: "HEAD" }); log("foto fotmob prova", withId[0].name, r.status, r.headers.get("content-type")); } catch (e) { log("foto fotmob prova", e.message); } }
    log("fotmob non abbinati con 400+ minuti", miss.length, miss.join(", "));
    ok("xg", "FotMob", fm.url, `${cnt.xg} giocatori abbinati (xG, xA, occasioni create)`);
    ok("kp", "FotMob", fm.url, `occasioni create per ${cnt.xg} giocatori`);
  } else {
    try {
      const x = await xg("xg"); let n = 0;
      for (const r of x.rows) { const p = findP(r.team, r.raw); if (p) { p.xg = r.xg; p.xgMin = r.minutes; n++; } }
      ok("xg", "playerstats.football", x.url, `${n} giocatori abbinati (solo i primi 50)`);
    } catch (e) { ko("xg", e); }
    try {
      const x = await xg("key-passes"); let n = 0;
      for (const r of x.rows) { const p = findP(r.team, r.raw); if (p) { p.kp = r.xg; p.kpMin = r.minutes; n++; } }
      ok("kp", "playerstats.football", x.url, `${n} giocatori abbinati (solo i primi 50)`);
    } catch (e) { ko("kp", e); }
  }

  try {
    const l = await lineups(); let n = 0;
    const byFid = new Map(players.filter(p => p.fid).map(p => [p.fid, p]));
    for (const p of players) { p.lineup = null; p.titP = null; }
    for (const [fid, v] of l.map) {
      const [t, s] = fid.split("/"); const p = byFid.get(fid) || findP(team(t.replace(/-/g, " ")), s);
      if (!p || l.absent.has(fid)) continue; n++;
      p.titP = v.p; p.lineup = v.kind === "starters" ? (v.p >= 0.7 ? "tit" : "dub") : (v.p >= 0.4 ? "dub" : "pan");
    }
    for (const p of players) { p.abs = null; p.diff = byFid.size && l.warned.has(p.fid) ? true : undefined; }
    for (const [fid, why] of l.absent) {
      const [t, s] = fid.split("/"); const p = byFid.get(fid) || findP(team(t.replace(/-/g, " ")), s);
      if (p) { p.abs = why; p.lineup = "out"; p.titP = 0; }
    }
    log("assenti", l.absent.size, [...l.absent].slice(0, 6).join(" "));
    // giocatori di squadre presenti nelle probabili ma non citati: probabilmente non convocati
    const teamsListed = new Set([...l.map.keys()].map(k => team(k.split("/")[0].replace(/-/g, " "))));
    for (const p of players) if (p.lineup == null && teamsListed.has(p.team)) { p.lineup = "out"; p.titP = 0.03; }
    ok("lineups", "Fantacalcio.it", l.url, `${n} giocatori abbinati`);
  } catch (e) {
    ko("lineups", e);
    if (prev.round === out.round) keepOld("titP", "lineup", "abs", "diff", "titSrc");
    // giornata nuova: le vecchie probabilità non valgono più, ma chi era infortunato va considerato ancora fuori
    else for (const p of players) { const o = oldOf(p); delete p.titP; delete p.lineup; delete p.titSrc; p.abs = null; if (o && o.abs === "inf") { p.abs = "inf"; p.lineup = "out"; p.titP = 0; } }
  }

  // media con Gazzetta e Sky: Fantacalcio.it pesa metà, le altre due fonti si dividono il resto
  if (sources.lineups && sources.lineups.ok && sources.lineups.at === stamp) {
    const src = {};
    try { src.gz = await lineupsGazzetta(); log("probabili Gazzetta", src.gz.rows.length, "righe"); } catch (e) { log("probabili Gazzetta", e.message); }
    try { src.sk = await lineupsSky(out.round); log("probabili Sky", src.sk.rows.length, "righe", src.sk.note || ""); } catch (e) { log("probabili Sky", e.message); }
    const VAL = { tit: 0.88, pan: 0.12 };
    const got = {}, teams = {};
    for (const k of ["gz", "sk"]) {
      const S = src[k]; if (!S || S.rows.length < 150) continue;
      teams[k] = new Set(S.rows.filter(r => r.kind === "tit").map(r => r.team));
      let hit = 0; const miss = [];
      const NICK = { lautaro: "Martinez L." };
      for (const r of S.rows) {
        const p = findP(r.team, NICK[norm(r.name)] || r.name);
        if (!p) { miss.push(r); continue; }
        hit++; (got[p.name + "|" + p.team] ??= {})[k] = r.kind;
      }
      // se un titolare della fonte non è stato riconosciuto, per quella squadra chi manca non vale come "non c'è"
      const unsure = new Set(miss.filter(r => r.kind === "tit").map(r => r.team));
      for (const t of unsure) teams[k].delete(t);
      log("probabili", k, "abbinati", hit, "su", S.rows.length, "squadre incerte", [...unsure].join(", "), "non riconosciuti", miss.filter(r => r.kind === "tit").map(r => r.team + ":" + r.name).join(", "));
    }
    let changed = 0;
    for (const p of players) {
      if (p.abs || p.titP == null || p.titP === 0) continue;
      const g = got[p.name + "|" + p.team] || {}, parts = [[p.titP, 0.5]], srcs = { fc: p.titP };
      for (const k of ["gz", "sk"]) { if (!teams[k]) continue; if (g[k]) { parts.push([VAL[g[k]], 0.25]); srcs[k] = g[k]; } else if (teams[k].has(p.team)) { parts.push([0.05, 0.25]); srcs[k] = "no"; } }
      if (parts.length === 1) continue;
      const w = parts.reduce((a, [, x]) => a + x, 0), v = parts.reduce((a, [x, y]) => a + x * y, 0) / w;
      const nv = Math.round(v * 20) / 20; // a passi di 5 punti: le probabili non hanno più precisione di così
      if (Math.abs(nv - p.titP) >= 0.05) changed++;
      p.titP = nv; p.titSrc = srcs;
      p.lineup = p.titP >= 0.7 ? "tit" : p.titP >= 0.4 ? "dub" : "pan";
    }
    log("probabili mediate, cambiati di almeno 5 punti", changed);
    if (src.gz && teams.gz) ok("lineups2", "Gazzetta dello Sport", src.gz.url, `${teams.gz.size} squadre`); else ko("lineups2", new Error("Gazzetta non disponibile"));
    if (src.sk && teams.sk) ok("lineups3", "Sky Sport", src.sk.url, `${teams.sk.size} squadre`); else ko("lineups3", new Error(src.sk && src.sk.note ? src.sk.note : "Sky non disponibile"));
  }

  // rigorista: chi ha calciato più rigori nella sua squadra
  const topPen = {};
  for (const p of players) if ((p.rigT || 0) > 0 && (!topPen[p.team] || p.rigT > topPen[p.team].rigT)) topPen[p.team] = p;
  for (const p of players) p.rigorista = topPen[p.team] === p;

  // voti reali dell'ultima giornata giocata, per lo storico
  try {
    const v = await votes();
    const H = "site/data/storico.json";
    let st = {}; try { st = JSON.parse(await fs.readFile(H, "utf8")); } catch (e) { }
    st[v.round] = v.players;
    let got = 0;
    for (let r = 1; r < v.round; r++) {
      if (st[r]) continue;
      try { st[r] = (await votes(r)).players; got++; } catch (e) { log("voti giornata", r, e.message); }
    }
    await fs.writeFile(H, JSON.stringify(st));
    ok("votes", "Fantacalcio.it", v.url, `${v.round}ª giornata, ${Object.keys(v.players).length} voti` + (got ? `, recuperate ${got} giornate` : ""));
    log("storico giornate", Object.keys(st).join(","), "recuperate", got);
    // forma recente (ultime 5 giornate con voto) e voto medio in casa e fuori
    const byFid = new Map(players.filter(p => p.fid).map(p => [p.fid, p]));
    const rounds = Object.keys(st).map(Number).sort((a, b) => b - a);
    const homeOf = {}; for (const f of allFx) { (homeOf[f.round] ??= {})[f.home] = true; (homeOf[f.round] ??= {})[f.away] = false; }
    let nf = 0;
    // chi ha cambiato squadra ha i voti vecchi sotto "vecchia-squadra/nome": si riprendono se quel nome è di un solo giocatore
    const bySlug = new Map(); for (const [fid] of byFid) { const s = fid.split("/")[1]; bySlug.set(s, bySlug.has(s) ? null : fid); }
    const moved = {}; for (const r of rounds) for (const k in st[r]) if (!byFid.has(k)) { const f = bySlug.get(k.split("/")[1]); if (f && !st[r][f]) (moved[f] ??= {})[r] = k; }
    for (const [fid, p] of byFid) {
      const vs = rounds.map(r => { const k = st[r][fid] ? fid : moved[fid]?.[r]; return k && { r, v: st[r][k][0], h: homeOf[r]?.[k === fid ? p.team : team(k.split("/")[0].replace(/-/g, " "))] }; }).filter(Boolean);
      if (!vs.length) continue;
      const last = vs.slice(0, 5);
      p.form = +(last.reduce((a, x) => a + x.v, 0) / last.length).toFixed(2); p.formN = last.length;
      const H2 = vs.filter(x => x.h === true), A2 = vs.filter(x => x.h === false);
      if (H2.length) { p.mvH = +(H2.reduce((a, x) => a + x.v, 0) / H2.length).toFixed(2); p.nH = H2.length; }
      if (A2.length) { p.mvA = +(A2.reduce((a, x) => a + x.v, 0) / A2.length).toFixed(2); p.nA = A2.length; }
      nf++;
    }
    log("forma calcolata per", nf, "giocatori");
  } catch (e) { ko("votes", e); keepOld("form", "formN", "mvH", "nH", "mvA", "nA"); }

  try {
    const c = await cups(new Set(Object.keys(out.teams || {})));
    out.cups = c.filter(x => Math.abs(Date.parse(x.date) - now.getTime()) < 21 * 864e5);
    log("coppe vicine", out.cups.map(x => x.team + " " + x.date.slice(0, 10)).join(", "));
    ok("cups", "fixturedownload.com", "https://fixturedownload.com/", `${out.cups.length} partite europee nelle prossime settimane`);
  } catch (e) { if (prev.cups) out.cups = prev.cups; ko("cups", e); }

  if (!out.crests && prev.crests) out.crests = prev.crests;
  out.players = players;
  out.sources = sources;
  // formazioni ufficiali, se escono: valgono più delle probabili
  try {
    const { fetchOfficial, applyOfficial } = await import("./ufficiali-lib.mjs");
    const off = await fetchOfficial(out.fixtures, log); const n = applyOfficial(players, off, log, out.teams);
    if (Object.keys(off).length) ok("official", "ESPN", "https://www.espn.com/soccer/", `formazioni ufficiali di ${Object.keys(off).length} squadre (${n} giocatori)`);
  } catch (e) { log("ufficiali", e.message); }
  await fs.mkdir(path.dirname(OUT), { recursive: true });
  await fs.writeFile(OUT, JSON.stringify(out));
  // copia dei dati com'erano prima del calcio d'inizio: serve a verificare i consigli quando arrivano i voti
  const first = out.fixtures.filter(f => f.round === out.round).map(f => +new Date(f.date)).sort((a, b) => a - b)[0];
  if (first && now.getTime() < first) {
    await fs.mkdir("site/data/snap", { recursive: true });
    await fs.writeFile(`site/data/snap/${out.round}.json`, JSON.stringify(out));
    // blocco della giornata per l'app (lockRound): stato più fresco prima del via; a giornata iniziata non si tocca più
    await fs.mkdir("site/data/lock", { recursive: true });
    let mp = null, old = null;
    try { const m = (await fs.readFile("site/app.js", "utf8")).match(/const MODEL_PARAMS = (\{[^}]*\});/); if (m) mp = JSON.parse(m[1]); } catch (e) { }
    try { old = JSON.parse(await fs.readFile(`site/data/lock/${out.round}.json`, "utf8")).modelParams; } catch (e) { }
    await fs.writeFile(`site/data/lock/${out.round}.json`, JSON.stringify({ ...out, modelParams: mp || old || undefined }));
    const idx = "site/data/snap/index.json"; let li = []; try { li = JSON.parse(await fs.readFile(idx, "utf8")); } catch (e) { }
    if (!li.includes(out.round)) { li.push(out.round); li.sort((a, b) => a - b); await fs.writeFile(idx, JSON.stringify(li)); }
  }
  log("scritto", OUT, "giornata", out.round, "giocatori", players.length);
  log("fonti", JSON.stringify(sources));
}
main().catch(e => { console.error(e); process.exit(1); });
