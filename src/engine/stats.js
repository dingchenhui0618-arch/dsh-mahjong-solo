// 统计聚合：一局的统计（gameStats）与跨局累计（addRecord / emptyTotals）。
//
// 纯函数：不修改入参。gameStats 只读 game 上已经算好的字段（settlement /
// winners / seats），不再重算听牌，所以随时调用都很便宜。

const APP = 'dsh-mahjong-solo'
const STAT_VERSION = 1
const SEATS = [0, 1, 2, 3]

function isObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function numberOr(value, fallback) {
  const num = Number(value)
  return Number.isFinite(num) ? num : fallback
}

function round2(value) {
  return Math.round(value * 100) / 100
}

function emptySeatRow(seat) {
  return {
    seat,
    hands: 0,
    points: 0,
    wins: 0,
    selfDraws: 0,
    dealIns: 0,
    fanTotal: 0,
    tenpaiAtEnd: 0,
    huaZhu: 0,
  }
}

// 每局的净分：进账 - 出账。settlement 里每条都是 { from, to, points }。
function netPoints(settlement, seat) {
  let points = 0
  for (const entry of settlement) {
    if (!isObject(entry)) continue
    const amount = numberOr(entry.points, 0)
    if (entry.to === seat) points += amount
    if (entry.from === seat) points -= amount
  }
  return points
}

function winnerList(game) {
  if (Array.isArray(game.winners) && game.winners.length > 0) return game.winners
  if (game.result && Array.isArray(game.result.winners)) return game.result.winners
  return []
}

function settlementList(game) {
  if (Array.isArray(game.settlement) && game.settlement.length > 0) return game.settlement
  if (game.result && Array.isArray(game.result.settlement)) return game.result.settlement
  return []
}

/**
 * 一局的统计快照。对局没结束时也能调用，此时 winners/dealIns 可能为空。
 *
 * @param {object} game
 * @returns {{
 *   perSeat: Array<{seat:number, points:number, wins:number, selfDraws:number,
 *     dealIns:number, tenpaiAtEnd:boolean, wasTenpai:boolean, fanTotal:number}>,
 *   hands: number,
 *   winners: Array<object>,
 *   dealIns: Array<{seat:number, tile:number|null, victim:number|null}>,
 *   tenpaiSeats: number[],
 *   huaZhuSeats: number[],
 *   fanTotal: number,
 *   fanAverage: number,
 * }}
 */
export function gameStats(game) {
  const safe = isObject(game) ? game : {}
  const seats = Array.isArray(safe.seats) ? safe.seats : []
  const winners = winnerList(safe)
  const settlement = settlementList(safe)

  // 出铳口径：**一次出铳（不论被几家胡，即一炮多响）只算 1 次**。
  // 一炮多响时 winners 里会有相邻的多条和牌记录共享同一个 from + tile，这里合并成一条。
  const dealIns = []
  for (const winner of winners) {
    if (!winner || winner.selfDraw === true || !Number.isInteger(winner.from)) continue
    const previous = dealIns[dealIns.length - 1]
    if (previous && previous.seat === winner.from && previous.tile === winner.tile) continue
    dealIns.push({
      seat: winner.from,
      tile: Number.isInteger(winner.tile) ? winner.tile : null,
      victim: winner.seat,
    })
  }

  const perSeat = seats.map((seat) => {
    const index = numberOr(seat && seat.seat, 0)
    const own = winners.filter((winner) => winner && winner.seat === index)
    const winFans = own.reduce((total, winner) => total + numberOr(winner.fan, 0), 0)
    return {
      seat: index,
      points: netPoints(settlement, index),
      wins: own.length,
      selfDraws: own.filter((winner) => winner && winner.selfDraw === true).length,
      dealIns: dealIns.filter((entry) => entry.seat === index).length,
      tenpaiAtEnd: seat && seat.tenpaiAtEnd === true,
      // 胡牌前是否已听牌；这个数据目前由引擎在胡牌时标记为 true。
      wasTenpai: own.length > 0
        ? own.some((winner) => winner && winner.wasTenpai !== false)
        : seat && seat.tenpaiAtEnd === true,
      fanTotal: winFans,
    }
  })

  const fanTotal = winners.reduce((total, winner) => total + numberOr(winner && winner.fan, 0), 0)

  return {
    perSeat,
    hands: 1,
    winners: winners.map((winner) => ({
      seat: numberOr(winner && winner.seat, null),
      tile: Number.isInteger(winner && winner.tile) ? winner.tile : null,
      from: Number.isInteger(winner && winner.from) ? winner.from : null,
      selfDraw: !!(winner && winner.selfDraw === true),
      fan: numberOr(winner && winner.fan, 0),
      points: numberOr(winner && winner.points, 0),
      patterns: Array.isArray(winner && winner.patterns) ? winner.patterns.slice() : [],
    })),
    dealIns,
    tenpaiSeats: seats
      .filter((seat) => seat && seat.tenpaiAtEnd === true)
      .map((seat) => seat.seat),
    huaZhuSeats: seats.filter((seat) => seat && seat.huaZhu === true).map((seat) => seat.seat),
    fanTotal,
    fanAverage: winners.length > 0 ? round2(fanTotal / winners.length) : 0,
  }
}

