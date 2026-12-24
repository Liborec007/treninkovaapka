// Databáze cviků.
// t: w = váha × opakování, b = vlastní váha (opakování, volitelně závaží), t = čas v sekundách, d = vzdálenost v metrech
// eq: bb velká činka, db jednoručky, kb kettlebell, cb kladka, mc stroj, bw vlastní váha, ot ostatní
// env: g posilovna, h doma, o venku
// kg: opatrná startovní váha pro začátečníka (vyšší úrovně se násobí v templates.js)

export const MUSCLES = {
  chest: 'Hrudník',
  back: 'Záda',
  shoulders: 'Ramena',
  biceps: 'Biceps',
  triceps: 'Triceps',
  quads: 'Přední stehna',
  hams: 'Zadní stehna',
  glutes: 'Hýždě',
  calves: 'Lýtka',
  core: 'Střed těla',
  full: 'Kondice a úchop',
}

export const EQUIPMENT = {
  bb: 'velká činka',
  db: 'jednoručky',
  kb: 'kettlebell',
  cb: 'kladka',
  mc: 'stroj',
  bw: 'vlastní váha',
  ot: 'jiné',
}

export const ENVS = {
  g: { name: 'Posilovna', desc: 'Kompletní vybavení' },
  h: { name: 'Doma', desc: 'Vlastní váha nebo činky' },
  o: { name: 'Venku', desc: 'Hřiště, park, lavička' },
}

const X = (id, n, en, m, eq, env, t, cue, extra = {}) => ({ id, n, en, m, eq, env, t, cue, ...extra })

// Kolik sérií a opakování (sekund, metrů) dostane cvik, který si někdo přidá sám. goal = výjimka u konkrétního cviku
const TARGET = { w: [3, 8, 12], b: [3, 8, 15], t: [3, 30, 60], d: [3, 20, 40] }
export const targetOf = (ex) => ex.goal || TARGET[ex.t] || TARGET.w

// ml = přesnější jméno partie, než má skupina (třeba vnitřní stehna)
export const muscleName = (ex) => ex.ml || MUSCLES[ex.m] || ''

