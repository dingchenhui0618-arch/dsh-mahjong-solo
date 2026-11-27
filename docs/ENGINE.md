# 内部契约：牌张、规则引擎与 HTTP 接口

本文件是 `dsh-mahjong-solo` 的内部模块契约，给实现者和维护者看。改动这里的
签名或返回结构，必须同步改 `test/` 与客户端。

## 1. 牌

- `tile` 是整数 `0..26`：`suit = Math.floor(tile / 9)`，`rank = tile % 9 + 1`。
- `suit`：`0` 万、`1` 条、`2` 筒。
- 每种 4 张，共 **108 张**；没有字牌、没有花牌（四川血战到底的牌）。
- 一副牌墙是 `108` 个 `tile` 的数组，洗牌后从下标 `0` 开始摸。

## 2. 模块与导出（host 侧，纯 ESM、只用 `node:` 内置模块）

### `src/engine/rng.js`

```js
export function mulberry32(seed)      // number -> () => float [0,1)
export function shuffle(items, rand)  // 返回新数组，Fisher-Yates
export function seedFromString(text)  // 任意字符串 -> uint32（FNV-1a）
```

**同一种子必须给出同一副牌墙**；不使用 `Math.random()`。

### `src/engine/tiles.js`

```js
export const TILE_TYPES = 27
export const SUIT_NAMES = ['万', '条', '筒']
export function suitOf(tile)
export function rankOf(tile)
export function tileName(tile)          // '3万'
export function toCounts(tiles)         // number[27]
export function countsToTiles(counts)   // number[]
export function fullWall()              // 108 个 tile，每种 4 张
export function remainingCounts(known)  // number[27]，4 - known[i]（下限 0）
```

### `src/engine/hand.js`

和牌判定。**这一层不关心轮次和分数结算**，只回答“这手牌和没和、几番”。

```js
export function isSevenPairs(counts)   // counts 合计 14，且每张都是偶数张
export function evaluateWin(input)
```

`input`：

```js
{
  counts,        // number[27]：暗手牌张数
  melds,         // [{ kind: 'peng'|'gang'|'angang', tile }]：已亮出的副露
  lackSuit,      // 0|1|2：定缺的花色；null 表示不检查（复盘时看原始牌型）
  selfDraw,      // boolean
  flags,         // { gangShangHua, gangShangPao, qiangGang, haiDi }
  capFan,        // 可选，默认 8：番数上限
}
```

返回 `null`（没和）或：

```js
{
  fan,           // 番数（整数，已按 capFan 截断，见第 3 节）
  patterns,      // ['平胡', '清一色', '自摸'] 这样的中文名，给 UI 直接用
  points,        // 2 ** (min(fan, capFan) - 1)
  allTriplets,   // 对对胡
  pureSuit,      // 清一色（含副露）
  sevenPairs,    // 七对（含龙七对）
  quads,         // 根的数（只数 melds 里已声明的杠；暗手四张不算，见下）
}
```

**和牌结构**：暗手（`counts` 合计 `14 - 3 * melds.length`）拆成
`(4 - melds.length)` 个面子 + 1 个将。面子可以是顺子或刻子；四张同牌在暗手内
按“刻子 + 1 张剩余”处理，**不**当成杠（杠必须显式声明成 `melds` 里的
`gang`/`angang`）。七对只在 `melds.length === 0` 时成立。

**定缺**：`lackSuit !== null` 时，暗手和副露里出现该花色即不和。

### `src/engine/tenpai.js`

```js
export function tenpaiWaits({ counts, melds, lackSuit })  // number[]，升序的听牌 tile
export function isTenpai({ counts, melds, lackSuit })     // boolean
```

`counts` 合计 `13 - 3 * melds.length`。对每种 `tile`（跳过定缺花色、跳过已有
4 张的）加一张后调用 `evaluateWin`，能和就是听这张。

### `src/engine/game.js`

一局牌的**纯函数状态机**：每个公开函数都不修改入参，返回新对象。这是复盘
确定性的基础。

```js
export const RULE_DEFAULTS = {
  duoXiang: true,     // 多响：一张牌可以同时被多人胡
  chaDaJiao: true,    // 查大叫：流局时未听牌者赔听牌者
  huaZhu: true,       // 查花猪：流局时三门齐全者赔
  capFan: 8,          // 番数上限
}

export function createGame({ seed, humanSeat = 0, rules = {} })
// 洗牌发牌（每家 13 张），AI 立刻定缺，phase='lack'，等人类定缺。

export function needsHuman(game)      // boolean：现在是否等人类决策
export function legalActions(game)    // Action[]：人类当前可做的动作（AI 回合为 []）
export function applyAction(game, act) // { ok, game, error? }：不修改入参；成功后不自动推进
export function step(game)            // Game：推进一个“自动事件”（AI 动作/摸牌/杠分/流局结算）
export function snapshot(game, opts)  // 客户端视图；opts.reveal === true 时亮出所有手牌（复盘）
export function hashState(game)       // hex 字符串（node:crypto sha256），排除时间戳
export function isOver(game)          // boolean
```

