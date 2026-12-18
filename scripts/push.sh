#!/usr/bin/env bash
# Manda il commit su main riprovando: se GitHub ha un problema momentaneo
# (errori 503, "Could not connect to server") aspetta e riprova invece di fallire subito.
for i in 1 2 3 4 5 6; do
  if git pull --rebase -q origin main && git push -q origin HEAD:main; then
    echo "push riuscito (tentativo $i)"; exit 0
  fi
  git rebase --abort 2>/dev/null || true
  w=$((i * 20)); echo "push non riuscito, riprovo tra ${w}s"; sleep $w
done
echo "::error::push non riuscito dopo 6 tentativi (GitHub non raggiungibile?)"; exit 1
