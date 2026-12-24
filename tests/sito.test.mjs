// Prova il sito in un browser vero (serve playwright): niente contenuti tagliati, trasferimenti, titolari e panchina, ordine della panchina.
import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { createRequire } from "node:module";

const { chromium } = createRequire(import.meta.url)("playwright");
const SITE = path.resolve(import.meta.dirname, "../site");
const MIME = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json" };
const base = JSON.parse(fs.readFileSync(path.join(SITE, "data/lock/16.json"), "utf8"));
let srv, browser, url;

// quattro squadre finte da 25 giocatori, prese a turno tra i più presenti di ogni ruolo
const teams = {};
for (const [i, t] of ["Uno", "Due", "Tre", "Quattro"].entries()) {
  teams[t] = Object.entries({ P: 3, D: 8, C: 8, A: 6 }).flatMap(([r, n]) => base.players.filter(p => p.role === r).sort((a, b) => b.pv - a.pv || a.id.localeCompare(b.id)).filter((_, k) => k % 4 === i).slice(0, n).map(p => p.name));
}

before(async () => {
  srv = http.createServer((q, r) => { try { const u = q.url.split("?")[0], f = path.join(SITE, u === "/" ? "index.html" : u); const b = fs.readFileSync(f); r.writeHead(200, { "content-type": MIME[path.extname(f)] || "application/octet-stream" }); r.end(b); } catch { r.writeHead(404); r.end(); } }).listen(0);
  await new Promise(r => srv.once("listening", r)); url = `http://localhost:${srv.address().port}/`;
  browser = await chromium.launch(process.env.CHROME_CHANNEL ? { channel: process.env.CHROME_CHANNEL } : {});
});
after(async () => { await browser?.close(); srv?.close(); });

async function apri(width, data = base) {
  const c = await browser.newContext({ viewport: { width, height: 800 }, serviceWorkers: "block", timezoneId: "Europe/Rome" });
  const p = await c.newPage(); p.errori = []; p.on("pageerror", e => p.errori.push(e.message));
  await p.clock.setFixedTime(new Date("2026-12-18T09:00:00Z"));
  await p.route(u => !u.href.startsWith(url), r => r.abort());
  await p.route("**/data/data.json*", r => r.fulfill({ json: data }));
  const rosa = teams.Uno.map(n => base.players.find(p => p.name === n)).map(({ id, name, team }) => ({ id, name, team }));
  await p.addInitScript(s => { if (localStorage["ff-lega"]) return; for (const k in s) localStorage[k] = JSON.stringify(s[k]); },
    { "ff-lega": { teams, me: "Uno", opp: "Due", at: Date.parse("2026-12-17T09:00:00Z") }, "ff-mode": "lega", "ff-rosa": rosa });
  await p.goto(url); await p.waitForFunction(() => window.FF?.last?.best); await p.waitForSelector("#hist-sum .hs-card", { state: "attached" });
  return p;
}

const VISTE = ["formazione", "sfida", "giornata", "storico", "impostazioni", "regole", "fonti"];
for (const w of [320, 360, 375, 414, 768, 1280]) test(`niente contenuti tagliati a ${w} px`, async () => {
  const p = await apri(w);
  for (const v of VISTE) {
    await p.evaluate(v => { location.hash = v; }, v); await p.waitForFunction(v => document.body.dataset.view === v, v);
    const fuori = await p.evaluate(() => {
      const W = document.documentElement.clientWidth;
      return [...document.querySelectorAll("main *")].filter(e => {
        const r = e.getBoundingClientRect(); if (!r.width || !r.height || e.closest(".vh, .line")) return false;
        const s = e.closest(".scroll"); if (s && s !== e) return false; // si può scorrere
        return r.right > W + 1 || r.left < -1;
      }).map(e => `${e.tagName}.${e.className}`).slice(0, 5);
    });
    assert.deepEqual(fuori, [], v);
  }
  assert.deepEqual(p.errori, []); await p.context().close();
});

test("un giocatore che cambia squadra resta nella rosa", async () => {
  const d = structuredClone(base), nome = teams.Uno.at(-1), g = d.players.find(p => p.name === nome);
  g.team = g.team === "Milan" ? "Roma" : "Milan"; g.id = `${g.team.toLowerCase()}-x`; g.fid = `${g.team.toLowerCase()}/${g.fid.split("/")[1]}`;
  const p = await apri(390, d);
  const x = await p.evaluate(n => { const x = FF.last.list.find(x => x.p.name === n); return { missing: !!x.p.missing, team: x.p.team }; }, nome);
  assert.deepEqual(x, { missing: false, team: g.team }); await p.context().close();
});

