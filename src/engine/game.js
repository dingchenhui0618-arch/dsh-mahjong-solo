// 血战到底的一局纯函数状态机。
//
// 公开函数一律不修改入参：`step` 与 `applyAction` 先深拷贝状态，再在新对象上
// 推进。这样一局的确定性只由 seed 与人类动作决定，`replay.js` 才能只喂
// seed + humanActions 就把整局重算出来（见 docs/ENGINE.md 第 2 节）。
//
// 事件模型：`step` 每次推进恰好一个自动事件，`applyAction` 记一条人类事件且
// 绝不自动推进；host 负责 `while (!isOver && !needsHuman) step()`。

import { createHash } from 'node:crypto'
import { aiRand, mulberry32, seedFromString, shuffle } from './rng.js'
import {
  SUIT_NAMES,
  TILE_TYPES,
  fullWall,
  remainingCounts,
  suitOf,
  tileName,
  toCounts,
} from './tiles.js'
import { evaluateWin } from './hand.js'
import { isTenpai, tenpaiWaits } from './tenpai.js'
import { chooseAction, chooseLack } from './ai.js'
import { gameStats } from './stats.js'

export const RULE_DEFAULTS = Object.freeze({
  duoXiang: true,
  chaDaJiao: true,
  huaZhu: true,
  capFan: 8,
})

export const SEAT_NAMES = ['东', '南', '西', '北']
export const GAME_VERSION = 1
const APP = 'dsh-mahjong-solo'

// ---------------------------------------------------------------- helpers

function who(game, seat) {
  if (seat === null || seat === undefined) return '牌局'
  return seat === game.humanSeat ? '你' : `AI${SEAT_NAMES[seat]}`
}

function meldViews(seat) {
  return seat.melds.map((m) => ({ kind: m.kind, tile: m.tile }))
}

function meldPhysicalSize(kind) {
  return kind === 'peng' ? 3 : 4
}

function countIn(list, tile) {
  let n = 0
  for (const t of list) if (t === tile) n += 1
  return n
}

function removeTiles(hand, tile, n) {
  for (let k = 0; k < n; k += 1) {
    const index = hand.indexOf(tile)
    if (index === -1) return false
    hand.splice(index, 1)
  }
  return true
}

function normalizeSeed(seed) {
  if (typeof seed === 'number' && Number.isFinite(seed)) {
    const num = seed >>> 0
    return num === 0 ? 1 : num
  }
  if (typeof seed === 'string' && seed.length > 0) {
    const num = seedFromString(seed)
    return num === 0 ? 1 : num
  }
  const fallback = Date.now() >>> 0
  return fallback === 0 ? 1 : fallback
}

function normalizeWin(raw) {
  if (!raw || typeof raw !== 'object') return null
  const fanRaw = Number(raw.fan)
  const fan = Number.isFinite(fanRaw) && fanRaw >= 1 ? Math.round(fanRaw) : 1
  return {
    fan,
    patterns: Array.isArray(raw.patterns) ? raw.patterns.map((p) => String(p)) : [],
    allTriplets: !!raw.allTriplets,
    pureSuit: !!raw.pureSuit,
    sevenPairs: !!raw.sevenPairs,
    quads: Number.isFinite(Number(raw.quads)) ? Number(raw.quads) : 0,
  }
}

function evaluateWinSafe(input) {
  try {
    return normalizeWin(evaluateWin(input))
  } catch (err) {
    return null
  }
}

