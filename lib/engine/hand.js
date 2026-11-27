// Win detection for Sichuan 血战到底 (three suits, no honours, 108 tiles).
//
// This layer is deliberately ignorant of turns and settlement: it only answers
// "does this hand win, and with how many fan". See docs/ENGINE.md §2/§3.
//
// Pure ESM, no third-party dependencies, `node:` built-ins only. Every export is
// a pure function: the input arrays/objects are never mutated.

import { TILE_TYPES, suitOf } from './tiles.js'

// docs/ENGINE.md 第 3 节：番数上限 capFan，默认 8（RULE_DEFAULTS.capFan）。
export const DEFAULT_CAP_FAN = 8

// 副露一定是刻子 / 杠（四川麻将没有吃牌），因此副露天然都算“对子结构”。
const TRIPLET_MELD_KINDS = new Set(['peng', 'gang', 'angang'])

function meldTileCount(meld) {
  // 杠是 4 张，碰是 3 张。
  return meld.kind === 'gang' || meld.kind === 'angang' ? 4 : 3
}

function isTripletMeld(meld) {
  return TRIPLET_MELD_KINDS.has(meld.kind)
}

function isValidCounts(counts) {
  if (!Array.isArray(counts) || counts.length !== TILE_TYPES) return false
  for (let tile = 0; tile < TILE_TYPES; tile += 1) {
    const n = counts[tile]
    if (!Number.isInteger(n) || n < 0 || n > 4) return false
  }
  return true
}

function isValidMeld(meld) {
  return (
    meld !== null &&
    typeof meld === 'object' &&
    Number.isInteger(meld.tile) &&
    meld.tile >= 0 &&
    meld.tile < TILE_TYPES &&
    typeof meld.kind === 'string'
  )
}

function sumOf(counts) {
  let total = 0
  for (let tile = 0; tile < TILE_TYPES; tile += 1) total += counts[tile]
  return total
}

// 递归拆面子：从最小的那张牌开始，先试刻子再试顺子，走不通就回溯。
// `work` 是内部工作副本（调用方传入的数组不会被改）。`tripletsOnly` 用于
// 额外判定对对胡（面子全为刻子）。深度最多 4 层，规模极小，不需要记忆化。
function canFormMelds(work, meldsLeft, tripletsOnly) {
  if (meldsLeft === 0) {
    for (let tile = 0; tile < TILE_TYPES; tile += 1) {
      if (work[tile] !== 0) return false
    }
    return true
  }
  let first = -1
  for (let tile = 0; tile < TILE_TYPES; tile += 1) {
    if (work[tile] > 0) {
      first = tile
      break
    }
  }
  // 还有面子没拆完却已经没有牌了。
  if (first === -1) return false

  if (work[first] >= 3) {
    work[first] -= 3
    if (canFormMelds(work, meldsLeft - 1, tripletsOnly)) {
      work[first] += 3
      return true
    }
    work[first] += 3
  }

  if (!tripletsOnly) {
    const rank = (first % 9) + 1
    if (rank <= 7 && work[first + 1] > 0 && work[first + 2] > 0) {
      work[first] -= 1
      work[first + 1] -= 1
      work[first + 2] -= 1
      if (canFormMelds(work, meldsLeft - 1, tripletsOnly)) {
        work[first] += 1
        work[first + 1] += 1
        work[first + 2] += 1
        return true
      }
      work[first] += 1
      work[first + 1] += 1
      work[first + 2] += 1
    }
  }
  return false
}

// 将牌选择要回溯：逐张试做将牌，只要有一种将牌能让剩下的牌拆成面子就和。
// 返回 { valid, tripletsOnly } 两个判定，避免重复扫描。
function findStandardShape(counts, meldsLeft) {
  const work = counts.slice()
  let valid = false
  let tripletsOnly = false
  for (let pair = 0; pair < TILE_TYPES; pair += 1) {
    if (work[pair] < 2) continue
    work[pair] -= 2
    if (!valid && canFormMelds(work, meldsLeft, false)) valid = true
    if (!tripletsOnly && canFormMelds(work, meldsLeft, true)) tripletsOnly = true
    work[pair] += 2
    if (valid && tripletsOnly) break
  }
  return { valid, tripletsOnly }
}

/**
 * 七对：暗手合计 14 张，且每张牌都是偶数张。四张同牌（龙七对）也满足条件。
 * @param {number[]} counts number[27]
 * @returns {boolean}
 */
export function isSevenPairs(counts) {
  if (!isValidCounts(counts)) return false
  let total = 0
  for (let tile = 0; tile < TILE_TYPES; tile += 1) {
    const n = counts[tile]
    if (n % 2 !== 0) return false
    total += n
  }
  return total === 14
}

function resolveCapFan(input) {
  const raw = input.capFan ?? (input.rules && input.rules.capFan) ?? DEFAULT_CAP_FAN
  return Number.isInteger(raw) && raw > 0 ? raw : DEFAULT_CAP_FAN
}

