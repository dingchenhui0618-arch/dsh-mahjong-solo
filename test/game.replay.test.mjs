// 复盘：只喂 seed + humanActions 重算整局，hash 必须与牌谱一致。

import { strict as assert } from 'node:assert'
import test from 'node:test'
import {
  applyAction,
  createGame,
  hashState,
  isOver,
  legalActions,
  needsHuman,
  snapshot,
  step,
} from '../src/engine/game.js'
import { chooseAction } from '../src/engine/ai.js'
import { mulberry32 } from '../src/engine/rng.js'
import { buildRecord, replayGame } from '../src/engine/replay.js'
import { autoplayGame, tileTotal } from './helpers/autoplay.mjs'

function finishedGame(seed) {
  return autoplayGame(createGame({ seed })).game
}

test('snapshot 契约：字段齐全、players 四家、waits 带 remaining', () => {
  const game = createGame({ seed: 31 })
  const snap = snapshot(game)

  assert.equal(snap.seed, 31)
  assert.equal(snap.humanSeat, 0)
  assert.equal(snap.dealer, game.dealer)
  assert.equal(snap.phase, 'lack')
  assert.equal(snap.turn, game.dealer)
  assert.equal(snap.event, 0)
  assert.equal(snap.wallCount, 56)
  assert.deepEqual(snap.rules, game.rules)
  assert.equal(Array.isArray(snap.hand), true)
  assert.equal(snap.hand.length, 13)

  assert.equal(snap.players.length, 4)
  for (const player of snap.players) {
    assert.equal(typeof player.seat, 'number')
    assert.equal(typeof player.isHuman, 'boolean')
    assert.equal(typeof player.handCount, 'number')
    assert.equal(Array.isArray(player.melds), true)
    assert.equal(Array.isArray(player.discards), true)
    assert.equal(typeof player.points, 'number')
    assert.equal(typeof player.left, 'boolean')
    assert.equal(typeof player.waiting, 'boolean')
  }
  assert.equal(snap.players[0].isHuman, true)
  assert.equal(Array.isArray(snap.players[0].hand), true)
  assert.equal(snap.players[1].hand, null, '未亮牌时 AI 手牌必须是 null')

  assert.equal(snap.claim, null)
  assert.equal(Array.isArray(snap.waits), true)
  assert.equal(Array.isArray(snap.actions), true)
  assert.equal(snap.actions.length, 3, '定缺阶段有三个选项')
  assert.ok(snap.actions.every((action) => typeof action.label === 'string' && action.label.length > 0))
  assert.equal(Array.isArray(snap.events), true)
  assert.equal(snap.result, null)
  assert.ok(snap.stats && Array.isArray(snap.stats.perSeat))
  assert.match(snap.hash, /^[0-9a-f]{64}$/)
  assert.equal(snap.hash, hashState(game))

  // 13 张听牌手 -> waits 里每项都有 remaining。
  const ready = createGame({ seed: 31 })
  ready.phase = 'play'
  ready.turn = 1
  ready.needsDraw = false
  ready.drawn = null
  ready.seats[0].lack = 2
  ready.seats[0].hand = [
    0, 1, 2, 3, 4, 5, 6, 7, 8, // 万 123456789
    9, 10, 11, 12, // 条 1234
  ]
  const readySnap = snapshot(ready)
  assert.deepEqual(readySnap.waits.map((wait) => wait.tile), [9, 12])
  assert.ok(readySnap.waits.every((wait) => wait.remaining >= 0 && wait.remaining <= 4))
})

test('牌谱字段完整，并且 3 个 seed 的整局 hash 都能被复盘复现', () => {
  const seeds = [101, 202, 303]
  for (const seed of seeds) {
    const game = finishedGame(seed)
    assert.equal(isOver(game), true)
    const finishedAt = '2026-11-27T05:00:00.000Z'
    const record = buildRecord(game, { finishedAt })

    assert.equal(record.app, 'dsh-mahjong-solo')
    assert.equal(record.version, 1)
    assert.equal(record.seed, seed)
    assert.equal(record.humanSeat, 0)
    assert.deepEqual(record.rules, game.rules)
    assert.equal(record.finishedAt, finishedAt)
    assert.equal(typeof record.createdAt, 'string')
    assert.ok(Array.isArray(record.humanActions) && record.humanActions.length > 0)
    assert.ok(Array.isArray(record.events) && record.events.length === game.event)
    assert.equal(record.seedWall.length, 108)
    assert.match(record.hash, /^[0-9a-f]{64}$/)
    assert.equal(record.hash, hashState(game))
    assert.ok(record.result && record.result.reason)
    assert.ok(record.stats && Array.isArray(record.stats.perSeat))
    assert.equal(record.events.length, game.events.length)
    assert.equal(record.seedWall.length, 108)
    assert.equal(tileTotal(game), 108)
    // 牌谱必须能直接落盘。
    assert.equal(typeof JSON.stringify(record), 'string')

    const replayed = replayGame({
      seed: record.seed,
      humanSeat: record.humanSeat,
      rules: record.rules,
      humanActions: record.humanActions,
    })
    assert.equal(replayed.finalHash, record.hash, 'seed ' + seed + ' 复盘 hash 不一致')
    assert.equal(replayed.eventCount, record.events.length)
    assert.equal(replayed.spentActions, record.humanActions.length)
    assert.equal(isOver(replayed.game), true)
    assert.equal(replayed.game.result.reason, record.result.reason)
    assert.deepEqual(
      replayed.game.result.stats.perSeat.map((row) => row.points),
      record.stats.perSeat.map((row) => row.points),
    )
    assert.equal(replayed.snapshot.hash, record.hash)
    assert.equal(replayed.snapshot.players.length, 4)
    assert.ok(replayed.snapshot.players.every((player) => Array.isArray(player.hand)), '复盘要亮出四家手牌')
  }
})

