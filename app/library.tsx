import { DemoButton, DemoSelect } from './exercise-demo'
import { useState } from 'react'
import { Heart, Plus, ChevronDown, ChevronUp, Trash2, Lock, LockOpen, Search } from 'lucide-react'
import { MuscleLegend } from './muscle-map'
import { targets, searchTerms } from '../lib/muscles'
import { demoFor } from '../lib/motion'
import { groups, alternatives, equipment, type Exercise } from '../lib/catalog'
import { uid, kg, stored, list, makeItem, mass, type Item, type Plan } from '../lib/model'
import { useApp, Num, Dialog, Toggle } from './ui'
export function Library({ pick }: { pick?: (x: Item) => void }) {
  const { data, s, edit, go } = useApp()
  const [q, query] = useState(''),
    [group, filter] = useState(''),
    [home, atHome] = useState(false),
    [gear, chooseGear] = useState(''),
    [fav, favorite] = useState(false),
    [own, custom] = useState<Exercise>(),
    [view, open] = useState<Exercise>()
  const all = list(data)
  const preview = view && demoFor(view)
  const pool = home ? all.filter((x) => x.home) : all
  const materials = [...new Set(pool.map(equipment))].sort((a, b) => a.localeCompare(b, 'nl'))
  const words = q.trim().toLowerCase().replaceAll('-', ' ').split(/\s+/)
  const items = pool.filter(
    (x) =>
      (!group || x.group === group) &&
      (!fav || s.favorites.includes(x.id)) &&
      (!gear || equipment(x) === gear) &&
      (!q.trim() || words.every((word) => searchTerms(x).includes(word))),
  )
  function changePlace(next: boolean) {
    atHome(next)
    if (next && !all.some((x) => x.home && equipment(x) === gear)) chooseGear('')
  }
  function heart(id: string) {
    edit((d) => {
      d.settings.me = {
        ...s,
        favorites: s.favorites.includes(id) ? s.favorites.filter((v) => v !== id) : [...s.favorites, id],
      }
    })
  }
  return (
    <div className="stack">
      <div className="tabs libraryPlace">
        <button type="button" aria-pressed={!home} onClick={() => changePlace(false)}>
          Alle oefeningen
        </button>
        <button type="button" aria-pressed={home} onClick={() => changePlace(true)}>
          Thuis
        </button>
      </div>
      <div className="inline">
        <div className="search grow">
          <Search />
          <input
            placeholder="Zoek op naam of spier"
            aria-label="Zoeken"
            value={q}
            onChange={(e) => query(e.target.value)}
          />
        </div>
        <button
          className={'icon ' + (fav ? 'accent' : '')}
          aria-label="Favorieten"
          aria-pressed={fav}
          onClick={() => favorite(!fav)}
        >
          <Heart fill={fav ? 'currentColor' : 'none'} />
        </button>
      </div>
      <div className="libraryFilters">
        <select aria-label="Spiergroep" value={group} onChange={(e) => filter(e.target.value)}>
          <option value="">Alle spiergroepen</option>
          {groups.map((g) => (
            <option key={g}>{g}</option>
          ))}
        </select>
        <select aria-label="Materiaal" value={gear} onChange={(e) => chooseGear(e.target.value)}>
          <option value="">Alle materialen</option>
          {materials.map((name) => (
            <option key={name}>{name}</option>
          ))}
        </select>
      </div>
      <div className="row libraryCount">
        <small aria-live="polite">
          {items.length} {items.length === 1 ? 'oefening' : 'oefeningen'}
          {home ? ' voor thuis' : ''}
        </small>
        <button
          className="secondary"
          onClick={() => {
            const id = uid()
            custom({
              id,
              name: '',
              group: group || groups[0],
              secondary: [],
              type: 'Samengesteld',
              home,
              gear,
              body: gear === 'Lichaamsgewicht',
              family: id,
              tip: '',
            })
          }}
        >
          <Plus />
          Eigen oefening
        </button>
      </div>
      <div className="panel rows exerciseRows">
        {items.map((x) => (
          <div className="row" key={x.id}>
            <button className="plain grow" onClick={() => open(x)}>
              <b>{x.name}</b>
              <small>
                {x.group} · {x.gear}
              </small>
            </button>
            <DemoButton exercise={x} />
            <button
              aria-label={'Favoriet ' + x.name}
              className={'icon ' + (s.favorites.includes(x.id) ? 'accent' : '')}
              onClick={() => heart(x.id)}
            >
              <Heart fill={s.favorites.includes(x.id) ? 'currentColor' : 'none'} />
            </button>
            {pick && (
              <button
                aria-label={'Voeg ' + x.name + ' toe'}
                className="icon tinted"
                onClick={() => pick(makeItem(x, s))}
              >
                <Plus />
              </button>
            )}
          </div>
        ))}
        {!items.length && (
          <div className="stack">
            <p>Geen oefeningen gevonden.</p>
            <button
              className="secondary"
              onClick={() => {
                query('')
                filter('')
                chooseGear('')
                favorite(false)
              }}
            >
              Filters wissen
            </button>
          </div>
        )}
      </div>
      {view && (
        <Dialog title={view.name} close={() => open(undefined)}>
          <DemoButton exercise={view} label />
          {preview && <MuscleLegend set={targets(preview)} />}
          <b>{[view.group, ...view.secondary].join(' · ')}</b>
          <small>
            {view.gear} · {view.type}
          </small>
          <p>{view.tip}</p>
          <p>{prescription(makeItem(view, s))}</p>
          {alternatives(view, all).length > 0 && (
            <>
              <h3>Alternatieven</h3>
              {alternatives(view, all).map((y) => (
                <button className="secondary" key={y.id} onClick={() => open(y)}>
                  {y.name}
                </button>
              ))}
            </>
          )}
          {data.exercises[view.id] && (
            <button
              className="secondary"
              onClick={() => {
                custom(view)
                open(undefined)
              }}
            >
              Bewerken
            </button>
          )}
          <button
            className="primary"
            onClick={() => {
              if (pick) pick(makeItem(view, s))
              else {
                sessionStorage.setItem('gym-add', view.id)
                go('Planning')
              }
              open(undefined)
            }}
          >
            {pick ? 'Toevoegen' : 'Toevoegen aan planning'}
          </button>
        </Dialog>
      )}
      {own && (
        <Dialog title="Eigen oefening" close={() => custom(undefined)}>
          <label>
            Naam
            <input
              maxLength={70}
              value={own.name}
              onChange={(e) => custom({ ...own, name: e.target.value })}
            />
          </label>
          <label>
            Spiergroep
            <select
              value={own.group}
              onChange={(e) => custom({ ...own, group: e.target.value, family: own.id })}
            >
              {groups.map((g) => (
                <option key={g}>{g}</option>
              ))}
            </select>
          </label>
          <label>
            Secundair
            <input
              value={own.secondary.join(',')}
              onChange={(e) => custom({ ...own, secondary: e.target.value.split(',') })}
              placeholder="Bijv. Core, Triceps"
            />
          </label>
          <label>
            Materiaal
            <input
              maxLength={50}
              value={own.gear}
              onChange={(e) => custom({ ...own, gear: e.target.value })}
            />
          </label>
          <label>
            Uitvoering
            <textarea
              value={own.tip}
              maxLength={500}
              onChange={(e) => custom({ ...own, tip: e.target.value })}
            />
          </label>
          <label>
            Type
            <select value={own.type} onChange={(e) => custom({ ...own, type: e.target.value })}>
              <option>Samengesteld</option>
              <option>Isolatie</option>
            </select>
          </label>
          <DemoSelect value={own.demoId} choose={(demoId) => custom({ ...own, demoId })} />
          <Toggle title="Geschikt voor thuis" value={!!own.home} on={(home) => custom({ ...own, home })} />
          <Toggle title="Lichaamsgewicht" value={own.body} on={(body) => custom({ ...own, body })} />
          <label>
            Vergelijkbaar met
            <select value={own.family} onChange={(e) => custom({ ...own, family: e.target.value })}>
              <option value={own.id}>Geen alternatief</option>
              {all
                .filter((x) => x.group === own.group && x.body === own.body && x.id !== own.id)
                .map((x) => (
                  <option value={x.family} key={x.id}>
                    {x.name}
                  </option>
                ))}
            </select>
          </label>
          <button
            className="primary"
            disabled={!own.name.trim()}
            onClick={() => {
              edit((d) => {
                d.exercises[own.id] = {
                  ...own,
                  name: own.name.trim(),
                  gear: own.gear || 'Geen materiaal',
                  secondary: own.secondary.map((v) => v.trim()).filter(Boolean),
                }
              })
              custom(undefined)
            }}
          >
            Opslaan
          </button>
          {data.exercises[own.id] && (
            <button
              className="danger"
              onClick={() => {
                if (confirm('Verwijderen uit je bibliotheek? Bestaande trainingen blijven bewaard.')) {
                  edit((d) => {
                    delete d.exercises[own.id]
                    d.settings.me = { ...s, favorites: s.favorites.filter((x) => x !== own.id) }
                  })
                  custom(undefined)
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
export const prescription = (i: Item) =>
  i.sets + ' × ' + i.lo + (i.hi === i.lo ? '' : '–' + i.hi) + ' · ' + i.rest + ' sec rust'
export function Editor({ plan, set }: { plan: Plan; set: (p: Plan) => void }) {
  const { s } = useApp(),
    [picking, pick] = useState(false),
    [opened, expand] = useState(-1)
  function patch(v: Partial<Plan>) {
    set({ ...plan, ...v })
  }
  function modify(n: number, v: Partial<Item>) {
    patch({ items: plan.items.map((x, i) => (i === n ? { ...x, ...v } : x)) })
  }
  function move(n: number, to: number) {
    const a = [...plan.items]
    const [x] = a.splice(n, 1)
    if (to >= 0) a.splice(to, 0, x)
    patch({ items: a })
    expand(to)
  }
  return (
    <div className="stack">
      <label>
        Naam training
        <input
          placeholder="Bijv. Borst & triceps"
          maxLength={70}
          value={plan.name}
          onChange={(e) => patch({ name: e.target.value })}
        />
      </label>
      <div className="fields">
        <label>
          Extra spiergroepen
          <input
            placeholder="Optioneel"
            value={plan.groups.join(',')}
            onChange={(e) => patch({ groups: e.target.value.split(',') })}
          />
        </label>
        <Num title="Minuten · 0 = auto" value={plan.minutes} on={(minutes) => patch({ minutes })} max={480} />
      </div>
      {plan.items.map((x, n) => (
        <div key={n + '-' + x.id} className="editItem">
          <div className="row">
            <button className="plain grow" onClick={() => expand(n === opened ? -1 : n)}>
              <b>
                {x.name} {x.fixed && <Lock size={14} />}
              </b>
              <small>
                {prescription(x)}
                {!x.body ? ' · ' + (x.kg ? mass(x.kg, s) : 'gewicht kiezen') : ''}
              </small>
            </button>
            <DemoButton exercise={x} />
            <button className="icon" aria-label="Hoger" disabled={!n} onClick={() => move(n, n - 1)}>
              <ChevronUp />
            </button>
            <button
              className="icon"
              aria-label="Lager"
              disabled={n === plan.items.length - 1}
              onClick={() => move(n, n + 1)}
            >
              <ChevronDown />
            </button>
          </div>
          {n === opened && (
            <>
              <div className="fields three">
                <Num title="Sets" min={1} max={20} value={x.sets} on={(sets) => modify(n, { sets })} />
                <Num
                  title="Min. reps"
                  min={1}
                  max={100}
                  value={x.lo}
                  on={(lo) => modify(n, { lo, hi: Math.max(lo, x.hi) })}
                />
                <Num
                  title="Max. reps"
                  min={1}
                  max={100}
                  value={x.hi}
                  on={(hi) => modify(n, { hi, lo: Math.min(hi, x.lo) })}
                />
                <Num title="Rust (s)" value={x.rest} max={600} on={(rest) => modify(n, { rest })} />
                {!x.body && (
                  <>
                    <Num
                      title={'Start (' + s.unit + ')'}
                      value={kg(x.kg, s)}
                      step={0.01}
                      on={(k) => modify(n, { kg: stored(k, s) })}
                    />
                    <Num
                      title="Stap"
                      value={kg(x.step, s)}
                      min={0.1}
                      step={0.01}
                      max={50}
                      on={(k) => modify(n, { step: stored(k, s) })}
                    />
                  </>
                )}
              </div>
              <div className="row">
                <button className="secondary" onClick={() => modify(n, { fixed: !x.fixed })}>
                  {x.fixed ? <Lock /> : <LockOpen />}
                  {x.fixed ? 'Vastgezet' : 'Vastzetten'}
                </button>
                <button className="icon accent" aria-label="Verwijder oefening" onClick={() => move(n, -1)}>
                  <Trash2 />
                </button>
              </div>
            </>
          )}
        </div>
      ))}
      <button className="secondary" onClick={() => pick(true)}>
        <Plus />
        Oefening toevoegen
      </button>
      {picking && (
        <Dialog title="Oefening kiezen" close={() => pick(false)}>
          <Library
            pick={(x) => {
              if (plan.items.some((y) => y.id === x.id)) {
                expand(plan.items.findIndex((y) => y.id === x.id))
              } else {
                expand(plan.items.length)
                patch({ items: [...plan.items, x] })
              }
              pick(false)
            }}
          />
        </Dialog>
      )}
    </div>
  )
}