/**
 * 和牌判定。
 *
 * @param {object} input
 * @param {number[]} input.counts      number[27]，暗手张数
 * @param {Array<{kind: string, tile: number}>} [input.melds] 副露
 * @param {number|null} [input.lackSuit] 定缺花色（0/1/2），null 表示不检查
 * @param {boolean} [input.selfDraw]   自摸
 * @param {object} [input.flags]       { gangShangHua, gangShangPao, qiangGang, haiDi }
 * @param {number} [input.capFan]      番数上限，默认 8（兼容 RULE_DEFAULTS.capFan）
 * @returns {null | {
 *   fan: number, patterns: string[], points: number,
 *   allTriplets: boolean, pureSuit: boolean, sevenPairs: boolean, quads: number,
 * }}
 */
export function evaluateWin(input = {}) {
  const counts = input.counts
  if (!isValidCounts(counts)) return null

  const melds = Array.isArray(input.melds) ? input.melds : []
  if (melds.length > 4) return null
  for (const meld of melds) if (!isValidMeld(meld)) return null

  const lackSuit =
    input.lackSuit === undefined || input.lackSuit === null ? null : input.lackSuit
  const selfDraw = input.selfDraw === true
  const flags = input.flags && typeof input.flags === 'object' ? input.flags : {}
  const capFan = resolveCapFan(input)

  // 暗手张数 = 14 - 3 * 副露数（杠从牌墙补牌，所以杠也只占 3 张的名额）。
  const meldsCount = melds.length
  const expectedConcealed = 14 - 3 * meldsCount
  const concealedTotal = sumOf(counts)
  if (concealedTotal !== expectedConcealed) return null

  // 定缺：暗手或副露里出现定缺花色即不和。
  if (lackSuit !== null) {
    if (lackSuit !== 0 && lackSuit !== 1 && lackSuit !== 2) return null
    for (let tile = 0; tile < TILE_TYPES; tile += 1) {
      if (counts[tile] > 0 && suitOf(tile) === lackSuit) return null
    }
    for (const meld of melds) {
      if (suitOf(meld.tile) === lackSuit) return null
    }
  }

  // 每张牌的实际总张数（暗手 + 副露），用于清一色。
  const totals = counts.slice()
  for (const meld of melds) totals[meld.tile] += meldTileCount(meld)

  // 根：只数副露里显式声明的杠（gang / angang），每杠 +1。
  // 暗手里的四张同牌（按“刻子 + 1 张剩余”拆）不算根，龙七对自带的那组也不算。
  let quads = 0
  for (const meld of melds) {
    if (meld.kind === 'gang' || meld.kind === 'angang') quads += 1
  }

  let suit = -1
  let pureSuit = true
  for (let tile = 0; tile < TILE_TYPES; tile += 1) {
    const n = totals[tile]
    if (n === 0) continue
    const s = suitOf(tile)
    if (suit === -1) suit = s
    else if (suit !== s) pureSuit = false
  }

  // 七对只在没有副露时成立。
  const sevenPairs = meldsCount === 0 && isSevenPairs(counts)

  const meldsLeft = 4 - meldsCount
  const shape = findStandardShape(counts, meldsLeft)
  const allTriplets =
    shape.tripletsOnly && melds.every((meld) => isTripletMeld(meld))

  if (!sevenPairs && !shape.valid) return null

  let fan = 0
  const patterns = []

  if (sevenPairs) {
    // 龙七对（七对里带四张同牌）8 番，已包含那组四张的加成，不再叠“根”。
    const dragon = counts.some((n) => n >= 4)
    fan += dragon ? 8 : 4
    patterns.push(dragon ? '龙七对' : '七对')
  } else if (allTriplets) {
    fan += 2
    patterns.push('对对胡')
  } else {
    fan += 1
    patterns.push('平胡')
  }

  if (pureSuit) {
    fan += 4
    patterns.push('清一色')
  }
  if (meldsCount === 4) {
    // 金钩钓：四副全亮、单吊将（暗手只剩那一对将）。
    fan += 2
    patterns.push('金钩钓')
  }
  if (quads > 0) {
    fan += quads // 每个已声明的杠 +1 番；'根' 只在 patterns 里出现一次
    patterns.push('根')
  }
  // 番型顺序固定：基数 -> 清一色 -> 金钩钓 -> 根 -> 杠上花 -> 杠上炮
  // -> 海底捞月 -> 自摸（客户端按这个顺序直接渲染）。
  // 杠上花 / 海底捞月 只在自摸时成立；杠上炮 只在点炮（非自摸）时成立。
  if (selfDraw && flags.gangShangHua === true) {
    fan += 1
    patterns.push('杠上花')
  }
  if (!selfDraw && flags.gangShangPao === true) {
    fan += 1
    patterns.push('杠上炮')
  }
  if (selfDraw && flags.haiDi === true) {
    fan += 1
    patterns.push('海底捞月')
  }
  if (selfDraw) {
    fan += 1
    patterns.push('自摸')
  }

  const capped = Math.min(fan, capFan)
  return {
    fan: capped,
    patterns,
    points: 2 ** (capped - 1),
    allTriplets,
    pureSuit,
    sevenPairs,
    quads,
  }
}