export const EXERCISES = [
  // Hrudník
  X('bench', 'Bench press', 'Barbell Bench Press', 'chest', 'bb', 'g', 'w', 'Lopatky stáhni k sobě a dolů, nohy pevně na zemi. Osu spouštěj na spodní část hrudníku.', { kg: 25 }),
  X('inc-bench', 'Bench press na šikmé lavici', 'Incline Bench Press', 'chest', 'bb', 'g', 'w', 'Lavice 30–45°. Osu spouštěj na horní část hrudníku, lopatky drž u sebe.', { kg: 20 }),
  X('db-bench', 'Tlaky s jednoručkami na rovné lavici', 'Flat DB Press', 'chest', 'db', 'g', 'w', 'Lokty drž asi 45° od trupu. Dole krátce zastav, nahoře činky nesrážej.', { kg: 10 }),
  X('inc-db', 'Tlaky s jednoručkami na šikmé lavici', 'Incline DB Press', 'chest', 'db', 'g', 'w', 'Lavice 30–45°. Lopatky zůstávají přitisknuté k opěrce.', { kg: 8 }),
  X('chest-press', 'Tlaky na prsa na stroji', 'Chest Press', 'chest', 'mc', 'g', 'w', 'Madla nastav do výšky prsou. Ramena nech dole, netlač je dopředu.', { kg: 20 }),
  X('db-fly', 'Rozpažky s jednoručkami', 'DB Flyes', 'chest', 'db', 'gh', 'w', 'Lokty mírně pokrčené, činky veď obloukem. Dolů jen do výšky ramen.', { kg: 5 }),
  X('fly', 'Rozpažky na kladkách', 'Cable Fly', 'chest', 'cb', 'g', 'w', 'Lokty mírně pokrčené po celou dobu. Ruce veď obloukem před hrudník.', { kg: 7.5 }),
  X('pec-deck', 'Rozpažky na stroji', 'Pec Deck', 'chest', 'mc', 'g', 'w', 'Pohyb vychází z ramen, ne z loktů. Vpředu na vteřinu zatni.', { kg: 20 }),
  X('dips', 'Kliky na bradlech', 'Dips', 'chest', 'bw', 'go', 'b', 'Mírný předklon zapojí víc hrudník. Dolů jen tak hluboko, aby ramena nebolela.', { add: true }),
  X('pushup-knee', 'Kliky na kolenou', 'Knee Push-ups', 'chest', 'bw', 'h', 'b', 'Tělo od kolen k hlavě v jedné přímce, pánev nepropadá.', { next: 'pushup' }),
  X('pushup', 'Kliky', 'Push-ups', 'chest', 'bw', 'gho', 'b', 'Tělo v jedné přímce, lokty asi 45° od trupu, hrudník až těsně nad zem.', { next: 'pushup-feet' }),
  X('pushup-feet', 'Kliky s nohama na vyvýšení', 'Decline Push-ups', 'chest', 'bw', 'ho', 'b', 'Nohy na židli nebo lavičce. Zpevni břicho, ať se neprohýbáš.', { next: 'pushup-archer' }),
  X('pushup-archer', 'Lukostřelecké kliky', 'Archer Push-ups', 'chest', 'bw', 'ho', 'b', 'Jdi dolů k jedné ruce, druhá zůstává natažená. Strany střídej.', {}),

  // Záda
  X('deadlift', 'Mrtvý tah', 'Deadlift', 'back', 'bb', 'g', 'w', 'Osa nad středem chodidla, záda rovná. Zatlač nohama do země a osu veď těsně u těla.', { kg: 40, big: true }),
  X('pullup-neg', 'Negativní shyby', 'Negative Pull-ups', 'back', 'bw', 'gho', 'b', 'Vyskoč nahoru a spouštěj se co nejpomaleji, ideálně 3–5 vteřin.', { next: 'pullup-band' }),
  X('pullup-band', 'Shyby s dopomocí', 'Assisted Pull-ups', 'back', 'bw', 'go', 'b', 'Guma nebo stroj. Dopomoc postupně ubírej, rozsah pohybu drž plný.', { next: 'pullup' }),
  X('pullup', 'Shyby nadhmatem', 'Pull-ups', 'back', 'bw', 'gho', 'b', 'Začni stažením lopatek. Brada nad hrazdu, dolů až do natažených paží.', { add: true }),
  X('chinup', 'Shyby podhmatem', 'Chin-ups', 'back', 'bw', 'gho', 'b', 'Dlaně k sobě, úchop na šířku ramen. Nehoupej se.', { add: true }),
  X('row-bb', 'Přítahy osy v předklonu', 'Barbell Row', 'back', 'bb', 'g', 'w', 'Trup skoro vodorovně, záda rovná. Osu přitahuj k pasu, lokty podél těla.', { kg: 25 }),
  X('tbar', 'Přítahy T-osy', 'T-bar Row', 'back', 'bb', 'g', 'w', 'Záda rovná, trup se nehýbe. Osu přitahuj k břichu.', { kg: 15 }),
  X('row-mc', 'Přítahy na stroji', 'Machine Row', 'back', 'mc', 'g', 'w', 'Hrudník se opírá, lokty táhni dozadu podél těla a nakonec stáhni lopatky k sobě.', { kg: 20 }),
  X('lat-pulldown', 'Stahování horní kladky', 'Lat Pulldown', 'back', 'cb', 'g', 'w', 'Tyč stahuj k horní části hrudníku, lokty míří dolů. Nezaklánět se.', { kg: 30 }),
  X('pullover', 'Pullover na kladce', 'Straight-arm Pulldown', 'back', 'cb', 'g', 'w', 'Paže skoro natažené, tyč veď obloukem ke stehnům. Trup se nehýbe.', { kg: 10 }),
  X('cable-row', 'Přítahy spodní kladky vsedě', 'Seated Cable Row', 'back', 'cb', 'g', 'w', 'Hrudník ven, přitahuj k pasu a na konci stáhni lopatky k sobě.', { kg: 30 }),
  X('cable-row-1', 'Přítahy kladky jednoruč ve stoje', 'One-arm Cable Row', 'back', 'cb', 'g', 'w', 'Pevný postoj, trup se neotáčí. Loket veď podél těla.', { kg: 10, side: true }),
  X('db-row', 'Přítahy jednoručky v opoře', 'One-arm DB Row', 'back', 'db', 'gh', 'w', 'Opři se o lavičku nebo židli. Činku táhni k boku, ne k rameni.', { kg: 12, side: true }),
  X('inv-row', 'Přítahy pod hrazdou', 'Inverted Row', 'back', 'bw', 'gho', 'b', 'Tělo zpevněné jako prkno. Doma poslouží pevný stůl nebo tyč.', { next: 'pullup-band' }),
  X('superman', 'Superman', 'Superman', 'back', 'bw', 'h', 'b', 'Vleže na břiše zvedni ruce i nohy, nahoře vydrž 2 vteřiny. Hlava v prodloužení páteře.', {}),
  X('hyperext', 'Hyperextenze', 'Back Extension', 'back', 'bw', 'g', 'b', 'Ohýbej se v kyčlích, záda rovná. Nahoře zatni hýždě a nezaklánět se.', { add: true }),
  X('shrugs', 'Krčení ramen s jednoručkami', 'DB Shrugs', 'back', 'db', 'gh', 'w', 'Ramena zvedej rovně k uším, nahoře vteřinu vydrž. Nekruž s nimi.', { kg: 10, ml: 'Trapézy' }),

  // Ramena
  X('ohp', 'Tlaky nad hlavu ve stoje', 'Overhead Press', 'shoulders', 'bb', 'g', 'w', 'Zatni břicho a hýždě, neprohýbej se v bedrech. Osa jde těsně kolem obličeje.', { kg: 20 }),
  X('db-ohp', 'Tlaky s jednoručkami nad hlavu vsedě', 'Seated DB Press', 'shoulders', 'db', 'gh', 'w', 'Opěrka na 75–80°. Lokty mírně před tělem, dolů do úrovně uší.', { kg: 8 }),
  X('shoulder-mc', 'Tlaky nad hlavu na stroji', 'Shoulder Press Machine', 'shoulders', 'mc', 'g', 'w', 'Sedadlo nastav tak, ať jsou madla ve výšce uší. Záda zůstávají na opěrce.', { kg: 10 }),
  X('arnold', 'Arnoldovy tlaky', 'Arnold Press', 'shoulders', 'db', 'g', 'w', 'Začni dlaněmi k sobě a při tlaku nahoru je vytáčej ven.', { kg: 7 }),
  X('lateral', 'Upažování s jednoručkami', 'Lateral Raises', 'shoulders', 'db', 'gh', 'w', 'Lokty mírně pokrčené, zvedej jen do výšky ramen. Bez švihu.', { kg: 4 }),
  X('cable-lateral', 'Upažování na kladce', 'Cable Lateral Raises', 'shoulders', 'cb', 'g', 'w', 'Kladka dole, stojíš k ní bokem. Paži zvedej jen do výšky ramen.', { kg: 2.5, side: true }),
  X('front-raise', 'Předpažování s jednoručkami', 'Front Raises', 'shoulders', 'db', 'gh', 'w', 'Zvedej do výšky očí, trup se nehýbe.', { kg: 4 }),
  X('facepull', 'Přítahy lana k obličeji', 'Face Pulls', 'shoulders', 'cb', 'g', 'w', 'Kladka ve výšce očí. Lokty vysoko, konce lana veď k uším.', { kg: 10 }),
  X('rear-mc', 'Rozpažky vzad na stroji', 'Reverse Pec Deck', 'shoulders', 'mc', 'g', 'w', 'Hrudník na opěrce, paže veď obloukem dozadu. Ramena drž dole.', { kg: 10 }),
  X('rear-db', 'Rozpažky v předklonu', 'Rear Delt Flyes', 'shoulders', 'db', 'gh', 'w', 'Předklon s rovnými zády, lokty mírně pokrčené. Bez švihu.', { kg: 3 }),
  X('pike', 'Kliky ve střeše', 'Pike Push-ups', 'shoulders', 'bw', 'ho', 'b', 'Boky vysoko, hlava míří mezi ruce. Čím blíž nohy, tím těžší.', { next: 'hspu' }),
  X('hspu', 'Kliky ve stojce u zdi', 'Handstand Push-ups', 'shoulders', 'bw', 'h', 'b', 'Jen pokud bezpečně zvládáš stojku. Pod hlavu dej polštář.', {}),
  X('band-apart', 'Roztahování gumy', 'Band Pull-aparts', 'shoulders', 'ot', 'gh', 'b', 'Paže natažené před sebou, gumu roztahuj až k hrudníku. Lopatky k sobě.', {}),
  X('y-raise', 'Zvedání paží do Y vleže', 'Y-raises', 'shoulders', 'bw', 'h', 'b', 'Vleže na břiše, palce nahoru. Zvedej z lopatek, ne z beder.', {}),

  // Biceps
  X('bb-curl', 'Bicepsový zdvih s osou', 'Barbell Curl', 'biceps', 'bb', 'g', 'w', 'Lokty u těla a na místě. Dolů pomalu, bez houpání trupem.', { kg: 15 }),
  X('db-curl', 'Bicepsový zdvih s jednoručkami', 'DB Curl', 'biceps', 'db', 'gh', 'w', 'Dlaň při zdvihu vytáčej nahoru. Lokty se nehýbou dopředu.', { kg: 6 }),
  X('hammer', 'Kladivový zdvih', 'Hammer Curls', 'biceps', 'db', 'gh', 'w', 'Dlaně míří k sobě po celou dobu.', { kg: 7 }),
  X('inc-curl', 'Bicepsový zdvih na šikmé lavici', 'Incline DB Curl', 'biceps', 'db', 'g', 'w', 'Paže visí volně za tělem, ramena zůstávají opřená.', { kg: 6 }),
  X('preacher', 'Bicepsový zdvih na Scottově lavici', 'Preacher Curl', 'biceps', 'bb', 'g', 'w', 'Paže leží celou plochou na opěrce. Dole lokty nepropínej.', { kg: 10 }),
  X('cable-curl', 'Bicepsový zdvih na kladce', 'Cable Curls', 'biceps', 'cb', 'g', 'w', 'Tah je stejný po celé dráze, tak dolů nespěchej.', { kg: 10 }),

  // Triceps
  X('close-bench', 'Bench press úzkým úchopem', 'Close-grip Bench Press', 'triceps', 'bb', 'g', 'w', 'Úchop na šířku ramen, lokty blízko u těla.', { kg: 20 }),
  X('skull', 'Francouzský tlak vleže', 'Skull Crushers', 'triceps', 'bb', 'g', 'w', 'Lokty míří ke stropu a nerozjíždějí se do stran.', { kg: 10 }),
  X('pushdown', 'Stahování kladky na triceps', 'Tricep Pushdown', 'triceps', 'cb', 'g', 'w', 'Lokty přilepené k tělu, dole paže úplně natáhni.', { kg: 12.5 }),
  X('oh-ext', 'Natahování paží za hlavou', 'Overhead Extension', 'triceps', 'db', 'gh', 'w', 'Jedna činka oběma rukama. Lokty drž u hlavy, neprohýbej se.', { kg: 8 }),
  X('chair-dips', 'Dipy o lavičku nebo židli', 'Bench Dips', 'triceps', 'bw', 'gho', 'b', 'Záda těsně u lavičky. Ramena drž dole, nejdi hlouběji než do pravého úhlu.', { next: 'dips' }),
  X('pushup-diamond', 'Diamantové kliky', 'Diamond Push-ups', 'triceps', 'bw', 'ho', 'b', 'Palce a ukazováčky k sobě pod hrudníkem. Lokty jdou podél těla.', {}),

  // Přední stehna
  X('squat', 'Dřep s osou', 'Back Squat', 'quads', 'bb', 'g', 'w', 'Nadechni se do břicha a zpevni ho. Kolena míří za špičkami, paty zůstávají na zemi.', { kg: 30, big: true }),
  X('front-squat', 'Přední dřep', 'Front Squat', 'quads', 'bb', 'g', 'w', 'Lokty vysoko, trup vzpřímený.', { kg: 25, big: true }),
  X('goblet', 'Pohárový dřep', 'Goblet Squat', 'quads', 'db', 'gh', 'w', 'Činku drž u hrudníku. Lokty dole projdou mezi koleny.', { kg: 10 }),
  X('sumo-squat', 'Sumo dřep s jednoručkou', 'DB Sumo Squat', 'quads', 'db', 'gh', 'w', 'Široký postoj, špičky vytočené ven. Činka visí mezi nohama, trup vzpřímený.', { kg: 10 }),
  X('legpress', 'Leg press', 'Leg Press', 'quads', 'mc', 'g', 'w', 'Bedra zůstávají na opěrce. Kolena nahoře nepropínej.', { kg: 60, big: true }),
  X('hack', 'Hacken dřep', 'Hack Squat', 'quads', 'mc', 'g', 'w', 'Záda i zadek zůstávají na opěrce, kolena míří za špičkami.', { kg: 20 }),
  X('smith-squat', 'Dřep na multipressu', 'Smith Machine Squat', 'quads', 'mc', 'g', 'w', 'Chodidla dej kousek před osu. Dolů pomalu, kolena míří za špičkami.', { kg: 20 }),
  X('bss', 'Bulharský dřep', 'Bulgarian Split Squat', 'quads', 'db', 'gh', 'w', 'Zadní noha na lavičce nebo židli. Mírný předklon zapojí víc hýždě.', { kg: 6, side: true }),
  X('lunge-db', 'Výpady s jednoručkami', 'DB Lunges', 'quads', 'db', 'gh', 'w', 'Dlouhý krok, zadní koleno těsně nad zem.', { kg: 6, side: true }),
  X('stepup-db', 'Výstupy na bednu s jednoručkami', 'DB Step-ups', 'quads', 'db', 'g', 'w', 'Bedna ve výšce kolene. Odrážej se horní nohou, ne spodní.', { kg: 6, side: true }),
  X('legext', 'Předkopávání', 'Leg Extension', 'quads', 'mc', 'g', 'w', 'Nahoře na vteřinu zatni, dolů pomalu.', { kg: 20 }),
  X('bw-squat', 'Dřepy s vlastní vahou', 'Bodyweight Squats', 'quads', 'bw', 'ho', 'b', 'Paty na zemi, kolena za špičkami, dolů aspoň do vodorovných stehen.', { next: 'jump-squat' }),
  X('jump-squat', 'Dřepy s výskokem', 'Jump Squats', 'quads', 'bw', 'ho', 'b', 'Dopadej měkce do dřepu, kolena se nebortí dovnitř.', { next: 'pistol' }),
  X('pistol', 'Dřep na jedné noze', 'Pistol Squat', 'quads', 'bw', 'ho', 'b', 'Na začátek se přidržuj zárubně nebo tyče.', { side: true }),
  X('bw-lunge', 'Výpady', 'Lunges', 'quads', 'bw', 'gho', 'b', 'Trup vzpřímený, přední pata na zemi.', { side: true, next: 'jump-squat' }),
  X('side-lunge', 'Výpady do strany', 'Lateral Lunges', 'quads', 'bw', 'gho', 'b', 'Boky tlač dozadu, druhá noha zůstává natažená.', { side: true, add: true }),
  X('stepup', 'Výstupy na lavičku', 'Step-ups', 'quads', 'bw', 'ho', 'b', 'Celé chodidlo na lavičce, dolů pomalu.', { side: true }),
  X('box-jump', 'Výskoky na bednu', 'Box Jumps', 'quads', 'bw', 'go', 'b', 'Dopadni měkce celým chodidlem, dolů sestup, neseskakuj.', {}),
  X('wall-sit', 'Sed u zdi', 'Wall Sit', 'quads', 'bw', 'h', 't', 'Stehna vodorovně, záda celou plochou na zdi.', {}),

  // Zadní stehna
  X('rdl', 'Rumunský mrtvý tah', 'Romanian Deadlift', 'hams', 'bb', 'g', 'w', 'Kolena mírně pokrčená, boky tlač dozadu. Dolů jen tam, kam udržíš rovná záda.', { kg: 30, big: true }),
  X('sldl', 'Mrtvý tah s napnutýma nohama', 'Stiff-leg Deadlift', 'hams', 'bb', 'g', 'w', 'Pohyb vychází z kyčlí. Osu veď po stehnech, záda rovná.', { kg: 25, big: true }),
  X('db-rdl', 'Rumunský mrtvý tah s jednoručkami', 'DB Romanian Deadlift', 'hams', 'db', 'gh', 'w', 'Činky klouzají po stehnech, boky jdou dozadu.', { kg: 10 }),
  X('legcurl', 'Zakopávání na stroji', 'Leg Curls', 'hams', 'mc', 'g', 'w', 'Boky zůstávají na lavici, dolů pomalu.', { kg: 15 }),
  X('cable-legcurl', 'Zakopávání na spodní kladce', 'Standing Cable Leg Curl', 'hams', 'cb', 'g', 'w', 'Manžeta na kotník, koleno zůstává na místě.', { kg: 5, side: true }),
  X('goodmorning', 'Good morning', 'Good Mornings', 'hams', 'bb', 'g', 'w', 'Lehká váha. Předkláněj se z kyčlí s rovnými zády.', { kg: 20 }),
  X('adductor', 'Snožování na stroji', 'Hip Adduction', 'hams', 'mc', 'g', 'w', 'Záda na opěrce, kolena tlač k sobě a zpátky pouštěj pomalu.', { kg: 20, ml: 'Vnitřní stehna' }),
  X('nordic', 'Severské zakopávání', 'Nordic Curls', 'hams', 'bw', 'h', 'b', 'Nohy zapři pod postel. Padej dopředu co nejpomaleji, dole se odraz rukama.', {}),

  // Hýždě
  X('hipthrust', 'Hip thrust s osou', 'Barbell Hip Thrust', 'glutes', 'bb', 'g', 'w', 'Lopatky na lavičce, nahoře bradu k hrudníku a na vteřinu zatni hýždě.', { kg: 40, big: true }),
  X('hipthrust-mc', 'Hip thrust na stroji', 'Hip Thrust Machine', 'glutes', 'mc', 'g', 'w', 'Bradu k hrudníku, nahoře na vteřinu zatni hýždě. V bedrech se neprohýbej.', { kg: 20 }),
  X('sumo', 'Mrtvý tah sumo', 'Sumo Deadlift', 'glutes', 'bb', 'g', 'w', 'Široký postoj, ruce mezi koleny. Kolena tlač ven, záda rovná.', { kg: 30 }),
  X('abductor', 'Roznožování na stroji', 'Hip Abduction', 'glutes', 'mc', 'g', 'w', 'Záda na opěrce, kolena tlač od sebe a zpátky pouštěj pomalu.', { kg: 20 }),
  X('kick-mc', 'Zanožování na stroji', 'Glute Kickback Machine', 'glutes', 'mc', 'g', 'w', 'Břicho zpevněné, tlač patou dozadu. V bedrech se neprohýbej.', { kg: 15, side: true }),
  X('cable-kick', 'Zanožování na spodní kladce', 'Cable Kickback', 'glutes', 'cb', 'g', 'w', 'Trup se nehýbe, pohyb jde jen z kyčle.', { kg: 5, side: true }),
  X('glute-bridge', 'Most vleže', 'Glute Bridge', 'glutes', 'bw', 'h', 'b', 'Zatlač do pat, nahoře zatni hýždě a vydrž vteřinu.', { next: 'sl-bridge' }),
  X('sl-bridge', 'Most na jedné noze', 'Single-leg Glute Bridge', 'glutes', 'bw', 'h', 'b', 'Pánev drž rovně, nepropadá na stranu.', { side: true }),

  // Lýtka
  X('calf-raise', 'Výpony ve stoje', 'Standing Calf Raise', 'calves', 'mc', 'g', 'w', 'Dole protáhni, nahoře vteřinu vydrž.', { kg: 25 }),
  X('seated-calf', 'Výpony vsedě', 'Seated Calf Raise', 'calves', 'mc', 'g', 'w', 'Plný rozsah, bez odrážení.', { kg: 15 }),
  X('bw-calf', 'Výpony na jedné noze', 'Single-leg Calf Raise', 'calves', 'bw', 'gho', 'b', 'Špička na schodu, pata jde pod jeho úroveň.', { side: true, add: true }),

  // Střed těla
  X('plank', 'Plank', 'Plank', 'core', 'bw', 'gho', 't', 'Lokty pod rameny, zatni břicho i hýždě. Boky nepropadají ani netrčí.', {}),
  X('side-plank', 'Boční plank', 'Side Plank', 'core', 'bw', 'gho', 't', 'Loket pod ramenem, boky vysoko.', { side: true }),
  X('copenhagen', 'Kodaňský plank', 'Copenhagen Plank', 'core', 'bw', 'gh', 't', 'Horní noha na lavičce, spodní visí. Začni s oporou u kolene.', { side: true }),
  X('hollow', 'Hollow hold', 'Hollow Body Hold', 'core', 'bw', 'h', 't', 'Bedra přitisknutá k zemi. Čím níž nohy, tím těžší.', {}),
  X('pallof', 'Pallof press na kladce', 'Pallof Press', 'core', 'cb', 'g', 'w', 'Natáhni ruce před sebe a nenech se kladkou otočit.', { kg: 7.5, side: true }),
  X('cable-crunch', 'Zkracovačky na kladce', 'Cable Crunch', 'core', 'cb', 'g', 'w', 'Kulatíš záda, netaháš rukama. Boky zůstávají na místě.', { kg: 15 }),
  X('crunch-mc', 'Zkracovačky na stroji', 'Ab Crunch Machine', 'core', 'mc', 'g', 'w', 'Kulatíš záda, netlačíš rukama. Zpátky pomalu.', { kg: 15 }),
  X('crunch', 'Zkracovačky', 'Crunches', 'core', 'bw', 'gho', 'b', 'Zvedej jen lopatky, bedra zůstávají na zemi. Netahej se za hlavu.', { next: 'vup' }),
  X('situp', 'Sedy lehy', 'Sit-ups', 'core', 'bw', 'gho', 'b', 'Nahoru bez švihu, dolů obratel po obratli.', { add: true }),
  X('twist', 'Ruské otáčení', 'Russian Twist', 'core', 'bw', 'gho', 'b', 'Trup v mírném záklonu. Otáčej rameny, ne jen rukama.', { add: true, side: true }),
  X('deadbug', 'Dead bug', 'Dead bug', 'core', 'bw', 'gh', 'b', 'Bedra tlač do země. Protilehlou ruku a nohu spouštěj pomalu.', { side: true }),
  X('abwheel', 'Kolečko na břicho', 'Ab Wheel', 'core', 'ot', 'gh', 'b', 'Jeď jen tak daleko, dokud se neprohneš v bedrech.', {}),
  X('leg-raise', 'Přednožování vleže', 'Lying Leg Raises', 'core', 'bw', 'h', 'b', 'Bedra drž na zemi, nohy spouštěj pomalu.', { next: 'hang-leg' }),
  X('hang-leg', 'Přednožování ve visu', 'Hanging Leg Raise', 'core', 'bw', 'go', 'b', 'Nehoupej se. Lehčí varianta je s pokrčenými koleny.', {}),
  X('vup', 'Sklapovačky', 'V-ups', 'core', 'bw', 'h', 'b', 'Ruce a nohy se potkají nad tělem, dolů pomalu.', {}),
  X('mtn', 'Horolezec', 'Mountain Climbers', 'core', 'bw', 'ho', 't', 'Ruce pod rameny, boky v rovině, kolena střídavě k hrudníku.', {}),
  X('lsit', 'L-sed na bradlech', 'L-sit', 'core', 'bw', 'o', 't', 'Ramena dolů, nohy natažené před sebou. Lehčí je s pokrčenými koleny.', {}),

  // Kondice a úchop
  X('burpee', 'Angličáky', 'Burpees', 'full', 'bw', 'gho', 'b', 'Drž plynulé tempo, hrudník až na zem.', {}),
  X('kb-swing', 'Kettlebell swing', 'Kettlebell Swing', 'full', 'kb', 'gh', 'w', 'Síla jde z boků, ne z rukou. Záda rovná.', { kg: 8 }),
  X('wallball', 'Hody medicinbalem na zeď', 'Wall Balls', 'full', 'ot', 'g', 'w', 'Míč vyhoď silou nohou ze dřepu. Chytej ho už cestou dolů.', { kg: 4, goal: [3, 12, 20] }),
  X('jj', 'Skákací panák', 'Jumping Jacks', 'full', 'bw', 'h', 't', 'Dopadej měkce na přední část chodidel.', {}),
  X('jumprope', 'Švihadlo', 'Jump Rope', 'full', 'ot', 'gho', 't', 'Skákej nízko po špičkách. Točí zápěstí, ne paže.', {}),
  X('highknees', 'Skipink', 'High Knees', 'full', 'bw', 'ho', 't', 'Kolena do výšky pasu, rychlý dotek země.', {}),
  X('bear', 'Medvědí plazení', 'Bear Crawl', 'full', 'bw', 'gho', 'd', 'Kolena 5 cm nad zemí, záda rovná, malé kroky.', {}),
  X('farmer', 'Farmářská chůze', "Farmer's Walk", 'full', 'db', 'gh', 'd', 'Těžké činky podél těla, vzpřímená záda, krátké rychlé kroky.', { kg: 12, load: true }),
  X('sandbag', 'Nošení pytle na rameni', 'Sandbag Carry', 'full', 'ot', 'go', 'd', 'Ramena střídej po každém úseku.', { kg: 15, load: true }),
  X('sled', 'Tlačení saní', 'Sled Push', 'full', 'ot', 'g', 'd', 'Paže natažené, tělo v náklonu. Bez saní posouvej kotouč na ručníku.', { kg: 30, load: true }),
  X('deadhang', 'Vis na hrazdě', 'Dead Hang', 'full', 'bw', 'gho', 't', 'Pevný úchop, ramena uvolněná, dýchej.', { next: 'towelhang' }),
  X('towelhang', 'Vis na ručníku', 'Towel Hang', 'full', 'bw', 'gho', 't', 'Ručník přes hrazdu, drž ho oběma rukama. Trénuje úchop na lano.', {}),
  X('rope', 'Šplh na laně', 'Rope Climb', 'full', 'ot', 'go', 'b', 'Lano zamkni mezi chodidly a tlač nohama, ruce jen drží. Dolů ručkuj, nesjížděj.', { goal: [3, 1, 3] }),
  X('monkey', 'Ručkování', 'Monkey Bars', 'full', 'bw', 'o', 'd', 'Využij houpání boků, úchop střídej plynule.', {}),
  X('muscleup', 'Muscle-up', 'Muscle-ups', 'full', 'bw', 'o', 'b', 'Jen s jistými shyby i kliky na bradlech. Tah veď až k pasu.', {}),
  X('sprint', 'Sprint', 'Sprints', 'full', 'bw', 'o', 'd', 'Nejdřív se pořádně rozklusej. Zpátky vždy chůzí.', {}),
]

