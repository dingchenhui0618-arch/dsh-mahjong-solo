// Tenpai (听牌) calculation: add one tile to the 13-tile hand, ask evaluateWin.
// Pure ESM, no third-party dependencies, `node:` built-ins only, never mutates
// its input. See docs/ENGINE.md §2 tenpai.js.

import { TILE_TYPES, suitOf } from './tiles.js'
import { evaluateWin } from './hand.js'

function meldTileCount(meld) {
  return meld.kind === 'gang' || meld.kind === 'angang' ? 4 : 3
}

/**
 * 听牌枚举。
 *
 * @param {object} input
 * @param {number[]} input.counts   number[27]，暗手张数（合计 13 - 3 * melds.length）
 * @param {Array<{kind: string, tile: number}>} [input.melds] 副露
 * @param {number|null} [input.lackSuit] 定缺花色，null 表示不检查
 * @returns {number[]} 升序的听牌 tile；不听返回 []
 */
export function tenpaiWaits(input = {}) {
  const counts = input.counts
  if (!Array.isArray(counts) || counts.length !== TILE_TYPES) return []
  const melds = Array.isArray(input.melds) ? input.melds : []
  if (melds.length > 4) return []
  const lackSuit =
    input.lackSuit === undefined || input.lackSuit === null ? null : input.lackSuit
  if (lackSuit !== null && lackSuit !== 0 && lackSuit !== 1 && lackSuit !== 2) {
    return []
  }

  // 张数不对就不是一手等待中的牌（已经和牌的 14 张也算“不听”）。
  const expected = 13 - 3 * melds.length
  let total = 0
  for (let tile = 0; tile < TILE_TYPES; tile += 1) {
    const n = counts[tile]
    if (!Number.isInteger(n) || n < 0 || n > 4) return []
    total += n
  }
  if (total !== expected) return []

  // 已经用掉的张数（暗手 + 副露）；还剩 0 张的牌摸不到，不可能是听牌。
  const used = counts.slice()
  for (const meld of melds) {
    if (
      !meld ||
      typeof meld !== 'object' ||
      !Number.isInteger(meld.tile) ||
      meld.tile < 0 ||
      meld.tile >= TILE_TYPES
    ) {
      return []
    }
    used[meld.tile] += meldTileCount(meld)
  }

  const waits = []
  for (let tile = 0; tile < TILE_TYPES; tile += 1) {
    if (lackSuit !== null && suitOf(tile) === lackSuit) continue // 定缺花色不听
    if (used[tile] >= 4) continue // 四张都已现形，摸不到第五张
    const candidate = counts.slice()
    candidate[tile] += 1
    const win = evaluateWin({
      counts: candidate,
      melds,
      lackSuit,
      selfDraw: false,
      flags: {},
    })
    if (win !== null) waits.push(tile)
  }
  return waits
}

/** 是否听牌：tenpaiWaits 非空。 */
export function isTenpai(input = {}) {
  return tenpaiWaits(input).length > 0
}
