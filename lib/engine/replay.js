// 复盘与牌谱。
//
// 一局只由 seed + humanActions 决定：AI 的每一步都从 game.ai 的随机流派生，
// 所以 replayGame 只重放人类动作、其余全部 step 就能复现同一局。牌谱里存
// hashState 的结果，导入方用它验证“这局确实是这个 seed 打的”。

import {
  applyAction,
  createGame,
  hashState,
  isOver,
  needsHuman,
  snapshot,
  step,
} from './game.js'
import { gameStats } from './stats.js'

const APP = 'dsh-mahjong-solo'
const RECORD_VERSION = 1

function cloneStats(stats) {
  if (!stats || typeof stats !== 'object') return stats
  const out = { ...stats }
  if (Array.isArray(stats.perSeat)) out.perSeat = stats.perSeat.map((row) => ({ ...row }))
  if (Array.isArray(stats.winners)) out.winners = stats.winners.map((row) => ({ ...row }))
  if (Array.isArray(stats.dealIns)) out.dealIns = stats.dealIns.map((row) => ({ ...row }))
  if (Array.isArray(stats.tenpaiSeats)) out.tenpaiSeats = stats.tenpaiSeats.slice()
  if (Array.isArray(stats.huaZhuSeats)) out.huaZhuSeats = stats.huaZhuSeats.slice()
  return out
}

/**
 * 从 seed + 人类动作重算整局。
 *
 * @param {{seed:number|string, humanSeat?:number, rules?:object,
 *   humanActions?:object[], upto?:number}} input
 * @returns {{game:object, snapshot:object, eventCount:number,
 *   finalHash:string, spentActions:number}}
 */
export function replayGame(input) {
  const options = input && typeof input === 'object' ? input : {}
  const humanActions = Array.isArray(options.humanActions) ? options.humanActions : []
  const upto = Number.isInteger(options.upto) && options.upto >= 0 ? options.upto : null

  let game = createGame({
    seed: options.seed,
    humanSeat: options.humanSeat,
    rules: options.rules,
  })
  let cursor = 0

  // 上限只是防呆：正常一局几百个事件，这里留足空间。
  for (let guard = 0; guard < 100000; guard += 1) {
    if (isOver(game)) break
    if (upto !== null && game.event >= upto) break
    if (needsHuman(game)) {
      if (cursor >= humanActions.length) break
      const applied = applyAction(game, humanActions[cursor])
      // 坏掉的动作列表（被篡改 / 截断）就地停下，让 finalHash 对不上原记录。
      if (!applied.ok) break
      game = applied.game
      cursor += 1
    } else {
      const before = game.event
      const next = step(game)
      if (next.event === before) break
      game = next
    }
  }

  return {
    game,
    snapshot: snapshot(game, { reveal: true }),
    eventCount: game.event,
    finalHash: hashState(game),
    spentActions: cursor,
  }
}

/**
 * 牌谱 JSON：不含函数，可以直接 JSON.stringify 落盘。
 *
 * @param {object} game
 * @param {object} [extra] 额外字段，例如 { finishedAt }
 * @returns {object}
 */
export function buildRecord(game, extra) {
  const now = new Date().toISOString()
  const stats = game.result && game.result.stats ? game.result.stats : gameStats(game)
  const record = {
    app: APP,
    version: RECORD_VERSION,
    seed: game.seed,
    humanSeat: game.humanSeat,
    rules: { ...game.rules },
    createdAt: typeof game.createdAt === 'string' ? game.createdAt : now,
    finishedAt:
      typeof game.finishedAt === 'string'
        ? game.finishedAt
        : extra && typeof extra.finishedAt === 'string'
          ? extra.finishedAt
          : now,
    humanActions: game.humanActions.map((action) => ({ ...action })),
    events: game.events.map((event) => ({ ...event })),
    seedWall: game.seedWall.slice(),
    hash: hashState(game),
    result: game.result
      ? {
          reason: game.result.reason,
          settlement: game.result.settlement.map((entry) => ({ ...entry })),
          winners: (game.result.winners || []).map((winner) => ({
            ...winner,
            patterns: Array.isArray(winner.patterns) ? winner.patterns.slice() : [],
          })),
        }
      : null,
    stats: cloneStats(stats),
  }

  if (!extra || typeof extra !== 'object') return record
  const merged = { ...record, ...extra }
  // 牌谱的 hash 必须描述这一局，不能被 extra 覆盖。
  merged.hash = record.hash
  merged.app = record.app
  merged.version = record.version
  merged.stats = record.stats
  merged.result = record.result
  return merged
}