**事件模型**：`step` 每次只产生一个事件，写进 `game.events`
（`{ i, type, seat, tile, text }`），`game.event` 是下一个事件序号。
`applyAction` 写一条 `human` 事件。**所有事件都进 `game.events`**，复盘按事件
序号定位。

**Action**：

```js
{ type: 'lack', suit: 0|1|2 }
{ type: 'discard', tile }
{ type: 'peng' }
{ type: 'gang', gangKind: 'ming'|'an'|'bu', tile? }  // ming 用 claim 的牌，an/bu 必须给 tile
{ type: 'hu' }
{ type: 'pass' }
```

**对局流程**

1. `phase='lack'`：人类选一门定缺。AI 的定缺在 `createGame` 里已按手牌定好。
2. 定缺后进入 `phase='play'`，`turn = dealer`；庄家先摸一张（`step` 或
   `applyAction` 之后由 host 循环 `step` 补齐）。
3. 摸牌：牌墙还有牌就进手，`drawn` 记下这张；牌墙空 -> 流局结算
   （`phase='over'`，`result.reason='wall-empty'`）。
4. 出牌前可自摸胡（`hu`）或暗杠/补杠（`gang`）。
5. 出牌后进入 `phase='claim'`：其他未离场玩家可胡/杠/碰。
   - 人类有可行动作时 `needsHuman` 为真，`claim.options` 给出可选项，等人类决定。
   - 人类没有动作时，AI 的胡/杠/碰由 `step` 依次结算。
   - 优先级：胡 > 杠 > 碰；`duoXiang` 为真时所有能胡的座位都胡，否则按座次取最近的一家。
   - 碰/明杠后由该玩家继续出牌（碰不摸牌）；明杠/暗杠/补杠后从牌墙补一张，
     并打上“杠上花”标记（下一张自摸算杠上花）。
6. 胡牌：赢家记 `winners`，`left = true`，手牌亮出；三家胡完或牌墙空则结束。
   胡牌后从放铳者之后的下一位未离场玩家继续摸牌。
7. 结束：`phase='over'`，`result` 里给 `reason`、`settlement`（每一笔转账）、
   `stats`（见下）。

**结算（简化但完整）**

- 点炮：放铳者付 `points` 给赢家；自摸：其他未离场玩家各付 `points`。
- 杠分（刮风下雨，立即结算）：明杠每家付 1，暗杠每家付 2，补杠每家付 1
  （只算未离场的其他玩家）。
- 流局：`huaZhu` 开时，三门齐全（暗手 + 副露）的玩家付每家 8 分；`chaDaJiao`
  开时，未听牌者付每个听牌者 4 分。都记进 `settlement`。
- 番与分：`points = 2 ** (min(fan, capFan) - 1)`。

**番表**（加法叠加，`fan` 上限 `capFan`）

| 牌型 | 番 |
|---|---|
| 平胡 | 1 |
| 对对胡 | 2 |
| 七对 | 4 |
| 龙七对（七对里带四张同牌） | 8 |
| 清一色（含副露） | +4 |
| 金钩钓（四副全亮、单吊将） | +2 |
| 根（每个已声明的杠 +1；龙七对自带的那组不重复算） | +1/杠 |
| 杠上花 | +1 |
| 杠上炮 | +1 |
| 海底捞月（摸最后一张自摸） | +1 |
| 自摸 | +1 |

**叠加规则**：平胡/对对胡/七对/龙七对 是基数（四选一），其余是加成；
金钩钓可以和“对对胡”叠加（四副全亮且都是刻子时 2+2=4 番）。
`根` 只数 `melds` 里已声明的杠（`gang`/`angang`），暗手里的四张不重复计。
`points = 2 ** (min(fan, capFan) - 1)`。

**未实现**（README 的“边界”里要写明）：换三张、抢杠胡、过水/过手、
天胡/地胡、血战番型里的“将对/幺九/门清”等地方加成。

### `src/engine/ai.js`

```js
export function chooseAction(game, seat, rand)  // 该座位当前最优 Action（永远合法）
export function chooseLack(hand, rand)          // 缺张最少的那门；同分用 rand 打破
```

AI 只用 `rand` 打破平手，**不读 `Math.random`**，所以同一 `seed` 下完全可复现。
`rand` 来自 `game.ai`：`game.ai = { state, steps }`，每次取数推进一次
`mulberry32` 的 state；`state` 属于被哈希的状态。

