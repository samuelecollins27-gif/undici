// Manda un messaggio Telegram quando cambiano le probabili dei giocatori della tua rosa.
// Rosa: config/rosa.txt (un giocatore per riga, anche copiato dall'app).
// Token: secret TELEGRAM_TOKEN. Chat: secret TELEGRAM_CHAT_ID, oppure config/telegram-chat.txt,
// oppure la prima chat che ha scritto al bot (salvata in config/telegram-chat.txt).
import fs from "node:fs/promises";

const TOKEN = process.env.TELEGRAM_TOKEN;
const PREV = process.argv[2] || "/tmp/prev.json";
const log = (...a) => console.log("[notify]", ...a);
const norm = s => String(s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim();
const read = async (f, d) => { try { return await fs.readFile(f, "utf8"); } catch { return d; } };

if (!TOKEN) { log("nessun TELEGRAM_TOKEN: salto"); process.exit(0); }
const now = JSON.parse(await read("site/data/data.json", "{}"));
const prev = JSON.parse(await read(PREV, "{}"));
const api = async (m, body) => (await fetch(`https://api.telegram.org/bot${TOKEN}/${m}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body || {}) })).json();

let chat = process.env.TELEGRAM_CHAT_ID || (await read("config/telegram-chat.txt", "")).trim();
if (!chat) {
  const up = await api("getUpdates");
  const c = (up.result || []).map(u => (u.message || u.my_chat_member || {}).chat).find(Boolean);
  if (!c) {
    const me = await api("getMe");
    log("nessuna chat trovata: scrivi un messaggio al bot.", "token valido:", me.ok, me.ok ? "bot @" + me.result.username : (me.description || ""), "aggiornamenti:", (up.result || []).length, up.ok ? "" : up.description || "");
    process.exit(0);
  }
  chat = String(c.id); await fs.mkdir("config", { recursive: true }); await fs.writeFile("config/telegram-chat.txt", chat + "\n");
  await api("sendMessage", { chat_id: chat, text: "Undici collegato: ti scrivo quando cambiano le probabili dei tuoi giocatori." });
  log("chat salvata");
}

// fonti dati che falliscono per 2 aggiornamenti di fila: un solo avviso, quando il contatore arriva a 2
{
  const NAMES = { fixtures: "calendario e risultati", stats: "voti e statistiche", xg: "expected goals", kp: "occasioni create", odds: "quote", lineups: "probabili Fantacalcio.it", lineups2: "probabili Gazzetta", lineups3: "probabili Sky", votes: "voti delle giornate", official: "formazioni ufficiali" };
  const bad = Object.entries(now.sources || {}).filter(([k, s]) => s && s.failCount === 2 && ((prev.sources || {})[k] || {}).failCount !== 2);
  if (bad.length) {
    await api("sendMessage", { chat_id: chat, text: `⚠️ Undici: ${bad.map(([k]) => NAMES[k] || k).join(", ")} non ${bad.length > 1 ? "rispondono" : "risponde"} da 2 aggiornamenti di fila. Il sito usa i dati precedenti.` });
    log("avviso fonti:", bad.map(([k]) => k).join(", "));
  }
}

const rosaTxt = await read("config/rosa.txt", "");
if (!rosaTxt.trim()) { log("config/rosa.txt vuoto: salto"); process.exit(0); }

// abbina le righe della rosa ai giocatori
const codes = new Map(Object.keys(now.teams || {}).flatMap(t => [[norm(t), t], [norm(t).slice(0, 3), t]]));
const PL = now.players || [];
const mine = [];
for (const line of rosaTxt.split(/\n+/).filter(l => !l.startsWith("#"))) {
  let tm = null;
  const words = line.replace(/[\t|;,]+/g, " ").split(/\s+/).filter(w => { const n = norm(w); if (!n || /^[0-9.,%€+-]+$/.test(w)) return false; if (/^(p|d|c|a)$/.test(n)) return false; if (codes.has(n)) { tm = codes.get(n); return false; } return true; });
  const n = norm(words.join(" ")); if (n.length < 2) continue;
  const pool = PL.filter(p => !tm || p.team === tm);
  const ws = n.split(" ");
  const p = pool.find(p => norm(p.name) === n) || pool.find(p => norm(p.name).startsWith(n))
    || pool.find(p => { const [s, i] = norm(p.name).split(" "); return i && i.length <= 2 && ws.includes(s) && ws.some(w => w !== s && w.startsWith(i)); })
    || pool.find(p => norm(p.name).split(" ").includes(n));
  if (p) mine.push(p); else log("non trovato in rosa:", line.trim());
}

const STATE = p => p.abs === "inf" ? "infortunato" : p.abs === "squ" ? "squalificato" : p.lineup === "tit" ? "titolare" : p.lineup === "dub" ? "in ballottaggio" : p.lineup === "pan" ? "in panchina" : p.lineup === "out" ? "fuori dai convocati" : null;
const RANK = { titolare: 3, "in ballottaggio": 2, "in panchina": 1, "fuori dai convocati": 0, infortunato: 0, squalificato: 0 };
const prevBy = new Map((prev.players || []).map(p => [p.id, p]));
const sameRound = prev.round === now.round;
const lines = [];
for (const p of mine) {
  const a = prevBy.get(p.id); const s1 = a && STATE(a), s2 = STATE(p);
  if (!s2) continue;
  const pa = a?.titP != null ? Math.round(a.titP * 100) : null, pb = p.titP != null ? Math.round(p.titP * 100) : null;
  const worse = sameRound && s1 && s1 !== s2 && RANK[s2] < RANK[s1];
  const better = sameRound && s1 && s1 !== s2 && RANK[s2] > RANK[s1];
  const drop = sameRound && pa != null && pb != null && pa - pb >= 20;
  if (worse || drop) lines.push(`⚠️ ${p.name} (${p.team}): ${s1}${pa != null ? " " + pa + "%" : ""} → ${s2}${pb != null ? " " + pb + "%" : ""}`);
  else if (better) lines.push(`✅ ${p.name} (${p.team}): ${s1} → ${s2}${pb != null ? " " + pb + "%" : ""}`);
}
if (!sameRound && prev.round) {
  const out = mine.filter(p => ["infortunato", "squalificato", "fuori dai convocati", "in panchina"].includes(STATE(p)));
  if (out.length) lines.push(`Nuova giornata (${now.round}ª). Probabilmente non giocano: ${out.map(p => `${p.name} (${STATE(p)})`).join(", ")}`);
}
if (!lines.length) { log("nessun cambiamento per", mine.length, "giocatori"); process.exit(0); }
const [OWNER, REPO] = (process.env.GITHUB_REPOSITORY || "samuelecollins27-gif/undici").split("/");
const SITE = `https://${OWNER}.github.io/${REPO}/`;
const text = `Undici · ${now.round}ª giornata\n\n${lines.join("\n")}\n\n${SITE}`;
const r = await api("sendMessage", { chat_id: chat, text, disable_web_page_preview: true });
log(r.ok ? "messaggio inviato" : "errore Telegram: " + JSON.stringify(r).slice(0, 200), lines.length, "righe");
