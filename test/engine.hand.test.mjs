// Unit tests for src/engine/hand.js — 和牌判定与番型。
//
// Every assertion states the concrete expectation (fan / points / patterns /
// flags) instead of merely "not null", so a regression in the fan table is a
// failure rather than a silent pass.

import { strict as assert } from 'node:assert'
import test from 'node:test'

import { evaluateWin, isSevenPairs } from '../src/engine/hand.js'

// [suit, rank] with suit 0=万 1=条 2=筒.
const tile = (suit, rank) => suit * 9 + rank - 1

function countsOf(list) {
  const out = new Array(27).fill(0)
  for (const [suit, rank] of list) out[tile(suit, rank)] += 1
  return out
}

function meldsOf(list) {
  return list.map(([kind, suit, rank]) => ({ kind, tile: tile(suit, rank) }))
}

function evaluate(list, options = {}) {
  return evaluateWin({
    counts: countsOf(list),
    melds: options.melds || [],
    lackSuit: options.lackSuit === undefined ? null : options.lackSuit,
    selfDraw: options.selfDraw === true,
    flags: options.flags || {},
    ...(options.capFan === undefined ? {} : { capFan: options.capFan }),
  })
}

// 万 123 456 789 + 筒 111 + 筒 55 = 14 张，平胡。
const STANDARD = [
  [0, 1], [0, 2], [0, 3], [0, 4], [0, 5], [0, 6], [0, 7], [0, 8], [0, 9],
  [2, 1], [2, 1], [2, 1], [2, 5], [2, 5],
]

// 七对：万 11 22 33 44 + 条 55 66 77。
const SEVEN_PAIRS = [
  [0, 1], [0, 1], [0, 2], [0, 2], [0, 3], [0, 3], [0, 4], [0, 4],
  [1, 5], [1, 5], [1, 6], [1, 6], [1, 7], [1, 7],
]

// 龙七对：万 1111 22 33 + 条 44 55 66。
const DRAGON_PAIRS = [
  [0, 1], [0, 1], [0, 1], [0, 1], [0, 2], [0, 2], [0, 3], [0, 3],
  [1, 4], [1, 4], [1, 5], [1, 5], [1, 6], [1, 6],
]

test('平胡：四组顺子 + 一对将，1 番 1 分', () => {
  const result = evaluate(STANDARD, { lackSuit: 1 })
  assert.ok(result)
  assert.equal(result.fan, 1)
  assert.equal(result.points, 1)
  assert.deepEqual(result.patterns, ['平胡'])
  assert.equal(result.allTriplets, false)
  assert.equal(result.pureSuit, false)
  assert.equal(result.sevenPairs, false)
  assert.equal(result.quads, 0)
})

test('对对胡：四组刻子 + 一对将，2 番 2 分', () => {
  const result = evaluate(
    [
      [0, 1], [0, 1], [0, 1], [0, 2], [0, 2], [0, 2], [0, 3], [0, 3], [0, 3],
      [0, 4], [0, 4], [0, 4], [2, 5], [2, 5],
    ],
    { lackSuit: 1 },
  )
  assert.ok(result)
  assert.equal(result.fan, 2)
  assert.equal(result.points, 2)
  assert.deepEqual(result.patterns, ['对对胡'])
  assert.equal(result.allTriplets, true)
  assert.equal(result.sevenPairs, false)
})

test('七对：七组对子，4 番 8 分；无副露才成立', () => {
  const result = evaluate(SEVEN_PAIRS, { lackSuit: 2 })
  assert.ok(result)
  assert.equal(result.fan, 4)
  assert.equal(result.points, 8)
  assert.deepEqual(result.patterns, ['七对'])
  assert.equal(result.sevenPairs, true)
  assert.equal(result.allTriplets, false)
  assert.equal(result.quads, 0)

  // 七对牌型（14 张暗手）再加一副副露，张数本身就矛盾，必须判不和。
  assert.equal(
    evaluate(SEVEN_PAIRS, { melds: meldsOf([['peng', 2, 1]]), lackSuit: 2 }),
    null,
  )
})

