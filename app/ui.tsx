import { createContext, useContext, useEffect, useRef, type ReactNode } from 'react'
import { X, ChevronLeft, ChevronRight, Clock3, Dumbbell, Play } from 'lucide-react'
import { add, fmt, days, duration, muscles, type Plan, type Settings, type Data } from '../lib/model'
import type { useGym } from './store'
export type App = ReturnType<typeof useGym> & {
  data: Data
  s: Settings
  go: (name: string, day?: string) => void
  start: (p: Plan, planned?: boolean) => void
  day: string
  w: string
  account: string
  notify: (msg: string) => void
  bookings: Record<string, string>
  calendarStatus: string
  lastCalendar: string
  retryCalendar: () => void
}
export const Context = createContext<App>(null!)
export const useApp = () => useContext(Context)
export function Dialog({
  title,
  close,
  children,
}: {
  title: string
  close?: () => void
  children: ReactNode
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const el = ref.current!
    el.showModal()
    return () => el.close()
  }, [])
  return (
    <dialog
      ref={ref}
      onCancel={(e) => {
        e.preventDefault()
        close?.()
      }}
      onClick={(e) => {
        if (e.target === ref.current) close?.()
      }}
      aria-label={title}
    >
      <div className="dialogBody">
        <div className="row">
          <h2>{title}</h2>
          {close && (
            <button className="icon" aria-label="Sluiten" onClick={close}>
              <X />
            </button>
          )}
        </div>
        {children}
      </div>
    </dialog>
  )
}
export function Num({
  title,
  value,
  on,
  min = 0,
  max = 999,
  step = 1,
}: {
  title: string
  value: number
  on: (v: number) => void
  min?: number
  max?: number
  step?: number
}) {
  return (
    <label>
      {title}
      <input
        type="number"
        inputMode={step === 1 ? 'numeric' : 'decimal'}
        min={min}
        max={max}
        step={step}
        key={String(value)}
        defaultValue={value}
        onBlur={(e) => {
          const el = e.currentTarget
          const v = el.value
            ? Math.min(max, Math.max(min, step === 1 ? Math.round(+el.value) : +el.value))
            : value
          el.value = String(v)
          if (v !== value) on(v)
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault()
            e.currentTarget.blur()
          }
        }}
      />
    </label>
  )
}
export function Toggle({ title, value, on }: { title: string; value: boolean; on: (v: boolean) => void }) {
  return (
    <label className="row toggle">
      {title}
      <input type="checkbox" role="switch" checked={value} onChange={(e) => on(e.target.checked)} />
    </label>
  )
}
export function WeekNav({ week, on }: { week: string; on: (k: string) => void }) {
  return (
    <div className="row">
      <button className="icon" aria-label="Vorige week" onClick={() => on(add(week, -7))}>
        <ChevronLeft />
      </button>
      <strong>
        {fmt(week, true)} – {fmt(add(week, 6), true)} {add(week, 6).slice(0, 4)}
      </strong>
      <button className="icon" aria-label="Volgende week" onClick={() => on(add(week, 7))}>
        <ChevronRight />
      </button>
    </div>
  )
}
export function WeekStrip({
  week,
  chosen,
  select,
}: {
  week: string
  chosen: string
  select: (day: string) => void
}) {
  const { data, day } = useApp()
  return (
    <div className="week">
      {days.map((name, i) => {
        const k = add(week, i),
          p = data.weeks[week]
        return (
          <button
            key={k}
            aria-label={fmt(k)}
            aria-pressed={k === chosen}
            className={k === day ? 'now' : ''}
            onClick={() => select(k)}
          >
            {name.slice(0, 2)}
            <b>{+k.slice(-2)}</b>
            <i className={p?.days[i] && !p.pause ? 'dot' : ''} />
          </button>
        )
      })}
    </div>
  )
}
export function PlanRow({
  p,
  click,
  extra,
  material,
}: {
  p: Plan
  click: () => void
  extra?: ReactNode
  material?: string
}) {
  const { data } = useApp()
  return (
    <button className="planRow row" onClick={click}>
      <span className="tile">
        <Dumbbell />
      </span>
      <span className="grow">
        <b>{p.name}</b>
        <small>
          {material && material + ' · '}
          {p.items.length} oefeningen · {duration(p, data)} min
        </small>
      </span>
      {extra || <ChevronRight />}
    </button>
  )
}
export function PlanInfo({ p }: { p: Plan }) {
  const { data } = useApp()
  return (
    <>
      <p>{muscles(p).join(' · ')}</p>
      <div className="inline meta">
        <Dumbbell size={17} />
        {p.items.length} oefeningen <Clock3 size={17} />
        {duration(p, data)} min
      </div>
    </>
  )
}
export function Start({
  p,
  planned = false,
  label = 'Start training',
}: {
  p: Plan
  planned?: boolean
  label?: string
}) {
  const { start } = useApp()
  return (
    <button className="primary big" disabled={!p.items.length} onClick={() => start(p, planned)}>
      <Play size={19} fill="currentColor" />
      {label}
    </button>
  )
}
