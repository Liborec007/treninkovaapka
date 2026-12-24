import { EX } from './exercises.js'

// Položka plánu: [cvik, série, od, do, { r: pauza v sekundách, ss: superserie }]
const S = (name, env, items) => ({
  kind: 'strength',
  name,
  env,
  items: items.map(([ex, sets, lo, hi, o = {}]) => ({ ex, sets, lo, hi, rest: o.r ?? null, ss: o.ss ?? null })),
})
const C = (name, type, min, note) => ({ kind: 'cardio', name, cardio: { type, min, note } })
const REST = { kind: 'rest', name: 'Volno' }

const week = (map) => Array.from({ length: 7 }, (_, i) => map[i] || REST)

export const TEMPLATES = [
  {
    id: 'fullbody', name: 'Celé tělo', env: 'g', levels: ['beginner', 'intermediate'], goals: ['muscle', 'fitness', 'fat', 'strength'],
    desc: 'Tři tréninky, pokaždé celé tělo. Nejlepší začátek.',
    days: week({
      0: S('Celé tělo A', 'g', [['squat', 4, 6, 8, { r: 150 }], ['bench', 4, 8, 10, { r: 120 }], ['row-bb', 3, 8, 10], ['ohp', 3, 10, 12], ['bb-curl', 2, 10, 12, { r: 60 }], ['plank', 3, 40, 60, { r: 60 }]]),
      2: S('Celé tělo B', 'g', [['deadlift', 4, 5, 6, { r: 180 }], ['inc-db', 3, 10, 12], ['lat-pulldown', 4, 8, 10], ['lateral', 3, 12, 15, { r: 60 }], ['legcurl', 3, 10, 12], ['cable-crunch', 3, 15, 20, { r: 60 }]]),
      4: S('Celé tělo C', 'g', [['legpress', 4, 10, 12, { r: 120 }], ['fly', 3, 12, 15], ['cable-row', 3, 10, 12], ['arnold', 3, 10, 12], ['hammer', 2, 10, 12, { r: 60 }], ['hang-leg', 3, 10, 15, { r: 60 }]]),
    }),
  },
  {
    id: 'ppl', name: 'Push / Pull / Legs', env: 'g', levels: ['intermediate', 'advanced'], goals: ['muscle', 'strength'],
    desc: 'Tlaky, tahy, nohy. Klasika na tři dny v týdnu.',
    days: week({
      0: S('Push', 'g', [['bench', 4, 6, 8, { r: 150 }], ['ohp', 4, 8, 10, { r: 120 }], ['inc-db', 3, 10, 12], ['lateral', 3, 12, 15, { r: 60 }], ['dips', 3, 8, 12]]),
      2: S('Pull', 'g', [['deadlift', 4, 5, 6, { r: 180 }], ['pullup', 4, 6, 10, { r: 120 }], ['row-bb', 3, 8, 10], ['facepull', 3, 15, 20, { r: 60 }], ['bb-curl', 3, 10, 12, { r: 60 }]]),
      4: S('Legs', 'g', [['squat', 4, 6, 8, { r: 150 }], ['rdl', 3, 10, 12, { r: 120 }], ['legpress', 3, 10, 12], ['legcurl', 3, 12, 15, { r: 60 }], ['calf-raise', 4, 15, 20, { r: 60 }]]),
    }),
  },
  {
    id: 'upperlower', name: 'Vršek / spodek', env: 'g', levels: ['intermediate', 'advanced'], goals: ['strength', 'muscle'],
    desc: 'Čtyři dny, každá partie dvakrát týdně.',
    days: week({
      0: S('Vršek A', 'g', [['bench', 4, 6, 8, { r: 150 }], ['row-bb', 4, 6, 8, { r: 120 }], ['ohp', 3, 8, 10], ['lat-pulldown', 3, 10, 12], ['pushdown', 3, 10, 12, { r: 60 }], ['bb-curl', 3, 10, 12, { r: 60 }]]),
      1: S('Spodek A', 'g', [['squat', 5, 5, 6, { r: 180 }], ['legpress', 4, 10, 12, { r: 120 }], ['legcurl', 3, 10, 12], ['calf-raise', 4, 15, 20, { r: 60 }], ['plank', 3, 40, 60, { r: 60 }]]),
      3: S('Vršek B', 'g', [['inc-db', 4, 8, 10, { r: 120 }], ['pullup', 4, 6, 10, { r: 120 }], ['cable-row', 3, 10, 12], ['lateral', 3, 12, 15, { r: 60 }], ['facepull', 3, 15, 20, { r: 60 }], ['skull', 3, 10, 12, { r: 60 }], ['hammer', 3, 10, 12, { r: 60 }]]),
      4: S('Spodek B', 'g', [['rdl', 4, 8, 10, { r: 150 }], ['bss', 3, 10, 12], ['legext', 3, 12, 15, { r: 60 }], ['hipthrust', 3, 8, 10, { r: 120 }], ['seated-calf', 4, 15, 20, { r: 60 }]]),
    }),
  },
  {
    id: 'upper', name: 'Vršek těla', env: 'g', levels: ['beginner', 'intermediate'], goals: ['muscle'],
    desc: 'Dva dny jen na horní polovinu. Hodí se k běhu nebo kolu.',
    days: week({
      1: S('Vršek: tlaky', 'g', [['bench', 4, 6, 8, { r: 150 }], ['ohp', 4, 8, 10, { r: 120 }], ['inc-db', 3, 10, 12], ['lateral', 3, 12, 15, { r: 60 }], ['pushdown', 3, 10, 12, { r: 60 }], ['skull', 2, 10, 12, { r: 60 }]]),
      4: S('Vršek: tahy', 'g', [['row-bb', 4, 6, 8, { r: 120 }], ['pullup', 4, 6, 10, { r: 120 }], ['cable-row', 3, 10, 12], ['facepull', 3, 15, 20, { r: 60 }], ['bb-curl', 3, 10, 12, { r: 60 }], ['hammer', 2, 10, 12, { r: 60 }]]),
    }),
  },
  {
    id: 'lower', name: 'Spodek těla', env: 'g', levels: ['beginner', 'intermediate'], goals: ['muscle'],
    desc: 'Dva dny na nohy a hýždě.',
    days: week({
      0: S('Nohy: předek', 'g', [['squat', 5, 5, 6, { r: 180 }], ['legpress', 4, 10, 12, { r: 120 }], ['lunge-db', 3, 10, 12], ['legext', 3, 12, 15, { r: 60 }], ['calf-raise', 4, 15, 20, { r: 60 }]]),
      3: S('Nohy: zadek', 'g', [['rdl', 4, 8, 10, { r: 150 }], ['hipthrust', 4, 8, 10, { r: 120 }], ['bss', 3, 10, 12], ['legcurl', 4, 10, 12], ['seated-calf', 4, 15, 20, { r: 60 }]]),
    }),
  },
  {
    id: 'hybrid', name: 'Hybrid: síla a běh', env: 'g', levels: ['intermediate', 'advanced'], goals: ['fitness', 'strength', 'fat'],
    desc: 'Tři posilovny a tři běhy týdně. Zlepšuje sílu i kondici.',
    days: week({
      0: S('Dřep a tlak', 'g', [['squat', 4, 6, 8, { r: 150 }], ['hipthrust', 4, 8, 10, { r: 120 }], ['db-bench', 3, 8, 10], ['pushup', 3, 8, 12, { ss: 1 }], ['goblet', 3, 10, 12, { ss: 1, r: 75 }], ['cable-kick', 3, 12, 15, { ss: 2 }], ['pushdown', 3, 10, 12, { ss: 2, r: 60 }], ['pallof', 3, 12, 12, { r: 45 }], ['plank', 3, 30, 45, { r: 60 }]]),
      1: C('Lehký běh', 'run', 45, 'Tempo, při kterém mluvíš v celých větách. Na závěr 6× 10 s sprint do kopce.'),
      2: S('Tah a záda', 'g', [['deadlift', 4, 5, 5, { r: 180 }], ['lat-pulldown', 3, 8, 10], ['cable-row', 3, 8, 10], ['bss', 3, 8, 10], ['cable-legcurl', 3, 10, 12, { r: 60 }], ['db-curl', 3, 10, 10, { r: 60 }], ['hang-leg', 3, 10, 12, { r: 60 }], ['abwheel', 3, 8, 10, { r: 60 }]]),
      3: C('Intervaly', 'run', 50, '15 min rozklus, 5× (3 min rychle / 2 min klus), 10 min výklus.'),
      4: S('Zadní řetězec a ramena', 'g', [['sldl', 4, 6, 8, { r: 120 }], ['db-ohp', 4, 8, 10], ['cable-row-1', 3, 10, 10, { r: 60 }], ['side-lunge', 3, 10, 10, { ss: 1 }], ['bw-calf', 3, 15, 15, { ss: 1, r: 60 }], ['lateral', 3, 12, 15, { ss: 2 }], ['facepull', 3, 15, 15, { ss: 2, r: 60 }], ['copenhagen', 3, 20, 30, { r: 60 }], ['cable-crunch', 3, 10, 12, { r: 60 }], ['hyperext', 3, 12, 12, { r: 60 }]]),
      5: C('Dlouhý běh', 'run', 60, 'Celé v klidném tempu, klidně s chůzí do kopce.'),
    }),
  },
  {
    id: 'ocr', name: 'Překážkový závod', env: 'g', levels: ['intermediate', 'advanced'], goals: ['fitness'],
    desc: 'Síla, úchop, nošení a běh v terénu. Příprava na závody typu Spartan.',
    days: week({
      0: S('Dřep, tlak, úchop', 'g', [['squat', 4, 6, 8, { r: 150 }], ['hipthrust', 3, 8, 10, { r: 120 }], ['db-bench', 3, 8, 10], ['pushup', 3, 10, 20, { ss: 1 }], ['stepup-db', 3, 10, 10, { ss: 1, r: 75 }], ['farmer', 4, 40, 40, { ss: 2 }], ['deadhang', 4, 30, 60, { ss: 2, r: 60 }], ['pallof', 3, 12, 12, { r: 45 }], ['bear', 3, 20, 20, { r: 60 }]]),
      1: C('Lehký běh', 'run', 45, 'Klidné tempo, na závěr 6× 10 s sprint do kopce a zpět chůzí.'),
      2: S('Tah, úchop, nošení', 'g', [['deadlift', 4, 5, 5, { r: 180 }], ['pullup', 4, 5, 8, { r: 120 }], ['cable-row', 3, 8, 10], ['bss', 3, 8, 10], ['sandbag', 3, 60, 60], ['towelhang', 3, 15, 40, { r: 60 }], ['hang-leg', 3, 10, 12, { r: 60 }], ['abwheel', 3, 8, 10, { r: 60 }]]),
      4: C('Intervaly', 'run', 50, '15 min rozklus, 5× (3 min rychle / 2 min klus), 10 min výklus.'),
      5: S('Zadní řetězec a odolnost', 'g', [['sldl', 4, 6, 8, { r: 120 }], ['db-ohp', 3, 8, 10], ['cable-row-1', 3, 10, 10, { r: 60 }], ['side-lunge', 3, 10, 10, { ss: 1 }], ['bw-calf', 3, 15, 15, { ss: 1, r: 60 }], ['burpee', 3, 10, 15, { ss: 2 }], ['facepull', 3, 15, 15, { ss: 2, r: 60 }], ['copenhagen', 3, 20, 30, { r: 60 }], ['hyperext', 3, 12, 12, { r: 60 }], ['sled', 4, 20, 20]]),
      6: C('Dlouhý běh v terénu', 'run', 60, 'Klidné tempo, do kopců klidně chůze.'),
    }),
  },
  {
    id: 'home', name: 'Doma bez vybavení', env: 'h', levels: ['beginner', 'intermediate'], goals: ['fitness', 'fat', 'muscle'],
    desc: 'Tři tréninky jen s vlastní vahou. Stačí podložka.',
    days: week({
      0: S('Doma A', 'h', [['pushup', 4, 8, 15], ['bw-squat', 4, 15, 20, { r: 60 }], ['superman', 3, 12, 15, { r: 60 }], ['glute-bridge', 3, 15, 20, { r: 60 }], ['plank', 3, 30, 60, { r: 60 }]]),
      2: S('Doma B', 'h', [['pike', 4, 6, 12], ['bw-lunge', 3, 10, 15, { r: 60 }], ['chair-dips', 3, 8, 15], ['inv-row', 3, 6, 12], ['leg-raise', 3, 10, 15, { r: 60 }]]),
      4: S('Doma C', 'h', [['burpee', 4, 8, 12], ['jump-squat', 3, 10, 15], ['pushup-diamond', 3, 5, 12], ['sl-bridge', 3, 10, 15, { r: 60 }], ['mtn', 3, 30, 45, { r: 60 }], ['wall-sit', 3, 30, 60, { r: 60 }]]),
    }),
  },
  {
    id: 'homedb', name: 'Doma s činkami', env: 'h', levels: ['beginner', 'intermediate'], goals: ['muscle', 'strength', 'fitness'],
    desc: 'Tři tréninky s párem jednoruček.',
    days: week({
      0: S('Činky A', 'h', [['goblet', 4, 8, 12], ['pushup', 4, 8, 15], ['db-row', 4, 8, 12], ['lateral', 3, 12, 15, { r: 60 }], ['plank', 3, 30, 60, { r: 60 }]]),
      2: S('Činky B', 'h', [['db-rdl', 4, 8, 12], ['db-ohp', 4, 8, 12], ['bss', 3, 8, 12], ['db-curl', 3, 10, 12, { ss: 1 }], ['oh-ext', 3, 10, 12, { ss: 1, r: 60 }]]),
      4: S('Činky C', 'h', [['lunge-db', 3, 10, 12], ['db-row', 4, 8, 12], ['pushup-feet', 3, 6, 12], ['hammer', 3, 10, 12, { r: 60 }], ['farmer', 3, 30, 50, { r: 60 }], ['side-plank', 3, 20, 40, { r: 45 }]]),
    }),
  },
  {
    id: 'homebar', name: 'Tyč ve dveřích', env: 'h', levels: ['beginner', 'intermediate'], goals: ['muscle', 'strength'],
    desc: 'Cesta k prvním shybům, tři tréninky týdně.',
    days: week({
      0: S('Tyč A', 'h', [['pullup-neg', 5, 3, 5, { r: 120 }], ['pushup', 4, 8, 15], ['bw-squat', 3, 15, 20, { r: 60 }], ['deadhang', 3, 20, 45, { r: 60 }]]),
      2: S('Tyč B', 'h', [['chinup', 5, 1, 5, { r: 120 }], ['pike', 3, 6, 12], ['bw-lunge', 3, 10, 15, { r: 60 }], ['leg-raise', 3, 10, 15, { r: 60 }]]),
      4: S('Tyč C', 'h', [['inv-row', 4, 6, 12], ['pullup-neg', 4, 3, 5, { r: 120 }], ['chair-dips', 3, 8, 15], ['hollow', 3, 20, 40, { r: 60 }]]),
    }),
  },
  {
    id: 'park', name: 'Workoutové hřiště', env: 'o', levels: ['beginner', 'intermediate', 'advanced'], goals: ['muscle', 'fitness', 'strength'],
    desc: 'Hrazda, bradla a lavička. Tři tréninky venku.',
    days: week({
      0: S('Hřiště A', 'o', [['pullup', 4, 4, 10, { r: 120 }], ['dips', 4, 5, 12, { r: 120 }], ['stepup', 3, 12, 15, { r: 60 }], ['hang-leg', 3, 8, 12, { r: 60 }]]),
      2: S('Hřiště B', 'o', [['sprint', 6, 60, 60, { r: 90 }], ['pushup-feet', 4, 8, 15], ['inv-row', 4, 8, 12], ['jump-squat', 3, 10, 15]]),
      5: S('Hřiště C', 'o', [['chinup', 4, 4, 10, { r: 120 }], ['pike', 3, 6, 12], ['box-jump', 4, 6, 10], ['monkey', 3, 5, 10], ['deadhang', 3, 30, 60, { r: 60 }]]),
    }),
  },
]

