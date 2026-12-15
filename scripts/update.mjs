// Scarica calendario, statistiche fantacalcio, xG e probabili formazioni
// e scrive site/data/data.json. Ogni fonte è indipendente: se una fallisce
// si tengono i dati della volta precedente per quella parte.
import fs from "node:fs/promises";
import path from "node:path";
import XLSX from "xlsx";

const OUT = "site/data/data.json";
const RAW = process.env.RAW_DIR || "raw";
const UA = "Mozilla/5.0 (compatible; fanta-formazione/1.0; +https://github.com)";

const now = new Date();
const seasonStart = now.getUTCMonth() >= 6 ? now.getUTCFullYear() : now.getUTCFullYear() - 1;
const season = `${seasonStart}/${String(seasonStart + 1).slice(2)}`;

const log = (...a) => console.log("[update]", ...a);
const strip = s => String(s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "");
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
  const pending = all.filter(f => f.hs == null);
  const round = pending.length ? Math.min(...pending.map(f => f.round)) : Math.max(...all.map(f => f.round));
  const fx = all.filter(f => f.round === round || f.round === round + 1);
  return { url, round, fixtures: fx, teams };
}

/* ---------- statistiche fantacalcio (voti, fantamedia, gol, assist, cartellini) ---------- */
async function stats() {
  const page = "https://www.fantacalcio.it/statistiche-serie-a";
  let xlsUrl = null;
  try {
    const html = await get(page); await saveRaw("stats.html", html);
    const m = html.match(/\/api\/v1\/Excel\/stats\/(\d+)\/(\d+)/);
    if (m) xlsUrl = "https://www.fantacalcio.it" + m[0];
  } catch (e) { log("pagina statistiche:", e.message); }
  if (!xlsUrl) throw new Error("link Excel statistiche non trovato");
  const buf = await get(xlsUrl, { buffer: true, headers: { referer: page } });
  await saveRaw("stats.xlsx", buf);
  const wb = XLSX.read(buf, { type: "buffer" });
  const ws = wb.Sheets[wb.SheetNames[0]];
  const rows = XLSX.utils.sheet_to_json(ws, { header: 1, raw: true, defval: null });
  const hi = rows.findIndex(r => r && r.some(c => /^nome$/i.test(String(c || "").trim())) && r.some(c => /^squadra$/i.test(String(c || "").trim())));
  if (hi < 0) throw new Error("intestazione Excel non riconosciuta: " + JSON.stringify(rows.slice(0, 3)));
  const H = rows[hi].map(c => String(c || "").trim().toLowerCase());
  const col = (...names) => { for (const n of names) { const i = H.indexOf(n); if (i >= 0) return i; } return -1; };
  const c = { r: col("r", "ruolo"), nome: col("nome"), sq: col("squadra"), pv: col("pv", "pg"), mv: col("mv"), fm: col("fm", "mf"), gf: col("gf", "gol"), gs: col("gs"), rp: col("rp"), rc: col("rc"), rp_: col("r+"), rm: col("r-"), ass: col("ass"), amm: col("amm"), esp: col("esp"), au: col("au") };
  const players = [];
  for (const r of rows.slice(hi + 1)) {
    if (!r || !r[c.nome]) continue;
    const role = String(r[c.r] || "").trim().toUpperCase().slice(0, 1);
    if (!["P", "D", "C", "A"].includes(role)) continue;
    const name = String(r[c.nome]).trim(), tm = team(r[c.sq]);
    const v = i => (i >= 0 ? num(r[i]) : null);
    players.push({
      id: slug(tm + " " + name), name, team: tm, role,
      pv: v(c.pv) ?? 0, mv: v(c.mv), fm: v(c.fm), gf: v(c.gf) ?? 0, gs: v(c.gs) ?? 0, rp: v(c.rp) ?? 0,
      rigT: v(c.rc) ?? 0, rigS: v(c.rp_) ?? 0, ass: v(c.ass) ?? 0, amm: v(c.amm) ?? 0, esp: v(c.esp) ?? 0, au: v(c.au) ?? 0
    });
  }
  if (players.length < 200) throw new Error("troppi pochi giocatori nell'Excel: " + players.length);
  return { url: page, players };
}

