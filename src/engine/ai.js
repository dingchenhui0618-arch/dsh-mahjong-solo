// 对局 AI。
//
// 约束：只用调用方传入的 `rand` 打破平手，从不读 Math.random / Date / 环境，
// 也不修改 game。同一个 seed + 同一串人类动作，AI 的每一步都能原样重算。
//
// 策略是“够用、确定”的简化版：
// - 先打定缺花色；
// - 其次打一张之后仍能听牌的牌（只看最不像有用的前 6 张，控制开销）；
// - 否则打支持度最低的孤张；
// - 能胡就胡；碰/杠只在不破坏当前听牌时接受（已听牌时直接过）；
// - 明杠/暗杠/补杠都接受（定缺花色除外）。
// 没有做向听数搜索、牌效最优和对手建模，这些在报告里列为简化点。

import { TILE_TYPES, suitOf, toCounts } from './tiles.js'
import { evaluateWin } from './hand.js'
import { isTenpai } from './tenpai.js'

function meldViews(seat) {
  return seat.melds.map((meld) => ({ kind: meld.kind, tile: meld.tile }))
}

function pickIndex(length, rand) {
  if (length <= 1) return 0
  const value = typeof rand === 'function' ? rand() : 0
  const index = Math.floor(value * length)
  if (!Number.isFinite(index) || index < 0) return 0
  if (index >= length) return length - 1
  return index
}

function isLackTile(tile, lack) {
  return Number.isInteger(lack) && Number.isInteger(tile) && suitOf(tile) === lack
}

function sumCounts(counts) {
  let total = 0
  for (let tile = 0; tile < counts.length; tile += 1) total += counts[tile]
  return total
}

function isTenpaiSafe(counts, melds, lackSuit) {
  try {
    return isTenpai({ counts, melds, lackSuit }) === true
  } catch (error) {
    return false
  }
}

function winningHand(game, seat, selfDraw, flags) {
  try {
    return evaluateWin({
      counts: toCounts(seat.hand),
      melds: meldViews(seat),
      lackSuit: seat.lack,
      selfDraw,
      flags,
      capFan: game.rules ? game.rules.capFan : undefined,
    })
  } catch (error) {
    return null
  }
}

function selfDrawFlags(game) {
  return {
    gangShangHua: game.drawnAfterGang === true,
    gangShangPao: false,
    qiangGang: false,
    haiDi: game.drawnIsLast === true,
  }
}

// 这张牌在本手牌里有多“有用”：对子/刻子权重最高，其次相邻、隔一张的搭子。
function supportOf(counts, tile) {
  const rank = tile % 9
  let score = (counts[tile] - 1) * 25
  if (counts[tile] >= 3) score += 40
  if (rank > 0) score += counts[tile - 1] * 8
  if (rank < 8) score += counts[tile + 1] * 8
  if (rank > 1) score += counts[tile - 2] * 4
  if (rank < 7) score += counts[tile + 2] * 4
  return score
}

function lowestSupport(counts, tiles, rand) {
  let bestScore = Infinity
  let best = []
  for (const tile of tiles) {
    const score = supportOf(counts, tile)
    if (score < bestScore) {
      bestScore = score
      best = [tile]
    } else if (score === bestScore) {
      best.push(tile)
    }
  }
  if (best.length === 0) return null
  best.sort((a, b) => a - b)
  return best[pickIndex(best.length, rand)]
}

function firstPending(list, passed, game) {
  if (!Array.isArray(list)) return null
  for (const seat of list) {
    if (passed.includes(seat)) continue
    if (game && game.seats && game.seats[seat] && game.seats[seat].left) continue
    return seat
  }
  return null
}

function currentlyTenpai(seat) {
  const need = 13 - 3 * seat.melds.length
  if (!Array.isArray(seat.hand) || seat.hand.length !== need) return false
  return isTenpaiSafe(toCounts(seat.hand), meldViews(seat), seat.lack)
}

/**
 * 定缺：缺张最少的那门，同分用 rand 打破。
 * @param {number[]} hand
 * @param {() => number} [rand]
 * @returns {0|1|2}
 */
export function chooseLack(hand, rand) {
  const counts = [0, 0, 0]
  if (Array.isArray(hand)) {
    for (const tile of hand) {
      if (Number.isInteger(tile) && tile >= 0 && tile < TILE_TYPES) counts[suitOf(tile)] += 1
    }
  }
  const fewest = Math.min(counts[0], counts[1], counts[2])
  const candidates = [0, 1, 2].filter((suit) => counts[suit] === fewest)
  return candidates[pickIndex(candidates.length, rand)]
}

