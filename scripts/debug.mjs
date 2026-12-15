// sonda temporanea per fonti xG alternative
const H = { "user-agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131 Safari/537.36", accept: "application/json,text/html" };
for (const u of [
  "https://www.fotmob.com/api/leagues?id=55&ccode3=ITA",
  "https://www.fotmob.com/api/data/leagues?id=55",
  "https://www.fotmob.com/leagues/55/stats/serie",
]) {
  try { const r = await fetch(u, { headers: H }); const t = await r.text(); console.log("PROBE", u, r.status, t.length, JSON.stringify(t.slice(0, 300))); const m = [...t.matchAll(/https?:\/\/data\.fotmob\.com\/stats\/55\/season\/\d+\/[a-z_]+\.json/g)].map(x => x[0]); console.log("PROBE links", [...new Set(m)].slice(0, 40).join(" ")); }
  catch (e) { console.log("PROBE", u, "ERR", e.message); }
}
