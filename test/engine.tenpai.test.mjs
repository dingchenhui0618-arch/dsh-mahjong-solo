// Unit tests for src/engine/tenpai.js — 听牌枚举。
//
// Waits are asserted as exact ascending tile arrays (not just "non-empty"), so a
// missing multi-sided wait or an illegal 5th copy is caught.

import { strict as assert } from 'node:assert'
import test from 'node:test'

import { isTenpai, tenpaiWaits } from '../src/engine/tenpai.js'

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

function waits(list, options = {}) {
  return tenpaiWaits({
    counts: countsOf(list),
    melds: options.melds || [],
    lackSuit: options.lackSuit === undefined ? null : options.lackSuit,
  })
}

test('两面听：万 123456789 + 条 1234，等 1 条 / 4 条', () => {
  const result = waits(
    [
      [0, 1], [0, 2], [0, 3], [0, 4], [0, 5], [0, 6], [0, 7], [0, 8], [0, 9],
      [1, 1], [1, 2], [1, 3], [1, 4],
    ],
    { lackSuit: 2 },
  )
  assert.deepEqual(result, [tile(1, 1), tile(1, 4)])
  assert.deepEqual(result, Array.from(result).sort((a, b) => a - b))
  assert.equal(
    isTenpai({
      counts: countsOf([
        [0, 1], [0, 2], [0, 3], [0, 4], [0, 5], [0, 6], [0, 7], [0, 8], [0, 9],
        [1, 1], [1, 2], [1, 3], [1, 4],
      ]),
      melds: [],
      lackSuit: 2,
    }),
    true,
  )
})

test('三面听（副露 2 组）：暗手万 1-7，碰 8 万、碰 9 万，等 1/4/7 万', () => {
  const result = waits(
    [[0, 1], [0, 2], [0, 3], [0, 4], [0, 5], [0, 6], [0, 7]],
    { melds: meldsOf([['peng', 0, 8], ['peng', 0, 9]]), lackSuit: 1 },
  )
  assert.deepEqual(result, [tile(0, 1), tile(0, 4), tile(0, 7)])
})

test('三面听（纯暗手）：万 66 777 8888 9999，等 5/6/7 万', () => {
  const result = waits(
    [
      [0, 6], [0, 6], [0, 7], [0, 7], [0, 7], [0, 8], [0, 8], [0, 8],
      [0, 8], [0, 9], [0, 9], [0, 9], [0, 9],
    ],
    { lackSuit: 2 },
  )
  assert.deepEqual(result, [tile(0, 5), tile(0, 6), tile(0, 7)])
})

test('九面听：万 1112345678999 等全部 9 种万，且为升序', () => {
  const result = waits(
    [
      [0, 1], [0, 1], [0, 1], [0, 2], [0, 3], [0, 4], [0, 5], [0, 6], [0, 7],
      [0, 8], [0, 9], [0, 9], [0, 9],
    ],
    { lackSuit: 1 },
  )
  assert.equal(result.length, 9)
  assert.deepEqual(
    result,
    [1, 2, 3, 4, 5, 6, 7, 8, 9].map((rank) => tile(0, rank)),
  )
  assert.deepEqual(result, Array.from(result).sort((a, b) => a - b))
})

test('定缺：缺门不听（本身就是缺门、或等的是缺门牌）', () => {
  // 定缺万：整手是万 + 条的等待型，缺门就是自己的主花色。
  const twoSided = [
    [0, 1], [0, 2], [0, 3], [0, 4], [0, 5], [0, 6], [0, 7], [0, 8], [0, 9],
    [1, 1], [1, 2], [1, 3], [1, 4],
  ]
  assert.deepEqual(waits(twoSided, { lackSuit: 0 }), [])
  // 定缺条：手牌里有条，直接不听。
  assert.deepEqual(waits(twoSided, { lackSuit: 1 }), [])
  // 不检查定缺时是同两手听，说明“空了”确实是定缺规则造成的。
  assert.deepEqual(waits(twoSided, { lackSuit: null }), [tile(1, 1), tile(1, 4)])

  // 三面听的手牌同样按定缺清空。
  const threeSided = [[0, 1], [0, 2], [0, 3], [0, 4], [0, 5], [0, 6], [0, 7]]
  const melds = meldsOf([['peng', 0, 8], ['peng', 0, 9]])
  assert.deepEqual(waits(threeSided, { melds, lackSuit: 0 }), [])
  assert.equal(
    isTenpai({ counts: countsOf(threeSided), melds, lackSuit: 0 }),
    false,
  )
})

test('跳过已经现形 4 张的牌，不会出现第 5 张', () => {
  const result = waits(
    [
      [0, 1], [0, 1], [0, 1], [0, 1], [0, 2], [0, 3], [0, 4], [0, 5],
      [0, 6], [0, 7], [1, 5], [1, 5], [1, 5],
    ],
    { lackSuit: 2 },
  )
  assert.equal(countsOf([
    [0, 1], [0, 1], [0, 1], [0, 1], [0, 2], [0, 3], [0, 4], [0, 5],
    [0, 6], [0, 7], [1, 5], [1, 5], [1, 5],
  ])[tile(0, 1)], 4)
  assert.ok(!result.includes(tile(0, 1)), '手里 4 张 1 万，听牌不能包含 1 万')
  assert.deepEqual(result, [tile(0, 4), tile(0, 7)])

  // 杠已经占了 4 张，单吊同一张会补出第 5 张，必须被挡住。
  assert.deepEqual(
    waits([[2, 5]], {
      melds: meldsOf([
        ['gang', 2, 5],
        ['peng', 2, 1],
        ['peng', 2, 2],
        ['peng', 0, 1],
      ]),
      lackSuit: 1,
    }),
    [],
  )
})

