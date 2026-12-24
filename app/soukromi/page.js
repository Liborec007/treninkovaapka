export const metadata = { title: 'Soukromí a podmínky' }

const H = ({ children }) => <h2 style={{ fontSize: 20, margin: '30px 0 8px' }}>{children}</h2>

export default function Privacy() {
  return (
    <main className="screen bare" style={{ maxWidth: 680, fontSize: 17, lineHeight: 1.6 }}>
      <p><a href="/app">Zpět do appky</a></p>
      <h1 style={{ margin: '18px 0 12px' }}>Soukromí a podmínky</h1>
      <p>Krátce: tréninky patří tobě. Bez účtu neopustí telefon, s účtem jsou na serveru zašifrované a nepřečteme je ani my.</p>

      <H>Bez účtu</H>
      <p>Všechno, co zapíšeš, zůstává v úložišti prohlížeče v tvém zařízení. Když ho smažeš, data zmizí.</p>

      <H>S účtem</H>
      <p>Tréninky, plán, tělesná váha a nastavení se ukládají i na server, aby byly po ruce i na jiném zařízení. Zašifrují se už v telefonu klíčem, který se odemyká tvým heslem. Server heslo nezná. E-mail si ukládáme jen jako otisk, ze kterého ho neumíme přečíst, takže ti ani nemůžeme psát.</p>
      <p style={{ marginTop: 10 }}>Účet i data na serveru smažeš v appce: Profil, Smazat účet.</p>

      <H>Data z hodinek</H>
      <p>Soubor s tréninky, který do appky nahraješ, se čte rovnou v telefonu a nikam se neposílá. V appce do telefonu si můžeš připojit Apple Zdraví nebo Health Connect. Appka si odtud vezme jen tréninky, tep při nich, vzdálenost, energii a VO2max, nic tam nezapisuje a nepoužívá je k reklamě ani je nikomu nepředává.</p>
      <p style={{ marginTop: 10 }}>Když si napojíš Garmin osobním klíčem, který si vytvoříš v Garmin Connect, appka s ním čte tvoje aktivity, tepové zóny, VO2max a noční HRV. Klíč je uložený v appce, s účtem i v záloze, zašifrovaný. Dotaz jde přes náš server, protože Garmin prohlížeče nepouští přímo. Server klíč předá Garminu, odpověď vrátí appce a nic z toho si neuloží. Klíč umí data jen číst a zrušit ho můžeš v Garmin Connect i tady v profilu.</p>
      <p style={{ marginTop: 10 }}>Když si napojíš Garmin kódem, přijdou do appky aktivity, tepové zóny, VO2max a případně rada na daný den. Cestou leží v zašifrované schránce na serveru, klíč k ní je kód, který máš jen ty. Když máš účet, appka si je vyzvedne a schránku hned smaže. Bez účtu v ní zůstanou, aby šel stejný kód použít i v jiném prohlížeči nebo v ikoně na ploše. Smažou se, jakmile Garmin v profilu odpojíš.</p>

      <H>AI kouč</H>
      <p>Když si vyžádáš plán, rozbor nebo poznání stroje z fotky, pošle se zadání modelu umělé inteligence přes službu Vercel AI Gateway. U rozboru jdou jen čísla z tréninků, bez jména, e-mailu a poznámek. U plánu tvoje zadání včetně poznámky, kterou k němu napíšeš. U fotky jen ta fotka. Nic z toho si na serveru neukládáme. AI se může splést, proto její rady ber jako návrh.</p>

      <H>Cookies a statistiky</H>
      <p>Žádné sledovací cookies ani měření návštěvnosti tu nejsou. Hosting (Vercel) krátkodobě zpracovává technické údaje o připojení, například IP adresu, kvůli provozu a ochraně před zneužitím.</p>

      <H>Zdraví</H>
      <p>Appka je tréninkový deník. Nenahrazuje lékaře, fyzioterapeuta ani trenéra. Jestli máš zdravotní potíže, jsi těhotná nebo po zranění, poraď se před cvičením s lékařem. Když tě při cviku něco bolí, přestaň.</p>
    </main>
  )
}
