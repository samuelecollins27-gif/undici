// Formazioni ufficiali (escono circa un'ora prima del calcio d'inizio) da ESPN, API pubblica senza login.
// Si usano solo quando ci sono gli 11 titolari: valgono più delle probabili.
const UA = "Mozilla/5.0 (compatible; undici-fanta/1.0)";
const strip = s => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/ø/g, "o").replace(/ð/g, "d").replace(/ł/g, "l").replace(/ß/g, "ss");
const norm = s => strip(s).toLowerCase().replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim();
const ALIAS = { internazionale: "inter", "inter milan": "inter", "ac milan": "milan", "as roma": "roma", "hellas verona": "verona", "ssc napoli": "napoli", "ss lazio": "lazio", "us lecce": "lecce", "us sassuolo": "sassuolo", "parma calcio 1913": "parma", "us cremonese": "cremonese", "como 1907": "como", "genoa cfc": "genoa", "torino fc": "torino", "cagliari calcio": "cagliari", "udinese calcio": "udinese", "acf fiorentina": "fiorentina", "bologna fc 1909": "bologna" };
const tkey = s => { const n = norm(s); return ALIAS[n] || n.replace(/\b(ac|as|ss|ssc|us|fc|cfc|acf|calcio|1913|1907|1909|1919)\b/g, "").replace(/\s+/g, " ").trim(); };
const ymd = d => d.toISOString().slice(0, 10).replace(/-/g, "");
async function getJson(url) {
  const r = await fetch(url, { headers: { "user-agent": UA, accept: "application/json" } });
  if (!r.ok) throw new Error(`${url} -> HTTP ${r.status}`);
  return r.json();
}

// partite da controllare: da 90 minuti prima del calcio d'inizio a 2 ore dopo
export function liveWindow(fixtures, now = Date.now()) {
  return (fixtures || []).filter(f => f.date && f.hs == null && now >= Date.parse(f.date) - 90 * 60e3 && now <= Date.parse(f.date) + 120 * 60e3);
}

export async function fetchOfficial(fixtures, log = console.log) {
  const todo = liveWindow(fixtures); const out = {};
  if (!todo.length) return out;
  const days = [...new Set(todo.flatMap(f => { const d = new Date(f.date); return [ymd(d), ymd(new Date(d - 864e5))]; }))];
  const events = [];
  for (const d of days) {
    try { const j = await getJson(`https://site.api.espn.com/apis/site/v2/sports/soccer/ita.1/scoreboard?dates=${d}`); events.push(...(j.events || [])); }
    catch (e) { log("ufficiali: calendario ESPN", d, e.message); }
  }
  for (const f of todo) {
    const ev = events.find(e => { const c = (e.competitions && e.competitions[0] && e.competitions[0].competitors) || []; const ks = c.map(x => tkey(x.team && (x.team.displayName || x.team.name))); return ks.includes(tkey(f.home)) && ks.includes(tkey(f.away)); });
    if (!ev) { log("ufficiali: partita non trovata su ESPN", f.home, f.away); continue; }
    try {
      const s = await getJson(`https://site.api.espn.com/apis/site/v2/sports/soccer/ita.1/summary?event=${ev.id}`);
      for (const r of s.rosters || []) {
        const k = tkey(r.team && r.team.displayName); const team = tkey(f.home) === k ? f.home : tkey(f.away) === k ? f.away : null;
        if (!team) continue;
        const list = (r.roster || []).map(x => ({ name: (x.athlete && (x.athlete.displayName || x.athlete.fullName)) || "", last: (x.athlete && x.athlete.lastName) || "", tit: !!x.starter }));
        const nt = list.filter(x => x.tit).length;
        log("ufficiali:", team, nt, "titolari,", list.length - nt, "in panchina");
        if (nt === 11) out[team] = list;
      }
    } catch (e) { log("ufficiali:", f.home, f.away, e.message); }
  }
  return out;
}