function chooseSelfGang(seat, counts) {
  for (let tile = 0; tile < TILE_TYPES; tile += 1) {
    if (counts[tile] === 4 && !isLackTile(tile, seat.lack)) {
      return { type: 'gang', gangKind: 'an', tile: tile }
    }
  }
  for (const meld of seat.melds) {
    if (meld.kind === 'peng' && counts[meld.tile] > 0 && !isLackTile(meld.tile, seat.lack)) {
      return { type: 'gang', gangKind: 'bu', tile: meld.tile }
    }
  }
  return null
}

function chooseDiscard(seat, counts, melds, rand) {
  const tiles = []
  for (let tile = 0; tile < TILE_TYPES; tile += 1) {
    if (counts[tile] > 0) tiles.push(tile)
  }
  if (tiles.length === 0) return null

  // 1) 定缺花色必须先打掉。
  const lackTiles = tiles.filter((tile) => isLackTile(tile, seat.lack))
  if (lackTiles.length > 0) return lowestSupport(counts, lackTiles, rand)

  // 2) 已经摸到第 14 张：优先打一张之后仍听牌的牌。只探最不像有用的几张。
  const need = 13 - 3 * melds.length
  if (sumCounts(counts) === need + 1) {
    const ordered = tiles
      .slice()
      .sort((a, b) => supportOf(counts, a) - supportOf(counts, b) || a - b)
    for (const tile of ordered.slice(0, 6)) {
      const trial = counts.slice()
      trial[tile] -= 1
      if (isTenpaiSafe(trial, melds, seat.lack)) return tile
    }
  }

  // 3) 打最没有支撑的孤张；同分用 rand 打破。
  return lowestSupport(counts, tiles, rand)
}

function choosePlayAction(game, seat, rand) {
  const me = game.seats[seat]
  if (!me || me.hand.length === 0) return null
  const counts = toCounts(me.hand)
  const melds = meldViews(me)

  // 只有刚摸到牌（含杠后补牌）才谈得上自摸 / 暗杠 / 补杠。
  if (game.drawn !== null && game.drawn !== undefined) {
    if (winningHand(game, seat, true, selfDrawFlags(game)) !== null) return { type: 'hu' }
    const gang = chooseSelfGang(me, counts)
    if (gang !== null) return gang
  }

  const tile = chooseDiscard(me, counts, melds, rand)
  if (tile === null) return null
  return { type: 'discard', tile: tile }
}

function chooseClaimAction(game, seat) {
  const me = game.seats[seat]
  const claim = game.claim
  if (!me || !claim) return null
  if (me.left) return { type: 'pass' }
  const passed = Array.isArray(claim.passed) ? claim.passed : []
  if (passed.includes(seat)) return { type: 'pass' }
  const tile = claim.tile
  if (!Number.isInteger(tile)) return { type: 'pass' }

  if (Array.isArray(claim.huSeats) && claim.huSeats.includes(seat)) return { type: 'hu' }

  if (firstPending(claim.gangSeats, passed, game) === seat) {
    if (isLackTile(tile, me.lack)) return { type: 'pass' }
    // 已听牌时不拆听牌去杠；没听牌就收下杠分。
    if (!currentlyTenpai(me)) return { type: 'gang', gangKind: 'ming', tile: tile }
    return { type: 'pass' }
  }

  if (firstPending(claim.pengSeats, passed, game) === seat) {
    if (isLackTile(tile, me.lack)) return { type: 'pass' }
    if (!currentlyTenpai(me)) return { type: 'peng' }
    return { type: 'pass' }
  }

  return { type: 'pass' }
}

/**
 * 该座位当前的动作。永远返回一个合法动作；没有可做的返回 null。
 * game 不会被修改（game.ai 的随机流由调用方通过 rand 推进）。
 *
 * @param {object} game
 * @param {number} seat
 * @param {() => number} rand
 * @returns {null | {type: string, tile?: number, suit?: number, gangKind?: string}}
 */
export function chooseAction(game, seat, rand) {
  if (!game || !Array.isArray(game.seats)) return null
  const me = game.seats[seat]
  if (!me) return null
  if (game.phase === 'lack') {
    if (me.lack !== null && me.lack !== undefined) return null
    return { type: 'lack', suit: chooseLack(me.hand, rand) }
  }
  if (game.phase === 'claim' && game.claim) return chooseClaimAction(game, seat)
  if (game.phase === 'play' && game.turn === seat && !game.needsDraw) {
    return choosePlayAction(game, seat, rand)
  }
  return null
}
