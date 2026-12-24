# TréninkováAppka

Tréninkový deník pro telefon na [treninkovaapka.cz](https://www.treninkovaapka.cz). Appka je na adrese `/app`.

## Co umí

- plány: hotové, vlastní, nebo od AI (posilovna, doma, venku, běh)
- zápis sérií s pauzou, superseriemi a doporučením, kdy přidat váhu
- rekordy, grafy, týdenní cíle, historie, export a import Excelu
- poznání stroje z fotky
- účty: data se šifrují v telefonu, server zná jen otisk e-mailu
- běží offline a jde přidat na plochu

## Jak je to postavené

| Složka | Co v ní je |
| --- | --- |
| `app/` | stránky a API (Next.js) |
| `components/` | obrazovky appky |
| `lib/engine.js` | doporučení vah, rekordy, týdenní cíle |
| `lib/exercises.js`, `lib/templates.js` | cviky a hotové plány |
| `lib/store.js`, `lib/sync.js`, `lib/account.js` | data v telefonu, záloha, účty |
| `tests/` | testy výpočtů, Excelu, záloh a účtů |

## Spuštění

```bash
npm install
npm run dev      # http://localhost:3000/app
npm test
```

Bez Vercelu se účty zapnou proměnnou `SYNC_MEMORY=1` (data zmizí po restartu). Na Vercelu je potřeba:

- **Blob** úložiště s přístupem Private připojené k projektu (účty a zálohy)
- **AI Gateway** s platební kartou na účtu (AI kouč a poznání stroje). Na bezplatném kreditu jede `openai/gpt-5.2`, na koupeném `anthropic/claude-haiku-5.5`; jiný model nastaví proměnná `AI_MODEL`

Každý push do větve `main` se sám nasadí na web.
