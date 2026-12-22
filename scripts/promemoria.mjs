// Promemoria Telegram prima della giornata: formazione, capitano e dubbi, calcolati dal sito stesso
// (Chrome senza finestra apre la pagina con la rosa di config/rosa.txt, così i conti sono identici al sito).
// Uso: node scripts/promemoria.mjs check   -> scrive go=true in GITHUB_OUTPUT se manca 30-110 minuti al via
//      node scripts/promemoria.mjs send    -> calcola e manda il messaggio
import fs from "node:fs/promises";
import http from "node:http";
import path from "node:path";
import { spawn } from "node:child_process";

const log = (...a) => console.log("[promemoria]", ...a);
const read = async (f, d) => { try { return await fs.readFile(f, "utf8"); } catch { return d; } };
const SENT = "config/promemoria.txt";
const [OWNER, REPO] = (process.env.GITHUB_REPOSITORY || "samuelecollins27-gif/undici").split("/");
const SITE = `https://${OWNER}.github.io/${REPO}/`;
const mode = process.argv[2] || "check";
const force = process.env.FORCE === "true", dry = process.env.DRY === "true";
const PORT = +process.env.PM_PORT || 8765, CDP = +process.env.CDP_PORT || 9333;

const data = JSON.parse(await read("site/data/data.json", "{}"));
const games = (data.fixtures || []).filter(f => f.round === data.round).sort((a, b) => a.date.localeCompare(b.date));
const first = games[0];
const mins = first ? (new Date(first.date) - Date.now()) / 60000 : null;
const already = (await read(SENT, "")).trim() === String(data.round);

if (mode === "check") {
  const go = force || (!already && mins != null && mins >= 30 && mins <= 110);
  log("giornata", data.round, "primo calcio d'inizio tra", mins == null ? "?" : Math.round(mins), "minuti", already ? "(già mandato)" : "", "->", go ? "mando" : "niente");
  if (process.env.GITHUB_OUTPUT) await fs.appendFile(process.env.GITHUB_OUTPUT, `go=${go}\n`);
  process.exit(0);
}

const TOKEN = process.env.TELEGRAM_TOKEN;
const chat = process.env.TELEGRAM_CHAT_ID || (await read("config/telegram-chat.txt", "")).trim();
if (!dry && (!TOKEN || !chat)) { log("manca il token o la chat Telegram"); process.exit(0); }

// sito servito in locale
const MIME = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".webmanifest": "application/manifest+json", ".csv": "text/plain" };
const rosa = (await read("config/rosa.txt", "")).split(/\n/).filter(l => l.trim() && !l.startsWith("#"));
const csv = "Ruolo;Nome;Squadra\n" + rosa.join("\n");
const srv = http.createServer(async (req, res) => {
  const u = decodeURIComponent(req.url.split("?")[0]);
  if (u === "/__rosa.csv") { res.writeHead(200, { "content-type": "text/plain" }); return res.end(csv); }
  const f = path.join("site", u === "/" ? "index.html" : u);
  try { const b = await fs.readFile(f); res.writeHead(200, { "content-type": MIME[path.extname(f)] || "application/octet-stream" }); res.end(b); }
  catch { res.writeHead(404); res.end(); }
}).listen(PORT);

