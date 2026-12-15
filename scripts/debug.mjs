const UA = "Mozilla/5.0 (compatible; fanta-formazione/1.0)";
const get = async u => { const r = await fetch(u, { headers: { "user-agent": UA } }); return [r.status, await r.text()]; };
const names = h => [...h.matchAll(/playerstats\.football\/player\/\d+"[^>]*>\s*([^<]+?)\s*<\/a>/g)].map(m => m[1]);
for (const q of ["", "?players_page=2", "?page=2", "?players_page=3", "?per_page=200", "?players_per_page=200", "?limit=200"]) {
  const [st, h] = await get("https://playerstats.football/serie-a/stats/xg" + q); const n = names(h);
  console.log("PG", q, st, n.length, n.slice(0, 2).join("|"), n.slice(-1).join(""));
}
const [, h] = await get("https://playerstats.football/serie-a/stats/xg");
const nav = h.match(/<nav[\s\S]{0,4000}?<\/nav>/g) || []; nav.forEach(x => console.log("NAV", x.replace(/\s+/g, " ").slice(0, 1500)));
const hrefs = [...new Set((h.match(/href="[^"]*(page|per_page|limit)[^"]*"/g) || []))]; console.log("HREFS", hrefs.slice(0, 20));
const [s2, lec] = await get("https://playerstats.football/serie-a/lecce"); console.log("TEAM", s2, lec.length, names(lec).length, (lec.match(/xG|Expected/gi)||[]).length);
