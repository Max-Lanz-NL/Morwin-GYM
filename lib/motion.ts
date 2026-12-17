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

export function pose(x: Exercise, t: number, otherSide = false): Frame {
  const parts: Part[] = [],
    points: V[] = []
  const id = x.id,
    f = x.family,
    machine = x.gear === 'Machine',
    cable = x.gear === 'Kabel'
  const skin = '#d59878',
    hair = '#272329',
    jersey = '#df3139',
    shoe = '#f9fafb',
    ink = '#222938',
    short = '#354058',
    metal = '#8b97a5',
    trim = '#ee4a48',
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
  if (f === 'press' || f === 'incline') {
    bench = f === 'incline' ? 32 : 0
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
      cue = 'Laat de gewichten naar je borst zakken.'
    }
  } else if (f === 'push') {
    const high = id === 'incline-push-up'
    const anchor = v(-97, 10)
    const angle = Math.acos((ease(high ? 105 : 67, high ? 67 : 26) - 10) / 142) / rad
    h = offset(anchor, angle, 88)
    tilt = angle
    if (high) seat(-4, 54, 40)
    yaw = 14
    cue = 'Houd je lichaam in één lijn.'
  } else if (f === 'fly' || id === 'reverse-pec-deck') {
    if (machine) {
      sit()
      if (f !== 'rear') support(h, 0)
      if (f === 'rear') block(v(17, 66), v(17, 107), 4, pad, 11)
    } else tilt = 9
    yaw = 50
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
    yaw = 49
    cue = 'Trek je ellebogen omlaag.'
  } else if (f === 'chin') {
    h = v(0, 91 + t * 44)
    yaw = 50
    cue = 'Trek jezelf op zonder te slingeren.'
  } else if (f === 'pullover') {
    if (machine) {
      sit(-10)
      support(h, tilt)
    } else tilt = 24
    yaw = 21
    cue = 'Breng je bovenarmen langs je romp.'
  } else if (f === 'squat') {
    const knee = offset(v(0, 8), ease(1, 29), 43.5)
    h = offset(knee, ease(177, 89), -43.5)
    tilt = ease(2, id === 'back-squat' ? 34 : 22)
    yaw = 25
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
    const shift = id === 'reverse-lunge' ? Math.min(1, t * 3) : 1
    h = v(-27 * shift, Math.min(94 - 39 * t, 7 + Math.sqrt(87 * 87 - (27 * shift) ** 2)))
    tilt = 8
    yaw = 19
    cue = id === 'reverse-lunge' ? 'Stap achteruit en zak beheerst.' : 'Zak recht tussen je voeten omlaag.'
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
    tilt = floor ? ease(-91, -120) : ease(-53, -90)
    h = offset(top, tilt, -54)
    neck = -90 - tilt
    if (!floor) seat(-81, -44, 42)
    yaw = 21
    pitch = 14
    cue = 'Til je heupen tot je romp en bovenbenen één lijn vormen.'
  } else if (f === 'calf') {
    h = v(0, 95 + t * 9)
    yaw = 32
    cue = 'Kom op je voorvoeten en laat je hielen rustig zakken.'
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
  } else if (f === 'side') {
    yaw = 56
    cue = 'Til je armen zijwaarts tot schouderhoogte.'
  } else if (f === 'abs' || id === 'dead-bug') {
    h = v(0, 11 + (id === 'reverse-crunch' ? t * 8 : 0))
    tilt = -90 + (id === 'crunch' ? 27 * t : 0) + (id === 'reverse-crunch' ? -9 * t : 0)
    neck = id === 'crunch' ? t * 10 : 0
    yaw = 17
    pitch = 16
    cue =
      id === 'crunch'
        ? 'Rol je schouders rustig van de vloer.'
        : id === 'reverse-crunch'
          ? 'Rol je bekken van de vloer.'
          : 'Strek een arm en het tegenoverliggende been.'
  } else if (id === 'bird-dog') {
    h = v(0, 53)
    tilt = 80
    yaw = 22
    pitch = 16
    cue = 'Reik tegelijk met je arm en het andere been.'
  } else if (f === 'cableabs') {
    if (machine) sit(0, 55)
    else h = v(0, 49)
    tilt = ease(machine ? -5 : 12, machine ? 38 : 61)
    neck = 9 * t
    cue = 'Breng je ribben naar je bekken.'
  }
  const s = offset(h, tilt, 54),
    forward = up(tilt + 90, 1),
    head = offset(s, tilt + neck, 18)
  const chest = mid(h, s, 0.82)
  const shoulder = (z: number) => move(s, 0, 0, 19 * z)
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
    let ankle = v(0, 8, 13 * z),
      knee: V | undefined
    let footAngle = 0
    if (seated || (!machine && ['press', 'incline'].includes(f))) ankle = v(45, 8, 16 * z)
    if (f === 'push') {
      ankle = v(-97, 10, 11 * z)
      footAngle = 36
    }
    if (f === 'squat') {
      ankle.z = z * 19
      knee = offset(ankle, ease(1, 29), 43.5)
      knee.z = 17 * z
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
    if (f === 'lunge' && z === (id === 'reverse-lunge' ? -side : -1)) {
      const shift = id === 'reverse-lunge' ? Math.min(1, 3 * t) : 1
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
    }
    if (f === 'calf') {
      const x0 = seated ? 45 : 0
      ankle = v(x0 + 4 * t, 8 + 9 * t, 13 * z)
      footAngle = t * 36
      if (seated) {
        knee = move(ankle, 0, 43)
        block(move(knee, -9, 10), move(knee, 1, 10), 4, pad, 9)
      }
    }
    if (id === 'crunch') {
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
    if (id === 'bird-dog' || id === 'cable-crunch') {
      const k = id === 'bird-dog' && z === side ? t : 0
      knee = offset(root, 180 + 88 * k, 43)
      ankle = offset(knee, 269, 43)
      footAngle = 180
    }
    if (!knee) [knee, ankle] = chain(root, ankle, id === 'leg-press' ? v(-1, 1) : v(1, 0.08, 0.04 * z), 44)
    points.push(knee, ankle)
    seg(root, mid(root, knee, 0.49), 9.2, short)
    seg(mid(root, knee, 0.52), mid(root, knee, 0.61), 8.6, ink)
    seg(mid(root, knee, 0.6), knee, 6.5, skin)
    seg(knee, mid(knee, ankle, 0.51), 5.5, skin)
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
      grip: 'db' | 'hammer' | 'bar' | 'handle' | '' = ''
    if (f === 'press' || f === 'incline') {
      if (machine) {
        goal = move(sh, ease(16, 60), ease(-9, bench ? 14 : -4), z * ease(13, 1))
        grip = 'handle'
      } else {
        goal = move(sh, ease(1, 12), ease(62, 24), z * (id === 'bankdrukken' ? 15 : ease(-6, 20)))
        grip = id === 'bankdrukken' ? 'bar' : 'db'
      }
      pole = v(0.3, -0.55, z)
    } else if (f === 'push') {
      goal = v(id === 'push-up' ? 37 : 15, id === 'push-up' ? 5 : 45, 26 * z)
      pole = v(-1, 0, 0.55 * z)
    } else if (f === 'fly' || f === 'rear') {
      const a = (f === 'fly' ? ease(78, -12) : ease(-9, 80)) * rad
      const reach = 60 * Math.cos(a)
      goal = move(sh, reach, -4, 60 * z * Math.sin(a))
      if (id === 'reverse-fly') {
        goal = move(sh, reach * 0.24, -reach * 0.97, 60 * z * Math.sin(a))
        grip = 'hammer'
      } else grip = 'handle'
      pole = v(-0.25, -0.9, z)
      if (cable) cableTo(goal, v(-45, 140, z * 105))
    } else if (f === 'row') {
      if (id === 'dumbbell-row') {
        if (z === -1) goal = v(67, 46, -12)
        else {
          goal = move(sh, -21 * t, ease(-62, -19), 3)
          grip = 'hammer'
        }
      } else {
        goal = move(sh, ease(61, 14), ease(-8, -21), z * (machine ? 0 : -11))
        grip = 'handle'
        if (cable) cableTo(goal, v(110, 55, 0))
      }
      pole = v(-1, -0.8, z * 0.3)
    } else if (f === 'pull' || f === 'chin') {
      goal =
        f === 'pull'
          ? move(sh, 18, ease(56, -4), z * (machine ? 4 : 20))
          : v(14, 202, z * (id === 'chin-up' ? 18 : 34))
      pole = v(-0.7, -1, z)
      grip = machine ? 'handle' : ''
      if (z === 1 && !machine) {
        axle(move(goal, 0, 0, -goal.z), 54, 2.1, ink)
        if (f === 'pull') cableTo(move(goal, 0, 0, -goal.z), v(10, 185))
      }
    } else if (f === 'pullover') {
      goal = offset(sh, ease(machine ? 18 : 56, 163), 58)
      pole = v(-1, 0, z)
      grip = 'handle'
      if (cable) cableTo(goal, v(97, 208, 0))
    } else if (f === 'squat') {
      goal = move(
        sh,
        id === 'back-squat' ? -12 : 15,
        id === 'goblet-squat' ? -9 : 4,
        z * (id === 'goblet-squat' ? -12 : id === 'front-squat' ? 8 : 20),
      )
      pole = id === 'front-squat' ? v(1, -0.12, -0.6 * z) : v(id === 'back-squat' ? -0.75 : 0.45, -1, z * 0.6)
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
    } else if (f === 'bridge') {
      goal = move(sh, 59, -6, z * 4)
      pole = v(0, 0, z)
    } else if (f === 'ohp') {
      goal = move(sh, 7, ease(5, 61), z * ease(28, 0))
      pole = v(0.35, -1, z)
      grip = machine ? 'handle' : 'db'
      cue = 'Duw de gewichten boven je hoofd.'
    } else if (f === 'side') {
      const a = ease(6, 87) * rad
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
            : ease(169, 39)
      goal = offset(el, fore, 31.5)
      grip = machine || cable ? 'handle' : id === 'hammer-curl' ? 'hammer' : 'db'
      if (cable)
        cableTo(goal, overhead ? v(-55, 74, z * 8) : f === 'extend' ? v(54, 199, z * 7) : v(50, 8, z * 6))
      if (id === 'preacher-curl') block(move(sh, 5, -11), move(el, 4, -9), 5, pad, 10)
      cue = f === 'curl' ? 'Buig je ellebogen en houd je bovenarmen stil.' : 'Strek je ellebogen beheerst.'
    } else if (f === 'abs' || f === 'cableabs') {
      if (id === 'reverse-crunch') {
        goal = move(sh, 61, -5, z * 5)
        pole = v(0, 0, z)
      } else {
        goal = move(offset(s, tilt + 65, 14), 0, 0, z * 10)
        pole = move(forward, 0, 0, z * 0.65)
      }
      if (cable) cableTo(goal, v(73, 155, 0))
    } else if (id === 'dead-bug' || id === 'bird-dog') {
      const k = z === -side ? t : 0
      goal = offset(sh, id === 'dead-bug' ? -78 * k : 180 - 87 * k, 62)
      pole = v(id === 'dead-bug' ? 1 : -1, 0.1, z * 0.12)
    } else if (seated || f === 'legpress' || f === 'calf') {
      goal = move(h, 14, 7, z * 20)
      pole = v(-1, -0.3, z * 0.55)
      if (f === 'calf' && !seated) {
        goal = move(sh, 25, -20, z * 3)
        pole = v(0.58, -1, z * 0.4)
        if (z === 1) axle(move(s, 0, 10), 31, 5, pad)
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
    seg(el, mid(el, hand, 0.49), 4.65, skin)
    seg(mid(el, hand, 0.44), hand, 3.8, skin)
    seg(mid(el, hand, 0.75), mid(el, hand, 0.83), 4.15, ink)
    ball(hand, 4.7, skin)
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
