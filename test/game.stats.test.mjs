// 统计：单局统计、放铳/听牌/花猪，以及跨局累计（纯函数）。

import { strict as assert } from 'node:assert'
import test from 'node:test'
import { applyAction, createGame, legalActions, step } from '../src/engine/game.js'
import { addRecord, emptyTotals, gameStats } from '../src/engine/stats.js'
import { buildRecord } from '../src/engine/replay.js'
import { autoplayGame } from './helpers/autoplay.mjs'

const tile = (suit, rank) => suit * 9 + (rank - 1)

function thirteenWaitingTongOne() {
  return [
    tile(0, 1), tile(0, 2), tile(0, 3), tile(0, 4), tile(0, 5),
    tile(0, 6), tile(0, 7), tile(0, 8), tile(0, 9),
    tile(2, 5), tile(2, 5), tile(2, 1), tile(2, 1),
  ]
}

function discardWinGame() {
  const game = createGame({ seed: 9 })
  game.phase = 'claim'
  game.turn = 3
  game.needsDraw = false
  game.drawn = null
  for (const seat of game.seats) seat.lack = 1
  game.seats[0].hand = thirteenWaitingTongOne()
  game.seats[2].discards = [tile(2, 1)]
  game.claim = {
    tile: tile(2, 1),
    from: 2,
    afterGang: false,
    huSeats: [0],
    gangSeats: [],
    pengSeats: [],
    passed: [],
  }
  const applied = applyAction(game, { type: 'hu' })
  assert.equal(applied.ok, true)
  return applied.game
}

test('emptyTotals：可 JSON 落盘的零值', () => {
  const totals = emptyTotals()
  assert.equal(totals.hands, 0)
  assert.equal(totals.wins, 0)
  assert.equal(totals.selfDraws, 0)
  assert.equal(totals.dealIns, 0)
  assert.equal(totals.fanTotal, 0)
  assert.equal(totals.fanAverage, 0)
  assert.equal(totals.lastAt, null)
  assert.equal(totals.perSeat.length, 4)
  assert.deepEqual(totals.perSeat.map((row) => row.seat), [0, 1, 2, 3])
  assert.equal(typeof JSON.stringify(totals), 'string')
})

test('gameStats：点炮的净分、放铳统计与番数', () => {
  const stats = gameStats(discardWinGame())

  assert.equal(stats.hands, 1)
  assert.deepEqual(stats.perSeat.map((row) => row.points), [1, 0, -1, 0])
  assert.equal(stats.perSeat[0].wins, 1)
  assert.equal(stats.perSeat[0].selfDraws, 0)
  assert.equal(stats.perSeat[0].fanTotal, 1)
  assert.equal(stats.perSeat[0].wasTenpai, true)
  assert.equal(stats.perSeat[2].dealIns, 1)
  assert.equal(stats.perSeat[1].dealIns, 0)

  assert.equal(stats.winners.length, 1)
  assert.equal(stats.winners[0].seat, 0)
  assert.equal(stats.winners[0].selfDraw, false)
  assert.equal(stats.winners[0].from, 2)
  assert.equal(stats.winners[0].fan, 1)
  assert.deepEqual(stats.winners[0].patterns, ['平胡'])

  assert.equal(stats.dealIns.length, 1)
  assert.deepEqual(stats.dealIns[0], { seat: 2, tile: tile(2, 1), victim: 0 })
  assert.equal(stats.fanTotal, 1)
  assert.equal(stats.fanAverage, 1)
  assert.equal(stats.tenpaiSeats.length, 0)
  assert.equal(stats.huaZhuSeats.length, 0)
})

test('gameStats：自摸由三个未离场玩家各付 points', () => {
  const game = createGame({ seed: 12 })
  game.phase = 'play'
  game.turn = 0
  game.needsDraw = false
  game.drawn = tile(2, 1)
  for (const seat of game.seats) seat.lack = 1
  game.seats[0].hand = thirteenWaitingTongOne().concat([tile(2, 1)])
  const huAction = legalActions(game).find((action) => action.type === 'hu')
  assert.ok(huAction, '自摸必须出现在合法动作里')
  const applied = applyAction(game, huAction)
  assert.equal(applied.ok, true)

  const stats = gameStats(applied.game)
  assert.equal(stats.winners[0].selfDraw, true)
  assert.equal(stats.winners[0].fan, 2, '平胡 1 + 自摸 1')
  assert.equal(stats.perSeat[0].points, 6, '三家各付 2')
  assert.deepEqual(stats.perSeat.map((row) => row.selfDraws), [1, 0, 0, 0])
  assert.deepEqual(stats.perSeat.map((row) => row.points), [6, -2, -2, -2])
  assert.equal(stats.dealIns.length, 0)
})