test('龙七对：七对里带四张同牌，8 番 128 分，quads 必须是 0', () => {
  const result = evaluate(DRAGON_PAIRS, { lackSuit: 2 })
  assert.ok(result)
  assert.equal(result.fan, 8)
  assert.equal(result.points, 128)
  assert.deepEqual(result.patterns, ['龙七对'])
  assert.equal(result.sevenPairs, true)
  assert.equal(result.quads, 0, '龙七对自带的那组四张不再算根')
})

test('清一色：同一花色 +4 番，平胡 1 + 4 = 5 番 16 分', () => {
  // 123 + 234 + 456 + 789 + 55，全万。
  const result = evaluate(
    [
      [0, 1], [0, 2], [0, 3], [0, 2], [0, 3], [0, 4], [0, 4], [0, 5], [0, 6],
      [0, 7], [0, 8], [0, 9], [0, 5], [0, 5],
    ],
    { lackSuit: 1 },
  )
  assert.ok(result)
  assert.equal(result.fan, 5)
  assert.equal(result.points, 16)
  assert.deepEqual(result.patterns, ['平胡', '清一色'])
  assert.equal(result.pureSuit, true)
})

test('金钩钓：四副全亮 + 单吊将，对对胡 2 + 金钩钓 2 = 4 番 8 分', () => {
  const result = evaluate([[2, 5], [2, 5]], {
    melds: meldsOf([
      ['peng', 0, 1],
      ['peng', 0, 2],
      ['peng', 0, 3],
      ['peng', 0, 4],
    ]),
    lackSuit: 1,
  })
  assert.ok(result)
  assert.equal(result.fan, 4)
  assert.equal(result.points, 8)
  assert.deepEqual(result.patterns, ['对对胡', '金钩钓'])
  assert.equal(result.allTriplets, true)
  assert.equal(result.quads, 0)
})

test('根：每个已声明的杠 +1 番；暗手四张同牌不算杠也不算根', () => {
  // 副露：明杠 1 万 + 碰 2 筒；暗手 345678 万 + 99 筒。
  const withGang = evaluate(
    [
      [0, 3], [0, 4], [0, 5], [0, 6], [0, 7], [0, 8], [2, 9], [2, 9],
    ],
    { melds: meldsOf([['gang', 0, 1], ['peng', 2, 2]]), lackSuit: 1 },
  )
  assert.ok(withGang)
  assert.equal(withGang.quads, 1)
  assert.equal(withGang.fan, 2) // 平胡 1 + 根 1
  assert.equal(withGang.points, 2)
  assert.deepEqual(withGang.patterns, ['平胡', '根'])

  // 明杠 + 暗杠 = 两根，'根' 只出现一次字符串。
  const twoGangs = evaluate(
    [
      [0, 3], [0, 4], [0, 5], [0, 6], [0, 7], [0, 8], [2, 9], [2, 9],
    ],
    {
      melds: meldsOf([['gang', 0, 1], ['angang', 1, 2]]),
      lackSuit: null,
    },
  )
  assert.ok(twoGangs)
  assert.equal(twoGangs.quads, 2)
  assert.equal(twoGangs.fan, 3) // 平胡 1 + 根 2
  assert.equal(twoGangs.points, 4)
  assert.deepEqual(twoGangs.patterns, ['平胡', '根'])

  // 暗手里的 1111 万：按 “111 刻子 + 1 张进 123” 拆，不当杠，也不加根。
  const concealedQuad = evaluate(
    [
      [0, 1], [0, 1], [0, 1], [0, 1], [0, 2], [0, 3], [0, 4], [0, 5], [0, 6],
      [1, 7], [1, 8], [1, 9], [1, 5], [1, 5],
    ],
    { lackSuit: 2 },
  )
  assert.ok(concealedQuad)
  assert.equal(concealedQuad.quads, 0)
  assert.equal(concealedQuad.fan, 1)
  assert.equal(concealedQuad.points, 1)
  assert.deepEqual(concealedQuad.patterns, ['平胡'])
})

test('自摸 +1 番', () => {
  const result = evaluate(STANDARD, { lackSuit: 1, selfDraw: true })
  assert.ok(result)
  assert.equal(result.fan, 2)
  assert.equal(result.points, 2)
  assert.deepEqual(result.patterns, ['平胡', '自摸'])
})

