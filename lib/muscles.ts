import type { Exercise } from './catalog.ts'

export const muscles = {
  chest: 'Borstspieren',
  front: 'Voorste schouderkop',
  side: 'Middelste schouderkop',
  rear: 'Achterste schouderkop',
  back: 'Brede rugspier',
  traps: 'Monnikskapspier',
  rhomboid: 'Ruitvormige spieren',
  spine: 'Rugstrekkers',
  biceps: 'Biceps',
  triceps: 'Triceps',
  forearms: 'Onderarmen',
  brachialis: 'Bovenarmspier',
  abs: 'Rechte buikspier',
  oblique: 'Schuine buikspieren',
  flexor: 'Heupbuigers',
  quads: 'Quadriceps',
  ham: 'Hamstrings',
  inner: 'Binnenkant bovenbenen',
  calves: 'Kuitspieren',
  glute: 'Grote bilspier',
  medius: 'Middelste bilspier',
}
export type Muscle = keyof typeof muscles
export type Targets = { main: Muscle[]; assist: Muscle[] }
const focus = (main: Muscle[], assist: Muscle[] = []): Targets => ({ main, assist })

const patterns: Record<string, Targets> = {
  press: focus(['chest'], ['triceps', 'front']),
  incline: focus(['chest'], ['front', 'triceps']),
  floor: focus(['chest'], ['triceps', 'front']),
  push: focus(['chest'], ['triceps', 'front', 'abs']),
  fly: focus(['chest'], ['front']),
  row: focus(['back', 'rhomboid'], ['biceps', 'rear', 'traps']),
  bent: focus(['back', 'rhomboid'], ['biceps', 'rear', 'spine']),
  pull: focus(['back'], ['biceps', 'rhomboid']),
  chin: focus(['back'], ['biceps', 'forearms', 'rhomboid']),
  pullover: focus(['back'], ['triceps', 'rear']),
  squat: focus(['quads', 'glute'], ['inner', 'spine']),
  legpress: focus(['quads'], ['glute', 'inner']),
  lunge: focus(['quads', 'glute'], ['ham', 'medius']),
  quad: focus(['quads']),
  ham: focus(['ham']),
  hinge: focus(['ham', 'glute'], ['spine']),
  glute: focus(['glute'], ['ham', 'quads']),
  bridge: focus(['glute'], ['ham', 'abs']),
  abduct: focus(['medius'], ['glute']),
  calf: focus(['calves']),
  ohp: focus(['front', 'side'], ['triceps', 'traps']),
  side: focus(['side'], ['traps']),
  front: focus(['front'], ['chest']),
  rear: focus(['rear'], ['rhomboid', 'traps']),
  curl: focus(['biceps'], ['brachialis', 'forearms']),
  extend: focus(['triceps']),
  kickback: focus(['triceps'], ['rear']),
  lyingExtension: focus(['triceps']),
  abs: focus(['abs'], ['oblique']),
  cableabs: focus(['abs'], ['oblique']),
  stability: focus(['abs', 'oblique'], ['flexor']),
  plank: focus(['oblique', 'abs'], ['front', 'triceps']),
  quadruped: focus(['glute'], ['ham', 'abs']),
  standing: focus(['glute'], ['ham']),
  supine: focus(['abs', 'flexor'], ['oblique']),
  prone: focus(['traps', 'rhomboid'], ['rear']),
  march: focus(['flexor', 'abs'], ['medius', 'oblique']),
  shrug: focus(['traps'], ['forearms']),
}

const narrow = focus(['triceps'], ['chest', 'front'])
const hammer = focus(['brachialis', 'forearms'], ['biceps'])
const variations: Record<string, Targets> = {
  'smalle-push-up': narrow,
  'close-grip-bench-press': narrow,
  'hammer-curl': hammer,
  'alternating-hammer-curl': hammer,
  'chin-up': focus(['back', 'biceps'], ['forearms', 'rhomboid']),
  'wide-cable-row': focus(['rhomboid', 'traps'], ['rear', 'biceps', 'back']),
  'glute-bridge-march': focus(['glute', 'medius'], ['oblique', 'ham']),
  'single-leg-glute-bridge': focus(['glute'], ['medius', 'ham', 'abs']),
  'fire-hydrant': patterns.abduct,
  'staande-heupabductie': patterns.abduct,
  'arm-reach': focus(['abs', 'oblique'], ['front', 'spine']),
  'bird-dog': focus(['spine', 'abs'], ['oblique', 'glute', 'front']),
  'mountain-climber': focus(['abs', 'flexor'], ['oblique', 'front']),
  'suitcase-march': focus(['oblique', 'flexor'], ['abs', 'medius', 'forearms']),
  'prone-t-raise': focus(['rear', 'rhomboid'], ['traps']),
  'reverse-snow-angel': focus(['traps', 'back'], ['rear', 'rhomboid']),
  'sumo-squat': focus(['quads', 'glute', 'inner'], ['spine']),
  'kettlebell-sumo-squat': focus(['quads', 'glute', 'inner'], ['spine']),
}
export const targets = (x: Exercise): Targets => variations[x.id] ?? patterns[x.family] ?? focus([])
export const primaryColor = '#ef3845',
  helperColor = '#f9ad33'
export const targetColor = (set: Targets, part: Muscle) =>
  set.main.includes(part) ? primaryColor : set.assist.includes(part) ? helperColor : undefined
const aliases: Partial<Record<Muscle, string>> = {
  abs: 'buik buikspieren core',
  oblique: 'buik buikspieren core',
  back: 'lats bovenrug',
  traps: 'traps nek bovenrug',
  spine: 'onderrug',
  quads: 'quads voorzijde bovenbenen',
  ham: 'achterzijde bovenbenen',
  glute: 'billen glutes',
  medius: 'billen glutes',
  inner: 'adductoren',
  chest: 'pecs borst',
  front: 'schouders delts',
  side: 'schouders delts',
  rear: 'schouders delts',
  calves: 'kuiten',
}
export function searchTerms(x: Exercise) {
  const set = targets(x)
  return [
    x.name,
    x.group,
    x.gear,
    ...x.secondary,
    ...[...set.main, ...set.assist].map((k) => muscles[k] + ' ' + (aliases[k] || '')),
  ]
    .join(' ')
    .toLowerCase()
    .replaceAll('-', ' ')
}