/** 累计统计的零值。host 用它初始化 stats.json。 */
export function emptyTotals() {
  return {
    app: APP,
    version: STAT_VERSION,
    hands: 0,
    points: 0,
    wins: 0,
    selfDraws: 0,
    dealIns: 0,
    fanTotal: 0,
    fanAverage: 0,
    lastAt: null,
    perSeat: SEATS.map(emptySeatRow),
  }
}

function totalsSeatRow(totals, seat) {
  const rows = Array.isArray(totals.perSeat) ? totals.perSeat : []
  for (const row of rows) {
    if (row && row.seat === seat) return { ...emptySeatRow(seat), ...row }
  }
  return emptySeatRow(seat)
}

/**
 * 把一局牌谱累计进 totals（纯函数）。record 可以是 buildRecord 的产物，
 * 也可以直接是 { stats } 或一份 gameStats 结果。
 *
 * @param {object} totals
 * @param {object} record
 * @returns {object} 新的 totals
 */
export function addRecord(totals, record) {
  const base = isObject(totals) ? totals : emptyTotals()
  const stats = isObject(record) && isObject(record.stats) ? record.stats : isObject(record) ? record : {}
  const recordSeats = Array.isArray(stats.perSeat) ? stats.perSeat : []

  const next = {
    ...emptyTotals(),
    ...base,
    perSeat: SEATS.map((seat) => totalsSeatRow(base, seat)),
  }

  next.app = isObject(base) && typeof base.app === 'string' ? base.app : APP
  next.version = numberOr(base.version, STAT_VERSION)
  next.hands = numberOr(base.hands, 0) + 1
  next.wins = numberOr(base.wins, 0)
  next.selfDraws = numberOr(base.selfDraws, 0)
  next.dealIns = numberOr(base.dealIns, 0)
  next.points = numberOr(base.points, 0)
  next.fanTotal = numberOr(base.fanTotal, 0)
  // 顶层 points 口径：累计「本局所有和牌的总分」。各座净分是零和，直接相加恒为 0，不能用来累加。
  const winPoints = Array.isArray(stats.winners)
    ? stats.winners.reduce(
      (total, winner) => total + numberOr(winner && winner.points, 0),
      0,
    )
    : 0
  next.points = numberOr(base.points, 0) + winPoints

  for (const row of recordSeats) {
    if (!isObject(row)) continue
    const seat = numberOr(row.seat, null)
    if (seat === null || seat < 0 || seat > 3) continue
    const target = next.perSeat[seat]
    target.hands += 1
    target.points += numberOr(row.points, 0)
    target.wins += numberOr(row.wins, 0)
    target.selfDraws += numberOr(row.selfDraws, 0)
    target.dealIns += numberOr(row.dealIns, 0)
    target.fanTotal += numberOr(row.fanTotal, 0)
    if (row.tenpaiAtEnd === true) target.tenpaiAtEnd += 1
    if (row.huaZhu === true) target.huaZhu += 1
    next.wins += numberOr(row.wins, 0)
    next.selfDraws += numberOr(row.selfDraws, 0)
    next.dealIns += numberOr(row.dealIns, 0)
    next.fanTotal += numberOr(row.fanTotal, 0)
  }

  next.fanAverage = next.wins > 0 ? round2(next.fanTotal / next.wins) : 0
  next.lastAt = isObject(record) && typeof record.finishedAt === 'string'
    ? record.finishedAt
    : base.lastAt || null
  return next
}
