import { useState, useRef, type DragEvent } from 'react'
import { GripVertical, Copy, Lock, Moon, Plus, ArrowRight } from 'lucide-react'
import { days, base, ready, add, duration, blank, type Plan, type Week, type Item } from '../lib/model'
import { Dialog, Num, Toggle, useApp } from './ui'
import { DemoButton } from './exercise-demo'
import { Library } from './library'
import { transfer, type DragSource } from '../lib/transfer'
import { equal } from '../lib/merge'

export function Board({
  week,
  selected,
  focus,
  select,
}: {
  week: string
  selected: Week
  focus: number
  select: (index: number) => void
}) {
  const { data, edit, w, day, s, notify, bookings, calendarStatus, guest } = useApp()
  const [fixed, setFixed] = useState(week === w && !selected.manual)
  const plans = fixed ? base(data) : selected.days
  const [copy, setCopy] = useState(false)
  const [addTo, adding] = useState<number>()
  const [move, setMove] = useState<DragSource>()
  const [editing, change] = useState<{ day: number; idx: number; value: Item; original: Item }>()
  const drag = useRef<{ src: DragSource; snapshot: typeof plans } | null>(null)
  const [over, setOver] = useState('')
  function apply(next: typeof plans) {
    edit((d) => {
      if (fixed) {
        next.forEach((v, n) => {
          if (v) d.templates[n] = v
          else delete d.templates[n]
        })
        d.settings.me = { ...s, anchor: s.anchor || w }
        ready(d, w, true)
      } else d.weeks[week] = { days: next, manual: true, pause: false }
    })
  }
  function send(src: DragSource, target: number, idx?: number, duplicate = copy) {
    if (src.day === target && (src.idx === undefined || (src.idx === idx && !duplicate))) return
    if (
      src.idx === undefined &&
      duplicate &&
      plans[target] &&
      !confirm('Training op ' + days[target].toLowerCase() + ' vervangen door de kopie?')
    )
      return
    apply(transfer(plans, src, target, idx, duplicate))
    if (move) setCopy(false)
    select(target)
    setMove(undefined)
  }
  function source(src: DragSource) {
    return {
      draggable: true,
      onDragStart: (e: DragEvent) => {
        e.stopPropagation()
        drag.current = { src, snapshot: plans }
        e.dataTransfer.effectAllowed = 'copyMove'
        e.dataTransfer.setData('text/plain', days[src.day])
      },
      onDragEnd: () => {
        drag.current = null
        setOver('')
      },
    }
  }
  function target(n: number, idx?: number) {
    const key = n + '/' + idx
    return {
      'data-over': over === key,
      onDragOver: (e: DragEvent) => {
        if (!drag.current) return
        e.preventDefault()
        e.stopPropagation()
        setOver(key)
        e.dataTransfer.dropEffect = copy || e.ctrlKey || e.altKey ? 'copy' : 'move'
      },
      onDrop: (e: DragEvent) => {
        if (!drag.current) return
        e.preventDefault()
        e.stopPropagation()
        setOver('')
        if (!equal(plans, drag.current.snapshot)) notify('Schema gewijzigd. Sleep opnieuw.')
        else send(drag.current.src, n, idx, copy || e.ctrlKey || e.altKey)
        drag.current = null
      },
    }
  }
  return (
    <div className="weekEditor">
      <div className="boardBar">
        <select
          value={fixed ? 'all' : 'one'}
          aria-label="Weekeditor toepassen op"
          onChange={(e) => setFixed(e.target.value === 'all')}
        >
          <option value="all">Vast rooster</option>
          <option value="one">Alleen deze week</option>
        </select>
        <small>
          {fixed ? 'Terugkerend schema zonder variatie' : 'Week met variaties en uitzonderingen'} · Sleep een
          training of oefening
        </small>
        <button className="secondary" aria-pressed={copy} onClick={() => setCopy(!copy)}>
          <Copy size={16} />
          Kopiëren
        </button>
      </div>
      <div className="dayGrid">
        {days.map((name, n) => {
          const plan = plans[n],
            date = add(week, n)
          return (
            <section key={n} className="boardDay" data-active={focus === n} {...target(n)}>
              <button className="chooseDay" aria-pressed={n === focus} onClick={() => select(n)}>
                {name.slice(0, 2)} <b>{+date.slice(-2)}</b>
              </button>
              {plan ? (
                <>
                  <button
                    className="boardTitle"
                    {...source({ day: n })}
                    aria-label={'Verplaats training ' + name}
                    onClick={() => setMove({ day: n })}
                  >
                    <GripVertical size={15} />
                    <span>{plan.name}</span>
                  </button>
                  <small>{duration(plan, data)} min</small>
                  {plan.items.map((x, idx) => (
                    <button
                      type="button"
                      className="chipMove"
                      key={idx + '-' + x.id}
                      aria-label={name + ' · ' + x.name}
                      {...source({ day: n, idx })}
                      {...target(n, idx)}
                      onClick={() => change({ day: n, idx, value: { ...x }, original: x })}
                    >
                      <b>
                        {x.fixed && <Lock size={12} />} {x.name}
                      </b>
                      <small>
                        {x.sets} × {x.lo}
                        {x.lo !== x.hi && '–' + x.hi} · {x.rest}s
                      </small>
                    </button>
                  ))}
                </>
              ) : (
                <small className="offDay">
                  <Moon size={16} />
                  Rustdag
                </small>
              )}
              <div className="boardActions">
                <button
                  aria-label={'Voeg oefening toe op ' + name}
                  title="Oefening toevoegen"
                  onClick={() => adding(n)}
                >
                  <Plus size={17} />
                </button>
                {plan && (
                  <>
                    <button
                      aria-label={'Dupliceer ' + name}
                      title="Training dupliceren"
                      onClick={() => {
                        setCopy(true)
                        setMove({ day: n })
                      }}
                    >
                      <Copy size={15} />
                    </button>
                    <button
                      aria-label={'Rustdag op ' + name}
                      title="Rustdag instellen"
                      onClick={() => {
                        if (confirm(name + ' als rustdag instellen?'))
                          apply(plans.map((p, j) => (j === n ? null : p)))
                      }}
                    >
                      <Moon size={15} />
                    </button>
                  </>
                )}
              </div>
              {selected.days[n] && !guest && s.calendar && !selected.pause && (
                <small className="booking">
                  {bookings[date] ||
                    calendarStatus ||
                    (s.auto && date >= day ? 'Wordt gesynchroniseerd…' : '')}
                </small>
              )}
            </section>
          )
        })}
      </div>
      {addTo !== undefined && (
        <Dialog title={days[addTo] + ' · Oefening toevoegen'} close={() => adding(undefined)}>
          <Library
            pick={(x) => {
              const next = structuredClone(plans),
                p = next[addTo] ?? { ...blank(), name: days[addTo] }
              p.items.push(x)
              next[addTo] = p
              apply(next)
              select(addTo)
              adding(undefined)
            }}
          />
        </Dialog>
      )}
      {editing && (
        <Dialog title={editing.value.name} close={() => change(undefined)}>
          <DemoButton exercise={editing.value} label />
          <div className="fields">
            {(
              [
                ['sets', 'Sets', 20],
                ['rest', 'Rust (s)', 600],
                ['lo', 'Min. reps', 100],
                ['hi', 'Max. reps', 100],
              ] as const
            ).map(([field, title, max]) => (
              <Num
                key={field}
                title={title}
                value={editing.value[field]}
                max={max}
                min={field === 'rest' ? 0 : 1}
                on={(v) => change((prev) => prev && { ...prev, value: { ...prev.value, [field]: v } })}
              />
            ))}
          </div>
          <Toggle
            title="Vastzetten"
            value={editing.value.fixed}
            on={(fixed) => change({ ...editing, value: { ...editing.value, fixed } })}
          />
          <button
            className="primary"
            disabled={editing.value.lo > editing.value.hi}
            onClick={() => {
              const next = structuredClone(plans)
              if (!equal(next[editing.day]?.items[editing.idx], editing.original)) {
                notify('Oefening is gewijzigd. Open deze opnieuw.')
                change(undefined)
                return
              }
              next[editing.day]!.items[editing.idx] = editing.value
              apply(next)
              change(undefined)
            }}
          >
            Opslaan
          </button>
          <button
            className="secondary"
            onClick={() => {
              setMove({ day: editing.day, idx: editing.idx })
              change(undefined)
            }}
          >
            Verplaatsen of kopiëren <ArrowRight />
          </button>
        </Dialog>
      )}
      {move && (
        <Dialog
          title={move.idx === undefined ? 'Training naar…' : 'Oefening naar…'}
          close={() => {
            setMove(undefined)
            setCopy(false)
          }}
        >
          <Toggle title="Kopie maken" value={copy} on={setCopy} />
          {days.map((day, n) => (
            <button className="secondary" key={day} disabled={n === move.day} onClick={() => send(move, n)}>
              {day} ·{' '}
              {plans[n]
                ? (move.idx === undefined && !copy ? 'Wisselen met ' : '') + plans[n]!.name
                : 'Rustdag'}
            </button>
          ))}
        </Dialog>
      )}
    </div>
  )
}
