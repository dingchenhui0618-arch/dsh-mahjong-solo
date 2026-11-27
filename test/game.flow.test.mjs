// 对局流程：发牌确定性、定缺、事件计数、碰/杠/胡/过、多响、流局结算与 soak。

import { strict as assert } from 'node:assert'
import test from 'node:test'
import {
  RULE_DEFAULTS,
  applyAction,
  createGame,
  hashState,
  isOver,
  legalActions,
  needsHuman,
  snapshot,
  step,
} from '../src/engine/game.js'
import { chooseAction, chooseLack } from '../src/engine/ai.js'
import { mulberry32 } from '../src/engine/rng.js'
import { autoplayGame, tileTotal } from './helpers/autoplay.mjs'

// suit 0=万 1=条 2=筒，rank 1..9。
const tile = (suit, rank) => suit * 9 + (rank - 1)

// 万 123456789 + 筒 55 + 筒 11，定缺条；再来一张 1 筒就是 111 + 55 + 三组顺子。
function thirteenWaitingTongOne() {
  return [
    tile(0, 1), tile(0, 2), tile(0, 3), tile(0, 4), tile(0, 5),
    tile(0, 6), tile(0, 7), tile(0, 8), tile(0, 9),
    tile(2, 5), tile(2, 5), tile(2, 1), tile(2, 1),
  ]
}

// 手工搭一个 claim 局面：applyAction 只按 claim 里的座位表校验，所以这里可以
// 精确覆盖碰 / 明杠 / 胡 / 多响 / 过，不用等 soak 碰运气。
function craftedClaim(options) {
  const opts = options || {}
  const game = createGame({ seed: opts.seed === undefined ? 9 : opts.seed, rules: opts.rules })
  const from = opts.from === undefined ? 2 : opts.from
  const claimTile = opts.tile
  game.phase = 'claim'
  game.turn = (from + 1) % 4
  game.needsDraw = false
  game.drawn = null
  game.seats[from].discards = [claimTile]
  game.claim = {
    tile: claimTile,
    from: from,
    afterGang: false,
    huSeats: (opts.huSeats || []).slice(),
    gangSeats: (opts.gangSeats || []).slice(),
    pengSeats: (opts.pengSeats || []).slice(),
    passed: [],
  }
  for (const seat of game.seats) seat.lack = 1 // 定缺条，和下面构造的手牌不冲突
  const hands = opts.hands || {}
  for (const key of Object.keys(hands)) game.seats[Number(key)].hand = hands[key].slice()
  return game
}

test('同一 seed 发牌一致，不同 seed 不同；AI 立即定缺、人类留到 lack 阶段', () => {
  const first = createGame({ seed: 1234 })
  const again = createGame({ seed: 1234 })
  const other = createGame({ seed: 1235 })

  assert.deepEqual(first.seedWall, again.seedWall)
  assert.deepEqual(first.wall, again.wall)
  assert.deepEqual(first.seats.map((seat) => seat.hand), again.seats.map((seat) => seat.hand))
  assert.notDeepEqual(first.seedWall, other.seedWall)
  assert.notDeepEqual(first.wall, other.wall)

  assert.equal(first.seedWall.length, 108)
  assert.equal(first.wall.length, 56)
  assert.equal(first.seats.reduce((total, seat) => total + seat.hand.length, 0), 52)
  assert.equal(first.phase, 'lack')
  assert.equal(first.turn, first.dealer)
  assert.equal(first.seats[0].lack, null)
  assert.ok(first.seats.slice(1).every((seat) => seat.lack === 0 || seat.lack === 1 || seat.lack === 2))
  assert.equal(typeof first.createdAt, 'string')
  assert.deepEqual(RULE_DEFAULTS, { duoXiang: true, chaDaJiao: true, huaZhu: true, capFan: 8 })
})

