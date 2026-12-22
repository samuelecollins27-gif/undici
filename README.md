# Fantaformazione

Sito che consiglia la formazione del fantacalcio (Serie A, modalità classic, regole Leghe Fantacalcio): inserisci la rosa e ottieni modulo, undici, panchina, capitano consigliato e modificatore difesa, con il punteggio spiegato.

## Come funziona

- `site/` è il sito statico (HTML, CSS, JS), pubblicato su GitHub Pages.
- `scripts/update.mjs` scarica i dati e scrive `site/data/data.json`.
- `.github/workflows/aggiorna.yml` lancia lo script ogni giorno (e più spesso dal giovedì alla domenica), salva i dati nel repo e ripubblica il sito.

## Fonti

| Dato | Fonte |
|---|---|
| Calendario, risultati, classifica, forma | fixturedownload.com |
| Media voto, fantamedia, gol, assist, cartellini, rigori, ruoli | Fantacalcio.it (Excel statistiche) |
| Expected goals | playerstats.football |
| Probabili formazioni | Fantacalcio.it |

Se una fonte non risponde, lo script tiene i dati precedenti per quella parte e il sito lo segnala nella sezione "Da dove arrivano i dati".

## Aggiornare a mano

Actions → "Aggiorna dati e pubblica" → Run workflow. In locale: `npm install && npm run update`, poi apri `site/` con un server statico.

## Prove automatiche

`npm test` controlla lo script dei dati (con fonti finte) e il sito in un browser vero. Serve Playwright. Gira da solo su ogni pull request.
