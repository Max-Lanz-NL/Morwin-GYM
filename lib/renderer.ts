import {
  BoxGeometry,
  Color,
  CylinderGeometry,
  DirectionalLight,
  HemisphereLight,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  OrthographicCamera,
  PCFShadowMap,
  PlaneGeometry,
  Scene,
  ShadowMaterial,
  SphereGeometry,
  Vector3,
  WebGLRenderer,
} from 'three'
import { pose, type Frame } from './motion'
import type { Exercise } from './catalog'

export function createPlayer(canvas: HTMLCanvasElement, item: Exercise) {
  const scene = new Scene()
  const camera = new OrthographicCamera(-1, 1, 1, -1, 1, 1600)
  const ctx = canvas.getContext('webgl2', { alpha: true, antialias: true })
  const renderer = ctx ? new WebGLRenderer({ canvas, context: ctx, antialias: true, alpha: true }) : null
  const fallback = !ctx ? canvas.getContext('2d') : null
  const light = new DirectionalLight(0xfffaf5, 2.1)
  light.position.set(145, 355, 170)
  light.castShadow = true
  Object.assign(light.shadow.camera, { left: -180, right: 180, top: 280, bottom: -150, near: 1, far: 700 })
  light.shadow.mapSize.set(1024, 1024)
  light.shadow.normalBias = 0.7
  scene.add(light, new HemisphereLight(0xffffff, 0xdfdaed, 1.9))
  const mat = new ShadowMaterial({ opacity: 0.16 })
  const plane = new Mesh(new PlaneGeometry(900, 900), mat)
  plane.rotation.x = -Math.PI / 2
  plane.receiveShadow = true
  scene.add(plane)
  const geo = {
    round: new SphereGeometry(1, 20, 14),
    block: new BoxGeometry(2, 1, 2),
    tube: new CylinderGeometry(1, 1, 1, 24),
  }
  const materials = new Map<string, MeshStandardMaterial>()
  const meshes: Mesh[] = []
  const pivot = new Vector3()
  const matrix = new Matrix4()
  const samples = [0, 0.25, 0.5, 0.75, 1].flatMap((t) => [pose(item, t), pose(item, t, true)])
  const base = samples[0]
  let yaw = base.yaw
  const fit = () => {
    if (!canvas.clientWidth || !canvas.clientHeight) return
    const aspect = canvas.clientWidth / Math.max(1, canvas.clientHeight) || 1.4
    const w = Math.min(1100, Math.round(canvas.clientWidth * Math.min(devicePixelRatio, 2)))
    const h = Math.round(w / aspect)
    if (renderer) {
      if (canvas.width !== w || canvas.height !== h) renderer.setSize(w, h, false)
    } else {
      canvas.width = w
      canvas.height = h
    }
    const angle = (yaw * Math.PI) / 180,
      pitch = (base.pitch * Math.PI) / 180
    camera.position.set(
      600 * Math.sin(angle) * Math.cos(pitch),
      600 * Math.sin(pitch),
      600 * Math.cos(angle) * Math.cos(pitch),
    )
    camera.lookAt(0, 0, 0)
    camera.updateMatrixWorld()
    let l = Infinity,
      r = -Infinity,
      b = Infinity,
      t = -Infinity
    for (const sample of samples)
      for (const part of sample.parts)
        for (const point of [part.a, part.b]) {
          const p = pivot.copy(point).applyMatrix4(camera.matrixWorldInverse)
          const pad = Math.max(part.r, part.w)
          l = Math.min(l, p.x - pad)
          r = Math.max(r, p.x + pad)
          t = Math.max(t, p.y + pad)
          b = Math.min(b, p.y - pad)
        }
    const span = Math.max(t - b, (r - l) / aspect) * 0.56
    camera.left = (l + r) / 2 - span * aspect
    camera.right = (l + r) / 2 + span * aspect
    camera.top = (t + b) / 2 + span
    camera.bottom = (t + b) / 2 - span
    camera.updateProjectionMatrix()
  }
  // Use the same joint positions on devices that do not provide a GPU context.
  function drawFlat(frame: Frame, c: CanvasRenderingContext2D) {
    c.clearRect(0, 0, canvas.width, canvas.height)
    const scale = canvas.height / (camera.top - camera.bottom)
    const parts = frame.parts.map(({ a, b, ...p }) => ({
      ...p,
      a: a.clone().project(camera),
      b: b.clone().project(camera),
    }))
    parts.sort((p, q) => q.a.z + q.b.z - p.a.z - p.b.z)
    for (const p of parts) {
      c.lineWidth = Math.max(1, scale * (p.r + p.w))
      c.lineCap = p.shape === 'round' ? 'round' : 'butt'
      c.strokeStyle = p.color
      c.beginPath()
      c.moveTo(((1 + p.a.x) * canvas.width) / 2, ((1 - p.a.y) * canvas.height) / 2)
      c.lineTo(((1 + p.b.x) * canvas.width) / 2, ((1 - p.b.y) * canvas.height) / 2)
      c.stroke()
    }
  }
  if (renderer) {
    renderer.shadowMap.enabled = true
    renderer.shadowMap.type = PCFShadowMap
  }
  function render(phase: number, side = false, highlight = true) {
    const frame = pose(item, phase, side, highlight)
    if (fallback) {
      drawFlat(frame, fallback)
      return
    }
    frame.parts.forEach(({ a, b, r, w, color, shape }, i) => {
      let surface = materials.get(color)
      if (!surface) {
        surface = new MeshStandardMaterial({
          color: new Color(color),
          roughness: 0.72,
          metalness: color === '#8b97a5' ? 0.32 : 0,
        })
        materials.set(color, surface)
      }
      let m = meshes[i]
      if (!m) {
        m = new Mesh(geo[shape], surface)
        meshes.push(m)
        scene.add(m)
        m.castShadow = true
        m.receiveShadow = true
      }
      m.visible = true
      m.geometry = geo[shape]
      m.material = surface
      m.position.lerpVectors(a, b, 0.5)
      pivot.subVectors(b, a)
      const length = pivot.length()
      if (length > 0.0001) {
        const y = pivot.normalize()
        const right = y
          .clone()
          .cross(Math.abs(y.z) < 0.999 ? new Vector3(0, 0, 1) : new Vector3(1, 0, 0))
          .normalize()
        matrix.makeBasis(right, y, right.clone().cross(y))
        m.quaternion.setFromRotationMatrix(matrix)
      } else m.quaternion.identity()
      m.scale.set(r, shape === 'round' ? length * 0.5 + r * 0.94 : Math.max(0.01, length), w)
    })
    for (let i = frame.parts.length; i < meshes.length; i++) meshes[i].visible = false
    renderer?.render(scene, camera)
  }
  fit()
  return {
    render,
    fit,
    rotate(degrees: number) {
      yaw = base.yaw + degrees
      fit()
    },
    cue: base.cue,
    dispose() {
      Object.values(geo).forEach((g) => g.dispose())
      materials.forEach((m) => m.dispose())
      plane.geometry.dispose()
      mat.dispose()
      light.shadow.dispose()
      renderer?.dispose()
    },
  }
}
