// 定缺约束（A1 回归）：缺门牌不能碰 / 明杠 / 暗杠 / 补杠。
// 缺门牌一旦进了副露，hand.js 会永远判不和，流局还会按花猪结算，等于把玩家锁死。

import { strict as assert } from 'node:assert'
import test from 'node:test'
import {
  applyAction,
  createGame,
  legalActions,
  needsHuman,
  step,
} from '../src/engine/game.js'

// suit 0=万 1=条 2=筒，rank 1..9。
const tile = (suit, rank) => suit * 9 + (rank - 1)
const T5W = tile(0, 5)
const T5T = tile(1, 5)

// 13 张不重复的填充牌，避开 target 所在花色，保证 1/3 号位不会成为碰 / 杠候选。
function filler(avoidSuit) {
  const out = []
  for (let suit = 0; suit < 3; suit += 1) {
    if (suit === avoidSuit) continue
    for (let rank = 1; rank <= 9 && out.length < 13; rank += 1) out.push(tile(suit, rank))
  }
  return out
}

// 2 号位只留一张 target、并且定缺 target 的花色 → chooseDiscard 的第一个规则（定缺必打）只能选出它。
function aiHandDiscarding(target) {
  const suit = Math.floor(target / 9)
  const out = [target]
  for (let offset = 1; out.length < 13; offset += 1) {
    out.push(tile((suit + 1 + (offset % 2)) % 3, ((offset * 2) % 9) + 1))
  }
  return out
}

// 通用搭台：默认 2 号位出牌，缺门 / 手牌 / 副露都可以覆盖。
function setup(options) {
  const opts = options || {}
  const game = createGame({ seed: opts.seed === undefined ? 41 : opts.seed })
  game.seats.forEach((seat) => {
    seat.lack = opts.lack === undefined ? 0 : opts.lack
  })
  const lacks = opts.lacks || {}
  for (const key of Object.keys(lacks)) game.seats[Number(key)].lack = lacks[key]
  game.phase = 'play'
  game.turn = opts.turn === undefined ? 2 : opts.turn
  game.needsDraw = false
  game.drawn = opts.drawn === undefined ? null : opts.drawn
  const hands = opts.hands || {}
  for (const key of Object.keys(hands)) game.seats[Number(key)].hand = hands[key].slice()
  if (opts.melds) game.seats[0].melds = opts.melds.map((meld) => ({ ...meld }))
  return game
}

test('定缺万 + 手里两张 5万：别家打 5万不能碰，伪造的碰也会被拒', () => {
  const game = setup({
    lacks: { 0: 0, 2: 0 },
    hands: {
      0: [
        tile(0, 1), T5W, T5W, tile(0, 9),
        tile(1, 1), tile(1, 3), tile(1, 5), tile(1, 7), tile(1, 9),
        tile(2, 2), tile(2, 4), tile(2, 6), tile(2, 8),
      ],
      1: filler(0),
      2: aiHandDiscarding(T5W),
      3: filler(0),
    },
  })

  const after = step(game)
  assert.equal(after.claim.tile, T5W, '2 号位应该打出 5万')
  assert.deepEqual(after.claim.pengSeats, [], '缺门牌不进碰候选')
  assert.deepEqual(after.claim.gangSeats, [], '缺门牌不进杠候选')
  const actions = legalActions(after)
  assert.equal(actions.some((action) => action.type === 'peng'), false, '不能给出「碰 5万」')
  assert.equal(actions.some((action) => /碰/.test(action.label || '')), false)
  const forged = applyAction(after, { type: 'peng' })
  assert.equal(forged.ok, false, '伪造的缺门碰也必须被拒')
})