test('定缺后进入出牌阶段；applyAction 只写一条人类事件、不自动推进', () => {
  const before = createGame({ seed: 77 })
  assert.equal(needsHuman(before), true)
  const options = legalActions(before)
  assert.deepEqual(options.map((action) => action.type), ['lack', 'lack', 'lack'])
  assert.deepEqual(options.map((action) => action.suit), [0, 1, 2])
  assert.ok(options.every((action) => /^定缺[万条筒]$/.test(action.label)))

  const applied = applyAction(before, { type: 'lack', suit: 1 })
  assert.equal(applied.ok, true)
  assert.equal(before.phase, 'lack', 'applyAction 不能修改入参')
  assert.equal(before.humanActions.length, 0)

  const game = applied.game
  assert.equal(game.phase, 'play')
  assert.equal(game.seats[0].lack, 1)
  assert.equal(game.turn, game.dealer)
  assert.equal(game.needsDraw, true)
  assert.equal(game.humanActions.length, 1)
  assert.equal(game.event, 1)
  assert.equal(game.events.length, 1)
  assert.equal(game.events[0].type, 'lack')
  assert.equal(game.events[0].human, true)

  // host 负责补齐：庄家先摸一张。
  const drawn = step(game)
  assert.equal(drawn.event, 2)
  assert.equal(drawn.events[1].type, 'draw')
  assert.equal(drawn.seats[drawn.dealer].hand.length, 14)
  for (const seat of drawn.seats) {
    if (seat.seat !== drawn.dealer) assert.equal(seat.hand.length, 13)
  }
})

test('非法动作被拒，且不改变原状态', () => {
  const game = createGame({ seed: 5 })
  const stamp = hashState(game)

  assert.equal(applyAction(game, { type: 'lack', suit: 3 }).ok, false)
  assert.equal(applyAction(game, { type: 'lack', suit: -1 }).ok, false)
  assert.equal(applyAction(game, { type: 'pass' }).ok, false)
  assert.equal(applyAction(game, { type: 'discard', tile: game.seats[0].hand[0] }).ok, false)
  assert.equal(applyAction(game, { type: 'gang', gangKind: 'an', tile: game.seats[0].hand[0] }).ok, false)
  assert.equal(hashState(game), stamp)

  const played = applyAction(game, { type: 'lack', suit: 0 }).game
  const afterLack = hashState(played)
  // 还没摸牌（或不是人类回合）时出牌 / 自摸都必须被拒。
  assert.equal(applyAction(played, { type: 'discard', tile: played.seats[0].hand[0] }).ok, false)
  assert.equal(applyAction(played, { type: 'hu' }).ok, false)
  assert.equal(hashState(played), afterLack)

  const finished = autoplayGame(createGame({ seed: 2026 })).game
  assert.equal(isOver(finished), true)
  assert.equal(applyAction(finished, { type: 'pass' }).ok, false)
})

test('人类动作计数只在 applyAction 时增加，事件序号与事件数组同步', () => {
  let game = createGame({ seed: 88 })
  game = applyAction(game, legalActions(game)[1]).game
  assert.equal(game.humanActions.length, 1)

  while (!needsHuman(game) && !isOver(game)) game = step(game)
  assert.equal(game.humanActions.length, 1, 'AI 的 step 不能写 humanActions')

  const result = autoplayGame(createGame({ seed: 2026 }))
  assert.equal(result.game.humanActions.length, result.humanMoves)
  assert.equal(result.game.event, result.game.events.length)
  assert.equal(result.game.events.filter((event) => event.human === true).length, result.humanMoves)
  assert.ok(result.game.events.length > result.humanMoves, '还必须有 AI / 摸牌 / 结算事件')
  for (let index = 0; index < result.game.events.length; index += 1) {
    assert.equal(result.game.events[index].i, index)
    assert.equal(typeof result.game.events[index].type, 'string')
    assert.equal(typeof result.game.events[index].text, 'string')
  }
})

test('chooseLack 选张数最少的一门，同分用 rand 打破', () => {
  const hand = [0, 0, 0, 9, 9, 18] // 万 3 张、条 2 张、筒 1 张
  assert.equal(chooseLack(hand, () => 0), 2)
  assert.equal(chooseLack(hand, () => 0.99), 2)

  const tied = [0, 0, 9, 9, 18, 18] // 三门各 2 张
  assert.equal(chooseLack(tied, () => 0), 0)
  assert.equal(chooseLack(tied, () => 0.5), 1)
  assert.equal(chooseLack(tied, () => 0.99), 2)
  // 同一 rand 序列必然给出同一结果。
  assert.equal(chooseLack(tied, mulberry32(42)), chooseLack(tied, mulberry32(42)))
})

