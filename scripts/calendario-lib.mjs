// Funzioni sul calendario usate da update.mjs (separate per poterle provare nei test).
const DAY = 864e5;

// Giornata da mostrare: quella della prossima partita da giocare, senza farsi portare indietro dai recuperi.
// Una partita è un recupero (o un anticipo lontano) se dista più di 4 giorni dalla data centrale della sua giornata.
export function pickRound(all, now = Date.now()) {
  const by = {};
  for (const f of all) (by[f.round] ??= []).push(Date.parse(f.date));
  const mid = {};
  for (const r in by) { const d = by[r].sort((a, b) => a - b); mid[r] = d[Math.floor(d.length / 2)]; }
  const pending = all.filter(f => f.hs == null && Date.parse(f.date) > now - 6 * 3600e3);
  if (!pending.length) return Math.max(...all.map(f => f.round));
  const regular = pending.filter(f => Math.abs(Date.parse(f.date) - mid[f.round]) <= 4 * DAY);
  return (regular.length ? regular : pending).reduce((a, f) => Date.parse(f.date) < Date.parse(a.date) ? f : a).round;
}

// Risultati finiti ma non ancora presenti nel calendario principale: si riempiono dalla seconda fonte.
export const missingResults = (all, now = Date.now()) =>
  all.filter(f => f.hs == null && Date.parse(f.date) < now - 2 * 3600e3 && Date.parse(f.date) > now - 14 * DAY);
