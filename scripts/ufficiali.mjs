// Controllo leggero ogni pochi minuti nei giorni di partita: se sono uscite le formazioni ufficiali aggiorna data.json.
import fs from "node:fs/promises";
import { fetchOfficial, applyOfficial, liveWindow } from "./ufficiali-lib.mjs";
const OUT = "site/data/data.json";
const d = JSON.parse(await fs.readFile(OUT, "utf8"));
const w = liveWindow(d.fixtures);
console.log("partite vicine:", w.map(f => `${f.home}-${f.away} ${f.date}`).join(", ") || "nessuna");
if (!w.length) process.exit(0);
const off = await fetchOfficial(d.fixtures);
const n = applyOfficial(d.players, off, console.log, d.teams);
console.log("giocatori cambiati:", n);
d.checked = new Date().toISOString(); // il sito mostra l'ora dell'ultimo controllo, anche se non è cambiato niente
if (n) {
  d.updated = new Date().toISOString(); // "dati di X fa" deve contare anche le ufficiali
  d.sources = d.sources || {};
  d.sources.official = { ok: true, name: "ESPN", url: "https://www.espn.com/soccer/", note: `formazioni ufficiali di ${Object.keys(off).length} squadre`, at: new Date().toISOString() };
}
await fs.writeFile(OUT, JSON.stringify(d));
// blocco della giornata per l'app (lockRound): solo prima del calcio d'inizio della prima partita, poi mai più
const first = Math.min(...(d.fixtures || []).filter(f => f.round === d.round).map(f => Date.parse(f.date)).filter(Boolean));
if (Number.isFinite(first) && Date.now() < first) {
  await fs.mkdir("site/data/lock", { recursive: true });
  await fs.writeFile(`site/data/lock/${d.round}.json`, JSON.stringify(d));
  console.log("blocco giornata aggiornato:", d.round);
}
