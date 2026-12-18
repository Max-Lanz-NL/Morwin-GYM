import { readFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
import test from 'node:test'
import { fixture, user, other } from './fixture.mjs'
import { starter, defaults, add, today, monday, index } from '../lib/model.ts'
test('isolated PostgreSQL: private scheduler, revisions, availability, account isolation and retries', async () => {
  const db = await fixture()
  try {
    const run = async (sql, v = []) => (await db.query(sql, v)).rows[0]
    const read = () => run('select data,revision from workspaces where user_id=$1', [user])
    const save = async (events) =>
      run("update workspaces set data=jsonb_set(data,'{events}',$2::jsonb) where user_id=$1", [
        user,
        JSON.stringify(events),
      ])
    const update = async (k, v) =>
      run(
        'insert into gym_weeks(user_id,id,data) values($1,$2,$3) on conflict (user_id,id) do update set data=excluded.data',
        [user, k, v],
      )
    const plan = () => run("select gym_internal.plan($1,'2027-01-04 11:15+01') as status", [user])
    const p = { ...starter(1, defaults), minutes: 60 },
      week = { days: [p, null, null, null, null, null, null], pause: false, manual: true }
    await db.exec('insert into gym_profiles(user_id) select id from auth.users')
    await run("insert into gym_settings(user_id,id,data) values($1,'me',$2)", [
      user,
      {
        ...defaults,
        auto: true,
        calendar: true,
        windows: { 0: { from: '14:00', until: '22:00', school: true } },
      },
    ])
    const manual = {
      day: '2027-01-04',
      start: '15:10',
      end: '16:00',
      title: 'Gym',
      calendar: 'personal',
      id: 'manual',
      note: 'keep',
    }
    const school = { ...manual, calendar: 'school', title: 'Les', id: 'lesson' }
    await save([manual, school])
    await update(manual.day, week)
    const result = await plan()
    assert.match(result.status.lines[manual.day], /^In agenda/)
    const saved = await read(),
      e = saved.data.events[2]
    assert.deepEqual(e, {
      id: e.id,
      title: 'Gym',
      calendar: 'sport',
      start: '16:00',
      end: '17:20',
      day: manual.day,
    })
    assert.equal(saved.data.calendars[0].color, '#3e9d22')
    await plan()
    assert.deepEqual(await read(), saved)
    await save([manual, e])
    await plan()
    assert.deepEqual((await read()).data.events, [manual, e])
    const work = { ...manual, id: 'werk', title: 'Werk', start: '16:15', end: '17:45' }
    await save([manual, work, e])
    await plan()
    const moved = (await read()).data.events[2]
    assert.equal(moved.start, '17:45')
    assert.equal(moved.id, e.id)
    assert.equal(
      (
        await db.query('update workspaces set data=$1 where user_id=$2 and revision=$3 returning revision', [
          saved.data,
          user,
          saved.revision,
        ])
      ).rows.length,
      0,
    )
    await save([manual, { ...work, start: '14:00', end: '22:00' }, moved])
    assert.match((await plan()).status.lines[manual.day], /Geen geschikt/)
    assert.equal((await read()).data.events.length, 2)
    await save([manual])
    await plan()
    week.days[1] = p
    week.days[0] = null
    await update(manual.day, week)
    await plan()
    assert.deepEqual(
      (await read()).data.events.map((x) => x.day),
      [manual.day, '2027-01-05'],
    )
    p.minutes = 40
    await update(manual.day, week)
    await plan()
    assert.equal((await read()).data.events[1].end, '17:00')
    week.pause = true
    await update(manual.day, week)
    await plan()
    assert.deepEqual((await read()).data.events, [manual])
    week.pause = false
    await update(manual.day, week)
    await plan()
    const edited = (await read()).data.events
    edited[1].title = 'Eigen afspraak'
    await save(edited)
    await plan()
    assert.deepEqual((await read()).data.events, edited)
    await db.exec('set role authenticated')
    assert.equal((await run('select count(*)::int as n from gym_profiles')).n, 1)
    await assert.rejects(run('select gym_internal.tick()'), /permission denied/)
    await assert.rejects(run('select * from gym_internal.blocks'), /permission denied/)
    await db.exec("set fixture.uid='" + other + "'")
    assert.deepEqual((await run('select gym_calendar_sync() x')).x.lines, {})
    await db.exec('reset role')
    assert.equal((await run('select revision from workspaces where user_id=$1', [other])).revision, 1)
    const next = add(monday(today()), 14)
    await update(next, week)
    await db.exec('select gym_internal.tick(); select gym_internal.tick();')
    assert.equal(
      (await read()).data.events.filter((x) => x.day === add(next, 1) && x.title === 'Gym').length,
      1,
    )
    assert.equal(
      (
        await run('select count(*)::int n from gym_weeks where user_id=$1 and id in ($2,$3)', [
          user,
          monday(today()),
          add(monday(today()), 7),
        ])
      ).n,
      2,
    )
  } finally {
    await db.close()
  }
})

test('upgrade preserves each account’s Sport style and migrates legacy blocks in place, with opt-in titles', async () => {
  const db = await fixture(true)
  try {
    const get = async (id) =>
      (await db.query('select data,revision from workspaces where user_id=$1', [id])).rows[0]
    const plan = async (id) => await db.query("select gym_internal.plan($1,'2027-01-04 10:00+01')", [id])
    const p = { ...starter(1, defaults), name: 'Benen & biceps', minutes: 60 }
    const manual = {
      title: 'Gym',
      calendar: 'sport',
      id: 'manual',
      day: '2027-01-04',
      start: '08:15',
      end: '09:15',
    }
    await db.exec('insert into gym_profiles(user_id) select id from auth.users')
    const old = {}
    for (const id of [user, other]) {
      const sport = {
        id: 'sport',
        title: 'Sport',
        icon: id === user ? 'heart' : 'work',
        visible: id === user,
        color: id === user ? '#889900' : '#332211',
        background: '#eeeeee',
      }
      await db.query('update workspaces set data=$1 where user_id=$2', [
        { events: [manual], calendars: [sport], tasks: [], preferences: {} },
        id,
      ])
      await db.query("insert into gym_settings(user_id,id,data) values($1,'me',$2)", [
        id,
        { ...defaults, auto: true, calendar: true, calendarTitle: id === user ? 'training' : 'gym' },
      ])
      await db.query("insert into gym_weeks(user_id,id,data) values($1,'2027-01-04',$2)", [
        id,
        { manual: true, pause: false, days: [p, null, null, null, null, null, null] },
      ])
      await plan(id)
      old[id] = await get(id)
      assert.equal(old[id].data.events[1].calendar, 'morwin-gym')
    }
    await db.exec(
      await readFile(
        new URL('../supabase/migrations/20261218211000_gym_sport_titles.sql', import.meta.url),
        'utf8',
      ),
    )
    for (const id of [user, other]) {
      await plan(id)
      const saved = await get(id)
      assert.deepEqual(saved.data.events, [
        manual,
        { ...old[id].data.events[1], calendar: 'sport', title: id === user ? p.name : 'Gym' },
      ])
      assert.deepEqual(saved.data.calendars, old[id].data.calendars)
      await plan(id)
      assert.deepEqual(await get(id), saved)
    }
    await db.query("update gym_settings set data=data-'calendarTitle' where user_id=$1", [user])
    await plan(user)
    assert.equal((await get(user)).data.events[1].title, 'Gym')
  } finally {
    await db.close()
  }
})
