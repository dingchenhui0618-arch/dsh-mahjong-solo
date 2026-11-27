// Host-half tests: drive the real apply() through a stub ctx and a fake
// request/response pair. No harness, no network, no real ~/.dsh.

import { strict as assert } from 'node:assert'
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, utimesSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { apply } from '../src/host.js'

function setup(options) {
  const settings = options || {}
  const routes = []
  const disposers = []
  const ctx = {
    webServer: {
      register(route) {
        if (settings.registerThrows === true) throw new Error('webServer.register is unavailable')
        routes.push(route)
        return function () {
          const index = routes.indexOf(route)
          if (index >= 0) routes.splice(index, 1)
        }
      },
    },
    get() {
      return undefined
    },
    on() {
      return function () {}
    },
    effect(fn) {
      const dispose = fn()
      const wrapped = typeof dispose === 'function' ? dispose : function () {}
      disposers.push(wrapped)
      return wrapped
    },
  }
  const home = settings.home || mkdtempSync(join(tmpdir(), 'mahjong-host-'))
  apply(ctx, { dshHome: home })
  return { routes, disposers, home }
}

function fakeResponse() {
  const chunks = []
  return {
    statusCode: 200,
    headers: {},
    body: '',
    setHeader(key, value) {
      this.headers[String(key).toLowerCase()] = value
    },
    end(body) {
      chunks.push(body === undefined ? '' : String(body))
      this.body = chunks.join('')
    },
  }
}

function fakeRequest(method, url, body, rawBody) {
  const listeners = new Map()
  const req = {
    method: method,
    url: url,
    headers: {},
    destroy() {},
    on(event, fn) {
      if (!listeners.has(event)) listeners.set(event, [])
      listeners.get(event).push(fn)
      return req
    },
  }
  // Deliver the body once the handler has subscribed, but synchronously: the
  // route only registers listeners before awaiting them.
  queueMicrotask(function () {
    if (rawBody !== undefined) {
      for (const fn of listeners.get('data') || []) fn(Buffer.from(rawBody))
    } else if (body !== undefined) {
      for (const fn of listeners.get('data') || []) fn(Buffer.from(JSON.stringify(body)))
    }
    for (const fn of listeners.get('end') || []) fn()
  })
  return req
}

async function call(routes, method, url, body, rawBody) {
  const route = routes[0]
  assert.ok(route, 'route must be registered')
  const res = fakeResponse()
  await route.handler(fakeRequest(method, url, body, rawBody), res)
  let json = null
  try {
    json = JSON.parse(res.body)
  } catch (error) {
    json = null
  }
  return { status: res.statusCode, res: res, body: json, text: res.body }
}

function recordFiles(home) {
  const dir = join(home, 'mahjong-solo', 'records')
  if (!existsSync(dir)) return []
  return readdirSync(dir).filter((file) => file.endsWith('.json'))
}

test('GET /state before any game: ok, no game, no crash', async () => {
  const { routes } = setup()
  const result = await call(routes, 'GET', '/dsh-mahjong-solo/state')
  assert.equal(result.status, 200)
  assert.equal(result.body.ok, true)
  assert.equal(result.body.game, null)
  assert.deepEqual(result.body.records, [])
  assert.equal(typeof result.body.rules.duoXiang, 'boolean')
})

test('POST /new with the same seed deals the same hand; a different seed differs', async () => {
  const { routes } = setup()
  const first = await call(routes, 'POST', '/dsh-mahjong-solo/new', { seed: 424242 })
  const second = await call(routes, 'POST', '/dsh-mahjong-solo/new', { seed: 424242 })
  const other = await call(routes, 'POST', '/dsh-mahjong-solo/new', { seed: 99 })
  assert.equal(first.status, 200)
  assert.equal(first.body.game.seed, 424242)
  assert.deepEqual(first.body.game.hand, second.body.game.hand)
  assert.deepEqual(first.body.game.players.map((p) => p.handCount), second.body.game.players.map((p) => p.handCount))
  assert.notDeepEqual(first.body.game.hand, other.body.game.hand)
})

test('POST /action rejects an illegal move without touching the game', async () => {
  const { routes } = setup()
  const started = await call(routes, 'POST', '/dsh-mahjong-solo/new', { seed: 7 })
  const hand = started.body.game.hand
  const illegal = hand.find((tile) => tile !== hand[0])
  const result = await call(routes, 'POST', '/dsh-mahjong-solo/action', { type: 'discard', tile: illegal })
  assert.equal(result.status, 400)
  assert.equal(result.body.ok, false)
  assert.ok(result.body.error)
  const state = await call(routes, 'GET', '/dsh-mahjong-solo/state')
  assert.deepEqual(state.body.game.hand, hand)
})

