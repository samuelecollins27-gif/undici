// sonda temporanea: fonti quote
const H = { "user-agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131 Safari/537.36" };
for (const u of ["https://www.football-data.co.uk/fixtures.csv", "https://www.football-data.co.uk/mmz4281/2627/I1.csv", "https://www.football-data.co.uk/italym.php"]) {
  try { const r = await fetch(u, { headers: H }); const t = await r.text(); const lines = t.split(/\r?\n/);
    console.log("PROBE", u, r.status, t.length, "\nHEAD", lines[0]?.slice(0, 1500)); console.log("I1", lines.filter(l => l.startsWith("I1")).slice(0, 12).map(l => l.slice(0, 260)).join("\n")); }
  catch (e) { console.log("PROBE", u, "ERR", e.message); }
}