const LEVEL_MULT = { beginner: 1, intermediate: 1.5, advanced: 2 }

export const roundKg = (kg, eq) => {
  const step = eq === 'db' ? (kg < 10 ? 1 : 2) : eq === 'kb' ? 4 : 2.5
  return Math.max(step, Math.round(kg / step) * step)
}

export const startKg = (ex, level = 'beginner') => (ex?.kg ? roundKg(ex.kg * (LEVEL_MULT[level] || 1), ex.eq) : 0)

export const newId = () =>
  Date.now().toString(36) + Math.random().toString(36).slice(2, 8)

export function planFromTemplate(tpl, level) {
  return {
    id: newId(),
    name: tpl.name,
    source: 'template',
    tpl: tpl.id,
    days: tpl.days.map((d) => ({
      ...structuredClone(d),
      ...(d.items ? { items: d.items.map((it) => ({ ...it, kg: startKg(EX[it.ex], level) })) } : {}),
    })),
  }
}

export const emptyDay = () => ({ kind: 'rest', name: 'Volno' })

export const trainingDays = (planOrTpl) => planOrTpl.days.filter((d) => d.kind !== 'rest').length

// Seřadí hotové plány podle toho, jak sedí k profilu
export function rankTemplates({ env, level, goal } = {}) {
  const score = (t) => (t.env === env ? 4 : 0) + (t.levels.includes(level) ? 2 : 0) + (t.goals.includes(goal) ? 1 : 0)
  return TEMPLATES.map((t, i) => ({ t, s: score(t), i })).sort((a, b) => b.s - a.s || a.i - b.i).map((x) => x.t)
}

