import test from 'node:test'
import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { exportWorkbook, parseDate, parseImport, templateWorkbook } from '../lib/exchange.js'
import { D, readXlsx, writeXlsx } from '../lib/xlsx.js'
import { EX } from '../lib/exercises.js'
import { defaults } from '../lib/store.js'

const state = {
  ...defaults(),
  sessions: [
    { id: 'a', kind: 'strength', name: 'Push & "Pull" <1>', env: 'g', date: '2026-12-20', start: 1, dur: 3000, note: 'Únava', items: [{ ex: 'bench', sets: [{ kg: 60, n: 8 }, { kg: 62.5, n: 6 }] }, { ex: 'plank', sets: [{ kg: 0, n: 45 }] }] },
    { id: 'b', kind: 'cardio', name: 'Běh', date: '2026-12-21', start: 2, dur: 1935, cardio: { type: 'run', min: 32.25, km: 5.2 }, note: '' },
  ],
  weights: [{ id: 'w', date: '2026-12-20', kg: 98.4 }],
}

test('export: listy, čísla, datumy i zvláštní znaky přežijí', () => {
  const bytes = exportWorkbook(state, EX)
  writeFileSync('/tmp/export-test.xlsx', bytes)
  const s = readXlsx(bytes)
  assert.deepEqual(s.map((x) => x.name), ['Tréninky', 'Osobní rekordy', 'Týdenní souhrny', 'Kardio', 'Tělesná váha'])
  assert.equal(s[0].rows[1][1], 'Push & "Pull" <1>')
  assert.equal(s[0].rows[2][5], 62.5)
  assert.equal(s[0].rows[1][6], 480)
  assert.equal(parseDate(s[0].rows[1][0]), '2026-12-20')
  assert.equal(s[3].rows[1][4], '6:12 /km')
  assert.equal(s[2].rows[1][0], '51/2026')
})

test('datum v různých zápisech', () => {
  assert.equal(parseDate('15.02.2026'), '2026-02-15')
  assert.equal(parseDate('15. 2. 2026'), '2026-02-15')
  assert.equal(parseDate('2026-02-15'), '2026-02-15')
  assert.equal(parseDate('31. 2. 2026'), null)
  assert.equal(parseDate('včera'), null)
})

test('vlastní export jde naimportovat zpátky do prázdné appky', () => {
  const r = parseImport(exportWorkbook(state, EX), defaults(), EX, '2026-12-24')
  assert.equal(r.errors.length, 0)
  assert.equal(r.added, 3)
  assert.equal(r.sessions.length, 1)
  assert.equal(r.sessions[0].items[0].ex, 'bench')
  assert.equal(r.custom.length, 0)
})

test('druhý import stejného souboru nic nezdvojí', () => {
  const r = parseImport(exportWorkbook(state, EX), state, EX, '2026-12-24')
  assert.equal(r.added, 0)
  assert.equal(r.duplicates, 3)
})

test('šablona: vzorové řádky se nenahrají', () => {
  const bytes = templateWorkbook(EX)
  writeFileSync('/tmp/sablona-test.xlsx', bytes)
  const r = parseImport(bytes, defaults(), EX, '2026-12-24')
  assert.equal(r.added, 0)
  assert.equal(r.errors.length, 0)
})

test('chybné řádky se vypíšou, správné projdou, neznámý cvik se založí', () => {
  const bytes = writeXlsx([{ name: 'List1', rows: [
    ['Datum', 'Cvik', 'Série', 'Repy', 'Váha (kg)'],
    [D('2026-12-01'), 'Tlak jednoruč z kleku', 1, 8, 16],
    ['nesmysl', 'Bench press', 1, 8, 60],
    [D('2027-12-01'), 'Bench press', 1, 8, 60],
    [D('2026-12-01'), 'bench PRESS', 1, 0, 60],
    [D('2026-12-01'), 'Squat', 1, 8, 900],
    ['1. 12. 2026', 'Back squat', 1, '8', '62,5'],
  ] }])
  const r = parseImport(bytes, defaults(), EX, '2026-12-24')
  assert.equal(r.added, 2)
  assert.equal(r.errors.length, 4)
  assert.equal(r.custom[0].n, 'Tlak jednoruč z kleku')
  assert.ok(r.sessions[0].items.some((i) => i.ex === 'squat' && i.sets[0].kg === 62.5))
})

test('cizí soubor skončí srozumitelnou chybou', () => {
  assert.throws(() => parseImport(writeXlsx([{ name: 'X', rows: [['A', 'B'], [1, 2]] }]), defaults(), EX), /chybí sloupce/)
})