test("il messaggio Telegram usa l'ordine della panchina del sito", async () => {
  const p = await apri(1280);
  const r = await p.evaluate(() => ({ sito: [...document.querySelectorAll("#bench li b")].map(x => x.textContent), bot: FF.bench().map(x => x.p.name) }));
  assert.equal(r.bot.length, 14); assert.deepEqual(r.bot, r.sito); await p.context().close();
});

test("ogni giocatore della rosa è o titolare o panchina, e la scheda dice la stessa cosa", async () => {
  const p = await apri(390);
  const r = await p.evaluate(() => {
    const giu = [...document.querySelectorAll("#pitch .fig[data-k]")].map(x => x.dataset.k), su = [...document.querySelectorAll("#bench li[data-k]")].map(x => x.dataset.k);
    const detto = sel => [...document.querySelectorAll(sel)].map(b => { b.click(); const t = document.querySelector("#card .c3-verd").textContent; document.querySelector("#card-x").click(); return t; });
    return { giu, su, xi: FF.last.best.xi.map(x => x.p.key), rosa: FF.last.list.length, campo: detto("#pitch .fig[data-k]"), panchina: detto("#bench li[data-k]"), testo: document.body.innerText };
  });
  assert.equal(r.giu.length, 11); assert.deepEqual(r.giu.slice().sort(), r.xi.slice().sort());
  assert.equal(new Set([...r.giu, ...r.su]).size, r.rosa);
  for (const t of r.campo) assert.match(t, /^Schieralo/); for (const t of r.panchina) assert.match(t, /^Panchina/);
  assert.doesNotMatch(r.testo, /Valuta|\/100/);
  // si vede solo la probabilità di giocare: nessun fantavoto previsto in Formazione, Sfida, Partite e scheda
  for (const v of ["formazione", "sfida", "giornata"]) { await p.evaluate(h => { location.hash = h; }, v); await p.waitForFunction(h => document.body.dataset.view === h, v); assert.doesNotMatch(await p.innerText("main"), /fantavoto|punti previsti/i, v); }
  await p.evaluate(() => { location.hash = "formazione"; document.querySelector("#pitch .fig[data-k]").click(); document.querySelector("#card details").open = true; });
  assert.doesNotMatch(await p.innerText("#card"), /fantavoto (previsto|atteso)|se gioca dall'inizio/i); assert.deepEqual(p.errori, []); await p.context().close();
});

test("lo storico è una riga per giornata con i punti veri, senza previsti", async () => {
  const p = await apri(390);
  const voti = JSON.parse(fs.readFileSync(path.join(SITE, "data/storico.json"), "utf8"))[16];
  await p.evaluate(g => { const m = x => ({ fid: x.fid, name: x.name, role: x.role }), n = { P: 1, D: 4, C: 3, A: 3 }, xi = [], bench = []; for (const x of g) (n[x.role]-- > 0 ? xi : bench).push(m(x));
    localStorage["ff-hist"] = JSON.stringify({ "l1|Uno": { 16: { lk: true, mo: "4-3-3", cap: xi[5].name, mods: ["4-3-3"], xi, bench } } }); }, teams.Uno.map(n => base.players.find(x => x.name === n)));
  await p.reload(); await p.waitForFunction(() => document.querySelectorAll("#hist-sum .hs-card").length === 2);
  await p.evaluate(() => { location.hash = "storico"; }); await p.click("#hist-out details.hist summary");
  assert.equal(await p.locator("#hist-out .hist").count(), 1); assert.equal(await p.locator("#hist-out .h-xi li").count(), 11);
  const t = await p.innerText("#storico"); assert.doesNotMatch(t, /previst|prevedeva|scarto|errore|modello/i);
  const tot = parseFloat((await p.textContent("#hist-out .h-pt b")).replace(",", ".")), righe = (await p.locator("#hist-out .h-xi li > b").allTextContents()).map(x => parseFloat(x.replace(",", ".")) || 0);
  assert.ok(Object.keys(voti).length && Math.abs(righe.reduce((a, b) => a + b, 0) - tot) < 0.05);
  if (process.env.SHOT) for (const w of [390, 1280]) { await p.setViewportSize({ width: w, height: 800 }); await p.waitForTimeout(300); await p.screenshot({ path: `${process.env.SHOT}/storico-${w}.png`, fullPage: true }); }
  assert.deepEqual(p.errori, []); await p.context().close();
});

test("la squadra della giornata passata si apre toccando il riquadro e i punti tornano", async () => {
  const p = await apri(390);
  await p.evaluate(() => { location.hash = "storico"; }); await p.waitForSelector("#hs-day");
  assert.equal(await p.isVisible("#hs-days"), false);
  await p.click("#hs-day"); assert.equal(await p.isVisible("#hs-days"), true);
  const righe = await p.locator('#hs-days details[data-r="16"] .h-xi li').allInnerTexts(); assert.equal(righe.length, 11);
  const num = t => parseFloat(t.replace(",", ".")), somma = righe.reduce((s, t) => s + (num(t.trim().split(/\s+/).at(-1)) || 0), 0);
  assert.equal(somma, num(await p.innerText('#hs-days details[data-r="16"] .h-pt b')));
  assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  if (process.env.SHOT) await p.waitForTimeout(300), await p.screenshot({ path: `${process.env.SHOT}/giornata-390.png`, fullPage: true });
  await p.click("#hs-day"); assert.equal(await p.isVisible("#hs-days"), false);
  assert.deepEqual(p.errori, []); await p.context().close();
});

test("mercato e classifica non ci sono più: i vecchi link aprono la formazione e i loro dati si cancellano", async () => {
  const p = await apri(1280);
  await p.evaluate(() => { const l = JSON.parse(localStorage["ff-lega"]); Object.assign(l, { pts: { Uno: 9 }, fp: { Uno: 700 }, stAt: 1, costs: { Uno: [1] } }); localStorage["ff-lega"] = JSON.stringify(l); localStorage["ff-owner"] = "true"; localStorage["ff-mercato"] = "{}"; });
  for (const v of ["mercato", "classifica"]) {
    await p.goto(url + "?io=1#" + v); await p.reload(); await p.waitForFunction(() => window.FF?.last?.best);
    assert.equal(await p.evaluate(() => document.body.dataset.view), "formazione");
  }
  assert.equal(await p.locator("a[href='#mercato'], a[href='#classifica']").count(), 0);
  // l'Excel della classifica non serve più: viene rifiutato con una spiegazione e la lega resta com'era
  await p.evaluate(() => FF.loadFiles([{ name: "Classifica Fanta.xlsx", rows: [["Classifica Fanta"], ["Pos", "Squadra", "G", "Pt.", "Pt. Totali"], [1, "Uno", 3, 9, 210]] }]));
  assert.match(await p.textContent("#lega-msg"), /rose e quello del calendario/);
  const r = await p.evaluate(() => ({ chiavi: Object.keys(localStorage), lega: JSON.parse(localStorage["ff-leghe"])[0].lega }));
  assert.ok(!r.chiavi.includes("ff-owner") && !r.chiavi.includes("ff-mercato"));
  assert.equal(r.lega.me, "Uno"); for (const k of ["pts", "fp", "stAt", "costs"]) assert.ok(!(k in r.lega), k);
  assert.deepEqual(p.errori, []); await p.context().close();
});

test("due competizioni nella stessa lega: bonus casa, avversario e file separati", async () => {
  const p = await apri(390);
  const xlsx = (titolo, casa, fuori) => ({ name: titolo + ".xlsx", rows: [[titolo], [], ["1ª Giornata lega", null, "16ª Giornata serie a"], [casa, null, null, fuori, "-"]] });
  await p.evaluate(() => { location.hash = "impostazioni"; });
  await p.fill("#comp-name", "Champions"); await p.click("[data-compadd]");
  // nelle altre leghe una competizione nuova parte senza bonus casa: lo si mette a mano
  assert.equal(await p.inputValue("[data-compfc]:not([data-compfc=c1])"), "0");
  await p.fill("[data-compfc]:not([data-compfc=c1])", "1"); await p.press("[data-compfc]:not([data-compfc=c1])", "Tab");
  const stato = () => p.evaluate(() => { const l = JSON.parse(localStorage["ff-lega"]); return { comp: l.comps.find(c => c.id === l.comp).name, opp: l.opp, fc: JSON.parse(localStorage["ff-settings"]).fc, n: l.comps.length }; });
  // i calendari si caricano insieme e vanno nella competizione giusta, dal titolo
  await p.evaluate(f => FF.loadFiles(f), [xlsx("Calendario Fanta 26/27", "Uno", "Due"), xlsx("Calendario Champions League", "Uno", "Tre")]);
  assert.deepEqual(await stato(), { comp: "Campionato", opp: "Due", fc: 0, n: 2 });
  await p.evaluate(() => { location.hash = "sfida"; }); await p.click(".comp-tog button:nth-child(2)");
  assert.deepEqual(await stato(), { comp: "Champions", opp: "Tre", fc: 1, n: 2 });
  // il bonus casa alza la probabilità di vincere: in casa più che in campo neutro, fuori meno
  const vinci = {}; for (const v of ["casa", "neutro", "fuori"]) { await p.selectOption("#venue", v); vinci[v] = await p.evaluate(() => parseInt(document.querySelector("#home-duel .tz-n").textContent)); }
  assert.ok(vinci.casa > vinci.neutro && vinci.neutro > vinci.fuori, JSON.stringify(vinci)); await p.selectOption("#venue", "casa");
  await p.click(".comp-tog button:nth-child(1)");
  assert.deepEqual(await stato(), { comp: "Campionato", opp: "Due", fc: 0, n: 2 });
  await p.reload(); await p.waitForFunction(() => window.FF?.last?.best);
  assert.deepEqual(await stato(), { comp: "Campionato", opp: "Due", fc: 0, n: 2 });
  assert.deepEqual(p.errori, []); await p.context().close();
});

test("SMV Domina parte con Campionato senza bonus casa e Champions con +1", async () => {
  const p = await apri(390);
  await p.evaluate(() => { const l = JSON.parse(localStorage["ff-lega"]); l.title = "smvdomina"; delete l.comps; delete l.comp; localStorage["ff-lega"] = JSON.stringify(l); });
  await p.reload(); await p.waitForFunction(() => window.FF?.last?.best);
  const leggi = () => p.evaluate(() => { const l = JSON.parse(localStorage["ff-lega"]); return { comps: l.comps.map(c => c.name), attiva: l.comps.find(c => c.id === l.comp).name, fc: JSON.parse(localStorage["ff-settings"] || "{}").fc || 0 }; });
  assert.deepEqual(await leggi(), { comps: ["Campionato", "Champions"], attiva: "Campionato", fc: 0 });
  await p.evaluate(() => { location.hash = "sfida"; }); await p.click(".comp-tog button:nth-child(2)");
  assert.deepEqual(await leggi(), { comps: ["Campionato", "Champions"], attiva: "Champions", fc: 1 });
  assert.deepEqual(p.errori, []);
  if (process.env.SHOT) for (const v of ["sfida", "impostazioni"]) { await p.evaluate(h => { location.hash = h; }, v); await p.waitForTimeout(400); await p.screenshot({ path: `${process.env.SHOT}/${v}.png`, fullPage: true }); }
  await p.context().close();
});

// v1.3: caso Frattesi alla 16ª (in panchina nella formazione ufficiale, entra e fa 11)
test("un giocatore forte ma in dubbio si schiera se in panchina c'è chi lo copre, uno qualunque in dubbio no", async () => {
  const centro = base.players.filter(p => teams.Uno.includes(p.name) && p.role === "C").map(p => p.id);
  const prova = async mv => {
    const d = structuredClone(base); delete d.modelParams;
    const C = d.players.filter(p => centro.includes(p.id));
    // otto centrocampisti uguali e sicuri, tranne il primo: dato al 60%, con la media indicata
    C.forEach((p, i) => Object.assign(p, { team: "Lazio", titP: i ? 0.9 : 0.6, lineup: i ? "tit" : "dub", titSrc: null, abs: null, rigT: 0, rigS: 0, pv: 15, xgMin: 1200, xaMin: 1200, kpMin: 1200, mv: i ? 6 : mv, form: null, mvH: null, mvA: null, gf: i ? 1 : (mv > 6 ? 7 : 1), xg: i ? 1 : (mv > 6 ? 7 : 1), ass: 1, xa: 1, amm: 1, esp: 0 }));
    const p = await apri(390, d), r = await p.evaluate(id => FF.last.best.xi.some(x => x.p.id === id), C[0].id);
    assert.deepEqual(p.errori, []); await p.context().close(); return r;
  };
  assert.equal(await prova(6.5), true); assert.equal(await prova(6), false);
});

test("con la v1.3 gli infortunati restano fuori e nessuno in panchina vale più di un titolare del suo ruolo", async () => {
  const d = structuredClone(base); delete d.modelParams;
  const inf = d.players.filter(p => teams.Uno.includes(p.name) && p.role === "D").slice(0, 2); inf.forEach(p => Object.assign(p, { abs: "inf", titSrc: null }));
  const p = await apri(390, d);
  const r = await p.evaluate(() => { const b = FF.last.best; return { n: new Set(b.xi).size, abs: b.xi.filter(x => x.p.abs).length, ok: Object.keys(b.by).every(r => { const f = b.by[r].filter(x => !b.xi.includes(x)).map(x => x.e.pts), t = b.xi.filter(x => x.p.role === r).map(x => x.e.pts); return Math.max(...f) <= Math.min(...t) + 1e-9; }) }; });
  assert.deepEqual(r, { n: 11, abs: 0, ok: true }); await p.context().close();
});
