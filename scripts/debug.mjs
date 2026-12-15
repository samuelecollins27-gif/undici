const UA = "Mozilla/5.0 (compatible; fanta-formazione/1.0)";
const get = async u => { const r = await fetch(u, { headers: { "user-agent": UA } }); return [r.status, await r.text()]; };
const sq = s => s.replace(/\s+/g, " ").replace(/<img[^>]*>/g, "").replace(/<svg[\s\S]*?<\/svg>/g, "").replace(/class="[^"]*"/g, "");
const [, h] = await get("https://playerstats.football/serie-a/lecce");
let i = 0, c = 0; while ((i = h.indexOf("xG", i + 1)) > 0 && c < 9) { console.log("XG" + c++, sq(h.slice(i - 700, i + 500))); }
console.log("PLINKS", [...new Set(h.match(/href="https:\/\/playerstats\.football\/[a-z-]+\/[^"]{0,40}"/g) || [])].slice(0, 30));
const j = h.indexOf("Coulibaly"); console.log("COUL", j, sq(h.slice(j - 1500, j + 1500)));