const chrome = ["google-chrome", "google-chrome-stable", "chromium", "chromium-browser"];
let proc = null;
for (const c of chrome) {
  try { proc = spawn(c, ["--headless=new", "--no-sandbox", "--disable-gpu", `--remote-debugging-port=${CDP}`, `--user-data-dir=/tmp/ff-chrome-${CDP}`, "about:blank"], { stdio: "ignore" }); await new Promise((r, j) => { proc.once("error", j); setTimeout(r, 2500); }); break; }
  catch { proc = null; }
}
if (!proc) { log("Chrome non trovato"); srv.close(); process.exit(1); }
const sleep = ms => new Promise(r => setTimeout(r, ms));
let targets = [];
for (let i = 0; i < 20 && !targets.length; i++) { try { targets = (await (await fetch(`http://127.0.0.1:${CDP}/json`)).json()).filter(t => t.type === "page"); } catch { } await sleep(500); }
const ws = new WebSocket(targets[0].webSocketDebuggerUrl);
let id = 0; const pend = {};
ws.onmessage = e => { const m = JSON.parse(e.data); if (pend[m.id]) { pend[m.id](m); delete pend[m.id]; } };
await new Promise(r => ws.onopen = r);
const send = (method, params = {}) => new Promise(r => { const i = ++id; pend[i] = r; ws.send(JSON.stringify({ id: i, method, params })); });
const ev = async x => (await send("Runtime.evaluate", { expression: x, returnByValue: true, awaitPromise: true })).result?.result;
await send("Page.navigate", { url: `http://127.0.0.1:${PORT}/` }); await sleep(3500);
const out = await ev(`(async () => {
  const t = await (await fetch("/__rosa.csv")).text();
  window.FF.importText(t);
  await new Promise(r => setTimeout(r, 800));
  const L = window.FF.last, b = L.best; if (!b) return { err: "nessuna formazione" };
  const inXI = new Set(b.xi);
  const pc = x => Math.round(x * 100) + "%";
  const one = x => ({ role: x.p.role, name: x.p.name, team: x.p.team, opp: x.e.m ? x.e.m.opp : null, home: x.e.m ? x.e.m.home : null, pp: x.e.pp, conf: x.conf, abs: x.p.abs || null });
  // stesso ordine di subentro mostrato dal sito
  const bench = window.FF.bench().filter(x => !x.p.abs && x.e.pp > 0).map(one);
  return { mo: b.mo, cap: b.cap ? b.cap.x.p.name : null, vice: b.vice ? b.vice.x.p.name : null, xi: b.xi.map(one), bench };
})()`);
ws.close(); proc.kill(); srv.close();
const r = out && out.value; if (!r) { log("risultato vuoto", JSON.stringify(out).slice(0, 400)); process.exit(1); }
if (!r || r.err) { log("calcolo non riuscito", JSON.stringify(out).slice(0, 500)); process.exit(1); }

const esc = s => String(s).replace(/[&<>]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c]));
const ora = new Date(first.date).toLocaleString("it-IT", { timeZone: "Europe/Rome", weekday: "long", hour: "2-digit", minute: "2-digit" });
const pc = x => Math.round(x * 100) + "%";
const line = x => `${esc(x.name)} <i>(${x.home ? "in casa" : "fuori"} contro ${esc(x.opp || "–")})</i>${x.name === r.cap ? " ©" : ""}`;
const roles = { P: "Portiere", D: "Difesa", C: "Centrocampo", A: "Attacco" };
const dubbi = r.xi.filter(x => x.pp < 0.65);
let msg = `⚽ <b>${data.round}ª giornata</b>: si parte ${ora} con ${esc(first.home)}-${esc(first.away)}.\n\n`;
msg += `<b>Modulo ${esc(r.mo)}</b> · capitano <b>${esc(r.cap || "–")}</b>, vice ${esc(r.vice || "–")}\n\n`;
for (const ro of ["P", "D", "C", "A"]) msg += `<b>${roles[ro]}</b>: ${r.xi.filter(x => x.role === ro).map(line).join(", ")}\n`;
msg += `\n<b>Panchina, in ordine di subentro</b>\n${["P", "D", "C", "A"].map(ro => [ro, r.bench.filter(x => x.role === ro)]).filter(([, l]) => l.length).map(([ro, l]) => `${ro}: ${l.map(x => esc(x.name)).join(", ")}`).join("\n")}\n`;
if (dubbi.length) msg += `\n⚠️ <b>In dubbio</b>: ${dubbi.map(x => `${esc(x.name)} (gioca al ${pc(x.pp)})`).join(", ")}. Controlla le ultime notizie prima di confermare.\n`;
msg += `\n<a href="${SITE}">Apri il sito per i dettagli</a>`;
if (dry) { console.log(msg); process.exit(0); }
const res = await (await fetch(`https://api.telegram.org/bot${TOKEN}/sendMessage`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ chat_id: chat, text: msg, parse_mode: "HTML", disable_web_page_preview: true }) })).json();
log("telegram", res.ok ? "mandato" : res.description);
if (res.ok && !force) await fs.writeFile(SENT, String(data.round) + "\n");