// Náhrada za AI: vybere nejbližší šablonu a rozloží ji do zvolených dnů
export function buildPlanOffline({ goal, level, env, days, minutes }) {
  const chosen = [...days].sort((a, b) => a - b)
  const wanted = chosen.length
  const pool = TEMPLATES.filter((t) => t.env === env)
  const best = pool
    .map((t) => ({
      t,
      s: (t.levels.includes(level) ? 3 : 0) + (t.goals.includes(goal) ? 2 : 0) - Math.abs(trainingDays(t) - wanted) * 1.5,
    }))
    .sort((a, b) => b.s - a.s)[0].t
  const base = planFromTemplate(best, level)
  const sessions = base.days.filter((d) => d.kind !== 'rest')
  const maxItems = Math.max(3, Math.round(minutes / 9))
  const out = Array.from({ length: 7 }, emptyDay)
  chosen.forEach((d, i) => {
    const src = structuredClone(sessions[i % sessions.length])
    if (src.items) src.items = src.items.slice(0, maxItems)
    if (src.cardio) src.cardio.min = Math.min(src.cardio.min, minutes)
    out[d] = src
  })
  return { ...base, id: newId(), name: best.name, days: out }
}

// Odhad délky tréninku z plánu, v minutách
export function dayMinutes(day, restDefault = 90) {
  if (day.kind === 'cardio') return day.cardio?.min || 0
  if (day.kind !== 'strength') return 0
  const sec = (day.items || []).reduce((t, it, i, all) => {
    const inSuperset = it.ss && all[i + 1]?.ss === it.ss
    return t + it.sets * (45 + (inSuperset ? 10 : it.rest ?? restDefault))
  }, 300)
  return Math.round(sec / 60 / 5) * 5
}