test('POST /action with an unknown action type is a 400', async () => {
  const { routes } = setup()
  await call(routes, 'POST', '/dsh-mahjong-solo/new', { seed: 7 })
  const result = await call(routes, 'POST', '/dsh-mahjong-solo/action', { type: 'teleport' })
  assert.equal(result.status, 400)
  assert.equal(result.body.ok, false)
})

test('POST /action without a game is a 409', async () => {
  const { routes } = setup()
  const result = await call(routes, 'POST', '/dsh-mahjong-solo/action', { type: 'pass' })
  assert.equal(result.status, 409)
})

test('autoplay finishes a hand, writes a record and updates cumulative stats', async () => {
  const { routes, home } = setup()
  await call(routes, 'POST', '/dsh-mahjong-solo/new', { seed: 20261127 })
  let last = await call(routes, 'POST', '/dsh-mahjong-solo/autoplay', { steps: 600 })
  assert.equal(last.status, 200)
  assert.equal(last.body.game.phase, 'over')
  assert.ok(last.body.record && last.body.record.name, 'a finished hand must persist a record')

  const files = recordFiles(home)
  assert.equal(files.length, 1)
  const record = JSON.parse(readFileSync(join(home, 'mahjong-solo', 'records', files[0]), 'utf8'))
  assert.equal(record.seed, 20261127)
  assert.equal(record.app, 'dsh-mahjong-solo')
  assert.ok(Array.isArray(record.humanActions) && record.humanActions.length > 0)
  assert.ok(Array.isArray(record.events) && record.events.length > 0)
  assert.equal(record.events.length, last.body.game.event)
  assert.match(record.hash, /^[0-9a-f]{64}$/)
  assert.ok(record.stats && Array.isArray(record.stats.perSeat))

  const stats = JSON.parse(readFileSync(join(home, 'mahjong-solo', 'stats.json'), 'utf8'))
  assert.ok(stats && typeof stats === 'object')
  assert.ok(JSON.stringify(stats).length > 20)
})

test('GET /records lists the saved hand and GET /record returns it as an attachment', async () => {
  const { routes, home } = setup()
  await call(routes, 'POST', '/dsh-mahjong-solo/new', { seed: 5 })
  await call(routes, 'POST', '/dsh-mahjong-solo/autoplay', { steps: 600 })
  const list = await call(routes, 'GET', '/dsh-mahjong-solo/records')
  assert.equal(list.body.ok, true)
  assert.equal(list.body.records.length, 1)
  const name = list.body.records[0].name
  const file = await call(routes, 'GET', '/dsh-mahjong-solo/record?name=' + encodeURIComponent(name))
  assert.equal(file.status, 200)
  assert.match(file.res.headers['content-disposition'], /attachment/)
  assert.equal(file.body.seed, 5)
  assert.equal(file.body.hash.length, 64)
  assert.deepEqual(recordFiles(home).length, 1)
})

test('GET /record rejects a path-shaped name', async () => {
  const { routes } = setup()
  const result = await call(routes, 'GET', '/dsh-mahjong-solo/record?name=../../secret.json')
  assert.equal(result.status, 400)
})

test('replay from the seed verifies the recorded hash, and a tampered action list does not', async () => {
  const { routes } = setup()
  await call(routes, 'POST', '/dsh-mahjong-solo/new', { seed: 31337 })
  await call(routes, 'POST', '/dsh-mahjong-solo/autoplay', { steps: 600 })
  const list = await call(routes, 'GET', '/dsh-mahjong-solo/records')
  const name = list.body.records[0].name
  const record = (await call(routes, 'GET', '/dsh-mahjong-solo/record?name=' + encodeURIComponent(name))).body

  const verified = await call(routes, 'POST', '/dsh-mahjong-solo/replay', {
    seed: record.seed,
    humanSeat: record.humanSeat,
    rules: record.rules,
    humanActions: record.humanActions,
    hash: record.hash,
  })
  assert.equal(verified.status, 200)
  assert.equal(verified.body.verified, true)
  assert.equal(verified.body.hash, record.hash)
  assert.ok(verified.body.eventCount > 0)

  const tampered = record.humanActions.slice()
  const swapIndex = tampered.findIndex((action) => action.type === 'discard')
  assert.ok(swapIndex >= 0, 'a finished hand must contain discards')
  tampered[swapIndex] = Object.assign({}, tampered[swapIndex], { tile: (tampered[swapIndex].tile + 5) % 27 })
  const rejected = await call(routes, 'POST', '/dsh-mahjong-solo/replay', {
    seed: record.seed,
    humanSeat: record.humanSeat,
    rules: record.rules,
    humanActions: tampered,
    hash: record.hash,
  })
  assert.equal(rejected.body.verified, false)
})