AI 策略（可以更聪明，但必须确定）：优先打缺门牌；保留对子/刻子/连张；
能听牌或已听牌的出牌优先；能胡就胡；碰/杠只在不破坏听牌时接受。

### `src/engine/stats.js`

```js
export function gameStats(game)
// {
//   perSeat: [{ seat, points, wins, selfDraws, dealIns, tenpaiAtEnd, fanTotal }],
//   hands: 1, winners: [...], dealIns: [{ seat, tile, victim }],
//   tenpaiSeats: [seat], huaZhuSeats: [seat], fanAverage,
// }
export function addRecord(totals, record)   // 累计统计的纯函数
export function emptyTotals()
```

“放铳统计”= 每个座位 `dealIns` 次数（点炮给别人的次数），以及每张炮牌的
牌名；“听牌统计”= 流局时听牌座位数 + 有人胡牌时该座位是否已听牌（这里用
`tenpaiAtEnd` 表示流局听牌，`wasTenpai` 表示胡牌前已听牌，尽量都给）。

### `src/engine/replay.js`

```js
export function replayGame({ seed, humanSeat, rules, humanActions, upto })
// 重放：createGame -> 循环（needsHuman 时取下一个 humanAction，否则 step），
// 直到 event >= upto 或结束。
// -> { game, snapshot, eventCount, finalHash, spentActions }
export function buildRecord(game, extra)  // 牌谱 JSON（不含函数）
```

牌谱 JSON（导出物）：

```js
{
  app: 'dsh-mahjong-solo', version: 1,
  seed, humanSeat, rules,
  createdAt, finishedAt,
  humanActions: [...],        // 只记人类动作；AI 由 seed 重算
  events: [...],              // 所有事件（给 UI 时间线）
  seedWall: [...],            // 108 张初始牌墙（可验证洗牌）
  hash,                       // 结束时 hashState
  result: { reason, settlement },
  stats: { ... },
}
```

重放只喂 `seed + humanActions`，`finalHash` 必须与记录一致——这是“同局可完整
复盘”的验收标准（有测试）。

## 3. host HTTP 接口

前缀 `/dsh-mahjong-solo`，JSON。POST 未知方法 404，GET 上用错了方法 405，非 JSON 400，异常 500 且不崩进程。

| 方法 | 路径 | 请求 | 响应 |
|---|---|---|---|
| GET | `/state` | — | `{ ok, game: snapshot|null, stats, records: [{name, seed, at, summary}], rules }` |
| POST | `/new` | `{ seed?, rules? }` | `{ ok, game: snapshot }` |
| POST | `/action` | Action | `{ ok, game, error? }` |
| POST | `/autoplay` | `{ steps? }` | `{ ok, game }`：用 AI 替人类行动，最多 `steps` 手（默认 200），停在需要人类决策处 |
| POST | `/replay` | `{ seed, humanSeat, rules, humanActions, upto, hash?, seedWall?, events? }` | `{ ok, game: snapshot(reveal:true), eventCount, hash, verified, wallVerified, eventsVerified }` |
| GET | `/records` | — | `{ ok, records }` |
| GET | `/record?name=xxx` | — | 牌谱 JSON（`Content-Disposition: attachment`） |

`/state` 里的 `stats` 是累计统计（读 `stats.json`），对局结束时 host 自动把
牌谱写进 `<dshHome>/mahjong-solo/records/<seed>-<时间>.json` 并更新 `stats.json`。
测试用 `dshHome` 覆盖到临时目录，**不碰真实的 `~/.dsh`**。

`/replay` 的校验分三层：`hash` 对 `hashState`（状态），`wallVerified` 对比牌谱里
的 `seedWall` 与按种子重洗出的牌墙，`eventsVerified` 对比牌谱里的事件表与重算出来的
事件表；三者都为真（未传的项算 `null` 跳过）时 `verified` 才是 `true`——只比 hash
的话，改过 `seedWall`/`events` 的牌谱仍然会「校验通过」。牌谱列表与保留策略按写入
时间排序（文件名以种子开头，按名字排会把新牌谱先删掉）。

## 4. 客户端契约

- 注册：`sidebar.panellist` 列表项（`id: 'mahjong'`, `order: 70`, `label: '麻将'`），
  `main` 面板（`key: 'mahjong'`）。
- 面板只通过上面 7 个 HTTP 方法读写；轮询 `/state`（1.5s，空闲且页面可见时）/动作后直接用响应。
- 视觉：近黑背景、象牙牌面、灰绿强调色，`--mj-*` 设计令牌，间距只用 4/8 的倍数，
  不用渐变、不用 emoji、图标是自绘 SVG 线性图标。
- 断线/接口失败时显示一行错误并保留上一帧，不许白屏。
