# TréninkováAppka

Tréninkový deník pro telefon na [treninkovaapka.cz](https://www.treninkovaapka.cz). Appka je na adrese `/app`.

## Co umí

- plány: hotové, vlastní, nebo od AI (posilovna, doma, venku, běh)
- zápis sérií s pauzou, superseriemi a doporučením, kdy přidat váhu
- rekordy, grafy, týdenní cíle, historie, export a import Excelu
- poznání stroje z fotky
- příprava na překážkový závod (Spartan Sprint, Super, Beast) po týdnech až do dne závodu
- příjem aktivit z Garminu přes zašifrovanou schránku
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

## Aktivity z Garminu

Garmin nemá otevřené API pro malé appky, proto je mezi tím pomocník, který aktivity přečte a vloží do schránky.
Schránka je zašifrovaný soubor na serveru, klíč je 20místný kód. Appka si obsah vyzvedne při otevření a schránku smaže.

Na stránce `/app` je pro pomocníka funkce, kterou jde zavolat z konzole prohlížeče:

```js
await treninkovaAppka.posli('KÓD', {
  who: 'Jméno',
  activities: [{ id, t: 'running', n: 'Ranní běh', s: '2026-12-20 09:38:38', d: 1766, m: 6014, hr: 160, max: 181, up: 40 }],
  vo2: [{ date: '2026-12-20', v: 46.6 }],
  zones: { z: [110, 127, 145, 156, 166], max: 193 },
  advice: { date: '2026-12-25', title: 'Dnes lehce', text: 'Rada na ten den' },
})
```

Pomocník, který umí jen vyplnit stránku v prohlížeči, vloží stejná data na adrese `/pomocnik` (kód a JSON).

`t` je typ z Garminu, `s` místní čas začátku, `d` sekundy, `m` metry, `up` nastoupané metry. Nová schránka se v appce napojí odkazem `/app#/garmin/KÓD`.