/* ---------- xG (playerstats.football, primi giocatori per xG) ---------- */
function tableRows(html) {
  const out = [];
  for (const tr of html.match(/<tr[\s\S]*?<\/tr>/gi) || []) {
    const cells = (tr.match(/<t[dh][\s\S]*?<\/t[dh]>/gi) || []).map(td => td.replace(/<[^>]+>/g, " ").replace(/&amp;/g, "&").replace(/&#0?39;|&apos;/g, "'").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim());
    if (cells.length) out.push(cells);
  }
  return out;
}
async function xg() {
  const url = "https://playerstats.football/serie-a/stats/xg";
  const html = await get(url); await saveRaw("xg.html", html);
  const res = [];
  for (const cells of tableRows(html)) {
    const nums = cells.map(num);
    const dec = cells.filter(c => /^\d+[.,]\d+$/.test(c)).map(num);
    const ints = cells.filter(c => /^\d{2,4}$/.test(c)).map(Number);
    const nameCell = cells.find(c => /[A-Za-zÀ-ÿ]{3,}/.test(c) && !/^\d/.test(c));
    if (!nameCell || dec.length < 1 || !ints.length) continue;
    // la squadra di solito è nella stessa cella o nella successiva
    const tm = cells.map(team).find(t => Object.values(TEAM_ALIASES).includes(t));
    res.push({ raw: nameCell, team: tm || null, minutes: Math.max(...ints), xg: Math.max(...dec) });
  }
  if (res.length < 10) throw new Error("tabella xG non riconosciuta (" + res.length + " righe)");
  return { url, rows: res };
}

/* ---------- probabili formazioni (fantacalcio.it) ---------- */
async function lineups() {
  const url = "https://www.fantacalcio.it/probabili-formazioni-serie-a";
  const html = await get(url); await saveRaw("lineups.html", html);
  // ogni giocatore della pagina ha un link alla sua scheda: /serie-a/squadre/<squadra>/<nome>/<id>
  const tit = new Map();
  const re = /href="https:\/\/www\.fantacalcio\.it\/serie-a\/squadre\/([a-z0-9-]+)\/([a-z0-9-]+)\/\d+"/gi;
  const blocks = html.split(/class="[^"]*player-list[^"]*"/i);
  let m;
  for (const [i, b] of blocks.entries()) {
    if (i === 0) continue;
    const isBench = /panchin|reserve|bench/i.test(blocks[i - 1].slice(-400));
    while ((m = re.exec(b))) {
      const k = team(m[1].replace(/-/g, " ")) + "|" + m[2];
      if (!tit.has(k)) tit.set(k, isBench ? "pan" : "tit");
    }
  }
  if (tit.size < 150) throw new Error("probabili non riconosciute (" + tit.size + " giocatori)");
  return { url, map: tit };
}

/* ---------- unione ---------- */
async function main() {
  let prev = {};
  try { prev = JSON.parse(await fs.readFile(OUT, "utf8")); } catch (e) { }
  const sources = { ...(prev.sources || {}) };
  const stamp = now.toISOString();
  const ok = (k, name, url, note) => { sources[k] = { ok: true, name, url, note, at: stamp }; };
  const ko = (k, e) => { log(k, "FALLITO:", e.message); sources[k] = { ...(sources[k] || {}), ok: false, note: "ultimo tentativo fallito, dati precedenti", at: stamp }; };

  let out = { ...prev, season, updated: stamp, seed: false };

  try { const f = await fixtures(); Object.assign(out, { round: f.round, fixtures: f.fixtures, teams: f.teams }); ok("fixtures", "fixturedownload.com", f.url, `${f.round}ª giornata`); }
  catch (e) { ko("fixtures", e); if (!prev.fixtures) throw e; }

  let players = prev.players || [];
  try { const s = await stats(); players = s.players; ok("stats", "Fantacalcio.it", s.url, `${players.length} giocatori`); }
  catch (e) { ko("stats", e); }

  const byKey = new Map(players.map(p => [p.team + "|" + slug(p.name), p]));
  const surname = n => slug(n).split("-").filter(w => w.length > 1).sort((a, b) => b.length - a.length)[0] || slug(n);
  const findP = (tm, raw) => {
    const s = slug(raw);
    if (byKey.has(tm + "|" + s)) return byKey.get(tm + "|" + s);
    const cand = players.filter(p => (!tm || p.team === tm) && (s.includes(surname(p.name)) || slug(p.name).includes(surname(raw))));
    return cand.length === 1 ? cand[0] : cand.sort((a, b) => (b.pv || 0) - (a.pv || 0))[0];
  };

  try {
    const x = await xg(); let n = 0;
    for (const p of players) { p.xg = null; p.xgMin = null; }
    for (const r of x.rows) { const p = findP(r.team, r.raw); if (p) { p.xg = r.xg; p.xgMin = r.minutes; n++; } }
    ok("xg", "playerstats.football", x.url, `${n} giocatori abbinati`);
  } catch (e) { ko("xg", e); }

  try {
    const l = await lineups(); let n = 0;
    for (const p of players) p.lineup = null;
    for (const [k, st] of l.map) { const [tm, s] = k.split("|"); const p = byKey.get(tm + "|" + s) || findP(tm, s); if (p) { p.lineup = st; n++; } }
    // chi gioca in una squadra presente nelle probabili ma non è citato: fuori dai convocati probabili
    const teamsListed = new Set([...l.map.keys()].map(k => k.split("|")[0]));
    for (const p of players) if (p.lineup == null && teamsListed.has(p.team)) p.lineup = "out";
    ok("lineups", "Fantacalcio.it", l.url, `${n} giocatori abbinati`);
  } catch (e) { ko("lineups", e); }

  // rigorista: chi ha calciato più rigori nella sua squadra
  const topPen = {};
  for (const p of players) if ((p.rigT || 0) > 0 && (!topPen[p.team] || p.rigT > topPen[p.team].rigT)) topPen[p.team] = p;
  for (const p of players) p.rigorista = topPen[p.team] === p;

  out.players = players;
  out.sources = sources;
  await fs.mkdir(path.dirname(OUT), { recursive: true });
  await fs.writeFile(OUT, JSON.stringify(out));
  log("scritto", OUT, "giornata", out.round, "giocatori", players.length);
  log("fonti", JSON.stringify(sources));
}
main().catch(e => { console.error(e); process.exit(1); });
