// sonda temporanea: json statistiche FotMob
const H = { "user-agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131 Safari/537.36" };
const page = await (await fetch("https://www.fotmob.com/leagues/55/stats/serie", { headers: H })).text();
const season = page.match(/data\.fotmob\.com\/stats\/55\/season\/(\d+)\//)[1];
for (const st of ["expected_goals", "expected_assists", "total_att_assist", "mins_played"]) {
  try {
    const r = await fetch(`https://data.fotmob.com/stats/55/season/${season}/${st}.json`, { headers: H }); const t = await r.text();
    console.log("PROBE", st, r.status, t.length, JSON.stringify(t.slice(0, 700)));
    const j = JSON.parse(t); const L = j.TopLists?.[0]; console.log("PROBE n", st, L?.StatList?.length, JSON.stringify(L?.StatList?.slice(-2)), JSON.stringify(Object.keys(L || {})));
  } catch (e) { console.log("PROBE", st, "ERR", e.message); }
}