export function pointsFromFan(fan, capFan = RULE_DEFAULTS.capFan) {
  const cap = Number.isFinite(Number(capFan)) && Number(capFan) >= 1 ? Math.floor(Number(capFan)) : 8
  const value = Number.isFinite(Number(fan)) && Number(fan) >= 1 ? Math.round(Number(fan)) : 1
  return 2 ** (Math.min(value, cap) - 1)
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

function claimDistance(seat, from) {
  return (seat - from + 4) % 4
}

function orderByDistance(seats, from) {
  return seats.slice().sort((a, b) => claimDistance(a, from) - claimDistance(b, from) || a - b)
}

function nextActive(game, fromSeat) {
  for (let i = 1; i <= 4; i += 1) {
    const seat = (fromSeat + i) % 4
    if (!game.seats[seat].left) return seat
  }
  return fromSeat
}

function hasAllSuits(seat) {
  const suits = new Set()
  for (const tile of seat.hand) suits.add(suitOf(tile))
  for (const meld of seat.melds) suits.add(suitOf(meld.tile))
  return suits.size >= 3
}

function handIsTenpai(counts, melds, lackSuit) {
  try {
    return isTenpai({ counts, melds, lackSuit }) === true
  } catch (err) {
    return false
  }
}

function safeTenpai(game, seat) {
  const need = 13 - 3 * seat.melds.length
  const melds = meldViews(seat)
  if (seat.hand.length === need) return handIsTenpai(toCounts(seat.hand), melds, seat.lack)
  if (seat.hand.length === need + 1) {
    const counts = toCounts(seat.hand)
    for (let tile = 0; tile < TILE_TYPES; tile += 1) {
      if (counts[tile] === 0) continue
      counts[tile] -= 1
      const ok = handIsTenpai(counts, melds, seat.lack)
      counts[tile] += 1
      if (ok) return true
    }
    return false
  }
  return false
}

// ---------------------------------------------------------------- state

function cloneGame(game) {
  return {
    seed: game.seed,
    seedNum: game.seedNum,
    humanSeat: game.humanSeat,
    rules: { ...game.rules },
    seedWall: game.seedWall,
    wall: game.wall.slice(),
    dealer: game.dealer,
    phase: game.phase,
    turn: game.turn,
    needsDraw: !!game.needsDraw,
    drawn: game.drawn === undefined ? null : game.drawn,
    drawnAfterGang: !!game.drawnAfterGang,
    drawnIsLast: !!game.drawnIsLast,
    pendingGang: !!game.pendingGang,
    seats: game.seats.map((s) => ({
      seat: s.seat,
      hand: s.hand.slice(),
      melds: s.melds.map((m) => ({ kind: m.kind, tile: m.tile, from: m.from === undefined ? null : m.from })),
      discards: s.discards.slice(),
      lack: s.lack === undefined ? null : s.lack,
      left: !!s.left,
      won: !!s.won,
      winningTile: s.winningTile === undefined ? null : s.winningTile,
      tenpaiAtEnd: s.tenpaiAtEnd === undefined ? null : s.tenpaiAtEnd,
      huaZhu: !!s.huaZhu,
    })),
    ai: { state: game.ai.state, steps: game.ai.steps },
    event: game.event,
    events: game.events.slice(),
    humanActions: game.humanActions.map((a) => ({ ...a })),
    claim: game.claim
      ? {
          tile: game.claim.tile,
          from: game.claim.from,
          afterGang: !!game.claim.afterGang,
          huSeats: game.claim.huSeats.slice(),
          gangSeats: game.claim.gangSeats.slice(),
          pengSeats: game.claim.pengSeats.slice(),
          passed: game.claim.passed.slice(),
        }
      : null,
    lastDiscard: game.lastDiscard ? { ...game.lastDiscard } : null,
    winners: game.winners.map((w) => ({ ...w, patterns: w.patterns ? w.patterns.slice() : [] })),
    settlement: game.settlement.map((x) => ({ ...x })),
    result: game.result
      ? {
          ...game.result,
          settlement: game.result.settlement.map((x) => ({ ...x })),
          winners: game.result.winners.map((w) => ({ ...w, patterns: w.patterns ? w.patterns.slice() : [] })),
          stats: game.result.stats,
        }
      : null,
    createdAt: game.createdAt,
    finishedAt: game.finishedAt === undefined ? null : game.finishedAt,
  }
}

function pushEvent(game, type, fields = {}) {
  const event = {
    i: game.event,
    type,
    seat: fields.seat === undefined ? null : fields.seat,
    tile: fields.tile === undefined ? null : fields.tile,
    text: fields.text || '',
  }
  if (fields.human) event.human = true
  if (fields.from !== undefined) event.from = fields.from
  if (fields.fan !== undefined) event.fan = fields.fan
  if (fields.gangKind !== undefined) event.gangKind = fields.gangKind
  game.event += 1
  game.events.push(event)
  return event
}

// ---------------------------------------------------------------- create

export function createGame(options = {}) {
  const seedInput = options.seed === undefined || options.seed === null ? normalizeSeed(undefined) : options.seed
  const seedNum = normalizeSeed(seedInput)
  const humanSeatRaw = Number(options.humanSeat)
  const humanSeat = Number.isInteger(humanSeatRaw) && humanSeatRaw >= 0 && humanSeatRaw <= 3 ? humanSeatRaw : 0
  const rules = { ...RULE_DEFAULTS, ...(options.rules || {}) }

  const rand = mulberry32(seedNum)
  const seedWall = shuffle(fullWall(), rand)
  const dealer = Math.floor(rand() * 4) % 4

  const seats = []
  for (let seat = 0; seat < 4; seat += 1) {
    seats.push({
      seat,
      hand: seedWall.slice(seat * 13, seat * 13 + 13),
      melds: [],
      discards: [],
      lack: null,
      left: false,
      won: false,
      winningTile: null,
      tenpaiAtEnd: null,
      huaZhu: false,
    })
  }

  const game = {
    seed: seedInput,
    seedNum,
    humanSeat,
    rules,
    seedWall,
    wall: seedWall.slice(52),
    dealer,
    phase: 'lack',
    turn: dealer,
    needsDraw: true,
    drawn: null,
    drawnAfterGang: false,
    drawnIsLast: false,
    pendingGang: false,
    seats,
    ai: { state: (seedNum ^ 0x85ebca6b) >>> 0, steps: 0 },
    event: 0,
    events: [],
    humanActions: [],
    claim: null,
    lastDiscard: null,
    winners: [],
    settlement: [],
    result: null,
    createdAt: new Date().toISOString(),
    finishedAt: null,
  }

  // AI 定缺立刻完成；人类留到 phase='lack' 里自己选。
  for (const seat of game.seats) {
    if (seat.seat === humanSeat) continue
    seat.lack = chooseLack(seat.hand, aiRand(game))
  }
  return game
}

export function isOver(game) {
  return !!game && game.phase === 'over'
}

// ---------------------------------------------------------------- legality

function lackOptions(game) {
  const seat = game.seats[game.humanSeat]
  if (!seat || seat.lack !== null) return []
  return [
    { type: 'lack', suit: 0 },
    { type: 'lack', suit: 1 },
    { type: 'lack', suit: 2 },
  ]
}

function selfDrawFlags(game) {
  return {
    gangShangHua: game.drawnAfterGang === true,
    gangShangPao: false,
    qiangGang: false,
    haiDi: game.drawnIsLast === true,
  }
}

function canSelfDrawWin(game, seat) {
  if (game.drawn === null || game.drawn === undefined) return false
  const win = evaluateWinSafe({
    counts: toCounts(seat.hand),
    melds: meldViews(seat),
    lackSuit: seat.lack,
    selfDraw: true,
    flags: selfDrawFlags(game),
  })
  return win !== null
}

function selfGangOptions(seat) {
  const actions = []
  const counts = toCounts(seat.hand)
  for (const meld of seat.melds) {
    // 缺门牌不能补杠：副露带缺门后和牌判定永远失败，流局还会按花猪结算。
    if (suitOf(meld.tile) === seat.lack) continue
    if (meld.kind === 'peng' && counts[meld.tile] > 0) {
      actions.push({ type: 'gang', gangKind: 'bu', tile: meld.tile })
    }
  }
  for (let tile = 0; tile < TILE_TYPES; tile += 1) {
    // 同上：缺门牌不能暗杠。
    if (suitOf(tile) === seat.lack) continue
    if (counts[tile] >= 4) actions.push({ type: 'gang', gangKind: 'an', tile })
  }
  return actions
}

function humanPlayActions(game) {
  if (game.phase !== 'play' || game.turn !== game.humanSeat || game.needsDraw) return []
  const seat = game.seats[game.humanSeat]
  if (!seat || seat.left) return []
  const actions = []
  // 只有刚摸到牌（含杠后补牌）才允许自摸 / 暗杠 / 补杠；碰完必须直接出牌。
  if (game.drawn !== null && game.drawn !== undefined) {
    if (canSelfDrawWin(game, seat)) actions.push({ type: 'hu' })
    for (const gang of selfGangOptions(seat)) actions.push(gang)
  }
  const counts = toCounts(seat.hand)
  for (let tile = 0; tile < TILE_TYPES; tile += 1) {
    if (counts[tile] > 0) actions.push({ type: 'discard', tile })
  }
  return actions
}

function humanClaimOptions(game) {
  const claim = game.claim
  if (!claim) return []
  const human = game.humanSeat
  if (game.seats[human].left) return []
  if (claim.passed.includes(human)) return []
  if (claim.huSeats.includes(human)) return [{ type: 'hu' }, { type: 'pass' }]
  if (claim.huSeats.length > 0) return []
  const gangSeat = firstPending(claim.gangSeats, claim.passed, game)
  if (gangSeat !== null) {
    return gangSeat === human ? [{ type: 'gang', gangKind: 'ming', tile: claim.tile }, { type: 'pass' }] : []
  }
  const pengSeat = firstPending(claim.pengSeats, claim.passed, game)
  if (pengSeat !== null) {
    return pengSeat === human ? [{ type: 'peng' }, { type: 'pass' }] : []
  }
  return []
}

function actionLabel(game, action) {
  switch (action.type) {
    case 'lack':
      return `定缺${SUIT_NAMES[action.suit] || ''}`
    case 'discard':
      return `打${tileName(action.tile)}`
    case 'peng': {
      const tile = game.claim ? game.claim.tile : action.tile
      return `碰${tileName(tile)}`
    }
    case 'gang': {
      const tile = action.tile === undefined || action.tile === null ? (game.claim ? game.claim.tile : null) : action.tile
      const kindName = action.gangKind === 'an' ? '暗杠' : action.gangKind === 'bu' ? '补杠' : '明杠'
      return `${kindName}${tile === null || tile === undefined ? '' : tileName(tile)}`
    }
    case 'hu': {
      if (game.phase === 'claim' && game.claim) return `胡${tileName(game.claim.tile)}`
      return '自摸'
    }
    case 'pass':
      return '过'
    default:
      return action.type
  }
}

export function legalActions(game) {
  if (!game || game.phase === 'over') return []
  let raw = []
  if (game.phase === 'lack') raw = lackOptions(game)
  else if (game.phase === 'claim') raw = humanClaimOptions(game)
  else if (game.phase === 'play') raw = humanPlayActions(game)
  return raw.map((action) => ({ ...action, label: actionLabel(game, action) }))
}

export function needsHuman(game) {
  if (!game || game.phase === 'over') return false
  if (game.phase === 'lack') return game.seats[game.humanSeat].lack === null
  if (game.phase === 'claim') return humanClaimOptions(game).length > 0
  if (game.phase === 'play') return game.turn === game.humanSeat && !game.needsDraw
  return false
}

function sameAction(legal, wanted) {
  if (!legal || !wanted || legal.type !== wanted.type) return false
  if (legal.type === 'lack') return legal.suit === wanted.suit
  if (legal.type === 'discard') return legal.tile === wanted.tile
  if (legal.type === 'gang') {
    const kind = wanted.gangKind === undefined || wanted.gangKind === null ? 'ming' : wanted.gangKind
    if (legal.gangKind !== kind) return false
    if (wanted.tile !== undefined && wanted.tile !== null && legal.tile !== wanted.tile) return false
    return true
  }
  return true
}

function cleanAction(action) {
  const out = { type: action.type }
  if (action.suit !== undefined) out.suit = action.suit
  if (action.tile !== undefined && action.tile !== null) out.tile = action.tile
  if (action.gangKind !== undefined) out.gangKind = action.gangKind
  return out
}

// ---------------------------------------------------------------- settlements

function seatPoints(game, seat) {
  let points = 0
  for (const entry of game.settlement) {
    if (entry.to === seat) points += entry.points
    if (entry.from === seat) points -= entry.points
  }
  return points
}

function settleGang(game, seat, gangKind, tile) {
  const amount = gangKind === 'an' ? 2 : 1
  for (const other of game.seats) {
    if (other.seat === seat || other.left) continue
    game.settlement.push({ kind: 'gang', from: other.seat, to: seat, points: amount, gangKind, tile })
  }
}

function afterHu(game, fromSeat) {
  game.claim = null
  game.drawn = null
  game.drawnAfterGang = false
  game.drawnIsLast = false
  game.pendingGang = false
  const active = game.seats.filter((s) => !s.left)
  if (active.length <= 1) return finalize(game, 'three-won')
  game.phase = 'play'
  game.turn = nextActive(game, fromSeat)
  game.needsDraw = true
  return game
}

function finalize(game, reason) {
  if (game.phase === 'over') return game
  game.phase = 'over'
  game.claim = null
  game.needsDraw = false
  game.drawn = null
  game.drawnAfterGang = false
  game.drawnIsLast = false
  game.pendingGang = false
  for (const seat of game.seats) {
    if (!seat.left) {
      seat.tenpaiAtEnd = safeTenpai(game, seat)
      seat.huaZhu = hasAllSuits(seat)
    } else if (seat.tenpaiAtEnd === null || seat.tenpaiAtEnd === undefined) {
      seat.tenpaiAtEnd = false
    }
  }
  const result = {
    reason,
    settlement: game.settlement.map((x) => ({ ...x })),
    winners: game.winners.map((w) => ({ ...w, patterns: w.patterns ? w.patterns.slice() : [] })),
    stats: null,
  }
  game.result = result
  result.stats = gameStats(game)
  return game
}

function settleWallEmpty(game) {
  for (const seat of game.seats) {
    if (seat.left) continue
    seat.tenpaiAtEnd = safeTenpai(game, seat)
    seat.huaZhu = hasAllSuits(seat)
  }
  const active = game.seats.filter((s) => !s.left)
  if (game.rules.huaZhu) {
    for (const pig of active) {
      if (!pig.huaZhu) continue
      for (const other of active) {
        if (other.seat === pig.seat) continue
        game.settlement.push({ kind: 'huazhu', from: pig.seat, to: other.seat, points: 8 })
      }
    }
  }
  if (game.rules.chaDaJiao) {
    const tenpai = active.filter((s) => s.tenpaiAtEnd)
    for (const loser of active) {
      if (loser.tenpaiAtEnd) continue
      for (const winner of tenpai) {
        if (winner.seat === loser.seat) continue
        game.settlement.push({ kind: 'chadajiao', from: loser.seat, to: winner.seat, points: 4 })
      }
    }
  }
  pushEvent(game, 'over', { seat: null, tile: null, text: '牌墙摸完，流局结算' })
  return finalize(game, 'wall-empty')
}

// ---------------------------------------------------------------- moves

function applyLack(game, seatIndex, suit, human) {
  const seat = game.seats[seatIndex]
  seat.lack = suit
  game.phase = 'play'
  game.turn = game.dealer
  game.needsDraw = true
  game.drawn = null
  game.drawnAfterGang = false
  game.drawnIsLast = false
  game.pendingGang = false
  pushEvent(game, 'lack', {
    seat: seatIndex,
    tile: null,
    human,
    text: `${who(game, seatIndex)} 定缺 ${SUIT_NAMES[suit]}`,
  })
}

function drawTile(game) {
  const tile = game.wall.shift()
  const seat = game.seats[game.turn]
  seat.hand.push(tile)
  game.drawn = tile
  game.drawnAfterGang = game.pendingGang === true
  game.drawnIsLast = game.wall.length === 0
  game.pendingGang = false
  game.needsDraw = false
  pushEvent(game, 'draw', {
    seat: game.turn,
    tile,
    text: `${who(game, game.turn)} 摸 ${tileName(tile)}`,
  })
}

function buildClaim(game, from, tile, afterGang) {
  const huSeats = []
  const gangSeats = []
  const pengSeats = []
  for (const seat of game.seats) {
    if (seat.seat === from || seat.left) continue
    const counts = toCounts(seat.hand)
    counts[tile] += 1
    if (counts[tile] <= 4) {
      const win = evaluateWinSafe({
        counts,
        melds: meldViews(seat),
        lackSuit: seat.lack,
        selfDraw: false,
        flags: { gangShangHua: false, gangShangPao: false, qiangGang: false, haiDi: false },
      })
      if (win) huSeats.push(seat.seat)
    }
    // 缺门牌不能碰 / 明杠：留下带缺门的副露会让和牌判定永远失败（流局还按花猪算）。
    const have = countIn(seat.hand, tile)
    if (suitOf(tile) !== seat.lack) {
      if (have >= 3) gangSeats.push(seat.seat)
      else if (have >= 2) pengSeats.push(seat.seat)
    }
  }
  let allowedHu = []
  if (huSeats.length > 0) {
    allowedHu = game.rules.duoXiang ? orderByDistance(huSeats, from) : orderByDistance(huSeats, from).slice(0, 1)
  }
  return {
    tile,
    from,
    afterGang: !!afterGang,
    huSeats: allowedHu,
    gangSeats: orderByDistance(gangSeats, from),
    pengSeats: orderByDistance(pengSeats, from),
    passed: [],
  }
}

function discardTile(game, seatIndex, tile, human) {
  const seat = game.seats[seatIndex]
  if (!removeTiles(seat.hand, tile, 1)) return false
  const afterGang = game.drawnAfterGang === true
  seat.discards.push(tile)
  game.lastDiscard = { seat: seatIndex, tile, afterGang }
  game.drawn = null
  game.drawnAfterGang = false
  game.drawnIsLast = false
  game.claim = buildClaim(game, seatIndex, tile, afterGang)
  game.phase = 'claim'
  pushEvent(game, 'discard', {
    seat: seatIndex,
    tile,
    human,
    text: `${who(game, seatIndex)} 打 ${tileName(tile)}`,
  })
  return true
}

function resolveDiscardWin(game, seatIndex, human) {
  const claim = game.claim
  const seat = game.seats[seatIndex]
  const counts = toCounts(seat.hand)
  counts[claim.tile] += 1
  const win = counts[claim.tile] > 4
    ? null
    : evaluateWinSafe({
        counts,
        melds: meldViews(seat),
        lackSuit: seat.lack,
        selfDraw: false,
        flags: { gangShangHua: false, gangShangPao: claim.afterGang === true, qiangGang: false, haiDi: false },
      })
  if (!win) {
    if (!claim.passed.includes(seatIndex)) claim.passed.push(seatIndex)
    pushEvent(game, 'pass', {
      seat: seatIndex,
      tile: claim.tile,
      human,
      text: `${who(game, seatIndex)} 过`,
    })
    return false
  }
  const points = pointsFromFan(win.fan, game.rules.capFan)
  game.settlement.push({
    kind: 'win',
    from: claim.from,
    to: seatIndex,
    points,
    fan: win.fan,
    selfDraw: false,
    tile: claim.tile,
  })
  game.winners.push({
    seat: seatIndex,
    tile: claim.tile,
    from: claim.from,
    selfDraw: false,
    fan: win.fan,
    patterns: win.patterns,
    points,
    flags: { gangShangHua: false, gangShangPao: claim.afterGang === true, qiangGang: false, haiDi: false },
    wasTenpai: true,
  })
  seat.won = true
  seat.left = true
  seat.winningTile = claim.tile
  const patternText = win.patterns.length ? `（${win.patterns.join('、')}）` : ''
  pushEvent(game, 'hu', {
    seat: seatIndex,
    tile: claim.tile,
    from: claim.from,
    fan: win.fan,
    human,
    text: `${who(game, seatIndex)} 胡 ${tileName(claim.tile)}（${who(game, claim.from)}点炮）${patternText}`,
  })
  const pending = claim.huSeats.filter((s) => !claim.passed.includes(s) && !game.seats[s].left)
  if (pending.length === 0) afterHu(game, claim.from)
  return true
}

function resolveSelfDrawWin(game, seatIndex, human) {
  const seat = game.seats[seatIndex]
  const flags = selfDrawFlags(game)
  const win = evaluateWinSafe({
    counts: toCounts(seat.hand),
    melds: meldViews(seat),
    lackSuit: seat.lack,
    selfDraw: true,
    flags,
  })
  if (!win) return false
  const tile = game.drawn
  const points = pointsFromFan(win.fan, game.rules.capFan)
  for (const other of game.seats) {
    if (other.seat === seatIndex || other.left) continue
    game.settlement.push({
      kind: 'win',
      from: other.seat,
      to: seatIndex,
      points,
      fan: win.fan,
      selfDraw: true,
      tile,
    })
  }
  game.winners.push({
    seat: seatIndex,
    tile,
    from: null,
    selfDraw: true,
    fan: win.fan,
    patterns: win.patterns,
    points,
    flags: { ...flags },
    wasTenpai: true,
  })
  seat.won = true
  seat.left = true
  seat.winningTile = tile
  const patternText = win.patterns.length ? `（${win.patterns.join('、')}）` : ''
  pushEvent(game, 'hu', {
    seat: seatIndex,
    tile,
    fan: win.fan,
    human,
    text: `${who(game, seatIndex)} 自摸 ${tileName(tile)} ${win.fan}番${patternText}`,
  })
  return afterHu(game, seatIndex) !== null
}

function resolvePeng(game, seatIndex, human) {
  const claim = game.claim
  if (!claim) return false
  const seat = game.seats[seatIndex]
  const tile = claim.tile
  // 兜底：缺门牌永远不能进副露（候选里已排除，这里再挡一次）。
  if (suitOf(tile) === seat.lack) return false
  if (!removeTiles(seat.hand, tile, 2)) return false
  seat.melds.push({ kind: 'peng', tile, from: 'discard' })
  const discarder = game.seats[claim.from]
  if (discarder.discards[discarder.discards.length - 1] === tile) discarder.discards.pop()
  game.claim = null
  game.phase = 'play'
  game.turn = seatIndex
  game.needsDraw = false
  game.drawn = null
  game.drawnAfterGang = false
  game.drawnIsLast = false
  game.pendingGang = false
  pushEvent(game, 'peng', {
    seat: seatIndex,
    tile,
    from: claim.from,
    human,
    text: `${who(game, seatIndex)} 碰 ${tileName(tile)}`,
  })
  return true
}

function resolveMingGang(game, seatIndex, tile, human) {
  const claim = game.claim
  if (!claim) return false
  const seat = game.seats[seatIndex]
  // 兜底：缺门牌不能明杠。
  if (suitOf(tile) === seat.lack) return false
  if (!removeTiles(seat.hand, tile, 3)) return false
  seat.melds.push({ kind: 'gang', tile, from: 'ming' })
  const discarder = game.seats[claim.from]
  if (discarder.discards[discarder.discards.length - 1] === tile) discarder.discards.pop()
  settleGang(game, seatIndex, 'ming', tile)
  game.claim = null
  game.phase = 'play'
  game.turn = seatIndex
  game.needsDraw = true
  game.pendingGang = true
  game.drawn = null
  game.drawnAfterGang = false
  game.drawnIsLast = false
  pushEvent(game, 'gang', {
    seat: seatIndex,
    tile,
    from: claim.from,
    gangKind: 'ming',
    human,
    text: `${who(game, seatIndex)} 明杠 ${tileName(tile)}`,
  })
  return true
}

function resolveSelfGang(game, seatIndex, gangKind, tile, human) {
  const seat = game.seats[seatIndex]
  if (!Number.isInteger(tile)) return false
  // 兜底：缺门牌不能暗杠 / 补杠。
  if (suitOf(tile) === seat.lack) return false
  if (gangKind === 'an') {
    if (countIn(seat.hand, tile) < 4) return false
    removeTiles(seat.hand, tile, 4)
    seat.melds.push({ kind: 'angang', tile, from: 'an' })
  } else if (gangKind === 'bu') {
    const meld = seat.melds.find((m) => m.kind === 'peng' && m.tile === tile)
    if (!meld || countIn(seat.hand, tile) < 1) return false
    removeTiles(seat.hand, tile, 1)
    meld.kind = 'gang'
    meld.from = 'bu'
  } else {
    return false
  }
  settleGang(game, seatIndex, gangKind, tile)
  game.phase = 'play'
  game.turn = seatIndex
  game.needsDraw = true
  game.pendingGang = true
  game.drawn = null
  game.drawnAfterGang = false
  game.drawnIsLast = false
  pushEvent(game, 'gang', {
    seat: seatIndex,
    tile,
    gangKind,
    human,
    text: `${who(game, seatIndex)} ${gangKind === 'an' ? '暗杠' : '补杠'} ${tileName(tile)}`,
  })
  return true
}

function passClaim(game, seatIndex, human) {
  const claim = game.claim
  if (!claim) return false
  if (!claim.passed.includes(seatIndex)) claim.passed.push(seatIndex)
  pushEvent(game, 'pass', {
    seat: seatIndex,
    tile: claim.tile,
    human,
    text: `${who(game, seatIndex)} 过`,
  })
  return true
}

// ---------------------------------------------------------------- step

function applyAIAction(game, seatIndex, action) {
  if (!action) return false
  if (action.type === 'hu') return resolveSelfDrawWin(game, seatIndex, false)
  if (action.type === 'gang') return resolveSelfGang(game, seatIndex, action.gangKind, action.tile, false)
  if (action.type === 'discard' && Number.isInteger(action.tile)) {
    if (!game.seats[seatIndex].hand.includes(action.tile)) return false
    return discardTile(game, seatIndex, action.tile, false)
  }
  return false
}

function stepPlay(game) {
  if (game.needsDraw) {
    if (game.wall.length === 0) return settleWallEmpty(game)
    drawTile(game)
    return game
  }
  const seatIndex = game.turn
  if (seatIndex === game.humanSeat) return game
  const action = chooseAction(game, seatIndex, aiRand(game))
  if (!applyAIAction(game, seatIndex, action)) {
    const seat = game.seats[seatIndex]
    if (seat.hand.length === 0) return settleWallEmpty(game)
    const tile = seat.hand.slice().sort((a, b) => a - b)[0]
    discardTile(game, seatIndex, tile, false)
  }
  return game
}

function stepClaim(game) {
  const claim = game.claim
  if (!claim) {
    game.phase = 'play'
    game.needsDraw = true
    pushEvent(game, 'pass', { seat: game.turn, tile: null, text: '无人要牌' })
    return game
  }
  const pendingHu = claim.huSeats.filter((s) => !claim.passed.includes(s) && !game.seats[s].left)
  if (pendingHu.length > 0) {
    const seatIndex = pendingHu[0]
    if (seatIndex === game.humanSeat) return game
    resolveDiscardWin(game, seatIndex, false)
    return game
  }
  const gangSeat = firstPending(claim.gangSeats, claim.passed, game)
  if (gangSeat !== null) {
    const action = chooseAction(game, gangSeat, aiRand(game))
    if (action && action.type === 'gang') {
      resolveMingGang(game, gangSeat, claim.tile, false)
      return game
    }
    claim.passed.push(gangSeat)
    pushEvent(game, 'pass', {
      seat: gangSeat,
      tile: claim.tile,
      text: `${who(game, gangSeat)} 过`,
    })
    return game
  }
  const pengSeat = firstPending(claim.pengSeats, claim.passed, game)
  if (pengSeat !== null) {
    const action = chooseAction(game, pengSeat, aiRand(game))
    if (action && action.type === 'peng') {
      resolvePeng(game, pengSeat, false)
      return game
    }
    claim.passed.push(pengSeat)
    pushEvent(game, 'pass', {
      seat: pengSeat,
      tile: claim.tile,
      text: `${who(game, pengSeat)} 过`,
    })
    return game
  }
  const from = claim.from
  const tile = claim.tile
  game.claim = null
  game.phase = 'play'
  game.turn = nextActive(game, from)
  game.needsDraw = true
  game.drawn = null
  game.drawnAfterGang = false
  pushEvent(game, 'pass', {
    seat: game.turn,
    tile,
    text: `无人要 ${tileName(tile)}，轮到 ${who(game, game.turn)}`,
  })
  return game
}

export function step(game) {
  const next = cloneGame(game)
  if (next.phase === 'over') return next
  if (next.phase === 'lack') return next
  if (needsHuman(game)) return next
  if (next.phase === 'play') return stepPlay(next)
  if (next.phase === 'claim') return stepClaim(next)
  return next
}

// ---------------------------------------------------------------- applyAction

export function applyAction(game, action) {
  if (!game || typeof game !== 'object') return { ok: false, error: 'no game' }
  if (game.phase === 'over') return { ok: false, error: 'game is over' }
  const wanted = action && typeof action === 'object' ? cleanAction(action) : null
  if (!wanted || !wanted.type) return { ok: false, error: 'invalid action' }
  const chosen = legalActions(game).find((candidate) => sameAction(candidate, wanted))
  if (!chosen) return { ok: false, error: `illegal action: ${wanted.type}` }

  const next = cloneGame(game)
  const canonical = cleanAction(chosen)
  next.humanActions.push(canonical)

  if (canonical.type === 'lack') {
    applyLack(next, next.humanSeat, canonical.suit, true)
  } else if (canonical.type === 'discard') {
    if (!discardTile(next, next.humanSeat, canonical.tile, true)) {
      return { ok: false, error: 'discard failed' }
    }
  } else if (canonical.type === 'hu') {
    if (next.phase === 'claim') resolveDiscardWin(next, next.humanSeat, true)
    else resolveSelfDrawWin(next, next.humanSeat, true)
  } else if (canonical.type === 'peng') {
    resolvePeng(next, next.humanSeat, true)
  } else if (canonical.type === 'gang') {
    if (next.phase === 'claim') resolveMingGang(next, next.humanSeat, next.claim.tile, true)
    else resolveSelfGang(next, next.humanSeat, canonical.gangKind, canonical.tile, true)
  } else if (canonical.type === 'pass') {
    passClaim(next, next.humanSeat, true)
  }
  return { ok: true, game: next }
}

// ---------------------------------------------------------------- hash

export function hashState(game) {
  const core = {
    v: GAME_VERSION,
    seed: game.seedNum,
    humanSeat: game.humanSeat,
    rules: {
      duoXiang: !!game.rules.duoXiang,
      chaDaJiao: !!game.rules.chaDaJiao,
      huaZhu: !!game.rules.huaZhu,
      capFan: game.rules.capFan,
    },
    wall: game.wall,
    dealer: game.dealer,
    phase: game.phase,
    turn: game.turn,
    needsDraw: !!game.needsDraw,
    drawn: game.drawn === undefined ? null : game.drawn,
    drawnAfterGang: !!game.drawnAfterGang,
    drawnIsLast: !!game.drawnIsLast,
    pendingGang: !!game.pendingGang,
    seats: game.seats.map((s) => ({
      seat: s.seat,
      hand: s.hand,
      melds: s.melds.map((m) => [m.kind, m.tile, m.from === undefined ? null : m.from]),
      discards: s.discards,
      lack: s.lack,
      left: !!s.left,
      won: !!s.won,
      winningTile: s.winningTile === undefined ? null : s.winningTile,
      tenpaiAtEnd: s.tenpaiAtEnd === undefined ? null : s.tenpaiAtEnd,
      huaZhu: !!s.huaZhu,
    })),
    claim: game.claim
      ? {
          tile: game.claim.tile,
          from: game.claim.from,
          afterGang: !!game.claim.afterGang,
          huSeats: game.claim.huSeats,
          gangSeats: game.claim.gangSeats,
          pengSeats: game.claim.pengSeats,
          passed: game.claim.passed,
        }
      : null,
    lastDiscard: game.lastDiscard
      ? [game.lastDiscard.seat, game.lastDiscard.tile, !!game.lastDiscard.afterGang]
      : null,
    winners: game.winners.map((w) => [w.seat, w.tile, w.from === undefined ? null : w.from, !!w.selfDraw, w.fan, w.points]),
    settlement: game.settlement.map((x) => [x.kind, x.from, x.to, x.points]),
    ai: { state: game.ai.state, steps: game.ai.steps },
    event: game.event,
    // 人类动作是这一局的输入，篡改它必须改变 hash（复盘校验依赖这一点）。
    humanActions: game.humanActions.map((a) => [a.type, a.suit ?? null, a.tile ?? null, a.gangKind ?? null]),
    result: game.result ? game.result.reason : null,
  }
  return createHash('sha256').update(JSON.stringify(core)).digest('hex')
}

// ---------------------------------------------------------------- snapshot

function visibleCounts(game, reveal) {
  const known = new Array(TILE_TYPES).fill(0)
  const add = (tiles) => {
    for (const tile of tiles) if (Number.isInteger(tile) && tile >= 0 && tile < TILE_TYPES) known[tile] += 1
  }
  for (const seat of game.seats) {
    add(seat.discards)
    for (const meld of seat.melds) {
      const size = meldPhysicalSize(meld.kind)
      for (let i = 0; i < size; i += 1) known[meld.tile] += 1
    }
    if (seat.seat === game.humanSeat || reveal) add(seat.hand)
  }
  return known
}

function humanWaits(game, known) {
  const seat = game.seats[game.humanSeat]
  const need = 13 - 3 * seat.melds.length
  if (seat.lack === null || seat.hand.length !== need) return []
  let tiles = []
  try {
    tiles = tenpaiWaits({ counts: toCounts(seat.hand), melds: meldViews(seat), lackSuit: seat.lack }) || []
  } catch (err) {
    tiles = []
  }
  const remaining = remainingCounts(known)
  return tiles
    .filter((tile) => Number.isInteger(tile))
    .sort((a, b) => a - b)
    .map((tile) => ({ tile, name: tileName(tile), remaining: remaining[tile] }))
}

export function snapshot(game, opts = {}) {
  const reveal = opts.reveal === true
  const known = visibleCounts(game, reveal)
  const actions = legalActions(game)
  const waits = humanWaits(game, known)
  const seats = game.seats.map((seat) => {
    // 人类自己的手牌始终可见；胡牌的玩家按血战规则亮牌；复盘时全部可见。
    const shown = reveal || seat.seat === game.humanSeat || seat.won === true
    const view = {
      seat: seat.seat,
      name: seat.seat === game.humanSeat ? '你' : `AI${SEAT_NAMES[seat.seat]}`,
      seatName: SEAT_NAMES[seat.seat],
      isHuman: seat.seat === game.humanSeat,
      isDealer: seat.seat === game.dealer,
      isTurn: game.phase === 'play' && game.turn === seat.seat,
      lack: seat.lack,
      lackSuit: seat.lack,
      lackName: seat.lack === null ? null : SUIT_NAMES[seat.lack],
      left: seat.left,
      won: seat.won,
      handCount: seat.hand.length,
      hand: null,
      handNames: null,
      melds: seat.melds.map((m) => ({
        kind: m.kind,
        tile: m.tile,
        name: tileName(m.tile),
        from: m.from === undefined ? null : m.from,
        size: meldPhysicalSize(m.kind),
      })),
      meldCount: seat.melds.length,
      discards: seat.discards.slice(),
      discardNames: seat.discards.map((tile) => tileName(tile)),
      winningTile: seat.winningTile === undefined ? null : seat.winningTile,
      winningTileName:
        seat.winningTile === null || seat.winningTile === undefined ? null : tileName(seat.winningTile),
      tenpaiAtEnd: seat.tenpaiAtEnd === undefined ? null : seat.tenpaiAtEnd,
      huaZhu: !!seat.huaZhu,
      points: seatPoints(game, seat.seat),
      waiting:
        seat.left || game.phase === 'lack' || game.phase === 'over'
          ? false
          : safeTenpai(game, seat),
    }
    if (shown) {
      view.hand = seat.hand.slice().sort((a, b) => a - b)
      view.handNames = view.hand.map((tile) => tileName(tile))
    }
    return view
  })
  const humanView = seats[game.humanSeat]

  return {
    app: APP,
    version: GAME_VERSION,
    seed: game.seed,
    humanSeat: game.humanSeat,
    rules: { ...game.rules },
    phase: game.phase,
    turn: game.turn,
    dealer: game.dealer,
    eventCount: game.event,
    wallCount: game.wall.length,
    wallRemaining: game.wall.length,
    drawn: game.drawn === undefined ? null : game.drawn,
    drawnName: game.drawn === null || game.drawn === undefined ? null : tileName(game.drawn),
    drawnAfterGang: !!game.drawnAfterGang,
    drawnIsLast: !!game.drawnIsLast,
    pendingGang: !!game.pendingGang,
    lastDiscard: game.lastDiscard ? { ...game.lastDiscard } : null,
    claim: game.claim
      ? {
          tile: game.claim.tile,
          tileName: tileName(game.claim.tile),
          from: game.claim.from,
          afterGang: !!game.claim.afterGang,
          options: actions,
        }
      : null,
    seats,
    // 契约里的名字是 players；seats 保留给已经写好的一版客户端。
    players: seats,
    human: { ...humanView, waits, waitTiles: waits.map((w) => w.tile), legalActions: actions },
    legalActions: actions,
    actions,
    // ui-dev 用的别名（与上面同内容）
    event: game.event,
    wall: game.wall.length,
    hand: humanView.hand ? humanView.hand.slice() : [],
    legal: actions,
    waits,
    waitTiles: waits.map((w) => w.tile),
    winners: game.winners.map((w) => ({ ...w, patterns: w.patterns ? w.patterns.slice() : [] })),
    settlement: game.settlement.map((x) => ({ ...x })),
    result: game.result
      ? {
          reason: game.result.reason,
          settlement: game.result.settlement.map((x) => ({ ...x })),
          winners: game.result.winners.map((w) => ({ ...w, patterns: w.patterns ? w.patterns.slice() : [] })),
          stats: game.result.stats,
        }
      : null,
    stats: game.result && game.result.stats ? game.result.stats : gameStats(game),
    events: game.events.slice(),
    over: game.phase === 'over',
    hash: hashState(game),
  }
}