test('碰：合法、拒绝非法动作、碰后必须直接出牌', () => {
  const pairFiveWan = [
    tile(0, 5), tile(0, 5),
    tile(0, 1), tile(0, 2), tile(0, 3),
    tile(1, 1), tile(1, 2), tile(1, 3),
    tile(2, 1), tile(2, 2), tile(2, 3),
    tile(2, 7), tile(2, 8),
  ]
  const game = craftedClaim({
    tile: tile(0, 5),
    pengSeats: [0],
    hands: { 0: pairFiveWan },
  })
  assert.equal(needsHuman(game), true)
  const options = legalActions(game)
  assert.deepEqual(options.map((action) => action.type), ['peng', 'pass'])
  assert.equal(options[0].label, '碰5万')

  const applied = applyAction(game, { type: 'peng' })
  assert.equal(applied.ok, true)
  const next = applied.game
  assert.equal(next.phase, 'play')
  assert.equal(next.turn, 0)
  assert.equal(next.needsDraw, false)
  assert.equal(next.drawn, null)
  assert.equal(next.seats[0].melds.length, 1)
  assert.deepEqual({ kind: next.seats[0].melds[0].kind, tile: next.seats[0].melds[0].tile }, { kind: 'peng', tile: tile(0, 5) })
  assert.equal(next.seats[0].hand.length, 11)
  assert.equal(next.seats[2].discards.length, 0, '被碰走的牌应从弃牌堆移除')
  assert.equal(next.events[next.events.length - 1].type, 'peng')
  assert.equal(next.humanActions.length, 1)

  // 碰完没有摸牌：只有出牌，没有胡 / 杠。
  assert.ok(legalActions(next).every((action) => action.type === 'discard'))
  assert.equal(applyAction(next, { type: 'hu' }).ok, false)
  assert.equal(applyAction(next, { type: 'gang', gangKind: 'an', tile: tile(0, 1) }).ok, false)

  const discard = applyAction(next, { type: 'discard', tile: tile(0, 1) })
  assert.equal(discard.ok, true)
  assert.equal(discard.game.phase, 'claim')
})

test('明杠：扣三张成副露、立即收杠分、补一张并标记杠上花', () => {
  const tripleThreeWan = [
    tile(0, 3), tile(0, 3), tile(0, 3),
    tile(0, 1), tile(0, 2), tile(0, 4),
    tile(0, 5), tile(0, 6), tile(0, 7),
    tile(1, 1), tile(1, 2), tile(1, 3), tile(1, 4),
  ]
  const game = craftedClaim({
    tile: tile(0, 3),
    gangSeats: [0],
    hands: { 0: tripleThreeWan },
  })
  const options = legalActions(game)
  assert.deepEqual(options.map((action) => action.type), ['gang', 'pass'])
  assert.equal(options[0].gangKind, 'ming')
  assert.equal(options[0].label, '明杠3万')

  const applied = applyAction(game, { type: 'gang', gangKind: 'ming' })
  assert.equal(applied.ok, true)
  let next = applied.game
  assert.equal(next.phase, 'play')
  assert.equal(next.turn, 0)
  assert.equal(next.needsDraw, true)
  assert.equal(next.pendingGang, true)
  assert.equal(next.seats[0].hand.length, 10)
  assert.equal(next.seats[0].melds.length, 1)
  assert.equal(next.seats[0].melds[0].kind, 'gang')
  const gangEntries = next.settlement.filter((entry) => entry.kind === 'gang')
  assert.equal(gangEntries.length, 3)
  assert.ok(gangEntries.every((entry) => entry.to === 0 && entry.points === 1))

  next = step(next)
  assert.equal(next.events[next.events.length - 1].type, 'draw')
  assert.equal(next.seats[0].hand.length, 11)
  assert.equal(next.drawnAfterGang, true, '杠后补的牌要标成杠上花')
})

