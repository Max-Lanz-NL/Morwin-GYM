import { useEffect, useRef, useState } from 'react'
import { CirclePlay, Pause, Play, Rotate3D } from 'lucide-react'
import { Dialog, useApp } from './ui'
import { catalog, type Exercise } from '../lib/catalog'
import { demoFor } from '../lib/motion'
import { MuscleMap, MuscleLegend } from './muscle-map'
import { targets } from '../lib/muscles'
import { createPlayer } from '../lib/renderer'

function Player({ demo }: { demo: Exercise }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const [playing, toggle] = useState(true),
    [slow, speed] = useState(false),
    [map, showMap] = useState(false),
    [cue, hint] = useState('')
  const control = useRef({ playing: true, slow: false, phase: 0, side: false, degrees: 0, map: false })
  const drag = useRef<{ x: number; angle: number } | null>(null)
  const status = useRef<HTMLSpanElement>(null)
  const set = targets(demo)
  const slider = useRef<HTMLInputElement>(null),
    redraw = useRef(() => {})
  const player = useRef<ReturnType<typeof createPlayer> | null>(null)
  useEffect(() => {
    const canvas = ref.current!,
      settings = control.current
    const stage = createPlayer(canvas, demo)
    player.current = stage
    hint(stage.cue)
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      settings.playing = false
      toggle(false)
    }
    let last = performance.now(),
      frame = 0
    function draw() {
      // A brief pause at each end makes the range of motion easier to follow.
      const distance = 1 - Math.abs(2 * settings.phase - 1)
      const progress = Math.max(0, Math.min(1, (distance - 0.09) / 0.82))
      stage.render(0.5 - 0.5 * Math.cos(Math.PI * progress), settings.side)
      const label =
        progress === 0
          ? 'Beginhouding'
          : progress === 1
            ? 'Eindhouding'
            : settings.phase < 0.5
              ? 'Beweging'
              : 'Terug'
      if (status.current && status.current.textContent !== label) status.current.textContent = label
      if (slider.current) slider.current.value = String(Math.round(settings.phase * 1000))
    }
    const step = (time: number) => {
      const delta = time - last
      frame = requestAnimationFrame(step)
      if (!settings.playing || settings.map || document.hidden) {
        last = time
        return
      }
      if (delta < 1000 / 36) return
      last = time
      settings.phase += Math.min(90, delta) / (settings.slow ? 8200 : 4100)
      if (settings.phase >= 1) {
        settings.phase -= 1
        settings.side = !settings.side
      }
      draw()
    }
    const observer = new ResizeObserver(() => {
      stage.fit()
      draw()
    })
    observer.observe(canvas)
    redraw.current = draw
    draw()
    frame = requestAnimationFrame(step)
    return () => {
      cancelAnimationFrame(frame)
      observer.disconnect()
      stage.dispose()
      player.current = null
    }
  }, [demo])
  function play(value: boolean) {
    control.current.playing = value
    toggle(value)
  }
  function turn(degrees: number) {
    control.current.degrees = degrees
    player.current?.rotate(degrees)
    redraw.current()
  }
  function changeView(next: boolean) {
    control.current.map = next
    showMap(next)
  }
  return (
    <div className="demo">
      <div className="tabs demoTabs">
        <button type="button" aria-pressed={!map} onClick={() => changeView(false)}>
          3D-voorbeeld
        </button>
        <button type="button" aria-pressed={map} onClick={() => changeView(true)}>
          Spierkaart
        </button>
      </div>
      {map && <MuscleMap set={set} />}
      <div className="demoScene" hidden={map}>
        <canvas
          ref={ref}
          role="img"
          aria-label={'Bewegend voorbeeld van ' + demo.name}
          onPointerDown={(e) => {
            if (!e.isPrimary || e.button !== 0) return
            drag.current = { x: e.clientX, angle: control.current.degrees }
            e.currentTarget.setPointerCapture(e.pointerId)
          }}
          onPointerMove={(e) => {
            if (!drag.current || !e.isPrimary) return
            turn(drag.current.angle + (drag.current.x - e.clientX) * 0.85)
          }}
          onLostPointerCapture={() => {
            drag.current = null
          }}
        />
        <span className="phaseLabel" ref={status} />
        <button
          type="button"
          className="icon angle"
          title="Draai het voorbeeld"
          aria-label="Andere kijkhoek"
          onClick={() => turn(control.current.degrees + 90)}
        >
          <Rotate3D />
        </button>
      </div>
      <div className="demoControls" hidden={map}>
        <button
          type="button"
          className="icon"
          aria-label={playing ? 'Pauzeren' : 'Afspelen'}
          onClick={() => play(!playing)}
        >
          {playing ? <Pause fill="currentColor" /> : <Play fill="currentColor" />}
        </button>
        <input
          ref={slider}
          type="range"
          min="0"
          max="1000"
          defaultValue="0"
          aria-label="Positie in de beweging"
          onInput={(e) => {
            play(false)
            control.current.phase = +e.currentTarget.value / 1000
            redraw.current()
          }}
        />
        <button
          type="button"
          aria-pressed={slow}
          aria-label="Halve snelheid"
          onClick={() => {
            control.current.slow = !slow
            speed(!slow)
          }}
        >
          {slow ? '0,5×' : '1×'}
        </button>
      </div>
      <MuscleLegend set={set} />
      {!map && <b>{cue}</b>}
    </div>
  )
}
export function DemoSelect({ value, choose }: { value?: string; choose: (id: string) => void }) {
  return (
    <label>
      Voorbeeld voor de animatie
      <select value={value || ''} onChange={(e) => choose(e.target.value)}>
        <option value="">Kies een beweging</option>
        {[...catalog]
          .sort((a, b) => a.name.localeCompare(b.name))
          .map((x) => (
            <option key={x.id} value={x.id}>
              {x.name}
            </option>
          ))}
      </select>
    </label>
  )
}
export function DemoButton({ exercise: x, label = false }: { exercise: Exercise; label?: boolean }) {
  const [open, set] = useState(false)
  const { data, edit } = useApp()
  const custom = data.exercises[x.id]
  const current = custom || x
  const demo = demoFor(current)
  return (
    <>
      <button
        type="button"
        className={label ? 'seeDemo' : 'icon demoButton'}
        title={'Bekijk uitvoering van ' + x.name}
        aria-label={'Bekijk uitvoering van ' + x.name}
        onClick={() => set(true)}
      >
        <CirclePlay />
        {label && 'Bekijk uitvoering'}
      </button>
      {open && (
        <Dialog title={x.name} close={() => set(false)}>
          {demo && (
            <>
              <Player demo={demo} key={demo.id} />
              <small>
                {x.id !== demo.id ? 'Voorbeeld · ' + demo.name + ' · ' : ''}
                {demo.gear} · {demo.group}
              </small>
              <p>{demo.tip}</p>
            </>
          )}
          {custom && (
            <>
              {custom.tip && <p>{custom.tip}</p>}
              {!demo && <p>Kies de beweging die bij je eigen oefening past. Gym bewaart je keuze.</p>}
              <DemoSelect
                value={custom.demoId}
                choose={(id) =>
                  edit((d) => {
                    d.exercises[x.id].demoId = id
                  })
                }
              />
            </>
          )}
          {!demo && !custom && (
            <p>{x.tip || 'Voor deze verwijderde oefening is geen uitvoering opgeslagen.'}</p>
          )}
        </Dialog>
      )}
    </>
  )
}
