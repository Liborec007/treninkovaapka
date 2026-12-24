export const CARDIO = {
  run: { name: 'Běh venku', icon: 'run', km: true, pace: true, elev: true },
  treadmill: { name: 'Běh na pásu', icon: 'run', km: true, pace: true },
  walk: { name: 'Chůze', icon: 'walk', km: true, elev: true },
  bike: { name: 'Kolo', icon: 'bike', km: true, elev: true },
  swim: { name: 'Plavání', icon: 'swim', km: true },
  hiit: { name: 'HIIT', icon: 'bolt' },
  stretch: { name: 'Strečink a mobilita', icon: 'stretch' },
  other: { name: 'Jiný pohyb', icon: 'bolt', km: true, elev: true },
}

// Nabídka na volný den
export const RECOVERY = [
  { type: 'walk', name: 'Lehká chůze', min: 40, text: '30 až 60 minut, klidně do kopce' },
  { type: 'stretch', name: 'Strečink', min: 15, text: '15 až 20 minut na celé tělo' },
  { type: 'run', name: 'Volný běh', min: 25, text: '20 až 30 minut v tempu, kdy si můžeš povídat' },
  { type: 'bike', name: 'Lehké kolo', min: 40, text: 'Bez kopců a bez honění' },
]
