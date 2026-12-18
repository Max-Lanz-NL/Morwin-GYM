import { blank, days, type Plan } from './model.ts'
export type DragSource = { day: number; idx?: number }
export function transfer(plans: (Plan | null)[], src: DragSource, to: number, at?: number, copy = false) {
  const next = structuredClone(plans),
    p = next[src.day]
  if (!p || to < 0 || to > 6) return next
  if (src.idx === undefined) {
    if (copy) next[to] = structuredClone(p)
    else [next[src.day], next[to]] = [next[to], p]
  } else {
    const item = p.items[src.idx]
    if (!item) return next
    const dest = next[to] ?? { ...blank(), name: days[to] }
    if (!copy) p.items.splice(src.idx, 1)
    dest.items.splice(at ?? dest.items.length, 0, structuredClone(item))
    next[to] = dest
    if (!p.items.length) next[src.day] = null
  }
  return next
}
