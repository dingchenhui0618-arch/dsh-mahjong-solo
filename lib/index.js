// Host half of dsh-mahjong-solo.
//
// The rules engine runs here, not in the browser, for one reason: a game is
// identified by its seed and the actions the human took. Both live in this
// process, so the same seed replays the identical hand — including every AI
// decision, which is drawn from a serialisable PRNG stored on the game.
//
// The client is a thin renderer: it reads snapshots over HTTP and posts
// actions. Every route is registered with an explicit disposer, because the
// harness can unload a plugin mid-session.

import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, unlinkSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { applyAction, createGame, hashState, isOver, needsHuman, RULE_DEFAULTS, snapshot, step } from './engine/game.js'
import { chooseAction } from './engine/ai.js'
import { addRecord, emptyTotals } from './engine/stats.js'
import { buildRecord, replayGame } from './engine/replay.js'
import { mulberry32, seedFromString } from './engine/rng.js'

export const name = 'dsh-mahjong-solo'
export const inject = ['webServer']

const API = '/dsh-mahjong-solo'
const RECORDS_KEEP = 60

function dshHome() {
  const fromEnv = process.env.DSH_HOME
  if (typeof fromEnv === 'string' && fromEnv.length > 0) return fromEnv
  return join(homedir(), '.dsh')
}

function sendJson(res, status, body) {
  res.statusCode = status
  res.setHeader('content-type', 'application/json; charset=utf-8')
  res.setHeader('cache-control', 'no-store')
  res.end(JSON.stringify(body))
}

function readBody(req) {
  return new Promise(function (resolve) {
    let raw = ''
    req.on('data', function (chunk) {
      raw += chunk
      if (raw.length > 524288) req.destroy()
    })
    req.on('end', function () {
      try {
        resolve(raw.length > 0 ? JSON.parse(raw) : {})
      } catch (error) {
        resolve(null)
      }
    })
    req.on('error', function () {
      resolve(null)
    })
  })
}

function methodFromUrl(url) {
  const path = String(url || '').split('?')[0]
  const rest = path.replace(/^\/dsh-mahjong-solo\/?/, '')
  return rest || 'state'
}

function queryFromUrl(url) {
  const text = String(url || '')
  const index = text.indexOf('?')
  if (index < 0) return new URLSearchParams()
  try {
    return new URLSearchParams(text.slice(index + 1))
  } catch (error) {
    return new URLSearchParams()
  }
}

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function sanitiseRules(input) {
  const rules = Object.assign({}, RULE_DEFAULTS)
  if (!isPlainObject(input)) return rules
  for (const key of ['duoXiang', 'chaDaJiao', 'huaZhu']) {
    if (typeof input[key] === 'boolean') rules[key] = input[key]
  }
  if (Number.isInteger(input.capFan) && input.capFan >= 1 && input.capFan <= 12) rules.capFan = input.capFan
  return rules
}

function actionFromBody(body) {
  if (!isPlainObject(body) || typeof body.type !== 'string') return null
  const action = { type: body.type }
  if (Number.isInteger(body.tile)) action.tile = body.tile
  if (Number.isInteger(body.suit)) action.suit = body.suit
  if (typeof body.gangKind === 'string') action.gangKind = body.gangKind
  return action
}

function stamp() {
  const now = new Date()
  const pad = (n) => (n < 10 ? '0' + n : String(n))
  return String(now.getFullYear()) + pad(now.getMonth() + 1) + pad(now.getDate()) + '-' + pad(now.getHours()) + pad(now.getMinutes()) + pad(now.getSeconds())
}

function recordName(seed) {
  return String(seed) + '-' + stamp() + '.json'
}