export const EX = Object.fromEntries(EXERCISES.map((e) => [e.id, e]))

// Vlastní cviky uživatele + databáze v jedné mapě
export function exerciseMap(custom = []) {
  const map = { ...EX }
  for (const c of custom) if (!c.deleted) map[c.id] = { env: 'gho', eq: 'ot', cue: '', en: '', ...c, custom: true }
  return map
}

export const fallbackExercise = (id) => ({ id, n: 'Neznámý cvik', en: '', m: 'full', eq: 'ot', env: 'gho', t: 'w', cue: '' })

export const normalize = (s) =>
  String(s || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()

// Slova, pod kterými lidé partie, náčiní a cviky opravdu hledají
const SAY = {
  chest: 'prsa prsní hruď', back: 'záda široký sval lats', shoulders: 'ramena rameno delty', biceps: 'bicák ruce ruka paže', triceps: 'tricák triák ruce ruka paže',
  quads: 'nohy noha stehna kvadriceps', hams: 'nohy noha stehna hamstringy', glutes: 'nohy noha zadek hýždě', calves: 'nohy noha lýtka', core: 'břicho břišáky core', full: 'předloktí',
  bb: 'osa tyč', db: 'činky', cb: 'kladky', mc: 'stroje',
}

const NICK = {
  bench: 'benč benčpres bench benchpress', 'pec-deck': 'peck deck peckdeck pecdeck motýlek butterfly', legpress: 'legpress tlak nohama', legcurl: 'legcurl', legext: 'legextension', deadlift: 'mrtvák', rdl: 'rdl', ohp: 'military press', skull: 'french press francouzák',
  'pullup-neg': 'hrazda', 'pullup-band': 'hrazda gravitron', pullup: 'shyby shyb hrazda', squat: 'dřep dřepy', chinup: 'hrazda', 'inv-row': 'hrazda trx závěs', deadhang: 'hrazda', 'hang-leg': 'hrazda', muscleup: 'hrazda', 'cable-row': 'veslo veslování', 'row-mc': 'veslo veslování',
  'band-apart': 'expander odporová guma', abductor: 'abduktory abdukce vnější stehna', adductor: 'adduktory addukce', 'smith-squat': 'smith', plank: 'prkno',
  hipthrust: 'hipthrust hiptrust zvedání pánve', 'glute-bridge': 'zvedání pánve', wallball: 'wallball míč', sled: 'sáně', monkey: 'ručkování opičí dráha',
}

const named = (e) => normalize(`${e.n} ${e.en} ${NICK[e.id] || ''}`)
const hay = (e) => `${named(e)} ${normalize(`${MUSCLES[e.m] || ''} ${e.ml || ''} ${SAY[e.m] || ''} ${EQUIPMENT[e.eq] || ''} ${SAY[e.eq] || ''}`)}`

// Shoda v názvu jde před cviky, které jen patří k hledané partii
export const nameHit = (e, q) => normalize(q).split(' ').filter(Boolean).every((w) => named(e).includes(w))

// Pořadí nalezených: přesné slovo, shoda v názvu, cviky, které člověk dělá, pak pořadí v databázi (základní napřed)
export function rankExercises(list, q, used = new Map()) {
  const n = normalize(q)
  const score = (e) =>
    (normalize(e.n) === n || (NICK[e.id] || '').split(' ').some((w) => normalize(w) === n) ? 100 : 0) +
    (nameHit(e, q) ? 10 : 0) + (used.has(e.id) ? 9 + Math.min(3, used.get(e.id)) : 0) + (normalize(e.n).startsWith(n) ? 2 : 0)
  return list.map((e, i) => [e, score(e), i]).sort((a, b) => b[1] - a[1] || a[2] - b[2]).map(([e]) => e)
}

export function searchExercises(map, { q = '', muscle = null, env = null } = {}) {
  const words = normalize(q).split(' ').filter(Boolean)
  const list = Object.values(map).filter((e) => (!muscle || e.m === muscle) && (!env || e.env.includes(env)))
  if (!words.length) return list
  const hits = list.filter((e) => words.every((w) => hay(e).includes(w)))
  if (hits.length) return hits
  // Jiná koncovka nevadí: stehno najde stehna, tricáky triceps
  const stems = words.map((w) => (w.length < 4 ? w : w.slice(0, w.length > 6 ? -3 : -1)))
  return list.filter((e) => { const all = hay(e).split(' '); return stems.every((w) => all.some((x) => x.startsWith(w))) })
}

export function findByName(map, name) {
  const n = normalize(name)
  if (!n) return null
  return Object.values(map).find((e) => normalize(e.n) === n || (e.en && normalize(e.en) === n)) || null
}