test('胡：点炮结算、赢家离场亮牌，胡牌事件带番数', () => {
  const game = craftedClaim({
    tile: tile(2, 1),
    huSeats: [0],
    hands: { 0: thirteenWaitingTongOne() },
  })
  const options = legalActions(game)
  assert.deepEqual(options.map((action) => action.type), ['hu', 'pass'])
  assert.equal(options[0].label, '胡1筒')

  const applied = applyAction(game, { type: 'hu' })
  assert.equal(applied.ok, true)
  const next = applied.game
  assert.equal(next.winners.length, 1)
  assert.equal(next.winners[0].seat, 0)
  assert.equal(next.winners[0].selfDraw, false)
  assert.equal(next.winners[0].from, 2)
  assert.equal(next.winners[0].fan, 1)
  assert.equal(next.seats[0].left, true)
  assert.equal(next.seats[0].won, true)
  assert.equal(next.phase, 'play')
  assert.equal(next.turn, 3)
  assert.equal(next.needsDraw, true)
  const winEntry = next.settlement.find((entry) => entry.kind === 'win')
  assert.deepEqual(
    { from: winEntry.from, to: winEntry.to, points: winEntry.points },
    { from: 2, to: 0, points: 1 },
  )
  const huEvent = next.events[next.events.length - 1]
  assert.equal(huEvent.type, 'hu')
  assert.equal(huEvent.seat, 0)
  assert.equal(huEvent.fan, 1)

  // 普通快照隐藏 AI 手牌；复盘快照亮出四家。
  const mid = snapshot(next)
  assert.ok(Array.isArray(mid.players[0].hand))
  assert.equal(mid.players[1].hand, null)
  const revealed = snapshot(next, { reveal: true })
  assert.equal(revealed.players.length, 4)
  assert.ok(revealed.players.every((player) => Array.isArray(player.hand)))
})

test('一张牌多响：多响规则下人类与 AI 同时胡，两个赢家都收点炮', () => {
  const game = craftedClaim({
    tile: tile(2, 1),
    huSeats: [0, 1],
    hands: { 0: thirteenWaitingTongOne(), 1: thirteenWaitingTongOne() },
  })
  assert.equal(needsHuman(game), true)

  let next = applyAction(game, { type: 'hu' }).game
  assert.equal(next.winners.length, 1, 'applyAction 只结算人类这一下')
  assert.equal(next.phase, 'claim')
  assert.equal(needsHuman(next), false, '人类已离场，剩下的由 step 结算')

  next = step(next)
  assert.deepEqual(next.winners.map((winner) => winner.seat), [0, 1])
  const wins = next.settlement.filter((entry) => entry.kind === 'win')
  assert.equal(wins.length, 2)
  assert.ok(wins.every((entry) => entry.from === 2))
  assert.equal(next.phase, 'play')
  assert.equal(next.turn, 3)
})

test('过：人类放弃胡，step 收掉 claim 并把出牌权交给下一位', () => {
  const game = craftedClaim({
    tile: tile(2, 1),
    huSeats: [0],
    hands: { 0: thirteenWaitingTongOne() },
  })
  const passed = applyAction(game, { type: 'pass' })
  assert.equal(passed.ok, true)
  assert.equal(passed.game.events[passed.game.events.length - 1].type, 'pass')
  assert.equal(needsHuman(passed.game), false)
  assert.deepEqual(legalActions(passed.game), [])

  const next = step(passed.game)
  assert.equal(next.claim, null)
  assert.equal(next.phase, 'play')
  assert.equal(next.turn, 3)
  assert.equal(next.needsDraw, true)
})