test('gameStats：流局时听牌与花猪座位', () => {
  const game = createGame({ seed: 13 })
  game.phase = 'play'
  game.turn = 0
  game.needsDraw = true
  game.drawn = null
  game.wall = []
  game.seats[0].hand = [
    tile(0, 1), tile(0, 2), tile(0, 3), tile(0, 4), tile(0, 5),
    tile(0, 6), tile(0, 7), tile(0, 8), tile(0, 9),
    tile(1, 1), tile(1, 2), tile(2, 1), tile(2, 2),
  ]
  game.seats[0].lack = 0
  game.seats[1].hand = thirteenWaitingTongOne()
  game.seats[1].lack = 1
  game.seats[2].hand = [
    tile(0, 1), tile(0, 2), tile(0, 3), tile(0, 4), tile(0, 5),
    tile(0, 6), tile(0, 7), tile(0, 8), tile(0, 9),
    tile(1, 1), tile(1, 2), tile(1, 3), tile(1, 4),
  ]
  game.seats[2].lack = 1
  game.seats[3].hand = [
    tile(1, 1), tile(1, 2), tile(1, 3), tile(1, 4), tile(1, 5),
    tile(1, 6), tile(1, 7), tile(1, 8), tile(1, 9),
    tile(2, 1), tile(2, 2), tile(2, 3), tile(2, 4),
  ]
  game.seats[3].lack = 0

  const finished = step(game)
  assert.equal(finished.result.reason, 'wall-empty')
  const stats = finished.result.stats
  assert.deepEqual(stats.tenpaiSeats, [1, 3])
  assert.deepEqual(stats.huaZhuSeats, [0])
  assert.deepEqual(stats.perSeat.map((row) => row.tenpaiAtEnd), [false, true, false, true])
  assert.deepEqual(stats.perSeat.map((row) => row.points), [-32, 16, 0, 16])
  assert.equal(stats.perSeat.reduce((sum, row) => sum + row.points, 0), 0)
})

test('addRecord：纯函数累计两局牌谱', () => {
  const firstRecord = buildRecord(autoplayGame(createGame({ seed: 14 })).game, {
    finishedAt: '2026-11-27T06:00:00.000Z',
  })
  const secondRecord = buildRecord(autoplayGame(createGame({ seed: 15 })).game, {
    finishedAt: '2026-11-27T07:00:00.000Z',
  })
  assert.equal(firstRecord.stats.perSeat.length, 4)

  const zero = emptyTotals()
  const zeroSnapshot = JSON.stringify(zero)
  const once = addRecord(zero, firstRecord)
  assert.equal(JSON.stringify(zero), zeroSnapshot, 'addRecord 不能修改入参')
  assert.equal(once.hands, 1)
  assert.equal(once.perSeat.length, 4)
  assert.equal(once.lastAt, '2026-11-27T06:00:00.000Z')
  assert.equal(once.wins, firstRecord.stats.winners.length)
  assert.equal(once.selfDraws, firstRecord.stats.winners.filter((winner) => winner.selfDraw).length)
  assert.equal(once.dealIns, firstRecord.stats.dealIns.length)
  assert.equal(once.fanTotal, firstRecord.stats.fanTotal)
  assert.deepEqual(
    once.perSeat.map((row) => row.points),
    firstRecord.stats.perSeat.map((row) => row.points),
  )
  assert.equal(
    once.perSeat.reduce((sum, row) => sum + row.points, 0),
    0,
  )

  const onceSnapshot = JSON.stringify(once)
  const twice = addRecord(once, secondRecord)
  assert.equal(JSON.stringify(once), onceSnapshot, '第二次累计不能改第一次的结果')
  assert.equal(twice.hands, 2)
  assert.equal(twice.lastAt, '2026-11-27T07:00:00.000Z')
  for (let seat = 0; seat < 4; seat += 1) {
    assert.equal(
      twice.perSeat[seat].points,
      firstRecord.stats.perSeat[seat].points + secondRecord.stats.perSeat[seat].points,
    )
    assert.equal(
      twice.perSeat[seat].hands,
      2,
    )
  }
  assert.equal(
    twice.wins,
    firstRecord.stats.winners.length + secondRecord.stats.winners.length,
  )
  const wins = twice.wins
  assert.equal(twice.fanAverage, wins > 0 ? Math.round((twice.fanTotal / wins) * 100) / 100 : 0)
})

test('gameStats：一炮多响只算 1 次出铳；累计 points 是本局和牌总分', () => {
  const game = createGame({ seed: 21 })
  game.phase = 'claim'
  game.turn = 3
  game.needsDraw = false
  game.drawn = null
  for (const seat of game.seats) seat.lack = 1
  game.seats[0].hand = thirteenWaitingTongOne()
  game.seats[1].hand = thirteenWaitingTongOne()
  game.seats[2].discards = [tile(2, 1)]
  game.claim = {
    tile: tile(2, 1),
    from: 2,
    afterGang: false,
    huSeats: [0, 1],
    gangSeats: [],
    pengSeats: [],
    passed: [],
  }
  let next = applyAction(game, { type: 'hu' }).game
  next = step(next)
  assert.deepEqual(next.winners.map((winner) => winner.seat), [0, 1])

  const stats = gameStats(next)
  assert.equal(stats.winners.length, 2)
  // 同一张弃牌被两家胡，只能算 2 号位出铳 1 次。
  assert.equal(stats.dealIns.length, 1)
  assert.deepEqual(stats.dealIns[0], { seat: 2, tile: tile(2, 1), victim: 0 })
  assert.deepEqual(stats.perSeat.map((row) => row.dealIns), [0, 0, 1, 0])

  const totals = addRecord(emptyTotals(), { stats, finishedAt: '2026-11-27T08:00:00.000Z' })
  assert.equal(totals.dealIns, 1)
  assert.equal(totals.perSeat[2].dealIns, 1)
  assert.equal(totals.wins, 2)
  // 顶层 points 是「本局和牌总分」，不是各座净分之和（净分零和，加起来恒为 0）。
  const winPoints = stats.winners.reduce((sum, winner) => sum + winner.points, 0)
  assert.ok(winPoints > 0)
  assert.equal(totals.points, winPoints)
  assert.equal(totals.perSeat.reduce((sum, row) => sum + row.points, 0), 0)
})

