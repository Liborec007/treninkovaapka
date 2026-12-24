# TréninkováAppka

Tréninkový deník pro telefon na [treninkovaapka.cz](https://www.treninkovaapka.cz). Appka je na adrese `/app`.

## Co umí

- zápis na pár klepnutí: Jsem v posilovně, cvik, kila a opakování, i jedním řádkem („benč 60x8“)
- cviky jdou dopsat k tréninku, který zapsaly hodinky
- kolik dát příště a proč: postup, stagnace, jak těžký trénink byl a přetížení z hodinek
- podrobné zobrazení (přepínač v Profilu) s plánem, superseriemi a týdenními cíli
- plány: hotové, vlastní, nebo od AI (posilovna, doma, venku, běh)
- rekordy, grafy, týdenní cíle, historie, export a import Excelu
- poznání stroje z fotky
- příprava na překážkový závod (Spartan Sprint, Super, Beast) po týdnech až do dne závodu
- tréninky z hodinek: přímo z Garminu osobním klíčem, ze souboru, z Apple Zdraví a Health Connect (appka v telefonu)
- účty: data se šifrují v telefonu, server zná jen otisk e-mailu
- běží offline a jde přidat na plochu

## Jak je to postavené

| Složka | Co v ní je |
| --- | --- |
| `app/` | stránky a API (Next.js) |
| `components/` | obrazovky appky |
| `components/Simple.jsx`, `components/Quick.jsx` | zjednodušené zobrazení, výchozí |
| `lib/engine.js` | doporučení vah, rekordy, týdenní cíle |
| `lib/load.js` | zátěž: posledních 7 dní proti 4 týdnům, únava z hodinek |
| `lib/entry.js` | čtení rychlého zápisu |
| `lib/exercises.js`, `lib/templates.js` | cviky a hotové plány |
| `lib/store.js`, `lib/sync.js`, `lib/account.js` | data v telefonu, záloha, účty |
| `lib/watchfile.js`, `lib/garmin.js` | čtení souborů z hodinek, párování aktivit s tréninky |
| `mobile/` | appky pro Android a iPhone (Capacitor) nad stejnými obrazovkami |
| `tests/` | testy výpočtů, Excelu, záloh, účtů a hodinek |

## Spuštění

```bash
npm install
npm run dev      # http://localhost:3000/app
npm test
node tests/nazivo.mjs   # zápis, čtení a mazání na ostrém webu, s vymyšlenými daty
```

Bez Vercelu se účty zapnou proměnnou `SYNC_MEMORY=1` (data zmizí po restartu). Na Vercelu je potřeba:

- **Blob** úložiště s přístupem Private připojené k projektu (účty a zálohy)
- **AI Gateway** s platební kartou na účtu (AI kouč a poznání stroje). Na bezplatném kreditu jede `openai/gpt-5.2`, na koupeném `anthropic/claude-haiku-5.5`; jiný model nastaví proměnná `AI_MODEL`

Každý push do větve `main` se sám nasadí na web.

## Hodinky

| Cesta | Odkud | Kde funguje |
| --- | --- | --- |
| osobní klíč Garmin Connect | Garmin | web i appka |
| soubor FIT, GPX, TCX (i v ZIP nebo GZ) | Garmin, Suunto, Polar, Coros, Amazfit, Huawei, Xiaomi, Strava | web i appka |
| export Apple Zdraví (ZIP) a Samsung Health (CSV) | Apple Watch, Galaxy Watch | web i appka |
| Apple Zdraví | vše, co do Zdraví zapisuje tréninky | appka pro iPhone |
| Health Connect | vše, co do něj zapisuje tréninky | appka pro Android |

Soubory se čtou v telefonu a nikam se neposílají. Stejný trénink z více cest se nezdvojí.

## Appky do telefonu

`mobile/` se sestavuje na GitHubu (`.github/workflows/mobil.yml`) po každé změně v téhle složce ve větvi `appka-v1`. Appka se spustí v emulátoru Androidu a simulátoru iPhonu, projde obrazovky a výsledek, snímky a soubor `TreninkovaAppka.apk` uloží do větví `mobil-android` a `mobil-iphone`.

Soubor pro Android je podepsaný zkušebním klíčem. Do obchodu je potřeba vlastní klíč, který do repozitáře nepatří.

## Garmin přímo

[Garmin Connect Personal API](https://developer.garmin.com/gc-developer-program/personal/personal-api) (od října 2026): člověk si v Garmin Connect vytvoří osobní klíč s platností až rok a vloží ho v appce. Appka se při otevření zeptá přes `app/api/garmin` na nové aktivity, zóny, VO2max a noční HRV. Klíč je v `settings.garminKey` (v účtu zašifrovaný), server ho jen předá Garminu a nic neukládá. Přístup na 24 hodin si drží zařízení, takže se klíč neposílá pokaždé.

Garmin tohle rozhraní dovoluje jen pro osobní, nekomerční použití. Na veřejnou appku pro víc lidí je potřeba firemní přístup (Garmin Connect Developer Program).

Pro zkoušení bez Garminu nastavíš adresu napodobeniny proměnnou `GARMIN_API`.

## Aktivity z Garminu přes schránku

Druhá cesta pro toho, kdo klíč nechce: pomocník aktivity přečte a vloží do schránky.
Schránka je zašifrovaný soubor na serveru, klíč je 20místný kód. Appka si obsah vyzvedne při otevření. S účtem schránku hned smaže. Bez účtu ji nechá, aby stejný kód fungoval i jinde (ikona na ploše iPhonu má vlastní úložiště), a smaže ji až při odpojení Garminu.

Na stránce `/app` je pro pomocníka funkce, kterou jde zavolat z konzole prohlížeče:

```js
await treninkovaAppka.posli('KÓD', {
  who: 'Jméno',
  activities: [{ id, t: 'running', n: 'Ranní běh', s: '2026-12-20 09:38:38', d: 1766, m: 6014, hr: 160, max: 181, up: 40 }],
  vo2: [{ date: '2026-12-20', v: 46.6 }],
  zones: { z: [110, 127, 145, 156, 166], max: 193 },
  advice: { date: '2026-12-25', title: 'Dnes lehce', text: 'Rada na ten den', level: 'easy' },
})
```

Pomocník, který umí jen vyplnit stránku v prohlížeči, vloží stejná data na adrese `/pomocnik` (kód a JSON).

`level` říká appce, co s vahami: `rest` je sníží, `easy` zastaví přidávání, `ok` a `push` nic nemění.
`t` je typ z Garminu, `s` místní čas začátku, `d` sekundy, `m` metry, `up` nastoupané metry. Nová schránka se v appce napojí odkazem `/app#/garmin/KÓD`.