test('杠上花 / 海底捞月只在自摸时成立，顺序固定', () => {
  const withFlags = evaluate(STANDARD, {
    lackSuit: 1,
    selfDraw: true,
    flags: { gangShangHua: true, haiDi: true },
  })
  assert.ok(withFlags)
  assert.equal(withFlags.fan, 4) // 平胡 1 + 杠上花 1 + 海底 1 + 自摸 1
  assert.equal(withFlags.points, 8)
  assert.deepEqual(withFlags.patterns, ['平胡', '杠上花', '海底捞月', '自摸'])

  // 非自摸时杠上花 / 海底捞月不成立。
  const dealIn = evaluate(STANDARD, {
    lackSuit: 1,
    flags: { gangShangHua: true, haiDi: true },
  })
  assert.ok(dealIn)
  assert.equal(dealIn.fan, 1)
  assert.deepEqual(dealIn.patterns, ['平胡'])
})

test('杠上炮 +1 番（点炮）', () => {
  const result = evaluate(STANDARD, {
    lackSuit: 1,
    flags: { gangShangPao: true },
  })
  assert.ok(result)
  assert.equal(result.fan, 2)
  assert.equal(result.points, 2)
  assert.deepEqual(result.patterns, ['平胡', '杠上炮'])
})

test('番数按 capFan 截断，points 用截断后的番算', () => {
  // 万 11223344556677：七对 4 + 清一色 4 + 自摸 1 = 9 -> 默认上限 8。
  const hand = Array.from({ length: 14 }, (_, i) => [0, Math.floor(i / 2) + 1])
  const capped = evaluate(hand, { lackSuit: 2, selfDraw: true })
  assert.ok(capped)
  assert.equal(capped.fan, 8)
  assert.equal(capped.points, 128)
  assert.equal(capped.points, 2 ** (capped.fan - 1))
  assert.deepEqual(capped.patterns, ['七对', '清一色', '自摸'])

  // 显式 capFan 覆盖默认值。
  const lowCap = evaluate(hand, { lackSuit: 2, selfDraw: true, capFan: 2 })
  assert.ok(lowCap)
  assert.equal(lowCap.fan, 2)
  assert.equal(lowCap.points, 2)
  assert.deepEqual(lowCap.patterns, ['七对', '清一色', '自摸'])
})

test('定缺：暗手或副露里出现定缺花色即不和', () => {
  assert.equal(evaluate(STANDARD, { lackSuit: 0 }), null) // 暗手有万
  assert.ok(evaluate(STANDARD, { lackSuit: 1 })) // 暗手没有条
  assert.equal(evaluate(STANDARD, { lackSuit: 2 }), null) // 暗手有筒
  // lackSuit: null 表示不检查（复盘看原始牌型）。
  assert.ok(evaluate(STANDARD, { lackSuit: null }))

  // 副露里出现定缺花色也算违规：暗手 万 123456789 + 筒 99，副露碰 1 条。
  const withMeld = [
    [0, 1], [0, 2], [0, 3], [0, 4], [0, 5], [0, 6], [0, 7], [0, 8], [0, 9],
    [2, 9], [2, 9],
  ]
  assert.ok(evaluate(withMeld, { melds: meldsOf([['peng', 1, 1]]), lackSuit: null }))
  assert.equal(
    evaluate(withMeld, { melds: meldsOf([['peng', 1, 1]]), lackSuit: 1 }),
    null,
  )
})

