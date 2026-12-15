// Stampa nei log frammenti delle pagine, per adattare i parser.
const UA = "Mozilla/5.0 (compatible; fanta-formazione/1.0)";
const get = async u => (await fetch(u, { headers: { "user-agent": UA, "accept-language": "it-IT" } })).text();
const sq = s => s.replace(/\s+/g, " ");
const st = await get("https://www.fantacalcio.it/statistiche-serie-a");
for (const w of ["bernab", "Bernab", "calo/", "Calò"]) { const i = st.indexOf(w); console.log("ST", w, i, i >= 0 ? sq(st.slice(i - 1500, i + 300)) : ""); }
console.log("ST pager", sq(st.slice(st.lastIndexOf("player-row") , st.lastIndexOf("player-row") + 3000)).slice(0, 3000));
for (const u of ["https://www.fantacalcio.it/infortunati-serie-a", "https://www.fantacalcio.it/squalificati-e-diffidati-campionato-serie-a", "https://www.fantacalcio.it/indisponibili-serie-a"]) {
  const h = await get(u); const i = h.search(/serie-a\/squadre\/[a-z0-9-]+\/[a-z0-9-]+\/\d+/);
  console.log("PG", u, h.length, (h.match(/serie-a\/squadre\/[a-z0-9-]+\/[a-z0-9-]+\/\d+/g) || []).length);
  console.log("PG AROUND", sq(h.slice(Math.max(0, i - 2500), i + 2500)));
}
const lu = await get("https://www.fantacalcio.it/probabili-formazioni-serie-a");
const k = lu.indexOf('data-status="warn"'); console.log("LU WARN", sq(lu.slice(k - 200, k + 1500)));
const statuses = [...new Set((lu.match(/data-status="[a-z-]+"/g) || []))]; console.log("LU STATUSES", statuses);
for (const w of ["infortun", "squalific", "icon-", "injur"]) { const j = lu.indexOf(w, 30000); console.log("LU WORD", w, j, j >= 0 ? sq(lu.slice(j - 600, j + 600)) : ""); }
