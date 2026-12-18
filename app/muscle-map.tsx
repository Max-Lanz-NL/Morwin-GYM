import { muscles, primaryColor, helperColor, targetColor, type Muscle, type Targets } from '../lib/muscles'

// Coordinates describe the right half of each figure, mirrored at the centre line.
type Region = [Muscle, string]
const front: Region[] = [
  ['traps', 'M8 31 L29 40 14 42 5 38Z'],
  ['front', 'M21 41 Q35 34 39 53 L36 62 Q23 58 21 41Z'],
  ['side', 'M29 40 Q42 40 40 59 L36 54Z'],
  ['chest', 'M1 43 Q10 39 21 42 L29 56 Q24 66 6 65 Q1 64 1 57Z'],
  ['biceps', 'M30 56 Q43 60 41 83 Q32 80 30 67Z'],
  ['brachialis', 'M40 60 Q46 69 44 82 L41 82Z'],
  ['forearms', 'M35 81 Q42 86 45 80 Q50 83 55 113 L50 115 Q38 100 35 81Z'],
  ['oblique', 'M14 68 L26 61 Q20 84 23 99 L12 107Z'],
  ...[66, 76, 86].map((y): Region => ['abs', `M1 ${y} h11 l-1 9 H1Z`]),
  ['abs', 'M1 96 H11 L9 108 1 114Z'],
  ['flexor', 'M10 109 L23 99 26 118 18 123Z'],
  ['inner', 'M2 118 L16 126 7 162 Q2 149 2 118Z'],
  ['quads', 'M19 122 L26 111 Q34 146 23 175 L15 171 Q24 148 19 122Z'],
  ['quads', 'M9 120 Q25 123 15 168 Q6 150 9 120Z'],
  ['quads', 'M10 152 Q17 165 12 177 Q4 173 10 152Z'],
  ['calves', 'M9 189 Q4 205 14 228 L15 207Z'],
]
const rear: Region[] = [
  ['traps', 'M1 27 L8 30 Q14 37 29 40 L12 45 1 69Z'],
  ['rear', 'M16 45 Q37 31 39 54 L31 58Z'],
  ['side', 'M31 40 Q41 42 40 61 L36 52Z'],
  ['rhomboid', 'M4 63 L14 45 24 54 11 67Z'],
  ['back', 'M4 68 L29 55 Q25 88 4 97Z'],
  ['spine', 'M1 68 L5 66 7 96 1 106Z'],
  ['oblique', 'M8 96 L21 82 22 98 9 102Z'],
  ['triceps', 'M30 59 L40 55 Q43 63 43 78 L39 83 Q29 74 30 59Z'],
  ['forearms', 'M36 83 L44 81 Q51 88 55 113 L50 115 Q41 101 36 83Z'],
  ['medius', 'M8 104 L22 98 27 119 Q22 110 8 104Z'],
  ['glute', 'M1 113 Q8 101 22 111 Q31 120 25 133 Q11 139 1 130Z'],
  ['inner', 'M3 132 L11 136 8 160Z'],
  ['ham', 'M8 136 Q14 138 18 136 Q19 156 9 178Z'],
  ['ham', 'M19 136 L27 134 Q30 151 22 178 L14 166Z'],
  ['calves', 'M10 187 Q2 213 14 220 Q19 212 15 187Z'],
  ['calves', 'M17 187 L22 187 Q32 214 18 224Z'],
]
const silhouette =
  'M0 21 L8 21 9 32 28 39 Q40 39 40 56 L45 79 Q49 84 51 92 L56 113 Q65 121 63 135 L58 136 51 124 49 116 Q39 101 34 84 L28 66 Q19 90 23 100 Q33 129 27 156 L23 182 Q30 202 21 232 L21 246 27 256 Q28 261 23 262 L12 262 Q9 258 13 245 L12 226 Q4 207 8 183 L3 152 0 128'
function Figure({ back = false, set }: { back?: boolean; set: Targets }) {
  return (
    <figure>
      <svg viewBox="-69 0 138 266" role="img" aria-label={back ? 'Spieren achterzijde' : 'Spieren voorzijde'}>
        <path fill="#a5afc0" d="M0 2 Q14 2 11 18 Q9 30 0 31 Q-9 30 -11 18 Q-14 2 0 2Z" />
        {[-1, 1].map((side) => (
          <g key={side} transform={`scale(${side} 1)`}>
            <path d={silhouette} fill="#b3bdcc" />
            {(back ? rear : front).map(([key, path], i) => (
              <path
                key={i}
                d={path}
                fill={targetColor(set, key) || '#8794a9'}
                stroke="var(--map-line)"
                strokeWidth="0.9"
                strokeLinejoin="round"
              >
                <title>{muscles[key]}</title>
              </path>
            ))}
          </g>
        ))}
      </svg>
      <figcaption>{back ? 'Achterkant' : 'Voorkant'}</figcaption>
    </figure>
  )
}
export function MuscleMap({ set }: { set: Targets }) {
  return (
    <div className="muscleMap">
      <Figure set={set} />
      <Figure set={set} back />
    </div>
  )
}
export function MuscleLegend({ set }: { set: Targets }) {
  if (!set.main.length) return null
  return (
    <dl className="muscleLegend">
      {(['main', 'assist'] as const).map(
        (role) =>
          set[role].length > 0 && (
            <div key={role}>
              <dt>
                <i style={{ background: role === 'main' ? primaryColor : helperColor }} />
                {role === 'main' ? 'Hoofdspieren' : 'Helpen mee'}
              </dt>
              <dd>{set[role].map((m) => muscles[m]).join(' · ')}</dd>
            </div>
          ),
      )}
    </dl>
  )
}
