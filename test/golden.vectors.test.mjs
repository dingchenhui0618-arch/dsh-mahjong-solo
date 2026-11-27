// Golden vectors for the rules engine, computed by hand from the fan table in
// docs/ENGINE.md by the project lead rather than by the module author, so the
// implementation is checked against an independent expectation, not itself.

import { strict as assert } from 'node:assert'
import test from 'node:test'
import { evaluateWin, isSevenPairs } from '../src/engine/hand.js'
import { isTenpai, tenpaiWaits } from '../src/engine/tenpai.js'

// Helpers: tiles are typed as [suit, rank] pairs, suit 0=万 1=条 2=筒.
function tile(suit, rank) {
  return suit * 9 + (rank - 1)
}

function tiles(list) {
  return list.map(([suit, rank]) => tile(suit, rank))
}

function counts(list) {
  const out = new Array(27).fill(0)
  for (const [suit, rank] of list) out[tile(suit, rank)] += 1
  return out
}

function melds(list) {
  return list.map(([kind, suit, rank]) => ({ kind: kind, tile: tile(suit, rank) }))
}

function evaluate(hand, options) {
  const opts = options || {}
  return evaluateWin({
    counts: counts(hand),
    melds: opts.melds || [],
    lackSuit: opts.lackSuit === undefined ? 2 : opts.lackSuit,
    selfDraw: opts.selfDraw === true,
    flags: opts.flags || {},
  })
}

// --- 和牌结构 ---------------------------------------------------------------

test('平胡：四组顺子 + 一对将，1 番 1 分', () => {
  const hand = [
    [0, 1], [0, 2], [0, 3], [0, 4], [0, 5], [0, 6], [0, 7], [0, 8], [0, 9],
    [2, 1], [2, 1], [2, 1], [2, 5], [2, 5],
  ]
  const result = evaluate(hand, { lackSuit: 1 })
  assert.ok(result, '应当和牌')
  assert.equal(result.fan, 1)
  assert.equal(result.points, 1)
  assert.deepEqual(result.patterns, ['平胡'])
  assert.equal(result.pureSuit, false)
  assert.equal(result.allTriplets, false)
  assert.equal(result.sevenPairs, false)
})

test('对对胡：四组刻子 + 一对将，2 番 2 分', () => {
  const hand = [
    [0, 1], [0, 1], [0, 1], [0, 2], [0, 2], [0, 2], [0, 3], [0, 3], [0, 3],
    [0, 4], [0, 4], [0, 4], [2, 5], [2, 5],
  ]
  const result = evaluate(hand, { lackSuit: 1 })
  assert.ok(result)
  assert.equal(result.fan, 2)
  assert.equal(result.points, 2)
  assert.deepEqual(result.patterns, ['对对胡'])
  assert.equal(result.allTriplets, true)
})

test('七对：七组对子，4 番 8 分', () => {
  const hand = [
    [0, 1], [0, 1], [0, 2], [0, 2], [0, 3], [0, 3], [0, 4], [0, 4],
    [1, 5], [1, 5], [1, 6], [1, 6], [1, 7], [1, 7],
  ]
  const result = evaluate(hand, { lackSuit: 2 })
  assert.ok(result)
  assert.equal(result.fan, 4)
  assert.equal(result.points, 8)
  assert.deepEqual(result.patterns, ['七对'])
  assert.equal(result.sevenPairs, true)
  assert.equal(isSevenPairs(counts(hand)), true)
})

test('龙七对：七对里带一组四张同牌，8 番 128 分且不重复计根', () => {
  const hand = [
    [0, 1], [0, 1], [0, 1], [0, 1], [0, 2], [0, 2], [0, 3], [0, 3],
    [1, 4], [1, 4], [1, 5], [1, 5], [1, 6], [1, 6],
  ]
  const result = evaluate(hand, { lackSuit: 2 })
  assert.ok(result)
  assert.equal(result.fan, 8)
  assert.equal(result.points, 128)
  assert.deepEqual(result.patterns, ['龙七对'])
  assert.equal(result.quads, 0, '龙七对自带的那组四张不再算根')
})