test('replay also checks the recorded wall and event list, not just the state hash', async () => {
  const { routes } = setup()
  await call(routes, 'POST', '/dsh-mahjong-solo/new', { seed: 4242 })
  await call(routes, 'POST', '/dsh-mahjong-solo/autoplay', { steps: 600 })
  const list = await call(routes, 'GET', '/dsh-mahjong-solo/records')
  const record = (await call(routes, 'GET', '/dsh-mahjong-solo/record?name=' + encodeURIComponent(list.body.records[0].name))).body
  const base = {
    seed: record.seed,
    humanSeat: record.humanSeat,
    rules: record.rules,
    humanActions: record.humanActions,
    hash: record.hash,
  }

  const honest = await call(routes, 'POST', '/dsh-mahjong-solo/replay', {
    ...base,
    seedWall: record.seedWall,
    events: record.events,
  })
  assert.equal(honest.body.wallVerified, true)
  assert.equal(honest.body.eventsVerified, true)
  assert.equal(honest.body.verified, true)

  const wall = record.seedWall.slice()
  wall[0] = (wall[0] + 1) % 27
  const badWall = await call(routes, 'POST', '/dsh-mahjong-solo/replay', {
    ...base,
    seedWall: wall,
    events: record.events,
  })
  assert.equal(badWall.body.wallVerified, false)
  assert.equal(badWall.body.verified, false)

  const events = record.events.map((event) => ({ ...event }))
  events[events.length - 1].text = '你 胡 了'
  const badEvents = await call(routes, 'POST', '/dsh-mahjong-solo/replay', {
    ...base,
    seedWall: record.seedWall,
    events: events,
  })
  assert.equal(badEvents.body.eventsVerified, false)
  assert.equal(badEvents.body.verified, false)

  // Without the optional payload the check stays null, never a false alarm.
  const plain = await call(routes, 'POST', '/dsh-mahjong-solo/replay', base)
  assert.equal(plain.body.wallVerified, null)
  assert.equal(plain.body.eventsVerified, null)
  assert.equal(plain.body.verified, true)
})

test('records are listed newest first even when the seed sorts the other way', async () => {
  const { routes, home } = setup()
  const recordsDir = join(home, 'mahjong-solo', 'records')
  const older = join(recordsDir, '999999999-20200101-000000.json')
  const newer = join(recordsDir, '100-20261231-235959.json')
  mkdirSync(recordsDir, { recursive: true })
  writeFileSync(older, JSON.stringify({ seed: 999999999, finishedAt: '2020-01-01T00:00:00.000Z' }))
  writeFileSync(newer, JSON.stringify({ seed: 100, finishedAt: '2026-12-31T23:59:59.000Z' }))
  const now = Date.now()
  utimesSync(older, new Date(now - 7200000), new Date(now - 7200000))
  utimesSync(newer, new Date(now), new Date(now))
  const list = await call(routes, 'GET', '/dsh-mahjong-solo/records')
  assert.equal(list.body.records[0].name, '100-20261231-235959.json')
})

test('replay can stop at an event index for the timeline', async () => {
  const { routes } = setup()
  await call(routes, 'POST', '/dsh-mahjong-solo/new', { seed: 8888 })
  await call(routes, 'POST', '/dsh-mahjong-solo/autoplay', { steps: 600 })
  const list = await call(routes, 'GET', '/dsh-mahjong-solo/records')
  const record = (await call(routes, 'GET', '/dsh-mahjong-solo/record?name=' + encodeURIComponent(list.body.records[0].name))).body
  const middle = await call(routes, 'POST', '/dsh-mahjong-solo/replay', {
    seed: record.seed,
    humanSeat: record.humanSeat,
    rules: record.rules,
    humanActions: record.humanActions,
    upto: 3,
    hash: record.hash,
  })
  assert.equal(middle.status, 200)
  assert.ok(middle.body.game.event >= 3)
  assert.notEqual(middle.body.game.phase, 'over')
  // A frame is still verified against the whole hand, not against itself.
  assert.equal(middle.body.verified, true)
})

test('a broken body is a 400 and an unknown method is a 404', async () => {
  const { routes } = setup()
  const broken = await call(routes, 'POST', '/dsh-mahjong-solo/new', undefined, 'not json')
  assert.equal(broken.status, 400)
  const unknown = await call(routes, 'POST', '/dsh-mahjong-solo/nope', {})
  assert.equal(unknown.status, 404)
  const wrongVerb = await call(routes, 'GET', '/dsh-mahjong-solo/new')
  assert.equal(wrongVerb.status, 405)
})

test('unloading disposes the route, and a failing webServer does not abort apply', async () => {
  const { routes, disposers } = setup()
  assert.equal(routes.length, 1)
  for (const dispose of disposers) dispose()
  assert.equal(routes.length, 0)

  assert.doesNotThrow(function () {
    setup({ registerThrows: true })
  })
})