export function apply(ctx, config) {
  const settings = isPlainObject(config) ? config : {}
  const home = typeof settings.dshHome === 'string' ? settings.dshHome : dshHome()
  const baseDir = typeof settings.recordsDir === 'string' ? settings.recordsDir : join(home, 'mahjong-solo')
  const recordsDir = join(baseDir, 'records')
  const statsPath = join(baseDir, 'stats.json')

  let game = null
  let recordInfo = null // { name, hash } for the game just finished
  let lastError = ''
  let totals = readTotals()

  function ensureDir() {
    try {
      mkdirSync(recordsDir, { recursive: true })
      return true
    } catch (error) {
      lastError = 'records directory unavailable: ' + String((error && error.message) || error)
      return false
    }
  }

  function readTotals() {
    try {
      const parsed = JSON.parse(readFileSync(statsPath, 'utf8'))
      return parsed && typeof parsed === 'object' ? parsed : emptyTotals()
    } catch (error) {
      return emptyTotals()
    }
  }

  function writeTotals(next) {
    try {
      mkdirSync(baseDir, { recursive: true })
      writeFileSync(statsPath, JSON.stringify(next, null, 2) + '\n', 'utf8')
    } catch (error) {
      lastError = 'stats write failed: ' + String((error && error.message) || error)
    }
  }

  // One host-side advance loop: run automatic events until the human has to
  // decide, or the hand is over. A step that refuses to move is a bug in the
  // engine, not something to spin on; the guard turns it into an error line.
  function advance(current) {
    let guard = 0
    let next = current
    while (!isOver(next) && !needsHuman(next)) {
      const before = next.event
      next = step(next)
      guard += 1
      if (next.event === before) { lastError = 'engine step did not advance'; break }
      if (guard > 5000) { lastError = 'engine advance guard tripped'; break }
    }
    return next
  }

  function persist(current) {
    if (!ensureDir()) return null
    const record = buildRecord(current, { finishedAt: new Date().toISOString() })
    const fileName = recordName(current.seed)
    try {
      writeFileSync(join(recordsDir, fileName), JSON.stringify(record, null, 2) + '\n', 'utf8')
    } catch (error) {
      lastError = 'record write failed: ' + String((error && error.message) || error)
      return null
    }
    totals = addRecord(totals, record)
    writeTotals(totals)
    prune()
    return { name: fileName, hash: hashState(current) }
  }

  // Records are ordered by write time, never by file name: the name starts with
  // the seed, so "100-2026…" sorts before "759487739-2026…" and name order
  // would prune the newest hand first.
  function recordFiles() {
    try {
      return readdirSync(recordsDir)
        .filter((file) => file.endsWith('.json'))
        .map(function (file) {
          let mtime = 0
          try {
            mtime = statSync(join(recordsDir, file)).mtimeMs
          } catch (error) {
            mtime = 0
          }
          return { file: file, mtime: mtime }
        })
        .sort(function (a, b) { return a.mtime - b.mtime })
    } catch (error) {
      return []
    }
  }

  function prune() {
    const files = recordFiles()
    for (const entry of files.slice(0, Math.max(0, files.length - RECORDS_KEEP))) {
      try {
        unlinkSync(join(recordsDir, entry.file))
      } catch (error) {
        // keep going: pruning is housekeeping, not correctness
      }
    }
  }

  function listRecords() {
    if (!existsSync(recordsDir)) return []
    return recordFiles()
      .reverse()
      .slice(0, 20)
      .map(function (entry) {
        const file = entry.file
        let meta = null
        try {
          const parsed = JSON.parse(readFileSync(join(recordsDir, file), 'utf8'))
          const winners = (parsed && parsed.stats && parsed.stats.winners) || []
          meta = {
            seed: parsed && parsed.seed,
            at: parsed && parsed.finishedAt,
            winners: winners.map(function (winner) { return winner.seat }),
            points: (parsed && parsed.stats && parsed.stats.perSeat || []).map(function (row) { return row.points }),
          }
        } catch (error) {
          meta = { seed: null, at: null, winners: [], points: [] }
        }
        return Object.assign({ name: file }, meta)
      })
  }

  // `hash` only describes the game state, so a record whose seedWall or event
  // list was edited after the fact would still verify. When the caller hands
  // those fields back, compare them with what the engine rebuilds.
  function sameNumberList(left, right) {
    if (!Array.isArray(left) || !Array.isArray(right) || left.length !== right.length) return false
    for (let i = 0; i < left.length; i += 1) {
      if (left[i] !== right[i]) return false
    }
    return true
  }

  function sameEvents(left, right) {
    if (!Array.isArray(left) || !Array.isArray(right) || left.length !== right.length) return false
    for (let i = 0; i < left.length; i += 1) {
      const a = left[i]
      const b = right[i]
      if (!a || !b) return false
      if (a.i !== b.i || a.type !== b.type || a.seat !== b.seat || a.tile !== b.tile || a.text !== b.text) return false
    }
    return true
  }

  function statePayload() {
    return {
      ok: true,
      game: game ? snapshot(game) : null,
      stats: totals,
      records: listRecords(),
      rules: game ? game.rules : sanitiseRules(settings.rules),
      record: recordInfo,
      error: lastError,
    }
  }

  // Seed choice: an explicit number wins, a string is hashed, otherwise the
  // clock. Every new hand shows its seed, so a hand can always be repeated.
  function seedFrom(input) {
    if (Number.isInteger(input) && input >= 0) return input >>> 0
    if (typeof input === 'string' && input.trim().length > 0) {
      const numeric = Number(input.trim())
      if (Number.isInteger(numeric) && numeric >= 0) return numeric >>> 0
      return seedFromString(input.trim())
    }
    return (Date.now() % 1000000000) >>> 0
  }

  ctx.effect(function () {
    let disposeRoute
    try {
      disposeRoute = ctx.webServer.register({
        kind: 'prefix',
        path: API,
        handler: async function (req, res) {
          try {
            const method = methodFromUrl(req.url)
            const query = queryFromUrl(req.url)
            if (req.method === 'GET' && (method === 'state' || method === '')) {
              sendJson(res, 200, statePayload())
              return
            }
            if (req.method === 'GET' && method === 'records') {
              sendJson(res, 200, { ok: true, records: listRecords() })
              return
            }
            if (req.method === 'GET' && method === 'record') {
              const fileName = String(query.get('name') || '')
              if (!/^[0-9]+-[0-9]{8}-[0-9]{6}\.json$/.test(fileName)) {
                sendJson(res, 400, { ok: false, error: 'invalid record name' })
                return
              }
              try {
                const text = readFileSync(join(recordsDir, fileName), 'utf8')
                res.statusCode = 200
                res.setHeader('content-type', 'application/json; charset=utf-8')
                res.setHeader('content-disposition', 'attachment; filename="dsh-mahjong-' + fileName + '"')
                res.setHeader('cache-control', 'no-store')
                res.end(text)
              } catch (error) {
                sendJson(res, 404, { ok: false, error: 'record not found' })
              }
              return
            }
            if (req.method !== 'POST') {
              sendJson(res, 405, { ok: false, error: 'method not allowed' })
              return
            }
            const body = await readBody(req)
            if (body === null) {
              sendJson(res, 400, { ok: false, error: 'invalid JSON body' })
              return
            }

            if (method === 'new') {
              const seed = seedFrom(body.seed)
              const rules = sanitiseRules(body.rules)
              game = advance(createGame({ seed: seed, humanSeat: 0, rules: rules }))
              recordInfo = null
              lastError = ''
              sendJson(res, 200, { ok: true, game: snapshot(game), seed: seed, stats: totals })
              return
            }

            if (method === 'action') {
              if (!game) {
                sendJson(res, 409, { ok: false, error: 'no game in progress' })
                return
              }
              if (isOver(game)) {
                sendJson(res, 409, { ok: false, error: 'game already finished' })
                return
              }
              const action = actionFromBody(body)
              if (!action) {
                sendJson(res, 400, { ok: false, error: 'invalid action' })
                return
              }
              const result = applyAction(game, action)
              if (!result.ok) {
                sendJson(res, 400, { ok: false, error: result.error || 'illegal action', game: snapshot(game) })
                return
              }
              game = advance(result.game)
              if (isOver(game)) recordInfo = recordInfo || persist(game)
              sendJson(res, 200, { ok: true, game: snapshot(game), record: recordInfo })
              return
            }

            if (method === 'autoplay') {
              if (!game || isOver(game)) {
                sendJson(res, 409, { ok: false, error: 'no playable game' })
                return
              }
              const steps = Number.isInteger(body.steps) ? Math.max(1, Math.min(600, body.steps)) : 400
              for (let i = 0; i < steps && !isOver(game) && needsHuman(game); i += 1) {
                const rand = mulberry32((game.seed ^ Math.imul(game.event + 1, 2654435761)) >>> 0)
                const choice = chooseAction(game, game.humanSeat, rand)
                if (!choice) break
                const result = applyAction(game, choice)
                if (!result.ok) {
                  lastError = 'autoplay rejected its own action: ' + (result.error || 'unknown')
                  break
                }
                game = advance(result.game)
              }
              if (isOver(game)) recordInfo = recordInfo || persist(game)
              sendJson(res, 200, { ok: true, game: snapshot(game), record: recordInfo })
              return
            }

            if (method === 'replay') {
              const seed = seedFrom(body.seed)
              const humanSeat = Number.isInteger(body.humanSeat) ? body.humanSeat : 0
              const rules = sanitiseRules(body.rules)
              const humanActions = Array.isArray(body.humanActions) ? body.humanActions.filter(isPlainObject) : []
              const upto = Number.isInteger(body.upto) ? Math.max(0, Math.min(100000, body.upto)) : undefined
              // Verify against the *whole* hand even when the caller only wants
              // a frame of it: `verified` must answer "does this record replay
              // to the recorded hash", never "is this frame the end".
              const full = replayGame({ seed: seed, humanSeat: humanSeat, rules: rules, humanActions: humanActions })
              const replayed = upto === undefined ? full : replayGame({
                seed: seed, humanSeat: humanSeat, rules: rules, humanActions: humanActions, upto: upto,
              })
              const expected = typeof body.hash === 'string' ? body.hash : null
              const finalHash = full.finalHash || hashState(full.game)
              const wallVerified = Array.isArray(body.seedWall) ? sameNumberList(body.seedWall, full.game.seedWall) : null
              const eventsVerified = Array.isArray(body.events) ? sameEvents(body.events, full.game.events) : null
              sendJson(res, 200, {
                ok: true,
                game: snapshot(replayed.game, { reveal: true }),
                eventCount: full.eventCount,
                hash: finalHash,
                wallVerified: wallVerified,
                eventsVerified: eventsVerified,
                verified:
                  expected === null
                    ? null
                    : expected === finalHash && wallVerified !== false && eventsVerified !== false,
              })
              return
            }

            sendJson(res, 404, { ok: false, error: 'unknown method' })
          } catch (error) {
            lastError = String((error && error.message) || error)
            sendJson(res, 500, { ok: false, error: lastError })
          }
        },
      })
    } catch (error) {
      disposeRoute = undefined
      lastError = 'webServer registration failed: ' + String((error && error.message) || error)
    }
    return function () {
      if (typeof disposeRoute === 'function') disposeRoute()
    }
  })
}
