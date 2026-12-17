import { empty, type Data } from './model.ts'
export type Snapshot = { data: Data; revision: number; generation: string }
export type Cache = { base: Snapshot | null; data: Data }
function stable(value: unknown): string {
  if (!value || typeof value !== 'object') return JSON.stringify(value)
  return JSON.stringify(value, (_, v) =>
    v && typeof v === 'object' && !Array.isArray(v)
      ? Object.fromEntries(
          Object.keys(v)
            .sort()
            .map((k) => [k, v[k]]),
        )
      : v,
  )
}
export const equal = (a: unknown, b: unknown) => stable(a) === stable(b)
export function reconcile(base: Data, local: Data, remote: Data, prefer?: 'local' | 'remote') {
  const data = structuredClone(remote),
    changes: Record<string, Record<string, unknown>> = {},
    conflicts: string[] = []
  for (const k of Object.keys(empty()) as (keyof Data)[]) {
    for (const id of new Set([...Object.keys(local[k]), ...Object.keys(base[k])])) {
      if (['__proto__', 'constructor', 'prototype'].includes(id)) continue
      const a = base[k][id],
        b = local[k][id],
        c = remote[k][id]
      if (equal(b, a) || equal(b, c)) continue
      if (!equal(c, a)) {
        conflicts.push(k + '/' + id)
        if (prefer !== 'local') continue
      }
      if (b === undefined) delete data[k][id]
      else (data[k] as Record<string, unknown>)[id] = b
      ;(changes[k] ??= {})[id] = b ?? null
    }
  }
  return { data, changes, conflicts }
}