test('upto 按事件序号截断，事件数与牌谱一致', () => {
  const record = buildRecord(finishedGame(404))
  const middle = Math.floor(record.events.length / 2)
  assert.ok(middle > 3)

  const replayed = replayGame({
    seed: record.seed,
    humanSeat: record.humanSeat,
    rules: record.rules,
    humanActions: record.humanActions,
    upto: middle,
  })
  assert.equal(replayed.eventCount, middle)
  assert.equal(replayed.snapshot.event, middle)
  assert.equal(replayed.snapshot.events.length, middle)
  assert.equal(replayed.game.phase === 'over', false)
  assert.notEqual(replayed.finalHash, record.hash)
  assert.ok(replayed.spentActions < record.humanActions.length, '截断时不应把后面的动作喂完')
  assert.equal(replayed.game.event, replayed.game.events.length)
  assert.equal(hashState(replayed.game), replayed.finalHash)

  const zero = replayGame({
    seed: record.seed,
    humanSeat: record.humanSeat,
    rules: record.rules,
    humanActions: record.humanActions,
    upto: 0,
  })
  assert.equal(zero.eventCount, 0)
  assert.equal(zero.spentActions, 0)
  assert.equal(zero.game.phase, 'lack')
  assert.equal(zero.snapshot.event, 0)
})

test('篡改或截断 humanActions 后复盘 hash 对不上', () => {
  const record = buildRecord(finishedGame(505))

  const tampered = record.humanActions.map((action) => ({ ...action }))
  const lackIndex = tampered.findIndex((action) => action.type === 'lack')
  assert.ok(lackIndex >= 0, '整局第一个人类动作一定是定缺')
  tampered[lackIndex] = { ...tampered[lackIndex], suit: (tampered[lackIndex].suit + 1) % 3 }
  const bad = replayGame({
    seed: record.seed,
    humanSeat: record.humanSeat,
    rules: record.rules,
    humanActions: tampered,
  })
  assert.notEqual(bad.finalHash, record.hash)

  const truncated = record.humanActions.slice(0, Math.max(1, record.humanActions.length - 2))
  const short = replayGame({
    seed: record.seed,
    humanSeat: record.humanSeat,
    rules: record.rules,
    humanActions: truncated,
  })
  assert.notEqual(short.finalHash, record.hash)
  assert.equal(short.spentActions, truncated.length)
})

test('复盘不修改 humanActions / rules 入参', () => {
  const record = buildRecord(finishedGame(606))
  const actions = JSON.parse(JSON.stringify(record.humanActions))
  const rules = JSON.parse(JSON.stringify(record.rules))
  const actionsBefore = JSON.stringify(actions)
  const rulesBefore = JSON.stringify(rules)

  const replayed = replayGame({
    seed: record.seed,
    humanSeat: record.humanSeat,
    rules,
    humanActions: actions,
  })
  assert.equal(JSON.stringify(actions), actionsBefore)
  assert.equal(JSON.stringify(rules), rulesBefore)
  assert.equal(replayed.finalHash, record.hash)
})

test('不同 upto 截断点单调推进，且都停在事件序号上', () => {
  const game = finishedGame(707)
  const record = buildRecord(game)
  const total = record.events.length
  const pointsToTry = [1, 5, 10, Math.floor(total / 2)]

  let previous = -1
  for (const upto of pointsToTry) {
    const replayed = replayGame({
      seed: record.seed,
      humanSeat: record.humanSeat,
      rules: record.rules,
      humanActions: record.humanActions,
      upto,
    })
    assert.equal(replayed.eventCount, upto)
    assert.equal(replayed.snapshot.event, upto)
    assert.equal(replayed.snapshot.events.length, upto)
    assert.ok(replayed.eventCount > previous, 'upto 越大事件越多')
    previous = replayed.eventCount
    assert.notEqual(replayed.finalHash, record.hash, '截断状态不应等于终局 hash')
  }
})
