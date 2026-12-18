import { useEffect, useRef, useState } from 'react'
import { Check, ChevronDown, Clock3, List, Minus, Plus, Pencil } from 'lucide-react'
import {
  clock,
  kg,
  mass,
  parseLoad,
  liveItem,
  needsWeight,
  register,
  type Session,
  type LiveItem,
} from '../lib/model'
import { useApp, Dialog, Toggle } from './ui'
import { DemoButton } from './exercise-demo'
import { Library } from './library'
const complete = (x: LiveItem) => x.done.length >= x.sets || x.skip
let sound: AudioContext | undefined
async function audio(play = false) {
  try {
    sound ??= new AudioContext()
    await sound.resume()
    if (!play) return
    const tone = sound.createOscillator(),
      gain = sound.createGain()
    tone.frequency.value = 740
    gain.gain.value = 0.1
    gain.gain.exponentialRampToValueAtTime(0.001, sound.currentTime + 0.4)
    tone.connect(gain)
    gain.connect(sound.destination)
    tone.start()
    tone.stop(sound.currentTime + 0.4)
  } catch {}
}
function FirstLoad({ item, onSave }: { item: LiveItem; onSave: (kg: number) => void }) {
  const { s } = useApp()
  const [value, setValue] = useState(() => (item.kg ? String(kg(item.kg, s)).replace('.', ',') : ''))
  const load = parseLoad(value, s)
  return (
    <form
      className="firstLoad"
      onSubmit={(e) => {
        e.preventDefault()
        if (load !== null) onSave(load)
      }}
    >
      <label htmlFor="firstWeight">Hoeveel {s.unit} gebruik je?</label>
      <div className="loadField">
        <input
          id="firstWeight"
          aria-label="Werkelijk gewicht"
          inputMode="decimal"
          enterKeyHint="done"
          value={value}
          onFocus={(e) => e.target.select()}
          autoComplete="off"
          placeholder="0"
          maxLength={9}
          onChange={(e) => setValue(e.target.value)}
        />
        <b>{s.unit}</b>
      </div>
      <small>
        {value && load === null
          ? 'Vul een geldig gewicht boven nul in.'
          : item.gear === 'Dumbbells'
            ? 'Vul het gewicht per dumbbell in.'
            : item.gear === 'Halterstang'
              ? 'Tel het gewicht van de stang mee.'
              : 'Gym onthoudt dit voor de volgende keer.'}
      </small>
      <button className="primary big" disabled={load === null}>
        <Check />
        Gewicht opslaan
      </button>
    </form>
  )
}
export function Live({
  session: t,
  leave,
  summary,
}: {
  session: Session
  leave: () => void
  summary: (id: string) => void
}) {
  const { edit, s, status, guest, data } = useApp()
  const [now, tick] = useState(Date.now),
    [modal, show] = useState(''),
    [input, weight] = useState(''),
    [limit, range] = useState(20)
  const last = useRef(t.until),
    guard = useRef(0)
  const i = t.items[t.current],
    pending = t.pending,
    remaining = Math.max(0, Math.ceil((t.until - now) / 1000))
  function change(fn: (a: Session, x: LiveItem) => void) {
    edit((d) => {
      const a = d.sessions[t.id]
      if (a && !a.end) fn(a, a.items[a.current])
    })
  }
  function select(pos: number) {
    change((a) => {
      a.current = pos
      a.until = 0
    })
    show('')
  }
  function correct() {
    weight(String(kg(pending?.kg ?? i.kg, s) || ''))
    show('weight')
  }
  function update(v: number) {
    change((a) => {
      if (a.pending) a.pending.reps = Math.max(0, Math.min(999, v))
    })
  }
  useEffect(() => {
    let lock: WakeLockSentinel | undefined,
      stop = false
    async function wake() {
      if (s.wake && !document.hidden && navigator.wakeLock)
        try {
          const l = await navigator.wakeLock.request('screen')
          if (stop) await l.release()
          else lock = l
        } catch {}
    }
    const visible = () => {
      tick(Date.now())
      void wake()
    }
    void wake()
    const id = setInterval(() => tick(Date.now()), 250)
    document.addEventListener('visibilitychange', visible)
    return () => {
      stop = true
      void lock?.release()
      clearInterval(id)
      document.removeEventListener('visibilitychange', visible)
    }
  }, [s.wake])
  useEffect(() => {
    if (!t.until) {
      last.current = 0
      return
    }
    if (remaining > 0) last.current = t.until
    else if (last.current === t.until) {
      last.current = 0
      if (s.beep) void audio(true)
      if (s.vibrate) navigator.vibrate?.(160)
    }
  }, [remaining, t.until, s.beep, s.vibrate])
  const next = t.items.findIndex((x) => !complete(x)),
    total = t.items.reduce((a, x) => a + x.sets, 0),
    done = t.items.reduce((a, x) => a + x.done.length, 0)
  const resting = !pending && remaining > 0
  const setDone = complete(i)
  const first = !pending && !resting && !setDone && needsWeight(i)
  const started = useRef(0)
  useEffect(() => {
    if (!first && !setDone && !pending && !resting) started.current = Date.now()
    else started.current = 0
  }, [first, setDone, !!pending, resting, t.current, i.done.length])
  function finish() {
    if (!done) {
      if (!confirm('Deze lege training verwijderen?')) return
      edit((d) => {
        delete d.sessions[t.id]
      })
      leave()
      return
    }
    if (done < total && !confirm('Training afronden? Openstaande sets worden als overgeslagen bewaard.'))
      return
    change((a) => {
      a.end = Date.now()
      a.until = 0
    })
    summary(t.id)
  }
  function ready() {
    if (needsWeight(i) || Date.now() < guard.current) return
    guard.current = Date.now() + 450
    if (s.beep) void audio()
    const end = Date.now()
    tick(end)
    range(Math.max(20, i.hi + 3))
    change((a, x) => {
      if (!a.pending && !complete(x)) {
        a.until = end + x.rest * 1000
        a.pending = {
          started: started.current || undefined,
          time: end,
          reps: x.done.at(-1)?.reps ?? x.hi,
          kg: x.kg,
          poor: false,
        }
      }
    })
  }
  const corrected = parseLoad(input, s)
  return (
    <section className="live">
      <div className="row">
        <button className="icon" aria-label="Training minimaliseren" disabled={!!pending} onClick={leave}>
          <ChevronDown />
        </button>
        <span aria-hidden="true" />
        <button
          className="icon"
          aria-label="Wissel oefening"
          disabled={!!pending}
          onClick={() => show('list')}
        >
          <List />
        </button>
      </div>
      <div className="stage">
        {resting || pending ? (
          <>
            <div className="eyebrow">
              <Clock3 /> Rusttijd
            </div>
            <strong className="timer">{clock(remaining)}</strong>
            <p>
              {remaining
                ? setDone
                  ? 'Na je rust kies je de volgende oefening'
                  : 'Hierna · ' + i.name + ' · set ' + (i.done.length + 1)
                : 'Je kunt verder'}
            </p>
            {!pending && (
              <button
                className="secondary"
                onClick={() =>
                  change((a) => {
                    a.until += 30000
                  })
                }
              >
                + 30 sec
              </button>
            )}
          </>
        ) : setDone ? (
          <>
            <span className="eyebrow">
              {done} van {total} sets
            </span>
            <h1>{next < 0 ? 'Training klaar' : i.name}</h1>
            <p>{next < 0 ? 'Bekijk je samenvatting.' : 'Kies de volgende oefening.'}</p>
          </>
        ) : (
          <>
            <span className="eyebrow">
              {t.until ? 'Rust voorbij · ' : ''}Set {i.done.length + 1} van {i.sets}
            </span>
            <h1 className="liveName">{i.name}</h1>
            <DemoButton exercise={i} label />
            {first ? (
              <FirstLoad
                key={t.current + '-' + i.id}
                item={i}
                onSave={(v) =>
                  change((a, x) => {
                    x.kg = v
                    x.weightConfirmed = true
                  })
                }
              />
            ) : i.body ? (
              <h2>Lichaamsgewicht</h2>
            ) : (
              <button className="load" onClick={correct} aria-label="Gewicht aanpassen">
                {i.kg ? (
                  <>
                    <b>{kg(i.kg, s).toLocaleString('nl-NL')}</b> {s.unit}
                  </>
                ) : (
                  <span className="chooseKg">Kies gewicht</span>
                )}{' '}
                <Pencil size={20} />
              </button>
            )}
            {!first && <p className="target">{i.lo === i.hi ? i.hi : i.lo + '–' + i.hi} herhalingen</p>}
          </>
        )}
      </div>
      <div className="stack actions">
        {first ? null : resting ? (
          <button
            className="primary big"
            onClick={() =>
              change((a) => {
                a.until = 0
              })
            }
          >
            Rust overslaan
          </button>
        ) : setDone ? (
          <button className="primary big" onClick={() => (next < 0 ? finish() : select(next))}>
            {next < 0 ? 'Training afronden' : 'Verder met ' + t.items[next].name}
          </button>
        ) : (
          <button className="primary big" disabled={!!pending} onClick={ready}>
            <Check size={30} />
            Klaar
          </button>
        )}

        {!guest && status !== 'Gesynchroniseerd' && <small>{status}</small>}
      </div>
      {pending && (
        <Dialog title="Hoeveel herhalingen?">
          <div className="row">
            <span className="badge">
              <Clock3 size={15} />
              {clock(remaining)}
            </span>
            {!i.body && (
              <button className="secondary" onClick={correct}>
                {pending.kg ? mass(pending.kg, s) : 'Kies gewicht'}
                <Pencil size={16} />
              </button>
            )}
          </div>
          <div className="counter row">
            <button className="icon" aria-label="Eén minder" onClick={() => update(pending.reps - 1)}>
              <Minus />
            </button>
            <b>{pending.reps}</b>
            <button className="icon" aria-label="Eén meer" onClick={() => update(pending.reps + 1)}>
              <Plus />
            </button>
          </div>
          <input
            aria-label="Herhalingen"
            type="range"
            min={0}
            step={1}
            max={Math.max(limit, pending.reps)}
            value={pending.reps}
            onChange={(e) => update(+e.target.value)}
          />
          <div className="row">
            <small>0</small>
            <button
              className="link"
              onClick={() => range((v) => Math.min(999, Math.max(v, pending.reps) + 10))}
            >
              {Math.max(limit, pending.reps)} · bereik uitbreiden
            </button>
          </div>
          <Toggle
            title="Techniek of herstel was minder"
            value={pending.poor}
            on={(v) =>
              change((a) => {
                if (a.pending) a.pending.poor = v
              })
            }
          />
          <button
            className="primary big"
            onClick={() => {
              if (!pending.kg && !i.body) {
                correct()
                return
              }
              guard.current = Date.now() + 550
              change(register)
            }}
          >
            <Check />
            Set opslaan
          </button>
          <button
            className="link"
            onClick={() =>
              change((a) => {
                a.pending = null
                a.until = 0
              })
            }
          >
            Terug naar set
          </button>
        </Dialog>
      )}
      {modal === 'weight' && (
        <Dialog title={'Gewicht in ' + s.unit} close={() => show('')}>
          <input
            aria-label="Werkelijk gewicht"
            inputMode="decimal"
            autoFocus
            value={input}
            onFocus={(e) => e.target.select()}
            onChange={(e) => weight(e.target.value)}
          />
          <button
            className="primary"
            disabled={corrected === null}
            onClick={() => {
              const val = corrected
              if (val === null) return
              change((a, x) => {
                if (a.pending) a.pending.kg = val
                else {
                  x.kg = val
                  x.weightConfirmed = true
                }
              })
              show('')
            }}
          >
            Gewicht opslaan
          </button>
        </Dialog>
      )}
      {modal === 'list' && (
        <Dialog title="Oefeningen" close={() => show('')}>
          {t.items.map((x, n) => (
            <div className="inline" key={n + '-' + x.id}>
              <button
                className={'row secondary grow ' + (t.current === n ? 'accent' : '')}
                onClick={() => {
                  if (x.skip)
                    change((a) => {
                      a.items[n].skip = false
                    })
                  select(n)
                }}
              >
                {x.name}
                <small>{x.skip ? 'Overgeslagen' : x.done.length + ' / ' + x.sets}</small>
              </button>
              <DemoButton exercise={x} />
            </div>
          ))}
          <button className="secondary" onClick={() => show('add')}>
            <Plus />
            Oefening toevoegen
          </button>
          {!setDone && (
            <button
              className="link"
              onClick={() => {
                change((a, x) => {
                  x.skip = true
                  a.until = 0
                })
                show('')
              }}
            >
              Huidige oefening overslaan
            </button>
          )}
          <button className="primary" onClick={finish}>
            {done ? 'Training afronden' : 'Training annuleren'}
          </button>
        </Dialog>
      )}
      {modal === 'add' && (
        <Dialog title="Extra oefening" close={() => show('list')}>
          <Library
            pick={(x) => {
              change((a) => {
                const pos = a.items.findIndex((i) => i.id === x.id)
                if (pos === -1) a.items.push(liveItem(x, data))
                a.current = pos === -1 ? a.items.length - 1 : pos
                a.items[a.current].skip = false
                a.until = 0
              })
              show('')
            }}
          />
        </Dialog>
      )}
    </section>
  )
}
