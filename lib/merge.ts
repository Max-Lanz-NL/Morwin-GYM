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
        c = remote[k][id]
      let b = local[k][id]
      if (equal(b, a) || equal(b, c)) continue
      // Separate preference fields (for example theme and planning) can change on different devices.
      if (k === 'settings' && b && c && !equal(c, a)) {
        const before: Record<string, unknown> = { ...a },
          here: Record<string, unknown> = { ...b },
          server: Record<string, unknown> = { ...c }
        const merged = { ...server }
        for (const field of new Set([...Object.keys(before), ...Object.keys(here)])) {
          if (['__proto__', 'constructor', 'prototype'].includes(field) || equal(before[field], here[field]))
            continue
          if (!equal(before[field], server[field]) && !equal(server[field], here[field])) {
            conflicts.push(k + '/' + id + '/' + field)
            if (prefer !== 'local') continue
          }
          if (field in here) merged[field] = here[field]
          else delete merged[field]
        }
        if (equal(merged, c)) continue
        b = merged as unknown as Data['settings'][string]
      } else if (k === 'weeks' && !a && c && 'seed' in c && c.seed && b && 'days' in b) {
        // A server-created fallback week may have been prepared during an offline edit.
        if (!b.manual && !equal(b.days, c.days)) {
          conflicts.push(k + '/' + id)
          if (prefer !== 'local') continue
        }
      } else if (!equal(c, a)) {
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
