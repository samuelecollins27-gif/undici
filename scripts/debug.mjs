const UA = "Mozilla/5.0 (compatible; fanta-formazione/1.0)";
const get = async u => { const r = await fetch(u, { headers: { "user-agent": UA, "accept-language": "it-IT" } }); return [r.status, await r.text()]; };
const sq = s => s.replace(/\s+/g, " ").replace(/<img[^>]*>/g, "").replace(/<svg[\s\S]*?<\/svg>/g, "");
for (const u of ["https://playerstats.football/serie-a/stats/shots", "https://playerstats.football/serie-a/stats/key-passes", "https://playerstats.football/serie-a/stats/shots-created", "https://playerstats.football/serie-a/stats/assists"]) {
  const [st, h] = await get(u); const trs = (h.match(/<tr[\s\S]*?<\/tr>/g) || []).length; console.log("PS", u, st, h.length, "tr", trs);
}
const [st, v] = await get("https://www.fantacalcio.it/voti-fantacalcio-serie-a");
console.log("VOTI", st, v.length);
const links = [...new Set(v.match(/voti-fantacalcio-serie-a\/[0-9-]+\/\d+/g) || [])]; console.log("VOTI LINKS", links.slice(0, 40));
const i = v.indexOf("player-name"); console.log("VOTI AROUND", sq(v.slice(i - 3000, i + 3500)));
