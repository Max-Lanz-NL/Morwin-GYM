import { targets, targetColor, type Muscle } from './muscles.ts'
import { Vector3 } from 'three'
import { catalog, type Exercise } from './catalog.ts'

// Centimetres. X points forward, Y up, Z to the athlete's right.
type V = Vector3
const v = (x = 0, y = 0, z = 0) => new Vector3(x, y, z)
const move = (a: V, x = 0, y = 0, z = 0) => v(a.x + x, a.y + y, a.z + z)
const plus = (a: V, b: V) => a.clone().add(b)
const mid = (a: V, b: V, k = 0.5) => a.clone().lerp(b, k)
const rad = Math.PI / 180
const up = (degrees: number, len: number) => v(Math.sin(degrees * rad) * len, Math.cos(degrees * rad) * len)
const offset = (a: V, d: number, len: number) => plus(a, up(d, len))
const along = (a: V, direction: V, len: number) => plus(a, direction.clone().normalize().multiplyScalar(len))
export const demoFor = (item: Exercise) =>
  catalog.find((x) => x.id === item.id) ?? catalog.find((x) => x.id === item.demoId)
export type Part = { a: V; b: V; r: number; w: number; color: string; shape: 'round' | 'block' | 'tube' }
export type Frame = { parts: Part[]; yaw: number; pitch: number; cue: string; points: V[] }

// Solve elbow / knee position with a bend direction and constant bone lengths.
function chain(root: V, goal: V, pole: V, len: number) {
  const axis = goal.clone().sub(root)
  const d = Math.min(2 * len - 0.08, axis.length())
  axis.normalize()
  const end = along(root, axis, d)
  const side = pole.clone().addScaledVector(axis, -pole.dot(axis))
  if (side.lengthSq() < 0.001) side.set(0, 0, 1)
  return [along(mid(root, end), side, Math.sqrt(Math.max(0, len * len - (d * d) / 4))), end]
}