test('清一色：同一花色，平胡 + 4 番 = 5 番 16 分', () => {
  const hand = [
    [0, 1], [0, 2], [0, 3], [0, 2], [0, 3], [0, 4], [0, 4], [0, 5], [0, 6],
    [0, 7], [0, 8], [0, 9], [0, 5], [0, 5],
  ]
  // 123 + 234 + 456 + 789 + 55
  const result = evaluate(hand, { lackSuit: 1 })
  assert.ok(result)
  assert.equal(result.pureSuit, true)
  assert.equal(result.fan, 5)
  assert.equal(result.points, 16)
  assert.deepEqual(result.patterns, ['平胡', '清一色'])
})

test('金钩钓：四副全亮、单吊将，对对胡 2 + 金钩钓 2 = 4 番 8 分', () => {
  const result = evaluate([[1, 5], [1, 5]], {
    melds: melds([['peng', 0, 1], ['peng', 0, 2], ['peng', 0, 3], ['peng', 0, 4]]),
    lackSuit: 2,
  })
  assert.ok(result)
  assert.equal(result.fan, 4)
  assert.equal(result.points, 8)
  assert.equal(result.allTriplets, true)
  assert.ok(result.patterns.includes('金钩钓'))
})

test('根：每个已声明的杠 +1 番', () => {
  const result = evaluate(
    [[0, 3], [0, 4], [0, 5], [0, 6], [0, 7], [0, 8], [2, 9], [2, 9]],
    { melds: melds([['gang', 0, 1], ['peng', 2, 2]]), lackSuit: 1 },
  )
  assert.ok(result)
  assert.equal(result.quads, 1)
  assert.equal(result.fan, 2) // 平胡 1 + 根 1
  assert.equal(result.points, 2)
})

test('自摸加番', () => {
  const hand = [
    [0, 1], [0, 2], [0, 3], [0, 4], [0, 5], [0, 6], [0, 7], [0, 8], [0, 9],
    [2, 1], [2, 1], [2, 1], [2, 5], [2, 5],
  ]
  const result = evaluate(hand, { lackSuit: 1, selfDraw: true })
  assert.ok(result)
  assert.equal(result.fan, 2)
  assert.deepEqual(result.patterns, ['平胡', '自摸'])
})

test('杠上花、海底捞月各加 1 番（都只在自摸时成立）', () => {
  const hand = [
    [0, 1], [0, 2], [0, 3], [0, 4], [0, 5], [0, 6], [0, 7], [0, 8], [0, 9],
    [2, 1], [2, 1], [2, 1], [2, 5], [2, 5],
  ]
  const result = evaluate(hand, { lackSuit: 1, selfDraw: true, flags: { gangShangHua: true, haiDi: true } })
  assert.ok(result)
  assert.equal(result.fan, 4) // 平胡 1 + 杠上花 1 + 海底捞月 1 + 自摸 1
  assert.deepEqual(result.patterns, ['平胡', '杠上花', '海底捞月', '自摸'])
})

test('番数按 capFan 截断，分数按截断后的番算', () => {
  const hand = [
    [0, 1], [0, 1], [0, 1], [0, 1], [0, 2], [0, 2], [0, 3], [0, 3],
    [0, 4], [0, 4], [0, 5], [0, 5], [0, 6], [0, 6],
  ]
  const result = evaluate(hand, { lackSuit: 1, selfDraw: true, flags: { haiDi: true } })
  assert.ok(result)
  // 龙七对 8 + 清一色 4 + 自摸 1 + 海底 1 = 14 -> 截到 8
  assert.equal(result.fan, 8)
  assert.equal(result.points, 128)
})

// --- 定缺 / 非法输入 --------------------------------------------------------

test('定缺花色出现即不和', () => {
  const hand = [
    [0, 1], [0, 2], [0, 3], [0, 4], [0, 5], [0, 6], [0, 7], [0, 8], [0, 9],
    [2, 1], [2, 1], [2, 1], [2, 5], [2, 5],
  ]
  assert.equal(evaluate(hand, { lackSuit: 0 }), null)
})

test('暗手张数与副露不匹配时判不和（13 / 15 张）', () => {
  const thirteen = [
    [0, 1], [0, 2], [0, 3], [0, 4], [0, 5], [0, 6], [0, 7], [0, 8], [0, 9],
    [2, 1], [2, 1], [2, 1], [2, 5],
  ]
  assert.equal(evaluate(thirteen, { lackSuit: 1 }), null)
  assert.equal(evaluate(thirteen.concat([[2, 5], [2, 5]]), { lackSuit: 1 }), null)
})