// risultati finali da ESPN per le partite indicate: [{ f, hs, as }]. Solo partite concluse davvero, non rinviate o sospese.
export async function fetchResults(todo, log = console.log) {
  const out = [];
  if (!todo.length) return out;
  const days = [...new Set(todo.flatMap(f => { const d = new Date(f.date); return [ymd(d), ymd(new Date(d - 864e5))]; }))];
  const events = [];
  for (const d of days) {
    try { const j = await getJson(`https://site.api.espn.com/apis/site/v2/sports/soccer/ita.1/scoreboard?dates=${d}`); events.push(...(j.events || [])); }
    catch (e) { log("risultati: ESPN", d, e.message); }
  }
  for (const f of todo) {
    for (const e of events) {
      const c = e.competitions && e.competitions[0]; if (!c) continue;
      const st = (c.status || e.status || {}).type || {};
      if (!st.completed || /POSTPONED|CANCELED|ABANDONED|SUSPENDED/i.test(st.name || "")) continue;
      const H = (c.competitors || []).find(x => x.homeAway === "home"), A = (c.competitors || []).find(x => x.homeAway === "away");
      if (!H || !A || tkey(H.team && (H.team.displayName || H.team.name)) !== tkey(f.home) || tkey(A.team && (A.team.displayName || A.team.name)) !== tkey(f.away)) continue;
      const hs = parseInt(H.score, 10), as = parseInt(A.score, 10);
      if (Number.isFinite(hs) && Number.isFinite(as)) { out.push({ f, hs, as }); break; }
    }
  }
  return out;
}

// "Martinez L." -> cognome "martinez", iniziale "l"; "Sanchez Ro." -> "sanchez", "ro"
function ours(name) {
  const m = String(name).trim().match(/^(.*?)(?:\s+([A-Za-zÀ-ÿ]{1,3})\.)?$/);
  return { sur: norm(m[1]), ini: m[2] ? norm(m[2]) : "" };
}
function same(p, x) {
  const o = ours(p.name), full = norm(x.name), last = norm(x.last), toks = full.split(" ");
  if (!o.sur) return false;
  const surOk = last === o.sur || full.endsWith(" " + o.sur) || full === o.sur || (o.sur.includes(" ") && full.includes(o.sur)) || toks.includes(o.sur);
  if (!surOk) return false;
  return !o.ini || full.startsWith(o.ini) || toks.some(t => t.startsWith(o.ini) && t !== o.sur);
}

// applica le ufficiali ai giocatori; restituisce quanti sono cambiati
export function applyOfficial(players, off, log = console.log, teams = {}) {
  let n = 0;
  const gp = t => (teams[t] && teams[t].gp) || Math.max(1, ...players.filter(p => p.team === t).map(p => p.pv || 0));
  for (const team in off) {
    const list = off[team], mine = players.filter(p => p.team === team);
    const hit = new Map(); let titFound = 0;
    for (const x of list) {
      const c = mine.filter(p => same(p, x));
      if (c.length === 1) { hit.set(c[0], x); if (x.tit) titFound++; }
    }
    const all11 = titFound === 11;
    for (const p of mine) {
      const x = hit.get(p);
      let titP, lineup;
      // dalla panchina: la probabilità di entrare e prendere voto dipende da quanto spesso ha preso voto finora
      // (chi gioca sempre e oggi parte fuori di solito è turnover ed entra; chi non gioca mai resta seduto)
      if (x) { const r = Math.min(1, (p.pv || 0) / Math.max(1, gp(team))); titP = x.tit ? 0.97 : Math.round(Math.min(0.7, Math.max(0.08, 0.15 + 0.55 * r)) * 100) / 100; lineup = x.tit ? "tit" : "pan"; }
      else if (all11) { titP = 0.02; lineup = "out"; }
      else continue; // nome non riconosciuto e titolari non tutti abbinati: restano le probabili
      if (p.titP !== titP || p.lineup !== lineup) n++;
      p.titP = titP; p.lineup = lineup; p.titSrc = { ...(p.titSrc || {}), uff: x ? (x.tit ? "tit" : "pan") : "no" };
    }
    log("ufficiali:", team, `${titFound}/11 titolari abbinati`);
  }
  return n;
}
