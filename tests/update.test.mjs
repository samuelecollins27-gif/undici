// Prova lo script dei dati senza internet: node --test tests/update.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { pickRound } from "../scripts/calendario-lib.mjs";

const ROOT = path.resolve(import.meta.dirname, "..");
const BASE = path.join(ROOT, "site/data/lock/16.json"), VOTI = path.join(ROOT, "site/data/storico.json");
const prima = JSON.parse(fs.readFileSync(BASE, "utf8"));
const conta = (d, k) => d.players.filter(p => p[k] != null).length;

function gira(caso, adesso = "2026-12-22T06:00:00Z", cambia = d => d) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "undici-"));
  fs.mkdirSync(path.join(dir, "site/data"), { recursive: true });
  fs.writeFileSync(path.join(dir, "site/data/data.json"), JSON.stringify(cambia(structuredClone(prima))));
  fs.copyFileSync(VOTI, path.join(dir, "site/data/storico.json"));
  const r = spawnSync(process.execPath, ["--import", path.join(ROOT, "tests/fonti-finte.mjs"), path.join(ROOT, "scripts/update.mjs")], { cwd: dir, env: { ...process.env, CASO: caso, ADESSO: adesso, BASE, VOTI }, encoding: "utf8" });
  assert.equal(r.status, 0, r.stderr + r.stdout.slice(-1500));
  return JSON.parse(fs.readFileSync(path.join(dir, "site/data/data.json"), "utf8"));
}

test("probabili non raggiungibili, stessa giornata: assenti, probabilità, xG e forma restano", () => {
  const d = gira("fonti-giu", "2026-12-22T06:00:00Z", x => ({ ...x, round: 17 }));
  assert.equal(d.round, 17);
  for (const k of ["abs", "titP", "xgMin", "form"]) { assert.ok(conta(prima, k) > 20, k); assert.equal(conta(d, k), conta(prima, k), k); }
  assert.equal(d.sources.lineups.ok, false);
});

test("probabili non raggiungibili, giornata nuova: gli infortunati restano fuori, le vecchie probabilità no", () => {
  const d = gira("fonti-giu");
  const inf = l => l.players.filter(p => p.abs === "inf").map(p => p.id).sort();
  assert.deepEqual(inf(d), inf(prima));
  assert.ok(d.players.filter(p => p.abs !== "inf").every(p => p.titP == null));
});

test("pagina delle probabili senza elenco assenti: si tengono quelli di prima", () => {
  const d = gira("senza-assenti");
  assert.equal(d.sources.lineups.ok, false);
  assert.ok(d.players.some(p => p.abs === "inf"));
});

test("probabili lette bene: valgono quelle nuove", () => {
  const d = gira("probabili");
  assert.equal(d.sources.lineups.ok, true);
  const altri = d.players.filter(p => !p.abs && p.titP !== 0.8);
  assert.ok(altri.length < 15, altri.map(p => p.name + " " + p.titP).join(", ")); // qualche omonimo senza abbinamento è normale
});

test("una partita rinviata non riporta il sito alla giornata vecchia", () => assert.equal(gira("rinvio").round, 17));

test("i risultati mancanti arrivano da ESPN, le partite rinviate no", () => {
  const d = gira("risultati"), g = d.played.filter(p => p.round === 16);
  assert.equal(g.length, 9);
  assert.equal(g.filter(p => p.hs === 3 && p.as === 2).length, 2);
});

test("chi cambia squadra tiene xG e voti di prima", () => {
  const h = gira("trasferimento").players.find(p => p.name === "Hojlund"), o = prima.players.find(p => p.name === "Hojlund");
  assert.equal(h.team, "Milan");
  assert.equal(h.xgMin, o.xgMin);
  assert.equal(h.formN, 5);
});

test("scelta della giornata", () => {
  const f = (round, date, hs = null) => ({ round, date, hs }), now = Date.parse("2027-01-04T10:00:00Z");
  const r17 = [f(17, "2027-01-02T14:00:00Z", 1), f(17, "2027-01-03T14:00:00Z", 1), f(17, "2027-01-04T19:45:00Z")];
  const r18 = [f(18, "2027-01-05T17:30:00Z"), f(18, "2027-01-06T17:30:00Z"), f(18, "2027-01-07T17:30:00Z")];
  assert.equal(pickRound([...r17, ...r18], now), 17);
  assert.equal(pickRound([...r17.slice(0, 2), f(17, "2027-02-10T19:45:00Z"), ...r18], now), 18);
  assert.equal(pickRound(r17.slice(0, 2), now), 17);
});
