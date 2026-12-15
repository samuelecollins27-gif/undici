// Stampa nei log frammenti delle pagine, per adattare i parser.
const UA = "Mozilla/5.0 (compatible; fanta-formazione/1.0)";
const get = async u => (await fetch(u, { headers: { "user-agent": UA, "accept-language": "it-IT" } })).text();
const sq = s => s.replace(/\s+/g, " ");
const lu = await get("https://www.fantacalcio.it/probabili-formazioni-serie-a");
let i = 0; const re = /parma\/troilo/g; let m;
while ((m = re.exec(lu))) { console.log("TROILO", m.index, sq(lu.slice(m.index - 3000, m.index + 300))); }
const k = lu.indexOf("suspendeds-list"); console.log("SUSP", sq(lu.slice(k - 2500, k + 1500)));
