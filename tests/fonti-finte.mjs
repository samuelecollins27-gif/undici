// Sostituisce internet nei test di update.mjs: data ferma e fonti finte costruite dal blocco della 16ª giornata.
// CASO decide che cosa non risponde o che cosa è cambiato (vedi update.test.mjs).
import fs from "node:fs";
const d = JSON.parse(fs.readFileSync(process.env.BASE, "utf8")), caso = process.env.CASO;
const NOW = Date.parse(process.env.ADESSO), RealDate = Date;
globalThis.Date = class extends RealDate { constructor(...a) { super(...(a.length ? a : [NOW])); } static now() { return NOW; } };

const players = structuredClone(d.players);
if (caso === "trasferimento") { const h = players.find(p => p.name === "Hojlund"); h.team = "Milan"; h.fid = "milan/hojlund"; }
const link = p => `https://www.fantacalcio.it/serie-a/squadre/${p.fid}/1`;
const td = (k, v) => `<td data-col-key="${k}">${v ?? ""}</td>`;
const statistiche = players.map(p => `<tr class="player-row" data-filter-role-classic="${p.role.toLowerCase()}"><a href="${link(p)}">${p.name}</a>${td("pg", p.pv)}${td("mv", p.mv)}${td("mfv", p.fm)}${td("rig", "0 / 0")}</tr>`).join("");

const cal = [];
const game = (r, date, h, a, hs = null, as = null) => cal.push({ RoundNumber: r, DateUtc: date, HomeTeam: h, AwayTeam: a, HomeTeamScore: hs, AwayTeamScore: as });
const r16 = d.fixtures.filter(f => f.round === 16), r17 = d.fixtures.filter(f => f.round === 17);
r16.forEach((f, i) => {
  if (caso === "rinvio" && i === 9) game(16, "2027-02-10T19:45:00Z", f.home, f.away); // spostata a febbraio
  else if (i >= 7 && caso === "risultati") game(16, f.date, f.home, f.away);           // il calendario non ha ancora il risultato
  else game(16, f.date, f.home, f.away, 1, 0);
});
r17.forEach(f => game(17, f.date, f.home, f.away));
const espn = { events: r16.slice(7).map((f, i) => ({ competitions: [{
  status: { type: i === 2 ? { completed: true, name: "STATUS_POSTPONED" } : { completed: true, name: "STATUS_FULL_TIME" } },
  competitors: [{ homeAway: "away", score: "2", team: { displayName: f.away } }, { homeAway: "home", score: "3", team: { displayName: f.home } }] }] })) };

const probabili = assenti => `<ul class="player-list starters">` + players.filter(p => !p.abs).map(p => `<li class="player-item"><a href="${link(p)}"></a><span class="progress-value">80%</span></li>`).join("") + `</ul></div>`
  + (assenti ? `<section class="injureds">${players.filter(p => p.abs === "inf").map(p => `<a href="${link(p)}"></a>`).join("")}</section>` : "");

globalThis.fetch = async u => {
  u = String(u); const ok = b => new Response(typeof b === "string" ? b : JSON.stringify(b), { status: 200 });
  if (u.includes("feed/json/serie-a")) return ok(cal);
  if (u.includes("statistiche-serie-a")) return ok(statistiche);
  if (u.includes("espn.com") && caso === "risultati") return ok(espn);
  if (u.includes("probabili-formazioni-serie-a") && (caso === "probabili" || caso === "senza-assenti")) return ok(probabili(caso === "probabili"));
  if (u.includes("voti-fantacalcio") && caso === "trasferimento") {
    const V = JSON.parse(fs.readFileSync(process.env.VOTI, "utf8"));
    return ok(`<title>Voti 16ª giornata</title>` + Object.entries(V[16]).map(([f, [v, fv]]) => `<tr><td><div class="player-item cell"><a href="https://www.fantacalcio.it/serie-a/squadre/${f}/1"></a><span class="player-grade" data-value="${v}"></span><span class="player-fanta-grade" data-value="${fv}"></span></tr>`).join(""));
  }
  return new Response("", { status: 503 });
};
