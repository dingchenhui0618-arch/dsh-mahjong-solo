// 整局自动托管：人类座位也交给 AI（chooseAction + 固定 rand），其余事件用
// step 推进。测试与 soak 共用。任何一步不合法、事件不前进、牌张不守恒都会
// 直接抛错，让失败点停在具体 seed / 事件号上。

import { applyAction, isOver, needsHuman, step } from '../../src/engine/game.js'
import { chooseAction } from '../../src/engine/ai.js'
import { mulberry32 } from '../../src/engine/rng.js'
import { fullWall } from '../../src/engine/tiles.js'

export const FULL_WALL_SIZE = fullWall().length

/** 各家手牌 + 副露（按实际张数）+ 弃牌 + 牌墙 = 108。 */
export function tileTotal(game) {
  let total = game.wall.length
  for (const seat of game.seats) {
    total += seat.hand.length
    total += seat.discards.length
    for (const meld of seat.melds) total += meld.kind === 'peng' ? 3 : 4
  }
  return total
}

/**
 * @param {object} game  createGame 的产物
 * @param {{maxEvents?: number}} [options]
 * @returns {{game: object, humanMoves: number, steps: number}}
 */
export function autoplayGame(game, options) {
  const opts = options || {}
  const maxEvents = Number.isInteger(opts.maxEvents) ? opts.maxEvents : 5000
  let current = game
  let humanMoves = 0
  let steps = 0

  while (!isOver(current)) {
    steps += 1
    if (steps > maxEvents) {
      throw new Error('autoplay guard tripped at event ' + current.event + ' (phase ' + current.phase + ')')
    }
    if (needsHuman(current)) {
      const rand = mulberry32((current.event + 1) >>> 0)
      const action = chooseAction(current, current.humanSeat, rand)
      if (!action) {
        throw new Error('chooseAction returned null for a human decision at event ' + current.event)
      }
      const applied = applyAction(current, action)
      if (!applied.ok) {
        throw new Error(
          'autoplay chose an illegal action ' + JSON.stringify(action) + ': ' + applied.error +
            ' (event ' + current.event + ', phase ' + current.phase + ')',
        )
      }
      current = applied.game
      humanMoves += 1
    } else {
      const before = current.event
      const next = step(current)
      if (next.event !== before + 1) {
        throw new Error(
          'step must advance exactly one event: ' + before + ' -> ' + next.event +
            ' (phase ' + current.phase + ')',
        )
      }
      current = next
    }
  }

  return { game: current, humanMoves: humanMoves, steps: steps }
}