test('未听牌 / 张数不符 / 输入非法都返回空数组', () => {
  // 三门散牌，13 张但不听（不检查定缺也一样）。
  const notTenpai = [
    [0, 1], [0, 4], [0, 7], [1, 2], [1, 5], [1, 8], [2, 3], [2, 6], [2, 9],
    [0, 2], [1, 3], [2, 4], [0, 9],
  ]
  assert.deepEqual(waits(notTenpai, { lackSuit: null }), [])
  assert.deepEqual(waits(notTenpai, { lackSuit: 2 }), [])
  assert.equal(isTenpai({ counts: countsOf(notTenpai), melds: [], lackSuit: null }), false)

  // 1 组副露却只有 12 张 / 3 张。
  assert.deepEqual(waits([[0, 1], [0, 2], [0, 3]], { melds: meldsOf([['peng', 2, 1]]), lackSuit: 1 }), [])
  assert.deepEqual(
    waits(
      [
        [0, 1], [0, 2], [0, 3], [0, 4], [0, 5], [0, 6], [0, 7], [0, 8],
        [0, 9], [1, 1], [1, 2], [1, 3],
      ],
      { melds: meldsOf([['peng', 2, 1]]), lackSuit: 1 },
    ),
    [],
  )
  // 已经是 14 张（和牌）不算听。
  assert.deepEqual(waits([[0, 1], [0, 2], [0, 3], [0, 4], [0, 5], [0, 6], [0, 7], [0, 8], [0, 9], [2, 1], [2, 1], [2, 1], [2, 5], [2, 5]], {}), [])
  // counts 长度非法 / 副露超限。
  assert.deepEqual(tenpaiWaits({ counts: new Array(26).fill(0), melds: [], lackSuit: null }), [])
  assert.deepEqual(
    waits([[2, 5]], {
      melds: meldsOf([
        ['peng', 1, 1], ['peng', 1, 2], ['peng', 1, 3], ['peng', 1, 4], ['peng', 1, 5],
      ]),
      lackSuit: null,
    }),
    [],
  )
})

test('副露 1/2/3/4 组时的暗手 10/7/4/1 张都能正确算听', () => {
  const fiveTong = tile(2, 5)

  // 1 组副露：暗手 万 123456789 + 筒 5（10 张）
  const one = waits(
    [
      [0, 1], [0, 2], [0, 3], [0, 4], [0, 5], [0, 6], [0, 7], [0, 8], [0, 9],
      [2, 5],
    ],
    { melds: meldsOf([['peng', 2, 1]]), lackSuit: 1 },
  )
  assert.deepEqual(one, [fiveTong])

  // 2 组副露：暗手 万 123456 + 筒 5（7 张）
  const two = waits(
    [[0, 1], [0, 2], [0, 3], [0, 4], [0, 5], [0, 6], [2, 5]],
    { melds: meldsOf([['peng', 2, 1], ['peng', 2, 2]]), lackSuit: 1 },
  )
  assert.deepEqual(two, [fiveTong])

  // 3 组副露：暗手 万 123 + 筒 5（4 张）
  const three = waits(
    [[0, 1], [0, 2], [0, 3], [2, 5]],
    {
      melds: meldsOf([['peng', 2, 1], ['peng', 2, 2], ['peng', 2, 3]]),
      lackSuit: 1,
    },
  )
  assert.deepEqual(three, [fiveTong])

  // 4 组副露：暗手只有一张筒 5（1 张），单吊将。
  const four = waits([[2, 5]], {
    melds: meldsOf([
      ['peng', 2, 1],
      ['peng', 2, 2],
      ['peng', 2, 3],
      ['peng', 0, 1],
    ]),
    lackSuit: 1,
  })
  assert.deepEqual(four, [fiveTong])

  // 4 组副露但暗手 2 张：张数对不上（1 组时也是）。
  assert.deepEqual(
    waits([[2, 5], [2, 5]], {
      melds: meldsOf([
        ['peng', 2, 1],
        ['peng', 2, 2],
        ['peng', 2, 3],
        ['peng', 0, 1],
      ]),
      lackSuit: 1,
    }),
    [],
  )

  for (const result of [one, two, three, four]) {
    assert.ok(result.length > 0)
  }
})

test('纯函数：不修改入参，冻结输入也能算', () => {
  const counts = Object.freeze(
    countsOf([
      [0, 1], [0, 2], [0, 3], [0, 4], [0, 5], [0, 6], [0, 7],
    ]),
  )
  const melds = Object.freeze(meldsOf([['peng', 0, 8], ['peng', 0, 9]]))
  const countsSnapshot = Array.from(counts)
  const meldsSnapshot = JSON.parse(JSON.stringify(melds))

  const result = tenpaiWaits({ counts, melds, lackSuit: 1 })
  assert.deepEqual(result, [tile(0, 1), tile(0, 4), tile(0, 7)])
  assert.deepEqual(counts, countsSnapshot)
  assert.deepEqual(melds, meldsSnapshot)
})
