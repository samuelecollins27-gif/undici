// Stampa nei log la struttura delle pagine scaricate, per adattare i parser.
import fs from "node:fs";
const rd = f => { try { return fs.readFileSync("raw/" + f, "utf8"); } catch { return ""; } };
const fx = JSON.parse(rd("fixtures.json") || "[]");
console.log("PENDING", JSON.stringify(fx.filter(x => x.HomeTeamScore == null).slice(0, 14).map(x => [x.RoundNumber, x.DateUtc, x.HomeTeam, x.AwayTeam])));
const st = rd("stats.html");
const trs = st.match(/<tr[\s\S]*?<\/tr>/gi) || [];
console.log("STATS len", st.length, "tr", trs.length);
trs.slice(0, 4).forEach((t, i) => console.log("STATS TR" + i, t.replace(/\s+/g, " ").slice(0, 1800)));
const xg = rd("xg.html"); const xt = xg.match(/<tr[\s\S]*?<\/tr>/gi) || [];
console.log("XG tr", xt.length); xt.slice(1, 3).forEach(t => console.log("XG TR", t.replace(/\s+/g, " ").slice(0, 1500)));
const lu = rd("lineups.html");
const links = lu.match(/serie-a\/squadre\/[a-z0-9-]+\/[a-z0-9-]+\/\d+/gi) || [];
console.log("LU len", lu.length, "links", links.length, links.slice(0, 5));
const i = lu.search(/serie-a\/squadre\/[a-z0-9-]+\/[a-z0-9-]+\/\d+/i);
console.log("LU AROUND", lu.slice(Math.max(0, i - 2500), i + 800).replace(/\s+/g, " "));
for (const w of ["anchin", "ballottaggio", "player-list", "indisponibil"]) { const j = lu.indexOf(w); console.log("LU WORD", w, j, j >= 0 ? lu.slice(j - 400, j + 400).replace(/\s+/g, " ") : ""); }