test('副露 1/2/3/4 组时暗手为 11/8/5/2 张，张数不符判不和', () => {
  // 1 组副露：暗手 万 123456789 + 筒 99（11 张）
  const one = evaluate(
    [
      [0, 1], [0, 2], [0, 3], [0, 4], [0, 5], [0, 6], [0, 7], [0, 8], [0, 9],
      [2, 9], [2, 9],
    ],
    { melds: meldsOf([['peng', 2, 1]]), lackSuit: 1 },
  )
  assert.ok(one)
  assert.equal(one.fan, 1)
  assert.equal(one.points, 1)
  assert.deepEqual(one.patterns, ['平胡'])

  // 2 组副露：暗手 万 123456 + 筒 99（8 张）
  const two = evaluate(
    [
      [0, 1], [0, 2], [0, 3], [0, 4], [0, 5], [0, 6], [2, 9], [2, 9],
    ],
    { melds: meldsOf([['peng', 2, 1], ['peng', 2, 2]]), lackSuit: 1 },
  )
  assert.ok(two)
  assert.equal(two.fan, 1)
  assert.equal(two.points, 1)

  // 3 组副露：暗手 万 123 + 筒 55（5 张）
  const three = evaluate(
    [[0, 1], [0, 2], [0, 3], [2, 5], [2, 5]],
    {
      melds: meldsOf([['peng', 2, 1], ['peng', 2, 2], ['peng', 2, 3]]),
      lackSuit: 1,
    },
  )
  assert.ok(three)
  assert.equal(three.fan, 1)
  assert.equal(three.points, 1)

  // 4 组副露：暗手只剩 55 万作将（2 张）= 金钩钓。
  const four = evaluate([[0, 5], [0, 5]], {
    melds: meldsOf([
      ['peng', 2, 1],
      ['peng', 2, 2],
      ['peng', 2, 3],
      ['peng', 2, 4],
    ]),
    lackSuit: 1,
  })
  assert.ok(four)
  assert.equal(four.fan, 4)
  assert.equal(four.points, 8)
  assert.deepEqual(four.patterns, ['对对胡', '金钩钓'])

  // 四副全亮且带杠：对对胡 2 + 金钩钓 2 + 根 1 = 5 番 16 分。
  const fourWithGang = evaluate([[1, 5], [1, 5]], {
    melds: meldsOf([
      ['peng', 0, 1],
      ['peng', 0, 2],
      ['gang', 1, 1],
      ['peng', 2, 3],
    ]),
    lackSuit: null,
  })
  assert.ok(fourWithGang)
  assert.equal(fourWithGang.fan, 5)
  assert.equal(fourWithGang.points, 16)
  assert.equal(fourWithGang.quads, 1)
  assert.deepEqual(fourWithGang.patterns, ['对对胡', '金钩钓', '根'])

  // 张数不对：1 组副露却 10 张暗手 / 2 组却 9 张 / 3 组却 6 张 / 4 组却 3 张。
  assert.equal(
    evaluate(
      [
        [0, 1], [0, 2], [0, 3], [0, 4], [0, 5], [0, 6], [0, 7], [0, 8],
        [0, 9], [2, 9],
      ],
      { melds: meldsOf([['peng', 2, 1]]), lackSuit: 1 },
    ),
    null,
  )
  assert.equal(
    evaluate(
      [
        [0, 1], [0, 2], [0, 3], [0, 4], [0, 5], [0, 6], [0, 7], [0, 8], [0, 9],
      ],
      { melds: meldsOf([['peng', 2, 1], ['peng', 2, 2]]), lackSuit: 1 },
    ),
    null,
  )
  assert.equal(
    evaluate(
      [[0, 1], [0, 2], [0, 3], [0, 4], [0, 5], [0, 6]],
      {
        melds: meldsOf([['peng', 2, 1], ['peng', 2, 2], ['peng', 2, 3]]),
        lackSuit: 1,
      },
    ),
    null,
  )
  assert.equal(
    evaluate([[0, 1], [0, 2], [0, 3]], {
      melds: meldsOf([
        ['peng', 2, 1],
        ['peng', 2, 2],
        ['peng', 2, 3],
        ['peng', 2, 4],
      ]),
      lackSuit: 1,
    }),
    null,
  )
})

test('边界：空手牌 / 副露超限 / 非法 counts 都不崩、判不和', () => {
  assert.equal(evaluate([], { lackSuit: 0 }), null)
  assert.equal(evaluate([], {}), null)

  // 五组副露超出 4 面子的上限。
  assert.equal(
    evaluate([[2, 5], [2, 5]], {
      melds: meldsOf([
        ['peng', 1, 1],
        ['peng', 1, 2],
        ['peng', 1, 3],
        ['peng', 1, 4],
        ['peng', 1, 5],
      ]),
      lackSuit: 2,
    }),
    null,
  )

  // counts 长度 / 取值非法。
  assert.equal(evaluateWin({ counts: new Array(26).fill(0), melds: [], lackSuit: null }), null)
  assert.equal(evaluateWin({ counts: undefined, melds: [], lackSuit: null }), null)
  const bad = new Array(27).fill(0)
  bad[0] = 5
  bad[1] = 9
  assert.equal(evaluateWin({ counts: bad, melds: [], lackSuit: null }), null)

  // 13 张 / 15 张（无副露）都不和。
  assert.equal(evaluate(STANDARD.slice(0, 13), {}), null)
  assert.equal(evaluate(STANDARD.concat([[2, 5]]), {}), null)
})