test('将牌选择需要回溯：首对将失败、换将才和', () => {
  // 万 111 222 333 444 55：试 11 作将失败，试 55 作将成功
  const hand = [
    [0, 1], [0, 1], [0, 1], [0, 2], [0, 2], [0, 2], [0, 3], [0, 3], [0, 3],
    [0, 4], [0, 4], [0, 4], [0, 5], [0, 5],
  ]
  const result = evaluate(hand, { lackSuit: 1 })
  assert.ok(result, '必须在多组将牌候选里回溯')
  assert.equal(result.pureSuit, true)
  assert.equal(result.fan, 6) // 对对胡 2 + 清一色 4
})

test('一副副露时的暗手张数：11 张', () => {
  const hand = [
    [0, 1], [0, 2], [0, 3], [0, 4], [0, 5], [0, 6], [0, 7], [0, 8], [0, 9],
    [2, 9], [2, 9],
  ]
  // 万 123 456 789 + 筒 99 将，外加一副万 1 刻子副露
  const result = evaluate(hand, { melds: melds([['peng', 0, 1]]), lackSuit: 1 })
  assert.ok(result)
  assert.equal(result.fan, 1)
  assert.equal(result.pureSuit, false)
})

test('空手牌与副露数量超限不出错', () => {
  assert.equal(evaluate([], { lackSuit: 0 }), null)
  assert.equal(evaluate([[0, 1], [0, 1]], {
    melds: melds([['peng', 1, 1], ['peng', 1, 2], ['peng', 1, 3], ['peng', 1, 4], ['peng', 1, 5]]),
    lackSuit: 2,
  }), null)
})

// --- 听牌 -------------------------------------------------------------------

test('听牌：两面听 1 条 / 4 条', () => {
  const hand = [
    [0, 1], [0, 2], [0, 3], [0, 4], [0, 5], [0, 6], [0, 7], [0, 8], [0, 9],
    [1, 1], [1, 2], [1, 3], [1, 4],
  ]
  const input = { counts: counts(hand), melds: [], lackSuit: 2 }
  assert.deepEqual(tenpaiWaits(input), [tile(1, 1), tile(1, 4)])
  assert.equal(isTenpai(input), true)
})

test('听牌：三面听 1 万 / 4 万 / 7 万', () => {
  const hand = tiles([
    [0, 1], [0, 2], [0, 3], [0, 4], [0, 5], [0, 6], [0, 7],
  ])
  const input = {
    counts: counts([
      [0, 1], [0, 2], [0, 3], [0, 4], [0, 5], [0, 6], [0, 7],
    ]),
    melds: melds([['peng', 0, 8], ['peng', 0, 9]]),
    lackSuit: 1,
  }
  assert.equal(hand.length, 7)
  assert.deepEqual(tenpaiWaits(input), [tile(0, 1), tile(0, 4), tile(0, 7)])
})

test('听牌：定缺花色不算听', () => {
  const input = {
    counts: counts([
      [0, 1], [0, 2], [0, 3], [0, 4], [0, 5], [0, 6], [0, 7], [0, 8], [0, 9],
      [1, 1], [1, 2], [1, 3], [1, 4],
    ]),
    melds: [],
    lackSuit: 0,
  }
  assert.deepEqual(tenpaiWaits(input), [])
  assert.equal(isTenpai(input), false)
})

test('听牌：手里已有 4 张的牌不会算成听（否则会出现第 5 张）', () => {
  const input = {
    counts: counts([
      [0, 1], [0, 1], [0, 1], [0, 1], [0, 2], [0, 3], [0, 4], [0, 5], [0, 6],
      [0, 7], [1, 5], [1, 5], [1, 5],
    ]),
    melds: [],
    lackSuit: 2,
  }
  assert.equal(input.counts[tile(0, 1)], 4)
  assert.ok(!tenpaiWaits(input).includes(tile(0, 1)))
})

test('尚未听牌时返回空数组', () => {
  const input = {
    counts: counts([
      [0, 1], [0, 4], [0, 7], [1, 2], [1, 5], [1, 8], [2, 3], [2, 6], [2, 9],
      [0, 2], [1, 3], [2, 4], [0, 9],
    ]),
    melds: [],
    lackSuit: 2,
  }
  assert.equal(isTenpai(input), false)
  assert.deepEqual(tenpaiWaits(input), [])
})