test('流局：牌墙空结束，按花猪 / 查大叫结算', () => {
  const game = createGame({ seed: 10 })
  game.phase = 'play'
  game.turn = 0
  game.needsDraw = true
  game.drawn = null
  game.wall = []
  // 0 号三门齐全（花猪）且因定缺万不可能听牌。
  game.seats[0].hand = [
    tile(0, 1), tile(0, 2), tile(0, 3), tile(0, 4), tile(0, 5),
    tile(0, 6), tile(0, 7), tile(0, 8), tile(0, 9),
    tile(1, 1), tile(1, 2), tile(2, 1), tile(2, 2),
  ]
  game.seats[0].lack = 0
  // 1 号、3 号听牌。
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

  const beforeEvent = game.event
  const next = step(game)
  assert.equal(isOver(next), true)
  assert.equal(next.result.reason, 'wall-empty')
  assert.equal(next.event, beforeEvent + 1, '流局是一个事件')
  assert.equal(next.events[next.events.length - 1].type, 'over')

  const byKind = (kind) => next.settlement.filter((entry) => entry.kind === kind)
  assert.equal(byKind('huazhu').length, 3, '花猪赔另外三家')
  assert.ok(byKind('huazhu').every((entry) => entry.from === 0 && entry.points === 8))
  const chaDaJiao = byKind('chadajiao')
  assert.equal(chaDaJiao.length, 4, '两个未听牌 × 两个听牌')
  assert.ok(chaDaJiao.every((entry) => entry.points === 4))
  const pairs = chaDaJiao.map((entry) => entry.from + '>' + entry.to).sort()
  assert.deepEqual(pairs, ['0>1', '0>3', '2>1', '2>3'])

  const stats = next.result.stats
  assert.deepEqual(stats.tenpaiSeats, [1, 3])
  assert.deepEqual(stats.huaZhuSeats, [0])
  assert.deepEqual(stats.perSeat.map((row) => row.points), [-32, 16, 0, 16])
})

test('流局可以关闭花猪 / 查大叫', () => {
  const game = createGame({ seed: 11, rules: { huaZhu: false, chaDaJiao: false } })
  game.phase = 'play'
  game.turn = 0
  game.needsDraw = true
  game.drawn = null
  game.wall = []
  for (const seat of game.seats) {
    seat.hand = [
      tile(0, 1), tile(0, 2), tile(0, 3), tile(0, 4), tile(0, 5),
      tile(0, 6), tile(0, 7), tile(0, 8), tile(0, 9),
      tile(1, 1), tile(1, 2), tile(1, 3), tile(1, 4),
    ]
    seat.lack = 2
  }
  const next = step(game)
  assert.equal(next.result.reason, 'wall-empty')
  assert.deepEqual(next.result.settlement, [])
})

test('牌张守恒：整局每一步都是 108 张', () => {
  let game = createGame({ seed: 2026 })
  let guard = 0
  while (!isOver(game)) {
    if (needsHuman(game)) {
      const action = chooseAction(game, game.humanSeat, mulberry32((game.event + 1) >>> 0))
      const applied = applyAction(game, action)
      assert.equal(applied.ok, true, applied.error)
      game = applied.game
    } else {
      game = step(game)
    }
    assert.equal(tileTotal(game), 108, 'event ' + game.event + ' 丢了牌/多了牌')
    guard += 1
    assert.ok(guard < 5000, '整局事件数异常')
  }
  assert.equal(tileTotal(game), 108)
})

test('120 个 seed 的 soak：不抛异常、牌张守恒、事件与 hash 稳定', () => {
  for (let seed = 1; seed <= 120; seed += 1) {
    const result = autoplayGame(createGame({ seed }))
    const game = result.game
    assert.equal(isOver(game), true, 'seed ' + seed + ' 没有结束')
    assert.equal(tileTotal(game), 108, 'seed ' + seed + ' 牌张不守恒')
    assert.equal(game.event, game.events.length, 'seed ' + seed + ' 事件序号不同步')
    assert.equal(game.humanActions.length, result.humanMoves, 'seed ' + seed + ' 人类动作计数不对')
    assert.ok(game.humanActions.length > 0, 'seed ' + seed + ' 没有人类动作')

    const hash = hashState(game)
    assert.equal(hashState(game), hash, 'seed ' + seed + ' hash 不稳定')
    assert.equal(snapshot(game).hash, hash, 'seed ' + seed + ' snapshot.hash 与 hashState 不一致')
    assert.equal(hashState(game), hash, 'seed ' + seed + ' snapshot 之后 hash 变了')
    assert.match(hash, /^[0-9a-f]{64}$/)

    assert.ok(game.result && game.result.settlement, 'seed ' + seed + ' 缺少结算')
    assert.ok(Array.isArray(game.result.stats.perSeat), 'seed ' + seed + ' 缺少统计')
  }
})