test('将牌回溯：最低的将牌候选失败，换 7 万作将才和', () => {
  // 万 666 777 8888 9999：候选将 6/7/8/9，只有 7 万能拆成 666+789+888+999。
  const result = evaluate(
    [
      [0, 6], [0, 6], [0, 6], [0, 7], [0, 7], [0, 7], [0, 8], [0, 8],
      [0, 8], [0, 8], [0, 9], [0, 9], [0, 9], [0, 9],
    ],
    { lackSuit: 2 },
  )
  assert.ok(result, '必须遍历所有将牌候选，不能只试第一对')
  assert.equal(result.fan, 5) // 平胡 1 + 清一色 4
  assert.equal(result.points, 16)
  assert.equal(result.pureSuit, true)
  assert.deepEqual(result.patterns, ['平胡', '清一色'])
})

test('将牌回溯：111 222 333 444 55 万，对对胡 + 清一色 = 6 番 32 分', () => {
  const result = evaluate(
    [
      [0, 1], [0, 1], [0, 1], [0, 2], [0, 2], [0, 2], [0, 3], [0, 3],
      [0, 3], [0, 4], [0, 4], [0, 4], [0, 5], [0, 5],
    ],
    { lackSuit: 1 },
  )
  assert.ok(result)
  assert.equal(result.fan, 6)
  assert.equal(result.points, 32)
  assert.equal(result.allTriplets, true)
  assert.deepEqual(result.patterns, ['对对胡', '清一色'])
})

test('将牌回溯：11223344556677 万同时是和牌与七对', () => {
  const hand = Array.from({ length: 14 }, (_, i) => [0, Math.floor(i / 2) + 1])
  const result = evaluate(hand, { lackSuit: 2 })
  assert.ok(result)
  assert.equal(result.sevenPairs, true)
  assert.equal(result.fan, 8) // 七对 4 + 清一色 4
  assert.equal(result.points, 128)
  assert.deepEqual(result.patterns, ['七对', '清一色'])
})

test('纯函数：不修改入参，冻结输入也能算', () => {
  const counts = Object.freeze(
    countsOf([
      [0, 1], [0, 2], [0, 3], [0, 4], [0, 5], [0, 6], [0, 7], [0, 8], [0, 9],
      [2, 9], [2, 9],
    ]),
  )
  const melds = Object.freeze(meldsOf([['peng', 2, 1]]))
  const flags = Object.freeze({ gangShangHua: true })
  const snapshot = Array.from(counts)
  const meldSnapshot = JSON.parse(JSON.stringify(melds))

  const result = evaluateWin({ counts, melds, lackSuit: 1, selfDraw: true, flags })
  assert.ok(result)
  assert.equal(result.fan, 3) // 平胡 1 + 杠上花 1 + 自摸 1
  assert.deepEqual(result.patterns, ['平胡', '杠上花', '自摸'])
  assert.deepEqual(counts, snapshot)
  assert.deepEqual(melds, meldSnapshot)
  assert.deepEqual(flags, { gangShangHua: true })
})

test('isSevenPairs：七对 / 龙七对为真，张数或奇偶不符为假', () => {
  assert.equal(isSevenPairs(countsOf(SEVEN_PAIRS)), true)
  assert.equal(isSevenPairs(countsOf(DRAGON_PAIRS)), true)
  // 13 张（少一张）。
  assert.equal(isSevenPairs(countsOf(SEVEN_PAIRS.slice(0, 13))), false)
  // 有一组成了三张。
  assert.equal(
    isSevenPairs(
      countsOf([
        [0, 1], [0, 1], [0, 1], [0, 2], [0, 2], [0, 3], [0, 3], [0, 4],
        [0, 4], [1, 5], [1, 5], [1, 6], [1, 6], [1, 7],
      ]),
    ),
    false,
  )
  // 普通和牌型（四面子 + 将）不是七对。
  assert.equal(isSevenPairs(countsOf(STANDARD)), false)
})
