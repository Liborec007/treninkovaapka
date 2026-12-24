import test from 'node:test'
import assert from 'node:assert/strict'
import { coachTips, personalRecords, weekStreak, weekSummary, weeklyGoals } from '../lib/engine.js'
import { exerciseMap } from '../lib/exercises.js'
import { emptyDay } from '../lib/templates.js'

const map = exerciseMap([])
const run = { id: 'g1', kind: 'cardio', name: 'Běh', date: '2026-12-20', start: 1, dur: 1800, cardio: { type: 'run', min: 30, km: 5 }, updatedAt: 1 }

test('prázdný vlastní plán nesmí zaseknout domovskou obrazovku', () => {
  const plan = { id: 'p', name: 'Můj plán', source: 'custom', days: Array.from({ length: 7 }, emptyDay) }
  const state = { plan, sessions: [run], settings: { goals: {}, rest: 90 }, profile: {}, custom: [] }
  const goals = weeklyGoals(state, map, '2026-12-24')
  assert.equal(goals.workouts, 3)
  assert.equal(goals.minutes, 180)
  assert.equal(weekStreak([run], 0, '2026-12-24'), 0)
  assert.equal(weekStreak([run], goals.workouts, '2026-12-24'), 0)
  assert.ok(Array.isArray(coachTips(state, map, '2026-12-24')))
  assert.equal(weekSummary([run], map, '2026-12-24').count, 0)
  assert.ok(personalRecords([run], map))
})