export function pose(x: Exercise, t: number, otherSide = false, highlight = true): Frame {
  const parts: Part[] = [],
    points: V[] = []
  const id = x.id,
    f = x.family,
    machine = x.gear === 'Machine',
    cable = x.gear === 'Kabel',
    kb = x.gear === 'Kettlebell',
    barbell = x.gear === 'Halterstang',
    db = x.gear.startsWith('Dumbbell'),
    reverse = id.endsWith('reverse-lunge'),
    sumo = id.includes('sumo'),
    floorPress = f === 'floor' || f === 'lyingExtension' || id === 'dumbbell-floor-fly',
    onBack = floorPress || f === 'supine',
    bent = f === 'bent' || f === 'kickback' || id === 'bent-over-reverse-fly',
    push = f === 'push' || f === 'plank',
    kneeling = id === 'knie-push-up',
    allFours = f === 'quadruped' || id === 'bird-dog',
    crunch = id === 'crunch' || id === 'dumbbell-crunch',
    standingPress = f === 'ohp' && !machine && id !== 'dumbbell-shoulder-press'
  const set = targets(x)
  const tint = (key: Muscle, base: string) => (highlight && targetColor(set, key)) || base
  const skin = '#d59878',
    hair = '#272329',
    jersey = highlight ? '#47536b' : '#df3139',
    shoe = '#f9fafb',
    ink = '#222938',
    short = '#354058',
    metal = '#8b97a5',
    trim = '#8b9bb1',
    pad = '#414b5c'
  const seg = (a: V, b: V, r: number, color: string, w = r, shape: Part['shape'] = 'round') => {
    parts.push({ a, b, r, w, color, shape })
  }
  const block = (a: V, b: V, r: number, color = pad, w = r) => seg(a, b, r, color, w, 'block')
  const tube = (a: V, b: V, r: number, color = metal) => seg(a, b, r, color, r, 'tube')
  const ball = (p: V, r: number, color: string) => seg(p, move(p, 0, 0.01), r, color)
  const axle = (p: V, width: number, r = 1.6, color = metal) =>
    tube(move(p, 0, 0, -width), move(p, 0, 0, width), r, color)
  const cableTo = (p: V, anchor: V) => {
    tube(p, anchor, 0.65, ink)
    ball(anchor, 3.8, metal)
    ball(p, 2, ink)
  }
  const bar = (p: V, plate = 15, width = 65) => {
    axle(p, width + 7)
    for (const z of [-1, 1]) {
      const at = move(p, 0, 0, width * z)
      axle(at, 3.7, plate, ink)
      axle(at, 1, plate + 0.25, trim)
      axle(at, 4.1, plate * 0.58, pad)
      axle(at, 5, 3.4, metal)
    }
  }
  const dumbbell = (p: V, neutral = false) => {
    const d = id === 'goblet-squat' ? v(0, 1) : neutral ? v(1) : v(0, 0, 1)
    tube(along(p, d, -13), along(p, d, 13), 1.6)
    for (const k of [-1, 1]) {
      const end = along(p, d, k * 10)
      tube(along(end, d, -3.6), along(end, d, 3.6), 7.3, ink)
      tube(along(end, d, -0.85), along(end, d, 0.85), 7.5, trim)
      tube(along(end, d, -4), along(end, d, 4), 2.7, pad)
    }
  }
  // Rounded bell, arched steel handle and ring. A racked bell rests against the forearm.
  const bell = (p: V, rack = 0, resting = false) => {
    const down = rack ? v(-0.18, -0.65, rack * 0.78).normalize() : v(0, -1)
    const center = along(p, down, resting ? 10 : 15)
    const axis = rack ? v(1, 0, 0) : v(0, 0, 1)
    tube(along(p, axis, -7), along(p, axis, 7), 1.75, metal)
    for (const k of [-1, 1]) {
      const corner = along(p, axis, k * 7),
        joint = along(along(corner, down, 4), axis, k * 1.6)
      ball(corner, 1.8, metal)
      tube(corner, joint, 1.8)
      tube(joint, along(center, axis, 6 * k), 1.9)
    }
    ball(center, 9.5, ink)
    tube(along(center, down, -7), along(center, down, -5.7), 7.3, trim)
    tube(along(center, down, 7), along(center, down, 9), 6, ink)
  }
  const seat = (start: number, end: number, height: number) => {
    block(v(start, height - 4), v(end, height - 4), 4, pad, 16)
    for (const m of [start + 6, end - 6]) {
      block(v(m, 2), v(m, height - 8), 2.4, metal)
      axle(v(m, 2), 23, 2, ink)
    }
  }
  const strut = (a: V, b: V) => {
    tube(a, b, 2.4)
    axle(a, 14, 2, ink)
  }
  let h = v(0, 95),
    tilt = 0,
    neck = 0,
    yaw = 27,
    pitch = 10,
    seated = false
  let cue = 'Beweeg rustig en beheerst.'
  const ease = (a: number, b: number) => a + (b - a) * t
  const side = otherSide ? -1 : 1
  let bench = 0
  function sit(angle = 0, level = 53) {
    h = v(0, level)
    tilt = angle
    seated = true
    seat(-13, 31, level - 9)
  }
  function support(p: V, angle: number, len = 72) {
    const a = offset(p, angle + 90, -14)
    block(a, offset(a, angle, len), 4, pad, 16)
  }
  if (onBack) {
    h = v(0, 11)
    tilt = -90
    yaw = 22
    pitch = f === 'fly' ? 45 : 22
    cue =
      f === 'lyingExtension'
        ? 'Houd je bovenarmen stil boven je schouders.'
        : f === 'fly'
          ? 'Sluit je armen in een boog boven je borst.'
          : f === 'supine'
            ? 'Houd je bekken stil tijdens de beweging.'
            : 'Druk omhoog en laat je bovenarmen rustig terugzakken.'
  } else if (bent) {
    tilt = f === 'kickback' ? 70 : 62
    h = v(-15, 85)
    yaw = f === 'rear' ? 48 : 24
    pitch = f === 'rear' ? 34 : 14
    cue =
      f === 'kickback'
        ? 'Strek je onderarmen naar achteren.'
        : f === 'rear'
          ? 'Open je armen tot naast je schouders.'
          : 'Trek vanuit je ellebogen en houd je rug neutraal.'
  } else if (f === 'prone') {
    h = v(0, 13)
    tilt = 90
    yaw = 18
    pitch = 48
    cue = 'Houd je borst laag en kijk naar beneden.'
  } else if (f === 'march' || f === 'standing') {
    yaw = id === 'staande-heupabductie' ? 67 : 34
    cue = f === 'march' ? 'Til om de beurt één knie op.' : 'Houd je heupen op dezelfde hoogte.'
  } else if (f === 'shrug') {
    yaw = -48
    cue = 'Til je schouders op zonder ze te rollen.'
  } else if (f === 'press' || f === 'incline' || (f === 'fly' && db)) {
    bench = f === 'incline' || id.startsWith('incline-') ? 32 : 0
    if (machine) {
      sit(-10)
      support(h, tilt)
      yaw = 48
      cue = 'Duw de handgrepen van je borst af.'
    } else {
      tilt = -90 + bench
      h = v(0, 52)
      seat(-12, 29, 42)
      support(h, tilt, 86)
      strut(v(-59, 2), move(offset(h, tilt, 67), 0, -13))
      yaw = 24
      pitch = 23
      cue = f === 'fly' ? 'Open je armen in een boog.' : 'Laat het gewicht naar je borst zakken.'
      if (f === 'fly') {
        pitch = 42
        yaw = 35
      }
    }
  } else if (push) {
    const high = id === 'incline-push-up'
    const anchor = v(kneeling ? -53 : -97, kneeling ? 7 : 10)
    const height = f === 'plank' ? 66 : ease(high ? 105 : id === 'brede-push-up' ? 64 : 67, high ? 67 : 25)
    const angle = Math.acos((height - anchor.y) / (kneeling ? 98 : 142)) / rad
    h = offset(anchor, angle, kneeling ? 44 : 88)
    tilt = angle
    if (id === 'mountain-climber') {
      // Keep the planted leg long, with clearance for the travelling knee.
      const rise = 10 * Math.sin(t * Math.PI) + 5 * t
      h = offset(anchor, Math.acos((h.y + rise - anchor.y) / 87.5) / rad, 87.5)
      tilt = Math.acos((height - h.y) / 54) / rad
    }
    if (high) seat(-4, 54, 40)
    yaw = f === 'plank' ? 32 : 17
    pitch = f === 'plank' ? 25 : 14
    cue = f === 'plank' ? 'Houd je schouders boven je handen.' : 'Houd je lichaam in één lijn.'
  } else if (f === 'fly' || id === 'reverse-pec-deck') {
    if (machine) {
      sit()
      if (f !== 'rear') support(h, 0)
      if (f === 'rear') block(v(17, 66), v(17, 107), 4, pad, 11)
    } else tilt = 9
    yaw = f === 'rear' ? -48 : 50
    pitch = 25
    cue = f === 'fly' ? 'Breng je handen voor je borst bij elkaar.' : 'Open je armen tot naast je schouders.'
  } else if (f === 'row') {
    if (id === 'dumbbell-row') {
      h = v(0, 86)
      tilt = 71
      seat(-12, 87, 41)
      yaw = 18
      cue = 'Trek je elleboog langs je romp naar achteren.'
    } else if (machine) {
      sit(8)
      block(v(20, 65), v(25, 107), 4, pad, 11)
      cue = 'Houd je borst tegen de steun.'
    } else {
      sit(0, 43)
      cue = 'Trek de handgreep naar je buik.'
    }
  } else if (f === 'pull') {
    sit(-8)
    yaw = -42
    cue = 'Trek je ellebogen omlaag.'
  } else if (f === 'chin') {
    h = v(0, 91 + t * 48)
    yaw = -40
    cue = 'Trek jezelf op zonder te slingeren.'
  } else if (f === 'pullover') {
    if (machine) {
      sit(-10)
      support(h, tilt)
    } else tilt = 24
    yaw = -23
    cue = 'Breng je bovenarmen langs je romp.'
  } else if (f === 'squat') {
    const knee = offset(v(0, 8), ease(1, 29), 43.5)
    h = offset(knee, ease(177, 89), -43.5)
    tilt = ease(2, id === 'back-squat' ? 34 : 22)
    yaw = sumo ? 52 : 25
    cue = 'Zak rustig en houd beide voeten stevig op de vloer.'
  } else if (id === 'leg-press') {
    sit(-42, 45)
    support(h, tilt)
    yaw = 17
    cue = 'Duw de plaat weg met je hele voet.'
  } else if (id === 'hack-squat') {
    tilt = -31
    h = v(-23 + 16 * t, 83 - 27 * t)
    support(v(-2, 48), tilt, 113)
    yaw = 24
    cue = 'Laat je rug langs de steun bewegen.'
  } else if (f === 'lunge') {
    const shift = reverse ? Math.min(1, t * 3) : 1
    h = v(-27 * shift, Math.min(94 - 39 * t, 7 + Math.sqrt(87 * 87 - (27 * shift) ** 2)))
    tilt = 8
    yaw = 19
    cue = reverse ? 'Stap achteruit en zak beheerst.' : 'Zak recht tussen je voeten omlaag.'
  } else if (f === 'quad' || id === 'seated-leg-curl' || f === 'abduct' || id === 'seated-calf-raise') {
    sit(-7, 54)
    support(h, tilt)
    yaw = f === 'abduct' ? 71 : 24
    pitch = f === 'abduct' ? 24 : 10
    cue =
      f === 'quad'
        ? 'Strek je knieën rustig.'
        : f === 'ham'
          ? 'Buig je knieën en trek je hielen terug.'
          : f === 'abduct'
            ? 'Duw je knieën rustig uit elkaar.'
            : 'Hef je hielen met de voorvoeten op de steun.'
  } else if (id === 'lying-leg-curl') {
    h = v(0, 61)
    tilt = 90
    seat(-40, 84, 49)
    yaw = 23
    cue = 'Buig je knieën zonder je heupen op te tillen.'
  } else if (f === 'hinge') {
    h = v(-23 * t, 95 - 7 * t)
    tilt = ease(0, 65)
    yaw = 18
    cue = 'Breng je heupen naar achteren.'
  } else if (f === 'glute' || f === 'bridge') {
    const floor = f === 'bridge',
      top = v(-54, floor ? 11 : 53)
    tilt = id === 'glute-bridge-march' ? -120 : floor ? ease(-91, -120) : ease(-53, -90)
    h = offset(top, tilt, -54)
    neck = -90 - tilt
    if (!floor) seat(-81, -44, 42)
    yaw = 21
    pitch = 14
    cue = 'Til je heupen tot je romp en bovenbenen één lijn vormen.'
  } else if (f === 'calf') {
    h = v(4 * t, 95 + t * 9)
    yaw = 32
    cue = 'Kom op je voorvoeten en laat je hielen rustig zakken.'
  } else if (standingPress) {
    yaw = 42
    neck = barbell ? -8 * (1 - t) : 0
  } else if (f === 'ohp' || id === 'preacher-curl' || id === 'triceps-extension') {
    sit(-5)
    support(h, tilt)
    yaw = f === 'ohp' ? 54 : 24
  } else if (id === 'reverse-fly') {
    tilt = 61
    h = v(0, 80)
    block(v(4, 66), v(66, 100), 4, pad, 14)
    strut(v(50, 2), v(50, 90))
    yaw = 48
    pitch = 28
    cue = 'Breng de gewichten zijwaarts omhoog.'
  } else if (f === 'front') {
    yaw = 24
    cue = 'Til je armen voorwaarts tot schouderhoogte.'
  } else if (f === 'side') {
    yaw = 56
    cue = 'Til je armen zijwaarts tot schouderhoogte.'
  } else if (f === 'abs' || id === 'dead-bug') {
    h = v(0, 11 + (id === 'reverse-crunch' ? t * 8 : 0))
    tilt = -90 + (crunch ? 27 * t : 0) + (id === 'reverse-crunch' ? -9 * t : 0)
    neck = crunch ? t * 10 : 0
    yaw = 17
    pitch = 16
    cue = crunch
      ? 'Rol je schouders rustig van de vloer.'
      : id === 'reverse-crunch'
        ? 'Rol je bekken van de vloer.'
        : 'Strek een arm en het tegenoverliggende been.'
  } else if (allFours) {
    h = v(0, 53)
    tilt = 75
    yaw = 22
    pitch = 16
    cue =
      f === 'quadruped'
        ? 'Houd je heupen recht boven je knieën.'
        : 'Reik tegelijk met je arm en het andere been.'
    if (id === 'fire-hydrant') {
      yaw = -67
      pitch = 22
    }
  } else if (f === 'cableabs') {
    if (machine) sit(0, 55)
    else h = v(0, 49)
    tilt = ease(machine ? -5 : 12, machine ? 38 : 61)
    neck = 9 * t
    cue = 'Breng je ribben naar je bekken.'
  }
  if (f === 'extend' || f === 'lyingExtension') yaw = -25
  if (f === 'row' && id !== 'dumbbell-row') yaw = -33
  if (f === 'abduct') yaw = -60
  if (id === 'seated-leg-curl') yaw = 5
  const s = offset(h, tilt, 54),
    forward = up(tilt + 90, 1),
    head = offset(s, tilt + neck, 18)
  const chest = mid(h, s, 0.82)
  const shoulder = (z: number) => move(s, 0, f === 'shrug' ? t * 8 : 0, 19 * z)
  const hip = (z: number) => move(h, 0, 0, 10 * z)
  const curved = f === 'abs' || f === 'cableabs' ? t * 4 : 0
  const waist = along(mid(h, s, 0.36), forward, -curved)
  // Fitted shirt, collar, head and shorts
  seg(move(h, 0, 0, -9), move(h, 0, 0, 9), 10, short)
  seg(mid(h, s, 0.13), waist, 10, jersey, 15)
  seg(waist, chest, 11.7, jersey, 17)
  seg(mid(h, s, 0.66), mid(h, s, 0.91), 12, jersey, 20)
  seg(mid(h, s, 0.9), head, 6.1, skin)
  seg(mid(h, s, 0.91), offset(s, tilt, 1), 8.2, jersey, 15)
  seg(
    move(along(chest, forward, 11.7), 0, 0, 5),
    move(along(offset(chest, tilt, 4), forward, 11.7), 0, 0, 7),
    1.1,
    shoe,
  )
  const facing = tilt + neck + 90
  seg(offset(head, tilt + neck, -3.2), offset(head, tilt + neck, 2), 8.5, skin, 8)
  seg(offset(head, facing, -1.7), offset(head, tilt + neck, 4), 8.5, hair, 8.35)
  ball(offset(head, facing, 8.2), 1.5, skin)
  for (const z of [-1, 1]) {
    ball(move(head, 0, 0, 7.7 * z), 1.9, skin)
    ball(move(offset(offset(head, facing, 7.9), tilt + neck, 1.3), 0, 0, z * 3.1), 0.6, hair)
  }
  for (const z of [-1, 1]) {
    const root = hip(z)
    // Anchor the coloured areas to the local axes so they follow the body as it tilts.
    const torso = (at: number, depth: number, spread: number) =>
      move(along(mid(h, s, at), forward, depth), 0, 0, z * spread)
    function mark(key: Muscle, a: V, b: V, r: number, w = r) {
      const color = highlight && targetColor(set, key)
      if (color) seg(a, b, r, color, w)
    }
    if (highlight) {
      mark('chest', torso(0.72, 9.4, 8), torso(0.89, 10, 8.5), 3.1, 8.4)
      mark('back', torso(0.36, -7.2, 8), torso(0.75, -8, 14), 4.1, 6)
      mark('rhomboid', torso(0.67, -10.4, 6), torso(0.87, -10.4, 6), 3.7, 5)
      mark('traps', torso(0.69, -11, 2), torso(0.99, -7, 8), 3.5, 4.2)
      mark('traps', torso(1, -5, 7), torso(0.95, -4, 17), 3.3, 3.8)
      mark('spine', torso(0.16, -9, 4), torso(0.65, -10, 4), 2.7, 3)
      mark('oblique', torso(0.18, 5, 12), torso(0.52, 6, 14), 3.8, 4)
      for (const row of [0.22, 0.365, 0.51])
        mark('abs', torso(row, 9 - curved, 4), torso(row + 0.048, 10 - curved, 4), 3.1, 4.1)
      mark('medius', torso(0.11, -2, 14), torso(0.01, -4, 15), 4.6)
      mark('glute', torso(0.035, -5.7, 9), torso(-0.06, -5.7, 10), 6.2, 8.4)
      mark('flexor', torso(0.11, 7, 9), torso(-0.04, 7, 11), 5)
    }
    let ankle = v(0, 8, 13 * z),
      knee: V | undefined
    let footAngle = 0
    if (seated || (!machine && ['press', 'incline'].includes(f)) || (db && f === 'fly'))
      ankle = v(45, 8, 16 * z)
    if (onBack) ankle = v(62, 8, z * 13)
    if (bent) ankle = v(5, 8, z * 16)
    if (f === 'prone') {
      knee = move(root, -43, -5)
      ankle = move(knee, -43, -1)
      footAngle = 92
    }
    if (f === 'march') {
      const k = z === side ? t : 0
      knee = offset(root, 171.5 - 82.5 * k, 44)
      ankle = offset(knee, 188.5 - 1.5 * k, 44)
      footAngle = k * 22
    }
    if (f === 'standing' && z === 1) {
      if (id === 'staande-heupabductie') {
        const a = t * rad * 32
        knee = move(root, 0, -43.5 * Math.cos(a), 43.5 * Math.sin(a))
        ankle = move(knee, 0, -43.5 * Math.cos(a), 43.5 * Math.sin(a))
      } else {
        knee = offset(root, 180 + 18 * t, 43.5)
        ankle = offset(knee, 180 + 22 * t, 43.5)
        footAngle = 22 * t
      }
    }
    if (f === 'supine') {
      const k = z === side ? t : 0
      if (id === 'toe-taps') {
        knee = offset(root, 39 * k, 43.5)
        ankle = offset(knee, 90 + 52 * k, 43.5)
        footAngle = -42 + 42 * k
      } else if (id === 'heel-slides') {
        ankle = v(58 + 28 * k, 8, z * 13)
        footAngle = -65
      } else {
        const a = id === 'knee-tuck' ? ease(66, -12) : ease(0, 66)
        knee = offset(root, a, 43.5)
        ankle = offset(knee, id === 'knee-tuck' ? ease(97, 76) : a + 12, 43.5)
        footAngle = a - 158
      }
    }
    if (push) {
      ankle = v(-97, 10, (f === 'plank' ? 19 : 11) * z)
      footAngle = 36
      if (kneeling) {
        knee = v(-53, 7, 11 * z)
        ankle = offset(knee, 292, 43)
        footAngle = 155
      }
      if (id === 'mountain-climber') {
        const k = z === side ? t : 0
        ankle = move(v(-97, 10, 19 * z), 76 * k, 16 * k, -6 * k * z)
        ;[knee, ankle] = chain(root, ankle, v(1, -1, 0.12 * z), 44)
        footAngle = 36 + 18 * k
      }
    }
    if (f === 'squat') {
      ankle.z = z * (sumo ? 31 : 19)
      knee = offset(ankle, ease(1, 29), 43.5)
      knee.z = (sumo ? 28 : 17) * z
    }
    if (f === 'row' && cable) {
      ankle = v(78, 12, z * 13)
      block(v(81, 2, 13 * z), v(90, 27, 13 * z), 2, metal, 8)
    }
    if (id === 'dumbbell-row') {
      if (z === -1) {
        knee = v(0, 47, -10)
        ankle = v(-40, 47, -10)
        footAngle = 105
      } else ankle = v(-12, 8, 31)
    }
    if (f === 'chin') {
      knee = move(root, 9, -43)
      ankle = move(knee, -21, -38)
      footAngle = 40
    }
    if (f === 'legpress') {
      if (id === 'leg-press') {
        ankle = offset(root, 52, ease(52, 85))
        footAngle = -128
        if (z === 1) {
          const panel = offset(move(ankle, 0, 0, -10), 52, 11.5)
          block(offset(panel, -38, -25), offset(panel, -38, 25), 3, pad, 34)
          const slide = offset(panel, -38, -43)
          tube(offset(panel, -38, -25), slide, 4)
          strut(v(16, 2), v(111, 76))
        }
      } else {
        ankle = v(21, 8, 15 * z)
      }
    }
    if (f === 'lunge' && z === (reverse ? -side : -1)) {
      const shift = reverse ? Math.min(1, 3 * t) : 1
      ankle = v(-77 * shift, 8 + 9 * shift + 8 * Math.sin(Math.PI * shift), 13 * z)
      footAngle = shift * 57
    }
    if (f === 'quad' || f === 'ham') {
      knee = move(root, id === 'lying-leg-curl' ? -43.5 : 43.5, -1)
      const a = f === 'quad' ? ease(182, 96) : id === 'lying-leg-curl' ? ease(-98, -9) : ease(105, 193)
      ankle = offset(knee, a, 43.5)
      footAngle = id === 'lying-leg-curl' ? a + 180 : a - 180
      const roll = offset(mid(knee, ankle, 0.81), a + (f === 'quad' ? -90 : 90), 8)
      axle(roll, 10, 5.5, pad)
      tube(move(knee, 0, 0, z * 10), move(roll, 0, 0, z * 10), 2)
    }
    if (f === 'abduct') {
      const ang = ease(4, 44) * rad
      knee = move(root, 43 * Math.cos(ang), 0, z * 43 * Math.sin(ang))
      ankle = move(knee, 0, -43)
      block(move(knee, -7, -4, z * 10), move(knee, -7, 11, z * 10), 6, pad, 2)
    }
    if (f === 'glute' || f === 'bridge') {
      ankle = v(f === 'bridge' ? 55 : 46, 8, 16 * z)
      if (id === 'single-leg-glute-bridge' && z === 1) {
        knee = offset(root, tilt + 176, 43)
        ankle = offset(knee, tilt + 181, 43)
        footAngle = tilt + 18
      }
      if (id === 'glute-bridge-march' && z === side) {
        ankle = v(ease(55, 35), ease(8, 78), 16 * z)
        footAngle = -60 * t
      }
    }
    if (f === 'calf') {
      const x0 = seated ? 45 : 0
      ankle = v(x0 + 4 * t, 8 + 9 * t, 13 * z)
      footAngle = t * 36
      if (id === 'single-leg-calf-raise' && z === -1) {
        knee = offset(root, 177, 44)
        ankle = offset(knee, 216, 44)
        footAngle = 45
      }
      if (seated) {
        knee = move(ankle, 0, 43)
        block(move(knee, -9, 10), move(knee, 1, 10), 4, pad, 9)
      }
    }
    if (crunch) {
      ankle = v(62, 8, 11 * z)
    }
    if (id === 'reverse-crunch') {
      knee = offset(root, ease(4, -39), 43)
      ankle = offset(knee, ease(93, 52), 43)
    }
    if (id === 'dead-bug') {
      const k = z === side ? t : 0
      knee = offset(root, k * 70, 43)
      ankle = offset(knee, 90 + 9 * k, 43)
    }
    if (allFours || id === 'cable-crunch') {
      const k = (id === 'bird-dog' || id === 'leg-reach') && z === side ? t : 0
      knee = offset(root, 180 + 88 * k, 43)
      ankle = offset(knee, 269, 43)
      footAngle = 107 + 55 * k
      if (id === 'donkey-kick' && z === 1) {
        knee = offset(root, 180 + 86 * t, 43)
        ankle = offset(knee, 269 + 86 * t, 43)
        footAngle = 107 + 86 * t
      } else if (id === 'fire-hydrant' && z === 1) {
        const a = t * rad * 55
        knee = move(root, 0, -43 * Math.cos(a), 43 * Math.sin(a))
        ankle = move(knee, -43, 0)
      }
    }
    if (!knee) {
      // A supine athlete bends the knee toward the ceiling, even as the heel passes hip height.
      const pole =
        id === 'leg-press'
          ? v(-1, 1)
          : f === 'bridge' || f === 'glute' || onBack || crunch
            ? v(0, 1)
            : v(1, 0.08, 0.04 * z)
      ;[knee, ankle] = chain(root, ankle, pole, 44)
    }
    points.push(knee, ankle)
    seg(root, mid(root, knee, 0.49), 9.2, short)
    seg(mid(root, knee, 0.52), mid(root, knee, 0.61), 8.6, ink)
    seg(mid(root, knee, 0.6), knee, 6.5, skin)
    seg(knee, mid(knee, ankle, 0.51), 5.5, skin)
    if (highlight) {
      const thigh = v(root.y - knee.y, knee.x - root.x)
      const shin = v(knee.y - ankle.y, ankle.x - knee.x)
      for (const [key, direction] of [
        ['quads', 1],
        ['ham', -1],
      ] as const) {
        mark(
          key,
          along(mid(root, knee, 0.22), thigh, 5.4 * direction),
          along(mid(root, knee, 0.78), thigh, 4.3 * direction),
          5.3,
          7.1,
        )
      }
      mark('inner', move(mid(root, knee, 0.17), 0, 0, -6 * z), move(mid(root, knee, 0.63), 0, 0, -6 * z), 4.3)
      mark('calves', along(mid(knee, ankle, 0.18), shin, -3), along(mid(knee, ankle, 0.52), shin, -3), 4.5, 5)
    }
    seg(mid(knee, ankle, 0.46), ankle, 4.2, skin)
    seg(mid(knee, ankle, 0.73), ankle, 4.5, shoe)
    const sole = offset(ankle, footAngle + 180, 4)
    seg(offset(sole, footAngle + 90, -2), offset(sole, footAngle + 90, 13), 4.5, ink, 5.3)
    seg(
      offset(ankle, footAngle + 175, 7),
      offset(offset(ankle, footAngle + 180, 7), footAngle + 90, 15),
      1.7,
      shoe,
      5.5,
    )
    const sh = shoulder(z)
    let goal = move(sh, 4, -62, z * 5),
      pole = v(-1, 0, z * 0.2),
      el: V | undefined,
      grip: 'db' | 'hammer' | 'bar' | 'handle' | 'bell' | 'rack' | '' = ''
    const k = id.startsWith('alternating-') && z !== side ? 0 : t
    const goblet = kb && ((f === 'squat' && !sumo) || f === 'lunge' || f === 'calf' || id === 'goblet-march')
    if (goblet) {
      goal = move(s, 21, 0, 7 * z)
      pole = v(0.35, -1, 0.28 * z)
      if (z === 1) bell(move(goal, 0, 0, -goal.z))
    } else if (
      (f === 'squat' && x.body) ||
      id === 'staande-heupabductie' ||
      id === 'staande-heupextensie' ||
      (f === 'hinge' && x.body)
    ) {
      if (f === 'squat' && !sumo) {
        goal = move(sh, 61, -4)
        pole = v(0, -1, z * 0.1)
      } else {
        goal = move(along(chest, forward, 14), 0, 0, z * 4)
        pole = v(0.4, -1, z * 0.6)
      }
    } else if (
      (f === 'lunge' && db) ||
      id === 'dumbbell-squat' ||
      (f === 'calf' && !machine) ||
      f === 'march' ||
      f === 'shrug'
    ) {
      goal = move(sh, barbell ? 15 : 4, -61, z * 7)
      if (barbell) grip = 'bar'
      if (db) grip = 'hammer'
      if (kb && z === 1) grip = 'bell'
    } else if (kb && (f === 'hinge' || sumo)) {
      goal = move(sh, f === 'hinge' ? 19 - 24 * t : 6, -60, -13 * z)
      pole = v(0, -1, z)
      if (z === 1) bell(move(goal, 0, 0, -goal.z))
    } else if (f === 'bent') {
      if ((kb || id.includes('single-arm')) && z === -1) {
        goal = move(knee, 0, 6)
      } else {
        goal = move(sh, ease(1, -23), ease(-62, -20), z * 6)
        pole = v(-1, 0, z * 0.2)
        grip = kb ? 'bell' : barbell ? 'bar' : 'hammer'
      }
    } else if (f === 'prone') {
      const a = rad * (id === 'reverse-snow-angel' ? ease(-72, 67) : id === 'prone-y-raise' ? 53 : 0)
      goal = move(
        sh,
        61 * Math.sin(a),
        id === 'reverse-snow-angel' ? -1 + 6 * Math.sin(t * Math.PI) : ease(-7, 7),
        z * 61 * Math.cos(a),
      )
      pole = v(-1, 0.12, z * 0.15)
    } else if (f === 'floor') {
      const neutral = id === 'neutral-floor-press'
      if (kb && z === -1) {
        goal = move(sh, 55, -5, -19)
        pole = v(0, 0, -1)
      } else {
        goal = move(sh, ease(4, neutral ? 29 : 22), ease(62, 32), z * ease(-5, neutral ? 3 : 16))
        pole = v(0.75, -1, z * (neutral ? 0.2 : 0.68))
        grip = kb ? 'rack' : neutral ? 'hammer' : 'db'
      }
    } else if (f === 'lyingExtension' || f === 'kickback') {
      const lying = f === 'lyingExtension'
      el = offset(sh, lying ? -9 : tilt + 187, 31.5)
      goal = offset(el, lying ? ease(-102, -9) : ease(176, tilt + 184), 31.5)
      grip = 'hammer'
    } else if (f === 'press' || f === 'incline') {
      if (machine) {
        goal = move(sh, ease(16, 60), ease(-9, bench ? 14 : -4), z * ease(13, 1))
        grip = 'handle'
      } else {
        goal = move(
          sh,
          ease(1, 12),
          ease(62, 24),
          z * (barbell ? (id === 'bankdrukken' ? 15 : 2) : ease(-6, 20)),
        )
        grip = barbell ? 'bar' : 'db'
      }
      pole = id === 'close-grip-bench-press' ? v(1, -0.5, z * 0.32) : v(0.65, -0.55, z)
    } else if (push) {
      const high = id === 'incline-push-up',
        narrow = id === 'smalle-push-up'
      goal = v(
        high ? 15 : kneeling ? 28 : 34,
        high ? 45 : 5,
        (narrow ? 17 : id === 'brede-push-up' ? 37 : 25) * z,
      )
      pole = v(-1, 0, (narrow ? 0.15 : 0.65) * z)
      if (id === 'plank-shoulder-tap' && z === side) {
        goal = mid(goal, move(shoulder(-z), -4, -9, 4 * z), t)
        goal.y += Math.sin(t * Math.PI) * 9
        pole = v(-1, -0.1, z * 0.55)
      }
    } else if (f === 'fly' || f === 'rear') {
      const a = (f === 'fly' ? ease(78, -12) : ease(-9, 80)) * rad
      const reach = 60 * Math.cos(a)
      goal = move(sh, reach, -4, 60 * z * Math.sin(a))
      if (f === 'fly' && db) {
        const open = rad * ease(-7, floorPress ? 76 : 86)
        goal = move(along(sh, forward, 60 * Math.cos(open)), 0, 0, 60 * z * Math.sin(open))
        grip = 'hammer'
      } else if (db) {
        goal = move(sh, reach * 0.24, -reach * 0.97, 60 * z * Math.sin(a))
        grip = 'hammer'
      } else grip = 'handle'
      pole = db && f === 'fly' ? v(1, -0.3, z * 0.22) : v(-0.25, -0.9, z)
      if (cable) cableTo(goal, v(-45, 140, z * 105))
    } else if (f === 'row') {
      if (id === 'dumbbell-row') {
        if (z === -1) goal = v(67, 46, -12)
        else {
          goal = move(sh, -21 * t, ease(-62, -19), 3)
          grip = 'hammer'
        }
      } else {
        const wide = id === 'wide-cable-row'
        goal = move(sh, ease(61, 14), ease(-8, wide ? -6 : -21), z * (wide ? 12 : machine ? 0 : -11))
        if (wide) {
          if (z === 1) {
            const center = move(goal, 0, 0, -goal.z)
            axle(center, 43)
            cableTo(center, v(110, 82))
          }
        } else {
          grip = 'handle'
          if (cable) cableTo(goal, v(110, 55, 0))
        }
      }
      pole = id === 'wide-cable-row' ? v(-1, -0.2, z) : v(-1, -0.8, z * 0.3)
    } else if (f === 'pull' || f === 'chin') {
      goal =
        f === 'pull'
          ? move(sh, 18, ease(56, -4), z * (machine ? 4 : id === 'smalle-lat-pulldown' ? 0 : 20))
          : v(14, 202, z * (id === 'pull-up' ? 34 : 18))
      pole = v(-0.7, -1, z)
      grip = machine ? 'handle' : ''
      if (id === 'neutral-pull-up') {
        tube(move(goal, -12), move(goal, 12), 2.1, ink)
        if (z === 1) axle(v(25, 202), 24, 2.1, metal)
      } else if (z === 1 && !machine) {
        axle(move(goal, 0, 0, -goal.z), 54, 2.1, ink)
        if (f === 'pull') cableTo(move(goal, 0, 0, -goal.z), v(10, 185))
      }
    } else if (f === 'pullover') {
      goal = offset(sh, ease(machine ? 18 : 56, 163), 58)
      pole = v(-1, 0, z)
      grip = 'handle'
      if (cable) cableTo(goal, v(97, 208, 0))
    } else if (f === 'squat' || (barbell && f === 'lunge')) {
      goal = move(
        sh,
        id === 'back-squat' || f === 'lunge' ? -12 : 15,
        id === 'goblet-squat' ? -9 : 4,
        z * (id === 'goblet-squat' ? -12 : id === 'front-squat' ? 8 : 20),
      )
      pole =
        id === 'front-squat'
          ? v(1, -0.12, -0.6 * z)
          : v(id === 'back-squat' || f === 'lunge' ? -0.75 : 0.45, -1, z * 0.6)
      if (id === 'goblet-squat') {
        if (z === 1) dumbbell(move(goal, 0, 0, -goal.z))
      } else grip = 'bar'
    } else if (f === 'lunge') {
      goal = move(sh, 24, -14, -13 * z)
      pole = v(0, -1, z)
    } else if (f === 'hinge') {
      goal = move(sh, ease(14, -21), -62, z * 4)
      grip = id === 'dumbbell-rdl' ? 'db' : 'bar'
      pole = v(0, -1, z)
    } else if (f === 'glute') {
      goal = move(h, 0, 13, z * 23)
      pole = v(-1, -1, 0.6 * z)
      if (z === 1) {
        if (!machine) bar(move(h, 0, 14), 15, 52)
        else axle(move(h, 0, 13), 29, 5, pad)
      }
    } else if (f === 'bridge' && !x.body) {
      goal = move(h, 0, kb ? 29 : 17, z * 6)
      pole = v(-0.2, 0, z)
      if (z === 1) {
        if (kb) bell(move(goal, 0, 0, -goal.z), 0, true)
        else dumbbell(move(goal, 0, 0, -goal.z))
      }
    } else if (f === 'bridge' || f === 'supine') {
      goal = move(sh, 59, -6, z * 4)
      pole = v(0, 0, z)
    } else if (f === 'ohp') {
      if (!kb || z === 1) {
        goal = move(
          sh,
          barbell ? ease(18, 2) : kb ? 16 - 12 * t : 7,
          5 + 56 * k,
          z * (barbell ? 6 : kb ? 9 - 8 * t : 25 * (1 - k)),
        )
        pole = v(0.55, -1, z)
        grip = machine ? 'handle' : barbell ? 'bar' : kb ? 'rack' : 'db'
      }
      cue = 'Duw de gewichten boven je hoofd.'
    } else if (f === 'front') {
      goal = offset(sh, ease(166, 90), 61.5)
      grip = cable ? 'handle' : 'db'
      if (cable) cableTo(goal, v(-23, 9, z * 24))
    } else if (f === 'side') {
      const a = (6 + 81 * k) * rad
      goal = move(sh, 7, -61 * Math.cos(a), z * 61 * Math.sin(a))
      pole = v(-1, 0, z)
      grip = cable ? 'handle' : 'hammer'
      if (cable) cableTo(goal, v(15, 9, -z * 18))
    } else if (f === 'curl' || f === 'extend') {
      const overhead = id === 'overhead-extension'
      const armAngle = overhead ? 17 : id === 'preacher-curl' ? 134 : 174
      el = offset(sh, armAngle, 31.5)
      const fore = overhead
        ? ease(-126, 6)
        : f === 'extend'
          ? ease(65, 171)
          : id === 'preacher-curl'
            ? ease(121, 6)
            : 169 - 130 * k
      goal = offset(el, fore, 31.5)
      if (kb) {
        goal = move(offset(el, fore, 29), 0, 0, -12 * z)
        if (z === 1) bell(move(goal, 0, 0, -goal.z))
      } else
        grip = machine || cable ? 'handle' : barbell ? 'bar' : id.includes('hammer-curl') ? 'hammer' : 'db'
      if (cable)
        cableTo(goal, overhead ? v(-55, 74, z * 8) : f === 'extend' ? v(54, 199, z * 7) : v(50, 8, z * 6))
      if (id === 'preacher-curl') block(move(sh, 5, -11), move(el, 4, -9), 5, pad, 10)
      cue = f === 'curl' ? 'Buig je ellebogen en houd je bovenarmen stil.' : 'Strek je ellebogen beheerst.'
    } else if (f === 'abs' || f === 'cableabs') {
      if (id === 'dumbbell-crunch') {
        goal = move(along(chest, forward, 20), 0, 0, z * 7)
        pole = v(1, 0, z)
        if (z === 1) dumbbell(move(goal, 0, 0, -goal.z))
      } else if (id === 'reverse-crunch') {
        goal = move(sh, 61, -5, z * 5)
        pole = v(0, 0, z)
      } else {
        goal = move(offset(s, tilt + 65, 14), 0, 0, z * 10)
        pole = move(forward, 0, 0, z * 0.65)
      }
      if (cable) cableTo(goal, v(73, 155, 0))
    } else if (id === 'dead-bug' || allFours) {
      const k = z === -side && (id === 'dead-bug' || id === 'bird-dog' || id === 'arm-reach') ? t : 0
      goal = offset(sh, id === 'dead-bug' ? -78 * k : 180 - 87 * k, 62)
      pole = v(id === 'dead-bug' ? 1 : -1, 0.1, z * 0.12)
    } else if (seated || f === 'legpress' || f === 'calf') {
      goal = move(h, 14, 7, z * 20)
      pole = v(-1, -0.3, z * 0.55)
      if (f === 'calf' && !seated) {
        goal = move(sh, 25, -20, z * 3)
        pole = v(0.58, -1, z * 0.4)
        const rest = move(sh, -1, 7)
        seg(move(rest, -10), move(rest, 10), 5.5, pad)
        tube(move(rest, -10), move(rest, -21, 6), 2.6)
        if (z === 1) axle(move(s, -21, 13), 29, 2.4)
      }
    } else if (id === 'lying-leg-curl') {
      goal = move(sh, 30, 1, z * 5)
      pole = v(0, -1, z)
    }
    let hand = goal
    if (!el) [el, hand] = chain(sh, goal, pole, 31.5)
    points.push(el, hand)
    seg(sh, mid(sh, el, 0.35), 7.4, jersey)
    seg(mid(sh, el, 0.35), el, 5.4, skin)
    seg(el, mid(el, hand, 0.49), 4.65, tint('forearms', skin))
    if (highlight) {
      const upper = el.clone().sub(sh).normalize()
      const fore = hand.clone().sub(el)
      const bend = fore.clone().addScaledVector(upper, -fore.dot(upper))
      const face = (bend.length() > 2 ? bend : forward).clone().normalize()
      for (const [key, sign] of [
        ['triceps', -1],
        ['biceps', 1],
      ] as const) {
        mark(
          key,
          move(along(mid(sh, el, 0.33), face, 3.8 * sign), 0, 0, z * 1.35),
          move(along(mid(sh, el, 0.77), face, 3.2 * sign), 0, 0, z * 1.35),
          4,
          4.7,
        )
      }
      mark('brachialis', move(mid(sh, el, 0.49), 0, 0, 3 * z), move(mid(sh, el, 0.83), 0, 0, 3 * z), 3.9)
      const cap = mid(sh, el, 0.22)
      mark('front', along(sh, forward, 4), along(cap, forward, 4.3), 4.9, 5.9)
      mark('rear', along(sh, forward, -4), along(cap, forward, -4.3), 4.9, 5.9)
      mark('side', move(sh, 0, 0, z * 3), move(cap, 0, 0, z * 3), 6.2)
    }
    seg(mid(el, hand, 0.44), hand, 3.8, skin)
    seg(mid(el, hand, 0.75), mid(el, hand, 0.83), 4.15, ink)
    const planted = (push || allFours) && hand.y < (id === 'incline-push-up' ? 48 : 7)
    if (planted) {
      seg(hand, move(hand, 7, -1), 3.6, skin, 4.8)
      seg(move(hand, 4), move(hand, 6, -1, -5 * z), 1.9, skin)
    } else {
      ball(hand, 4.7, skin)
      seg(move(hand, 1, 1, -2 * z), move(hand, 3, -0.6, -3.3 * z), 2, skin)
    }
    if (grip === 'bell' || grip === 'rack') bell(hand, grip === 'rack' ? z : 0)
    if (grip === 'db' || grip === 'hammer') dumbbell(hand, grip === 'hammer')
    if (grip === 'bar' && z === 1) bar(move(hand, 0, 0, -hand.z))
    if (grip === 'handle') {
      if (['fly', 'rear', 'row', 'pull'].includes(f)) tube(move(hand, 0, -8), move(hand, 0, 8), 1.65, ink)
      else axle(hand, 8, 1.7, ink)
      if (machine) {
        const mount =
          f === 'pull'
            ? v(-20, 178, z * 52)
            : f === 'row'
              ? v(89, 51, z * 47)
              : f === 'ohp'
                ? v(-36, 139, z * 56)
                : f === 'curl' || f === 'extend'
                  ? v(27, 65, z * 33)
                  : v(-25, 132, z * 55)
        tube(move(hand, 0, 0, z * 5), mount, 1.7)
        strut(v(mount.x, 2, mount.z), mount)
      }
    }
  }
  return { parts, yaw, pitch, cue, points: [h, s, ...points] }
}