test('定缺万 + 手里三张 5万：别家打 5万不能明杠', () => {
  const game = setup({
    lacks: { 0: 0, 2: 0 },
    hands: {
      0: [
        tile(0, 1), T5W, T5W, T5W, tile(0, 9),
        tile(1, 1), tile(1, 3), tile(1, 5), tile(1, 7),
        tile(2, 2), tile(2, 4), tile(2, 6), tile(2, 8),
      ],
      1: filler(0),
      2: aiHandDiscarding(T5W),
      3: filler(0),
    },
  })

  const after = step(game)
  assert.equal(after.claim.tile, T5W)
  assert.deepEqual(after.claim.gangSeats, [], '缺门牌不进杠候选')
  assert.deepEqual(after.claim.pengSeats, [])
  const actions = legalActions(after)
  assert.equal(actions.some((action) => action.type === 'gang'), false)
  assert.equal(applyAction(after, { type: 'gang', gangKind: 'ming', tile: T5W }).ok, false)
})

test('定缺万 + 手里四张 5万：不给暗杠；坏状态下也不给补杠', () => {
  const anGang = setup({
    lacks: { 0: 0 },
    turn: 0,
    drawn: tile(2, 9),
    hands: {
      0: [
        tile(0, 1), T5W, T5W, T5W, T5W, tile(0, 9),
        tile(1, 1), tile(1, 3), tile(1, 5),
        tile(2, 2), tile(2, 4), tile(2, 6), tile(2, 8),
      ],
    },
  })
  const actions = legalActions(anGang)
  assert.equal(actions.some((action) => action.type === 'discard'), true, '先确认这是一手可出牌的正常局面')
  assert.equal(actions.some((action) => action.type === 'gang'), false, '缺门四张不能暗杠')
  assert.equal(applyAction(anGang, { type: 'gang', gangKind: 'an', tile: T5W }).ok, false)

  // 兜底：即使副露里已经存在缺门碰（历史坏数据），也不提供补杠。
  const buGang = setup({
    lacks: { 0: 0 },
    turn: 0,
    drawn: tile(2, 9),
    melds: [{ kind: 'peng', tile: T5W, from: 'discard' }],
    hands: {
      0: [
        T5W, tile(0, 1), tile(0, 9),
        tile(1, 1), tile(1, 3), tile(1, 5),
        tile(2, 2), tile(2, 4), tile(2, 6), tile(2, 8),
      ],
    },
  })
  const buActions = legalActions(buGang)
  assert.equal(buActions.some((action) => action.type === 'discard'), true)
  assert.equal(
    buActions.some((action) => action.type === 'gang' && action.gangKind === 'bu'),
    false,
    '缺门牌不能补杠',
  )
  assert.equal(applyAction(buGang, { type: 'gang', gangKind: 'bu', tile: T5W }).ok, false)
})

test('正例：定缺万时 5条 照样能碰，非缺门的补杠也不被误伤', () => {
  const game = setup({
    lacks: { 0: 0, 2: 1 },
    hands: {
      0: [
        tile(0, 1), tile(0, 3), tile(0, 5), tile(0, 7), tile(0, 9),
        T5T, T5T, tile(1, 1), tile(1, 3),
        tile(2, 2), tile(2, 4), tile(2, 6), tile(2, 8),
      ],
      1: filler(1),
      2: aiHandDiscarding(T5T),
      3: filler(1),
    },
  })

  const after = step(game)
  assert.equal(after.claim.tile, T5T, '2 号位应该打出 5条')
  assert.deepEqual(after.claim.pengSeats, [0], '非缺门的碰必须保留')
  assert.equal(needsHuman(after), true)
  const peng = applyAction(after, { type: 'peng' })
  assert.equal(peng.ok, true)
  assert.deepEqual(peng.game.seats[0].melds.map((meld) => [meld.kind, meld.tile]), [['peng', T5T]])

  const bu = setup({
    lacks: { 0: 0 },
    turn: 0,
    drawn: tile(2, 9),
    melds: [{ kind: 'peng', tile: T5T, from: 'discard' }],
    hands: {
      0: [
        T5T, tile(0, 1), tile(0, 3), tile(0, 5), tile(0, 7), tile(0, 9),
        tile(1, 1), tile(2, 2), tile(2, 4), tile(2, 6),
      ],
    },
  })
  assert.equal(
    legalActions(bu).some((action) => action.type === 'gang' && action.gangKind === 'bu' && action.tile === T5T),
    true,
    '非缺门的补杠不能被误伤',
  )
})
