import { useEffect, useRef, useState } from 'react'
import { unsubscribe } from '../lib/push'
import { cloud } from '../lib/cloud'
import { empty, prefs, refreshEstimates, type Data } from '../lib/model'
import { reconcile, equal, type Snapshot, type Cache } from '../lib/merge'
let connection: Promise<IDBDatabase> | undefined
function local(id: string, save?: Cache | null) {
  connection ??= new Promise<IDBDatabase>((resolve, reject) => {
    const db = indexedDB.open('morwin-gym-v1', 1)
    db.onupgradeneeded = () => db.result.createObjectStore('accounts')
    db.onsuccess = () => resolve(db.result)
    db.onerror = () => reject(db.error)
  })
  return connection.then(
    (db) =>
      new Promise<Cache | undefined>((resolve, reject) => {
        const t = db.transaction('accounts', save === undefined ? 'readonly' : 'readwrite')
        const s = t.objectStore('accounts')
        const request = save === undefined ? s.get(id) : save ? s.put(save, id) : s.delete(id)
        t.oncomplete = () => resolve(save === undefined ? request.result : undefined)
        t.onabort = t.onerror = () => reject(t.error)
      }),
  )
}
export function download(data: Data) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }))
  a.download = 'morwin-gym.json'
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 2000)
}
export function useGym(id: string) {
  const [cache, setCache] = useState<Cache>(),
    [status, show] = useState('Laden…'),
    [conflict, warn] = useState(''),
    [storageError, fail] = useState(false)
  const ref = useRef<Cache | undefined>(undefined),
    busy = useRef(false),
    pending = useRef(false),
    alive = useRef(true),
    timer = useRef(0),
    lastWrite = useRef(Promise.resolve())
  const guest = id === 'device'
  function save(value: Cache) {
    ref.current = value
    setCache(value)
    lastWrite.current = lastWrite.current
      .then(() => local(id, value))
      .then(() => fail(false))
      .catch(() => fail(true))
  }
  function edit(fn: (d: Data) => void) {
    if (!ref.current) return
    const next = structuredClone(ref.current.data)
    const previous = ref.current.data
    fn(next)
    if (
      !equal(previous.templates, next.templates) ||
      !equal(previous.weeks, next.weeks) ||
      Object.values(next.sessions).some((t) => t.end && !previous.sessions[t.id]?.end)
    )
      refreshEstimates(next)
    save({ ...ref.current, data: next })
    if (!guest) {
      show('Nog niet gesynchroniseerd')
      window.clearTimeout(timer.current)
      timer.current = window.setTimeout(() => void sync(), 300)
    }
  }
  async function sync(prefer?: 'local' | 'remote') {
    if (!cloud || guest || !ref.current || !alive.current) return
    if (busy.current) {
      pending.current = true
      return
    }
    if (!prefs(ref.current.data).sync && !prefer) {
      show('Sync uit')
      return
    }
    if (!navigator.onLine) {
      show('Offline · lokaal opgeslagen')
      return
    }
    busy.current = true
    try {
      for (let tries = 0; tries < 4; tries++) {
        if ((await cloud.auth.getSession()).data.session?.user.id !== id || !alive.current) return
        const { data, error } = await cloud.rpc('gym_snapshot').abortSignal(AbortSignal.timeout(12000))
        if (error || !data) throw error
        const remote = data as Snapshot,
          here: Cache = ref.current
        if (!alive.current) return
        if (here.base && here.base.generation !== remote.generation) {
          if (prefer !== 'remote') {
            warn('reset')
            return
          }
          save({ data: remote.data, base: remote })
          warn('')
          show('Gesynchroniseerd')
          return
        }
        const result = reconcile(here.base?.data ?? empty(), here.data, remote.data, prefer)
        if (result.conflicts.length && !prefer) {
          warn('conflict')
          show('Keuze nodig')
          return
        }
        if (Object.keys(result.changes).length) {
          if ((await cloud.auth.getSession()).data.session?.user.id !== id || !alive.current) return
          const r = await cloud
            .rpc('gym_commit', {
              expected_generation: remote.generation,
              expected_revision: remote.revision,
              changes: result.changes,
            })
            .abortSignal(AbortSignal.timeout(12000))
          if (r.error) throw r.error
          if (!r.data) continue
          remote.revision++
          remote.data = result.data
        }
        if (!alive.current) return
        if (ref.current !== here) {
          // Preserve edits made during the request. A concurrent change to the same entry
          // still needs the ordinary conflict dialog on the next pass.
          const newer = reconcile(here.data, ref.current.data, remote.data)
          if (newer.conflicts.length) {
            save({ base: { ...remote, data: here.data }, data: ref.current.data })
            warn('conflict')
            show('Keuze nodig')
            return
          }
          save({ base: remote, data: newer.data })
          continue
        }
        if (!equal(here.data, remote.data) || remote.revision !== here.base?.revision)
          save({ base: remote, data: remote.data })
        warn('')
        show('Gesynchroniseerd')
        return
      }
      show('Wijzigingen wachten op synchronisatie')
    } catch {
      show('Sync mislukt · lokaal bewaard')
    } finally {
      busy.current = false
      if (pending.current && alive.current) {
        pending.current = false
        window.clearTimeout(timer.current)
        timer.current = window.setTimeout(() => void sync(), 350)
      }
    }
  }
  useEffect(() => {
    let stopped = false
    alive.current = true
    local(id)
      .then((value) => {
        if (stopped) return
        ref.current = value || { base: null, data: empty() }
        if (guest || value) setCache(ref.current)
        if (guest) show('Op dit apparaat')
        else
          void sync().then(() => {
            if (!stopped) setCache(ref.current)
          })
      })
      .catch(() => fail(true))
    const refresh = () => {
      if (!document.hidden) void sync()
    }
    const interval = setInterval(refresh, 10000)
    document.addEventListener('visibilitychange', refresh)
    window.addEventListener('online', refresh)
    window.addEventListener('offline', refresh)
    window.addEventListener('focus', refresh)
    return () => {
      stopped = true
      alive.current = false
      clearInterval(interval)
      document.removeEventListener('visibilitychange', refresh)
      clearTimeout(timer.current)
      window.removeEventListener('online', refresh)
      window.removeEventListener('offline', refresh)
      window.removeEventListener('focus', refresh)
    }
  }, [id])
  async function remove(signOut: boolean) {
    if (busy.current) throw Error('Synchronisatie loopt. Probeer het zo opnieuw.')
    if (
      signOut &&
      (!cache?.base || !equal(cache.data, cache.base.data)) &&
      !confirm(
        'Er zijn lokale wijzigingen. Wil je uitloggen en ze bewaren voor de volgende keer dat dit account hier inlogt?',
      )
    )
      return
    const keep = signOut && (!cache?.base || !equal(cache.data, cache.base.data))
    await lastWrite.current
    if (!guest && cloud) {
      if (!navigator.onLine) throw Error('Maak eerst verbinding.')
      await unsubscribe()
      if (signOut) {
        const res = await cloud.auth.signOut({ scope: 'local' })
        if (res.error) throw res.error
      } else {
        const r = await cloud.from('gym_profiles').delete().eq('user_id', id)
        if (r.error) throw r.error
      }
    }
    alive.current = false
    if (!keep) await local(id, null)
    location.replace('/')
  }
  return {
    revision: cache?.base?.revision,
    data: cache?.data,
    edit,
    sync,
    conflict,
    storageError,
    remove,
    guest,
    status,
  }
}
