import { DemoButton } from './exercise-demo'
import { useState } from 'react'
import { ArrowUpRight, Check, Plus, Trophy, Scale, ChevronRight } from 'lucide-react'
import {
  add,
  fmt,
  history,
  list,
  kg,
  mass,
  stored,
  records,
  recommend,
  performances,
  streak,
  weekly,
  unique,
  uid,
  type Session,
  type Item,
  type Goal,
} from '../lib/model'
import { Dialog, Num, useApp, WeekNav } from './ui'
function Chart({ points, unit }: { points: { day: string; v: number }[]; unit: string }) {
  const vals = points.map((a) => a.v),
    min = Math.min(...vals),
    max = Math.max(...vals)
  if (!vals.length) return <p>Nog geen gegevens voor deze grafiek.</p>
  const path = points.map(({ v }, i) => [
    points.length === 1 ? 150 : 10 + (i * 280) / (points.length - 1),
    max === min ? 54 : 92 - ((v - min) / (max - min)) * 80,
  ])
  return (
    <div className="chart">
      <div className="row">
        <h2>
          {vals.at(-1)?.toLocaleString('nl-NL')} {unit}
        </h2>
        <small>{vals.length} metingen</small>
      </div>
      <svg
        role="img"
        aria-label={'Verloop van ' + vals[0] + ' naar ' + vals.at(-1) + ' ' + unit}
        viewBox="0 0 300 105"
      >
        {[12, 52, 92].map((y) => (
          <path key={y} d={'M0 ' + y + 'h300'} stroke="var(--line)" strokeDasharray="3 4" />
        ))}
        <polyline
          points={path.map((p) => p.join(',')).join(' ')}
          stroke="currentColor"
          strokeWidth="2"
          fill="none"
          strokeLinejoin="round"
        />
        {path.map(([x, y], i) => (
          <circle key={i} cx={x} cy={y} r={3} fill="currentColor">
            <title>
              {points[i].day} · {vals[i]} {unit}
            </title>
          </circle>
        ))}
      </svg>
      <div className="row">
        <small>{fmt(points[0].day, true)}</small>
        <small>{fmt(points.at(-1)!.day, true)}</small>
      </div>
    </div>
  )
}
function Body() {
  const { data, s, day, edit } = useApp()
  const rows = Object.entries(data.measurements).sort((a, b) => a[1].day.localeCompare(b[1].day))
  const [entry, set] = useState<{ id: string; day: string; v: string }>()
  return (
    <div className="stack">
      <div className="panel stack">
        <h2>Lichaamsgewicht</h2>
        <Chart unit={s.unit} points={rows.map(([, r]) => ({ day: r.day, v: kg(r.kg, s) }))} />
        <small>Kijk naar de trend over meerdere weken. Eén meting zegt weinig.</small>
        <button className="primary" onClick={() => set({ id: '', day, v: '' })}>
          <Scale />
          Gewicht registreren
        </button>
      </div>
      {rows.reverse().map(([id, r]) => (
        <button
          className="panel row"
          key={id}
          onClick={() => set({ id, day: r.day, v: String(kg(r.kg, s)) })}
        >
          <span>
            {fmt(r.day)} {r.day.slice(0, 4)}
          </span>
          <b>{mass(r.kg, s)}</b>
          <ChevronRight />
        </button>
      ))}
      {entry && (
        <Dialog title="Gewicht registreren" close={() => set(undefined)}>
          <label>
            Datum
            <input
              type="date"
              max={day}
              value={entry.day}
              onChange={(e) => set({ ...entry, day: e.target.value })}
            />
          </label>
          <label>
            Gewicht ({s.unit})
            <input
              autoFocus
              inputMode="decimal"
              value={entry.v}
              onChange={(e) => set({ ...entry, v: e.target.value })}
            />
          </label>
          <button
            className="primary"
            disabled={
              !entry.day ||
              entry.day > day ||
              !(stored(+entry.v.replace(',', '.'), s) >= 1 && stored(+entry.v.replace(',', '.'), s) <= 700)
            }
            onClick={() => {
              edit((d) => {
                d.measurements[entry.id || uid()] = {
                  day: entry.day,
                  kg: stored(+entry.v.replace(',', '.'), s),
                }
              })
              set(undefined)
            }}
          >
            Opslaan
          </button>
          {entry.id && (
            <button
              className="danger"
              onClick={() => {
                if (confirm('Meting wissen?')) {
                  edit((d) => {
                    delete d.measurements[entry.id]
                  })
                  set(undefined)
                }
              }}
            >
              Verwijderen
            </button>
          )}
        </Dialog>
      )}
    </div>
  )
}
export function Advice({ i }: { i: Item }) {
  const { data, edit, s } = useApp(),
    a = recommend(i, data)
  const [v, set] = useState<number>()
  if (!a.next) return null
  function choose(value: number) {
    edit((d) => {
      d.decisions[i.id] = { key: a.key, kg: i.body ? 0 : value, hi: i.body ? value : a.hi }
    })
  }
  return (
    <div className="panel stack">
      <b>
        {i.name} · {i.body ? a.next + ' reps' : mass(a.next, s)}
      </b>
      <small>
        Op basis van {s.hits} vergelijkbare trainingen. Kies dit alleen als je goed hersteld bent en de
        techniek beheerst.
      </small>
      <Num
        title={i.body ? 'Herhalingen' : s.unit}
        value={v ?? (i.body ? a.next : kg(a.next, s))}
        min={i.body ? i.lo : 0}
        max={i.body ? 100 : 999}
        step={i.body ? 1 : 0.01}
        on={set}
      />
      <div className="row">
        <button className="secondary" onClick={() => choose(i.body ? a.hi : a.current)}>
          Behouden
        </button>
        <button
          className="primary"
          onClick={() => choose(v === undefined ? a.next : i.body ? v : stored(v, s))}
        >
          Accepteren
        </button>
      </div>
    </div>
  )
}
function Detail({ t }: { t: Session }) {
  const { s } = useApp()
  return (
    <div className="panel rows">
      {t.items.map((x, j) => (
        <div key={j}>
          <div className="row">
            <b>{x.name}</b>
            <DemoButton exercise={x} />
          </div>
          <p>
            {x.done
              .map((r) => (x.body ? '' : mass(r.kg, s) + ' × ') + r.reps + (r.poor ? '*' : ''))
              .join('  ·  ')}
          </p>
          {x.done.some((r) => r.poor) && <small>* Techniek of herstel was minder</small>}
          {x.done.length < x.sets && <small>{x.sets - x.done.length} sets overgeslagen</small>}
        </div>
      ))}
    </div>
  )
}
export function Summary({ t }: { t: Session }) {
  const { data, go } = useApp(),
    log = history(data),
    prev = log.find(
      (x) =>
        x.end < t.end &&
        x.items
          .map((i) => i.id)
          .sort()
          .join() ===
          t.items
            .map((i) => i.id)
            .sort()
            .join(),
    ),
    pr = records(t, log)
  const sets = (x: Session) => x.items.reduce((a, i) => a + i.done.length, 0)
  return (
    <div className="stack">
      <span className="eyebrow">
        <Check />
        Training afgerond
      </span>
      <h1>{t.name}</h1>
      <div className="panel stack">
        <h2>
          {Math.ceil((t.end - t.start) / 60000)} min · {sets(t)} sets
        </h2>
        <p>
          {t.items.filter((i) => i.done.length === i.sets).length} van {t.items.length} oefeningen afgerond ·{' '}
          {t.expected} min gepland
        </p>
        {prev && (
          <small>
            Vorige keer op {fmt(prev.day, true)} · {sets(prev)} sets
          </small>
        )}
        {pr.map((p, j) => (
          <b key={j} className="inline">
            <Trophy />
            {p}
          </b>
        ))}
      </div>
      {t.items.map((x, n) => (
        <Advice key={n} i={x} />
      ))}
      <Detail t={t} />
      <button className="primary big" onClick={() => go('Home')}>
        Klaar
      </button>
    </div>
  )
}
export function Goals() {
  const { data, w, edit } = useApp(),
    [draft, set] = useState<Goal>(),
    [key, pick] = useState(''),
    log = history(data)
  function value(g: Goal) {
    const year = log.filter((t) => +t.day.slice(0, 4) === g.year)
    if (g.kind === 'Trainingen') return year.length
    if (g.kind === 'Volledige weken')
      return Object.keys(data.weeks)
        .filter((k) => +k.slice(0, 4) === g.year && k <= w)
        .filter((k) => {
          const a = weekly(data, k)
          return a.planned.length && a.completed === a.planned.length
        }).length
    if (g.kind === 'Kracht (kg)')
      return Math.max(
        0,
        ...performances(g.id, year).flatMap(({ x }) =>
          x.done.filter((r) => r.reps > 0 && !r.poor).map((r) => r.kg),
        ),
      )
    return g.manual
  }
  return (
    <div className="stack">
      <div className="row">
        <h2>Jaardoelen</h2>
        <button
          className="secondary"
          onClick={() => {
            pick('')
            set({ title: '', target: 1, year: 2027, kind: 'Trainingen', manual: 0, id: 'bankdrukken' })
          }}
        >
          <Plus />
          Doel
        </button>
      </div>
      {!Object.keys(data.goals).length && <p>Maak een doel voor 2027 of kies een ander jaar.</p>}
      {Object.entries(data.goals).map(([id, g]) => (
        <button
          key={id}
          className="panel stack"
          onClick={() => {
            pick(id)
            set(g)
          }}
        >
          <span className="row">
            <b>
              {g.title} · {g.year}
            </b>
            {+value(g).toFixed(2)} / {g.target}
          </span>
          <progress max={g.target} value={value(g)} />
          <small>{g.kind}</small>
        </button>
      ))}
      {draft && (
        <Dialog title="Jaardoel" close={() => set(undefined)}>
          <label>
            Naam
            <input value={draft.title} onChange={(e) => set({ ...draft, title: e.target.value })} />
          </label>
          <label>
            Meet met
            <select value={draft.kind} onChange={(e) => set({ ...draft, kind: e.target.value })}>
              {['Trainingen', 'Volledige weken', 'Kracht (kg)', 'Zelf bijhouden'].map((k) => (
                <option key={k}>{k}</option>
              ))}
            </select>
          </label>
          {draft.kind === 'Kracht (kg)' && (
            <select value={draft.id} onChange={(e) => set({ ...draft, id: e.target.value })}>
              {list(data)
                .filter((x) => !x.body)
                .map((x) => (
                  <option value={x.id} key={x.id}>
                    {x.name}
                  </option>
                ))}
            </select>
          )}
          <Num title="Jaar" value={draft.year} min={2026} max={2100} on={(year) => set({ ...draft, year })} />
          <Num
            title="Doelwaarde"
            value={draft.target}
            min={1}
            max={99999}
            step={0.01}
            on={(target) => set({ ...draft, target })}
          />
          {draft.kind === 'Zelf bijhouden' && (
            <Num
              title="Behaald"
              value={draft.manual}
              max={99999}
              on={(manual) => set({ ...draft, manual })}
            />
          )}
          <button
            className="primary"
            disabled={!draft.title.trim()}
            onClick={() => {
              edit((d) => {
                d.goals[key || uid()] = draft
              })
              set(undefined)
            }}
          >
            Bewaar doel
          </button>
          {key && (
            <button
              className="danger"
              onClick={() => {
                if (confirm('Doel wissen?')) {
                  edit((d) => {
                    delete d.goals[key]
                  })
                  set(undefined)
                }
              }}
            >
              Verwijderen
            </button>
          )}
        </Dialog>
      )}
    </div>
  )
}
export function Progress({ initial }: { initial: string }) {
  const { data, s, w, go } = useApp(),
    log = history(data)
  const [tab, set] = useState(initial || 'Week'),
    [id, pick] = useState(''),
    [week, select] = useState(w)
  const ids = unique(log.flatMap((t) => t.items.filter((i) => i.done.length).map((x) => x.id))),
    series = performances(id || ids[0], log),
    body = series[0]?.x.body
  const { planned, completed, log: weekLog } = weekly(data, week)
  const previous = weekly(data, add(week, -7)).log
  const gains = unique(weekLog.flatMap((t) => t.items.map((i) => i.id))).flatMap((id) => {
    const best = (l: Session[]) =>
      Math.max(
        0,
        ...performances(id, l).flatMap(({ x }) => x.done.filter((r) => r.reps && !r.poor).map((r) => r.kg)),
      )
    const now = best(weekLog),
      before = best(previous)
    if (!before || !now) return []
    return [performances(id, weekLog)[0].x.name + ' · ' + mass(before, s) + ' → ' + mass(now, s)]
  })
  const volume = weekLog.flatMap((t) => t.items),
    pr = weekLog.flatMap((t) => records(t, log))
  const sets = series.flatMap((a) => a.x.done.filter((r) => r.reps && !r.poor))
  return (
    <div className="stack">
      <h1>Progressie</h1>
      <div className="tabs">
        {['Week', 'Kracht', 'Gewicht', 'Historie'].map((k) => (
          <button aria-pressed={tab === k} key={k} onClick={() => set(k)}>
            {k}
          </button>
        ))}
      </div>
      {tab === 'Gewicht' ? (
        <Body />
      ) : tab === 'Historie' ? (
        log.length ? (
          log.map((t) => (
            <details key={t.id} className="panel">
              <summary>
                {t.name} · {fmt(t.day, true)} {t.day.slice(0, 4)} · {Math.ceil((t.end - t.start) / 60000)} min
              </summary>
              <Detail t={t} />
            </details>
          ))
        ) : (
          <p>Na je eerste training zie je hier alle sets.</p>
        )
      ) : tab === 'Kracht' ? (
        series.length ? (
          <>
            <select aria-label="Oefening" value={id || ids[0]} onChange={(e) => pick(e.target.value)}>
              {ids.map((id) => (
                <option key={id} value={id}>
                  {performances(id, log)[0].x.name}
                </option>
              ))}
            </select>
            <div className="panel stack">
              <h2>{body ? 'Meeste herhalingen' : 'Zwaarste set'}</h2>
              <Chart
                points={series
                  .slice()
                  .reverse()
                  .map(({ s: t, x }) => ({
                    day: t.day,
                    v: Math.max(
                      0,
                      ...x.done.filter((r) => r.reps && !r.poor).map((r) => (body ? r.reps : kg(r.kg, s))),
                    ),
                  }))}
                unit={body ? 'reps' : s.unit}
              />
            </div>
            <Advice i={series[0].x} />
            <h2>Persoonlijke records</h2>
            <div className="panel rows">
              {unique(sets.map((r) => r.kg))
                .sort((a, b) => b - a)
                .map((k) => (
                  <div key={k} className="row">
                    <b>{body ? 'Lichaamsgewicht' : mass(k, s)}</b>
                    {Math.max(...sets.filter((r) => r.kg === k).map((r) => r.reps))} reps
                  </div>
                ))}
            </div>
            {series.map(({ s: t, x }, n) => (
              <div key={n}>
                <small>
                  {fmt(t.day)} {t.day.slice(0, 4)}
                </small>
                <Detail t={{ ...t, items: [x] }} />
              </div>
            ))}
          </>
        ) : (
          <p>Registreer eerst een training om kracht en records te vergelijken.</p>
        )
      ) : (
        <>
          <WeekNav week={week} on={select} />
          <div className="panel stack">
            <h2>
              {completed} van {planned.length} geplande trainingen afgerond
            </h2>
            <p>
              {weekLog.length} trainingen in totaal · {streak(data, week)} volledige weken op rij
            </p>
            {!!planned.length && <progress value={completed} max={planned.length} />}
            {pr.length ? (
              pr.map((x, n) => (
                <b className="inline" key={n}>
                  <Trophy />
                  {x}
                </b>
              ))
            ) : (
              <small>Geen nieuwe records deze week.</small>
            )}
            {gains.length > 0 && (
              <>
                <h3>Zwaarste set vergeleken met vorige week</h3>
                {gains.map((text, i) => (
                  <small key={i}>{text}</small>
                ))}
              </>
            )}
            {planned.length > completed && week <= w && (
              <small>Past je rooster niet meer? Verplaats een dag of markeer de week als herstelweek.</small>
            )}
            <button className="secondary" onClick={() => go('Planning', add(week, 7))}>
              Bekijk volgende week <ArrowUpRight />
            </button>
          </div>
          <h2>Spiergroepen</h2>
          <div className="panel rows">
            {unique(volume.flatMap((x) => [x.group, ...x.secondary])).map((g) => (
              <div key={g} className="row">
                <b>{g}</b>
                <small>
                  {volume.filter((i) => i.group === g).reduce((a, x) => a + x.done.length, 0)} direct ·{' '}
                  {volume.filter((i) => i.secondary.includes(g)).reduce((a, x) => a + x.done.length, 0)}{' '}
                  indirect
                </small>
              </div>
            ))}
            <p>Sets per spiergroep geven een indicatie. Indirecte belasting kan per oefening verschillen.</p>
          </div>
          <Goals />
        </>
      )}
    </div>
  )
}
