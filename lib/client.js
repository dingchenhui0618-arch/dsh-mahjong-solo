/* dsh-mahjong-solo client bundle — generated from src/client.cjs by scripts/build.mjs */
window.__ModuleLoader__.load({
  id: "dsh-mahjong-solo",
  factory: (require) => {
    var module = { exports: {} };
    var exports = module.exports;
// Client half of dsh-mahjong-solo.
//
// Loaded through window.__ModuleLoader__ (see scripts/wrap-client.mjs): a lazy
// CommonJS module that registers one sidebar icon and one main panel, then
// renders the game from the host's HTTP API. No bundler, no JSX: only
// React.createElement, so the file stays readable without a build step.
//
// The panel is a thin renderer. Every rule, every AI move and every score is
// decided by the host engine; this file only posts actions and draws snapshots
// from /dsh-mahjong-solo. That keeps one game deterministic from its seed and
// makes the replay view honest: it is the engine's snapshot, not a recording of
// what this panel happened to show.
'use strict'

var React = require('react')
var CSS = ".mj-root{\n  --mj-bg:#0a0c0b;\n  --mj-surface:#101412;\n  --mj-border:#222923;\n  --mj-text:#e8e5da;\n  --mj-muted:#89938b;\n  --mj-accent:#93b096;\n  --mj-tile:#efe9d8;\n  --mj-red:#b9553f;\n  box-sizing:border-box;\n  min-height:100%;\n  padding:24px;\n  background:var(--mj-bg);\n  color:var(--mj-text);\n  color-scheme:dark;\n  font-family:\"Inter\",\"PingFang SC\",\"Microsoft YaHei\",sans-serif;\n  font-size:14px;\n  line-height:1.55;\n  -webkit-font-smoothing:antialiased;\n}\n.mj-root *,.mj-root *::before,.mj-root *::after{box-sizing:border-box}\n.mj-root h1,.mj-root h2,.mj-root h3,.mj-root h4,.mj-root p,.mj-root ul{margin:0;padding:0}\n.mj-root button{font-family:inherit}\n.mj-root ::selection{background:color-mix(in srgb,var(--mj-accent) 30%,transparent)}\n.mj-num,.mj-mono{font-family:ui-monospace,\"SFMono-Regular\",Menlo,Consolas,monospace;font-variant-numeric:tabular-nums}\n.mj-head{display:flex;align-items:flex-start;justify-content:space-between;gap:16px;flex-wrap:wrap;padding-bottom:16px;border-bottom:1px solid var(--mj-border)}\n.mj-title{font-size:20px;font-weight:500;letter-spacing:.01em}\n.mj-sub{color:var(--mj-muted);font-size:12px;margin-top:4px}\n.mj-head-side{display:flex;align-items:center;gap:8px;flex-wrap:wrap;justify-content:flex-end}\n.mj-status{display:flex;flex-wrap:wrap;gap:8px;margin-top:16px}\n.mj-chip{display:inline-flex;align-items:center;gap:4px;border:1px solid var(--mj-border);border-radius:999px;padding:4px 8px;font-size:12px;color:var(--mj-muted);white-space:nowrap}\n.mj-chip b{font-weight:500;color:var(--mj-text)}\n.mj-chip.on{border-color:color-mix(in srgb,var(--mj-accent) 60%,var(--mj-border));color:var(--mj-accent)}\n.mj-chip.alert{border-color:color-mix(in srgb,var(--mj-red) 55%,var(--mj-border));color:color-mix(in srgb,var(--mj-red) 72%,var(--mj-text))}\n.mj-line{display:flex;gap:8px;align-items:flex-start;margin-top:12px;padding:8px 12px;border-radius:8px;border:1px solid var(--mj-border);font-size:12px;color:var(--mj-muted)}\n.mj-line.error{border-color:color-mix(in srgb,var(--mj-red) 55%,var(--mj-border));color:color-mix(in srgb,var(--mj-red) 72%,var(--mj-text))}\n.mj-line .mj-line-tag{flex:0 0 auto;color:inherit;opacity:.75}\n.mj-card{background:var(--mj-surface);border:1px solid var(--mj-border);border-radius:12px;padding:16px;min-width:0}\n.mj-card-head{display:flex;align-items:baseline;justify-content:space-between;gap:12px;flex-wrap:wrap;margin-bottom:12px}\n.mj-card-title{font-size:13px;font-weight:500;letter-spacing:.02em}\n.mj-card-meta{font-size:12px;color:var(--mj-muted)}\n.mj-caption{font-size:12px;letter-spacing:.02em;color:var(--mj-muted)}\n.mj-controls{display:grid;gap:12px;margin-top:16px}\n.mj-row{display:flex;align-items:center;gap:8px;flex-wrap:wrap}\n.mj-field{display:flex;align-items:center;gap:8px;flex:1 1 240px;min-width:0}\n.mj-label{font-size:12px;color:var(--mj-muted);white-space:nowrap}\n.mj-input{flex:1 1 auto;min-width:0;height:36px;padding:0 12px;border:1px solid var(--mj-border);border-radius:8px;background:var(--mj-bg);color:var(--mj-text);font:inherit;font-variant-numeric:tabular-nums}\n.mj-input::placeholder{color:color-mix(in srgb,var(--mj-muted) 65%,var(--mj-bg))}\n.mj-input:focus-visible,.mj-btn:focus-visible,.mj-action:focus-visible,.mj-tile:focus-visible,.mj-toggle:focus-visible,.mj-record:focus-visible,.mj-range:focus-visible{outline:2px solid color-mix(in srgb,var(--mj-accent) 80%,transparent);outline-offset:2px}\n.mj-btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;min-height:36px;padding:0 12px;border:1px solid var(--mj-border);border-radius:8px;background:transparent;color:var(--mj-text);font-size:13px;cursor:pointer;transition:border-color .12s ease,background-color .12s ease,color .12s ease}\n.mj-btn:hover:not(:disabled){border-color:color-mix(in srgb,var(--mj-accent) 55%,var(--mj-border));background:color-mix(in srgb,var(--mj-accent) 8%,transparent)}\n.mj-btn:disabled{opacity:.45;cursor:not-allowed}\n.mj-btn.primary{background:var(--mj-accent);border-color:var(--mj-accent);color:var(--mj-bg);font-weight:500}\n.mj-btn.primary:hover:not(:disabled){background:color-mix(in srgb,var(--mj-accent) 86%,var(--mj-text));border-color:color-mix(in srgb,var(--mj-accent) 86%,var(--mj-text));color:var(--mj-bg)}\n.mj-btn.quiet{border-color:transparent;color:var(--mj-muted)}\n.mj-btn.quiet:hover:not(:disabled){color:var(--mj-text)}\n.mj-btn svg{flex:0 0 auto}\n.mj-toggles{display:flex;flex-wrap:wrap;gap:8px}\n.mj-toggle{min-height:32px;padding:0 12px;border:1px solid var(--mj-border);border-radius:999px;background:transparent;color:var(--mj-muted);font-size:12px;cursor:pointer}\n.mj-toggle.on{border-color:color-mix(in srgb,var(--mj-accent) 55%,var(--mj-border));background:color-mix(in srgb,var(--mj-accent) 10%,transparent);color:var(--mj-accent)}\n.mj-layout{display:grid;grid-template-columns:minmax(0,1fr);gap:16px;align-items:start;margin-top:16px}\n.mj-col{display:flex;flex-direction:column;gap:16px;min-width:0}\n@media (min-width:960px){.mj-layout{grid-template-columns:minmax(0,1fr) 320px}}\n.mj-seats{display:grid;grid-template-columns:minmax(0,1fr);gap:12px}\n@media (min-width:640px){.mj-seats{grid-template-columns:repeat(3,minmax(0,1fr))}}\n@media (min-width:640px){.mj-seats.four{grid-template-columns:repeat(2,minmax(0,1fr))}}\n@media (min-width:1040px){.mj-seats.four{grid-template-columns:repeat(4,minmax(0,1fr))}}\n.mj-seat{position:relative;display:flex;flex-direction:column;gap:8px;min-width:0;padding:12px;background:var(--mj-surface);border:1px solid var(--mj-border);border-radius:12px}\n.mj-seat.turn{border-color:color-mix(in srgb,var(--mj-accent) 55%,var(--mj-border))}\n.mj-seat.turn::before{content:\"\";position:absolute;left:0;top:12px;bottom:12px;width:2px;border-radius:2px;background:var(--mj-accent)}\n.mj-seat.out{background:color-mix(in srgb,var(--mj-surface) 72%,var(--mj-bg));border-style:dashed}\n.mj-seat-head{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap}\n.mj-seat-name{display:inline-flex;align-items:baseline;gap:8px;font-size:13px;font-weight:500;min-width:0}\n.mj-seat-rel{font-size:12px;font-weight:400;color:var(--mj-muted)}\n.mj-seat-meta{display:flex;align-items:center;gap:8px;flex-wrap:wrap;font-size:12px;color:var(--mj-muted)}\n.mj-seat-meta b{font-weight:500;color:var(--mj-text)}\n.mj-seat-empty{font-size:12px;color:var(--mj-muted)}\n.mj-seat-block{display:flex;flex-direction:column;gap:4px;padding-top:8px;border-top:1px solid var(--mj-border)}\n.mj-melds,.mj-river{display:flex;flex-wrap:wrap;gap:8px;align-items:flex-end}\n.mj-river{gap:4px}\n.mj-meld{display:inline-flex;flex:0 0 auto}\n.mj-meld .mj-mini{border-radius:0}\n.mj-meld .mj-mini:first-child{border-radius:4px 0 0 4px}\n.mj-meld .mj-mini:last-child{border-radius:0 4px 4px 0}\n.mj-meld .mj-mini+.mj-mini{border-left-color:color-mix(in srgb,var(--mj-tile) 74%,var(--mj-bg))}\n.mj-mini{display:inline-flex;flex:0 0 auto;flex-direction:column;align-items:center;justify-content:center;width:24px;height:32px;border:1px solid color-mix(in srgb,var(--mj-tile) 58%,var(--mj-bg));border-radius:4px;background:var(--mj-tile);box-shadow:inset 0 -2px 0 color-mix(in srgb,var(--mj-tile) 70%,var(--mj-bg));line-height:1.1}\n.mj-mini .r{font-size:12px;font-weight:600;line-height:1.1}\n.mj-mini .s{font-size:12px;line-height:1.1}\n.mj-suit-0{color:color-mix(in srgb,var(--mj-red) 82%,var(--mj-bg))}\n.mj-suit-1{color:color-mix(in srgb,var(--mj-accent) 42%,var(--mj-bg))}\n.mj-suit-2{color:color-mix(in srgb,var(--mj-muted) 52%,var(--mj-bg))}\n.mj-human{display:flex;flex-direction:column;gap:12px}\n.mj-hand{display:flex;flex-wrap:wrap;align-items:flex-end;gap:4px;padding-top:8px}\n.mj-tile{position:relative;display:inline-flex;flex:0 0 auto;flex-direction:column;align-items:center;justify-content:center;width:36px;height:48px;padding:0;border:1px solid color-mix(in srgb,var(--mj-tile) 58%,var(--mj-bg));border-radius:6px;background:var(--mj-tile);box-shadow:inset 0 -2px 0 color-mix(in srgb,var(--mj-tile) 70%,var(--mj-bg));cursor:pointer;transition:transform .12s ease,border-color .12s ease}\n.mj-tile .r{font-size:14px;font-weight:600;line-height:1;font-family:ui-monospace,\"SFMono-Regular\",Menlo,Consolas,monospace}\n.mj-tile .s{font-size:12px;line-height:1.2}\n.mj-tile:hover:not(:disabled){transform:translateY(-2px);border-color:color-mix(in srgb,var(--mj-accent) 60%,var(--mj-tile))}\n.mj-tile:disabled{opacity:.82;cursor:default}\n.mj-tile.drawn{box-shadow:inset 0 -2px 0 color-mix(in srgb,var(--mj-tile) 70%,var(--mj-bg)),0 0 0 2px color-mix(in srgb,var(--mj-accent) 60%,transparent)}\n.mj-tile.static{cursor:default}\n.mj-hand-note{font-size:12px;color:var(--mj-muted)}\n.mj-waits{display:flex;flex-wrap:wrap;align-items:center;gap:8px;font-size:12px;color:var(--mj-muted)}\n.mj-wait{display:inline-flex;align-items:center;gap:4px;padding:4px 8px;border:1px solid color-mix(in srgb,var(--mj-accent) 45%,var(--mj-border));border-radius:999px;font-size:12px;color:var(--mj-text)}\n.mj-wait .mj-num{font-size:12px;color:var(--mj-accent)}\n.mj-wait.none{border-style:dashed;border-color:var(--mj-border);color:var(--mj-muted)}\n.mj-actions{display:flex;flex-wrap:wrap;align-items:center;gap:8px;padding-top:12px;border-top:1px solid var(--mj-border)}\n.mj-action{min-height:40px;padding:0 16px;border:1px solid color-mix(in srgb,var(--mj-accent) 40%,var(--mj-border));border-radius:8px;background:color-mix(in srgb,var(--mj-accent) 10%,transparent);color:var(--mj-text);font-size:14px;font-weight:500;cursor:pointer;transition:background-color .12s ease,border-color .12s ease}\n.mj-action:hover:not(:disabled){background:color-mix(in srgb,var(--mj-accent) 20%,transparent)}\n.mj-action:disabled{opacity:.5;cursor:not-allowed}\n.mj-action.primary{background:var(--mj-accent);border-color:var(--mj-accent);color:var(--mj-bg)}\n.mj-action.primary:hover:not(:disabled){background:color-mix(in srgb,var(--mj-accent) 86%,var(--mj-text))}\n.mj-action.quiet{background:transparent;border-color:var(--mj-border);color:var(--mj-muted);font-weight:400}\n.mj-action.quiet:hover:not(:disabled){background:transparent;color:var(--mj-text)}\n.mj-action-hint{flex:1 1 100%;font-size:12px;color:var(--mj-muted)}\n.mj-events{display:flex;flex-direction:column;gap:8px;max-height:260px;overflow-y:auto;padding-right:4px}\n.mj-event{display:grid;grid-template-columns:32px minmax(0,1fr);gap:8px;align-items:baseline}\n.mj-event-i{font-family:ui-monospace,\"SFMono-Regular\",Menlo,Consolas,monospace;font-size:12px;color:var(--mj-muted);text-align:right}\n.mj-event-text{font-size:12px;min-width:0;overflow-wrap:anywhere}\n.mj-event-text.human{color:var(--mj-accent)}\n.mj-events::-webkit-scrollbar,.mj-records::-webkit-scrollbar{width:4px}\n.mj-events::-webkit-scrollbar-thumb,.mj-records::-webkit-scrollbar-thumb{border-radius:999px;background:var(--mj-border)}\n.mj-scores{display:flex;flex-direction:column}\n.mj-score{display:grid;grid-template-columns:minmax(0,1fr) 56px 40px 40px;gap:8px;align-items:baseline;padding:8px 0;border-top:1px solid var(--mj-border);font-size:12px}\n.mj-score:first-child{border-top:0}\n.mj-score.head{color:var(--mj-muted);font-size:12px;letter-spacing:.02em}\n.mj-score.self .mj-score-seat{color:var(--mj-accent)}\n.mj-score-seat{display:flex;align-items:baseline;gap:8px;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}\n.mj-score-seat span{font-size:12px;color:var(--mj-muted)}\n.mj-score-num{text-align:right;font-family:ui-monospace,\"SFMono-Regular\",Menlo,Consolas,monospace;font-variant-numeric:tabular-nums}\n.mj-score-num.neg{color:color-mix(in srgb,var(--mj-red) 62%,var(--mj-text))}\n.mj-score-num.pos{color:var(--mj-accent)}\n.mj-result{border-color:color-mix(in srgb,var(--mj-accent) 45%,var(--mj-border));background:color-mix(in srgb,var(--mj-accent) 6%,var(--mj-surface))}\n.mj-result-title{font-size:16px;font-weight:500}\n.mj-result-sub{font-size:12px;color:var(--mj-muted);margin-top:4px}\n.mj-settle{display:flex;flex-direction:column;gap:4px;margin-top:12px;font-size:12px}\n.mj-settle-row{display:flex;align-items:baseline;justify-content:space-between;gap:8px;padding-top:4px;border-top:1px solid color-mix(in srgb,var(--mj-border) 70%,transparent)}\n.mj-settle-row .mj-num{color:var(--mj-accent)}\n.mj-replay{display:flex;flex-direction:column;gap:12px}\n.mj-replay-meta{display:flex;align-items:center;gap:8px;flex-wrap:wrap;font-size:12px;color:var(--mj-muted)}\n.mj-range{flex:1 1 160px;min-width:120px;height:24px;background:transparent;accent-color:var(--mj-accent);cursor:pointer}\n.mj-verify{padding:4px 8px;border:1px solid color-mix(in srgb,var(--mj-accent) 45%,var(--mj-border));border-radius:999px;font-size:12px;color:var(--mj-accent)}\n.mj-verify.bad{border-color:color-mix(in srgb,var(--mj-red) 55%,var(--mj-border));color:color-mix(in srgb,var(--mj-red) 72%,var(--mj-text))}\n.mj-records{display:flex;flex-direction:column;gap:8px;max-height:200px;overflow-y:auto}\n.mj-record{display:flex;flex-direction:column;gap:4px;min-width:0;padding:8px 12px;border:1px solid var(--mj-border);border-radius:8px;background:transparent;color:var(--mj-text);text-align:left;cursor:pointer}\n.mj-record:hover{border-color:color-mix(in srgb,var(--mj-accent) 50%,var(--mj-border))}\n.mj-record-name{font-family:ui-monospace,\"SFMono-Regular\",Menlo,Consolas,monospace;font-size:12px;color:var(--mj-muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}\n.mj-record-meta{display:flex;align-items:baseline;justify-content:space-between;gap:8px;font-size:12px}\n.mj-record-meta .mj-num{color:var(--mj-muted)}\n.mj-empty{display:flex;flex-direction:column;align-items:flex-start;gap:12px;padding:24px;border:1px dashed var(--mj-border);border-radius:12px;font-size:13px;color:var(--mj-muted)}\n@media (max-width:520px){\n  .mj-root{padding:12px}\n  .mj-title{font-size:16px}\n  .mj-head{padding-bottom:12px}\n  .mj-card{padding:12px}\n  .mj-status{margin-top:12px}\n  .mj-seat{padding:12px}\n  .mj-tile{width:32px;height:44px}\n  .mj-tile .r{font-size:14px}\n  .mj-tile .s{font-size:12px}\n}\n@media (prefers-reduced-motion:reduce){\n  .mj-root *{transition:none !important}\n}\n"

var API = '/dsh-mahjong-solo'
var SUIT_NAMES = ['万', '条', '筒']
var PHASE_LABELS = { lack: '定缺', play: '出牌', claim: '响应', over: '结束' }
var DEFAULT_RULES = { duoXiang: true, chaDaJiao: true, huaZhu: true }
var POLL_MS = 1500

// ---------------------------------------------------------------------------
// small helpers

function cx() {
  var out = []
  for (var i = 0; i < arguments.length; i += 1) {
    if (arguments[i]) out.push(arguments[i])
  }
  return out.join(' ')
}

function isNum(value) {
  return typeof value === 'number' && isFinite(value)
}

function asArray(value) {
  return Array.isArray(value) ? value : []
}

function pick() {
  for (var i = 0; i < arguments.length; i += 1) {
    var value = arguments[i]
    if (value !== undefined && value !== null) return value
  }
  return null
}

function shown(value) {
  if (value === null || value === undefined || value === '') return '—'
  return String(value)
}

function signed(value) {
  if (!isNum(value)) return '—'
  return (value > 0 ? '+' : '') + String(value)
}

function shortIso(value) {
  if (typeof value !== 'string' || value.length === 0) return '—'
  return value.replace('T', ' ').replace(/\.\d+Z?$/, '').slice(0, 16)
}

function tileValid(tile) {
  return isNum(tile) && tile >= 0 && tile < 27 && Math.floor(tile) === tile
}

function tileSuit(tile) {
  return Math.floor(tile / 9)
}

function tileRank(tile) {
  return (tile % 9) + 1
}

function tileName(tile) {
  return tileValid(tile) ? String(tileRank(tile)) + SUIT_NAMES[tileSuit(tile)] : '—'
}

function relationOf(seat, humanSeat) {
  if (!isNum(seat)) return '—'
  var delta = ((seat - humanSeat) % 4 + 4) % 4
  if (delta === 0) return '自己'
  if (delta === 1) return '下家'
  if (delta === 2) return '对家'
  return '上家'
}

function normalizeRules(input) {
  var rules = { duoXiang: true, chaDaJiao: true, huaZhu: true }
  if (input && typeof input === 'object') {
    for (var i = 0; i < 3; i += 1) {
      var key = ['duoXiang', 'chaDaJiao', 'huaZhu'][i]
      if (typeof input[key] === 'boolean') rules[key] = input[key]
    }
  }
  return rules
}

function reasonText(reason) {
  if (reason === 'wall-empty') return '流局 · 牌墙摸完'
  if (reason === 'three-won') return '三家胡完 · 对局结束'
  if (reason === 'win' || reason === 'hu' || reason === 'all-hu') return '和牌结束'
  return reason ? String(reason) : '对局结束'
}

// ---------------------------------------------------------------------------
// HTTP: the only seven routes the contract allows.

function request(path, options) {
  return fetch(API + path, options).then(function (response) {
    return response.text().then(function (text) {
      var body = null
      try {
        body = text ? JSON.parse(text) : null
      } catch (error) {
        body = null
      }
      if (!response.ok) {
        var message = body && typeof body.error === 'string' && body.error ? body.error : 'HTTP ' + response.status
        var failure = new Error(message)
        failure.status = response.status
        failure.data = body
        throw failure
      }
      if (!body || typeof body !== 'object') throw new Error('返回内容不是 JSON')
      return body
    })
  }, function (cause) {
    throw new Error('接口不可达：' + (cause && cause.message ? cause.message : '网络错误'))
  })
}

function post(path, body) {
  return request(path, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body || {}),
  })
}

// ---------------------------------------------------------------------------
// snapshot readers. The engine owns the shape; these tolerate aliases and
// missing fields so a client/host skew shows a dash instead of a crash.

function seatsOf(snap) {
  if (!snap) return []
  var list = asArray(snap.seats)
  if (list.length === 0) list = asArray(snap.players)
  return list
}

function seatState(snap, seat) {
  var list = seatsOf(snap)
  var index
  for (index = 0; index < list.length; index += 1) {
    if (list[index] && list[index].seat === seat) return list[index]
  }
  if (list.length === 4 && list[seat] && typeof list[seat] === 'object') return list[seat]
  return {}
}

function humanSeatOf(snap) {
  return snap && isNum(snap.humanSeat) ? snap.humanSeat : 0
}

function tilesFromCounts(counts) {
  var out = []
  if (!Array.isArray(counts)) return out
  for (var i = 0; i < counts.length && i < 27; i += 1) {
    var count = counts[i]
    if (!isNum(count)) continue
    for (var k = 0; k < count; k += 1) out.push(i)
  }
  return out
}

function handOf(snap, seat) {
  if (!snap) return []
  var state = seatState(snap, seat)
  if (Array.isArray(state.hand)) return state.hand
  if (Array.isArray(state.tiles)) return state.tiles
  if (Array.isArray(state.cards)) return state.cards
  if (Array.isArray(state.counts)) return tilesFromCounts(state.counts)
  if (Array.isArray(snap.hands) && Array.isArray(snap.hands[seat])) return snap.hands[seat]
  if (seat === humanSeatOf(snap)) {
    if (Array.isArray(snap.hand)) return snap.hand
    if (Array.isArray(snap.tiles)) return snap.tiles
    if (Array.isArray(snap.counts)) return tilesFromCounts(snap.counts)
  }
  return []
}

function handCountOf(snap, seat) {
  var state = seatState(snap, seat)
  var counts = pick(state.handCount, state.handSize, state.handLength, null)
  if (isNum(counts)) return counts
  if (Array.isArray(state.hand)) return state.hand.length
  if (Array.isArray(state.tiles)) return state.tiles.length
  if (Array.isArray(state.counts)) {
    var total = 0
    for (var i = 0; i < state.counts.length; i += 1) if (isNum(state.counts[i])) total += state.counts[i]
    return total
  }
  if (seat === humanSeatOf(snap)) {
    var hand = handOf(snap, seat)
    if (hand.length) return hand.length
  }
  return null
}

function meldsOf(snap, seat) {
  var state = seatState(snap, seat)
  var list = pick(state.melds, state.meld, state.exposed, null)
  return Array.isArray(list) ? list.filter(function (meld) { return meld && typeof meld === 'object' }) : []
}

function discardsOf(snap, seat) {
  var state = seatState(snap, seat)
  var list = pick(state.discards, state.river, state.discardPile, state.discard, null)
  return Array.isArray(list) ? list : []
}

function lackOf(snap, seat) {
  var state = seatState(snap, seat)
  var lack = pick(state.lackSuit, state.lack, state.missingSuit, null)
  if (isNum(lack) && lack >= 0 && lack <= 2) return lack
  return null
}

function drawnOf(snap) {
  if (!snap) return null
  var state = seatState(snap, humanSeatOf(snap))
  var drawn = pick(snap.drawn, state.drawn, null)
  return tileValid(drawn) ? drawn : null
}

function wallOf(snap) {
  if (!snap) return null
  var direct = pick(snap.wall, snap.wallCount, snap.wallRemaining, snap.remaining, null)
  if (isNum(direct)) return direct
  if (Array.isArray(direct)) return direct.length
  if (direct && typeof direct === 'object' && isNum(direct.remaining)) return direct.remaining
  if (Array.isArray(snap.wallTiles)) return snap.wallTiles.length
  return null
}

// The engine gives waits as [{ tile, name, remaining }] plus waitTiles as a
// number[]; older/other shapes only carry tiles. Normalise both, and fall back
// to counting visible tiles when a remaining value is missing.
function waitDetailsOf(snap, humanSeat) {
  if (!snap) return []
  var list = null
  if (Array.isArray(snap.waits)) list = snap.waits
  else if (Array.isArray(snap.waitTiles)) list = snap.waitTiles
  else if (Array.isArray(snap.tenpaiWaits)) list = snap.tenpaiWaits
  else if (Array.isArray(snap.humanWaits)) list = snap.humanWaits
  else if (snap.human && Array.isArray(snap.human.waits)) list = snap.human.waits
  else if (snap.tenpai && Array.isArray(snap.tenpai.waits)) list = snap.tenpai.waits
  else if (Array.isArray(snap.tenpai)) list = snap.tenpai
  if (!Array.isArray(list)) return []
  var out = []
  var seen = {}
  for (var i = 0; i < list.length; i += 1) {
    var entry = list[i]
    var tile = isNum(entry) ? entry : entry && isNum(entry.tile) ? entry.tile : null
    if (!tileValid(tile) || seen[tile]) continue
    seen[tile] = true
    var remaining = entry && !isNum(entry) && isNum(entry.remaining)
      ? entry.remaining
      : remainingOf(snap, humanSeat, tile)
    out.push({ tile: tile, remaining: remaining })
  }
  out.sort(function (left, right) { return left.tile - right.tile })
  return out
}

function waitsKnownOf(snap) {
  if (!snap) return false
  if (Array.isArray(snap.waits)) return true
  if (Array.isArray(snap.waitTiles)) return true
  if (Array.isArray(snap.tenpaiWaits)) return true
  if (Array.isArray(snap.humanWaits)) return true
  if (snap.human && Array.isArray(snap.human.waits)) return true
  if (snap.tenpai !== undefined && snap.tenpai !== null) return true
  return false
}

function legalOf(snap) {
  if (!snap) return []
  var list = pick(snap.legal, snap.legalActions, snap.actions, snap.options, null)
  return Array.isArray(list) ? list : []
}

function claimOf(snap) {
  if (!snap || !snap.claim || typeof snap.claim !== 'object') return null
  return snap.claim
}

function claimOptions(snap) {
  var claim = claimOf(snap)
  if (!claim) return []
  var list = pick(claim.options, claim.legal, claim.actions, null)
  return Array.isArray(list) ? list : []
}

function actionOptions(snap) {
  var out = []
  var own = legalOf(snap)
  for (var i = 0; i < own.length; i += 1) {
    var action = own[i]
    if (action && typeof action === 'object' && typeof action.type === 'string' && action.type !== 'discard' && action.type !== 'lack') out.push(action)
  }
  if (out.length > 0) return out
  var options = claimOptions(snap)
  return options.filter(function (action) {
    return action && typeof action === 'object' && typeof action.type === 'string' && action.type !== 'discard' && action.type !== 'lack'
  })
}

function actionKey(action) {
  return [action.type, action.gangKind || '', isNum(action.tile) ? action.tile : ''].join('|')
}

function actionFor(action) {
  var out = { type: action.type }
  if (isNum(action.tile)) out.tile = action.tile
  if (isNum(action.suit)) out.suit = action.suit
  if (typeof action.gangKind === 'string' && action.gangKind) out.gangKind = action.gangKind
  return out
}

function actionLabel(action) {
  if (!action) return '—'
  if (typeof action.label === 'string' && action.label) return action.label
  if (action.type === 'hu') return '胡'
  if (action.type === 'peng') return '碰'
  if (action.type === 'gang') {
    var kind = action.gangKind === 'an' ? '暗杠' : action.gangKind === 'bu' ? '补杠' : '杠'
    return isNum(action.tile) ? kind + ' ' + tileName(action.tile) : kind
  }
  if (action.type === 'pass') return '过'
  return String(action.type)
}

function actionRank(action) {
  if (!action) return 9
  if (action.type === 'hu') return 0
  if (action.type === 'gang') return 1
  if (action.type === 'peng') return 2
  if (action.type === 'pass') return 3
  return 4
}

function sortedActionOptions(snap) {
  var options = actionOptions(snap)
  var seen = {}
  var unique = []
  for (var i = 0; i < options.length; i += 1) {
    var key = actionKey(options[i])
    if (seen[key]) continue
    seen[key] = true
    unique.push(options[i])
  }
  unique.sort(function (left, right) {
    return actionRank(left) - actionRank(right)
  })
  return unique
}

function statRowOf(snap, seat) {
  var stats = snap && pick(snap.stats, snap.result && snap.result.stats, null)
  var rows = stats && Array.isArray(stats.perSeat) ? stats.perSeat : []
  for (var i = 0; i < rows.length; i += 1) {
    if (rows[i] && rows[i].seat === seat) return rows[i]
  }
  return {}
}

function winsOf(snap, seat) {
  var state = seatState(snap, seat)
  var value = pick(state.wins, state.winCount, null)
  if (isNum(value)) return value
  var row = statRowOf(snap, seat)
  return isNum(row.wins) ? row.wins : null
}

function dealInsOf(snap, seat) {
  var state = seatState(snap, seat)
  var value = pick(state.dealIns, state.dealIn, null)
  if (isNum(value)) return value
  var row = statRowOf(snap, seat)
  return isNum(row.dealIns) ? row.dealIns : null
}

function winnersOf(snap) {
  if (!snap || !snap.result) return []
  var winners = pick(snap.result.winners, snap.winners, null)
  if (!Array.isArray(winners)) return []
  var out = []
  for (var i = 0; i < winners.length; i += 1) {
    var entry = winners[i]
    if (isNum(entry)) out.push(entry)
    else if (entry && isNum(entry.seat)) out.push(entry.seat)
  }
  return out
}

function winnerLabel(entry, humanSeat) {
  if (isNum(entry)) return relationOf(entry, humanSeat)
  if (!entry || typeof entry !== 'object') return '赢家'
  var seat = pick(entry.seat, entry.winner, null)
  var name = isNum(seat) ? relationOf(seat, humanSeat) : '赢家'
  var patterns = Array.isArray(entry.patterns) ? entry.patterns : Array.isArray(entry.names) ? entry.names : []
  var parts = []
  if (patterns.length > 0) parts.push(patterns.join(' · '))
  if (isNum(entry.fan)) parts.push(entry.fan + ' 番')
  return name + (parts.length > 0 ? ' · ' + parts.join(' · ') : '')
}

function settlementOf(snap) {
  var result = snap && snap.result
  var list = result && Array.isArray(result.settlement) ? result.settlement : []
  return list.map(function (entry, index) {
    entry = entry && typeof entry === 'object' ? entry : {}
    return {
      key: index,
      from: pick(entry.from, entry.fromSeat, null),
      to: pick(entry.to, entry.toSeat, null),
      points: pick(entry.points, entry.amount, entry.score, 0),
      reason: pick(entry.reason, entry.text, settleKindLabel(entry.kind), ''),
    }
  })
}

function settleKindLabel(kind) {
  if (kind === 'win') return '和牌'
  if (kind === 'gang') return '杠分'
  if (kind === 'huazhu') return '查花猪'
  if (kind === 'chadajiao') return '查大叫'
  return ''
}

function pointsOf(snap, seat) {
  var state = seatState(snap, seat)
  var value = pick(state.points, state.score, state.total, null)
  if (isNum(value)) return value
  if (snap && Array.isArray(snap.scores) && isNum(snap.scores[seat])) return snap.scores[seat]
  var rows = settlementOf(snap)
  if (rows.length === 0) return null
  var total = 0
  var touched = false
  for (var i = 0; i < rows.length; i += 1) {
    var row = rows[i]
    if (row.to === seat && isNum(row.points)) {
      total += row.points
      touched = true
    }
    if (row.from === seat && isNum(row.points)) {
      total -= row.points
      touched = true
    }
  }
  return touched ? total : null
}

function isOut(snap, seat) {
  var state = seatState(snap, seat)
  if (state.left === true || state.out === true || state.won === true || state.finished === true) return true
  return winnersOf(snap).indexOf(seat) >= 0
}

function isOver(snap) {
  if (!snap) return true
  if (snap.over === true) return true
  return snap.phase === 'over'
}

function isHumanTurn(snap) {
  return !!snap && isNum(snap.turn) && snap.turn === humanSeatOf(snap)
}

function suitCounts(hand) {
  var counts = [0, 0, 0]
  for (var i = 0; i < hand.length; i += 1) {
    if (tileValid(hand[i])) counts[tileSuit(hand[i])] += 1
  }
  return counts
}

// Visible tiles = human hand + every exposed meld + every discard + any hand
// the snapshot reveals (replay). Remaining = 4 - visible.
function visibleCounts(snap, humanSeat) {
  var counts = new Array(27)
  for (var i = 0; i < 27; i += 1) counts[i] = 0
  function add(tiles) {
    for (var j = 0; j < tiles.length; j += 1) {
      if (tileValid(tiles[j])) counts[tiles[j]] += 1
    }
  }
  for (var seat = 0; seat < 4; seat += 1) {
    add(handOf(snap, seat))
    var melds = meldsOf(snap, seat)
    for (var m = 0; m < melds.length; m += 1) {
      var tile = pick(melds[m].tile, melds[m].tiles && melds[m].tiles[0], null)
      if (tileValid(tile)) counts[tile] += 1
    }
    add(discardsOf(snap, seat))
  }
  return counts
}

function remainingOf(snap, humanSeat, tile) {
  var counts = visibleCounts(snap, humanSeat)
  return Math.max(0, 4 - (counts[tile] || 0))
}

// ---------------------------------------------------------------------------
// icons (self-drawn, linear, 1.6 stroke; pictographs stay out of the UI)

function GlyphTile(props) {
  var size = props && isNum(props.size) ? props.size : 18
  return React.createElement('svg', {
    width: size, height: size, viewBox: '0 0 24 24', fill: 'none',
    stroke: 'currentColor', strokeWidth: 1.6, strokeLinecap: 'round', strokeLinejoin: 'round',
    'aria-hidden': 'true',
  },
    React.createElement('rect', { x: 4, y: 3, width: 16, height: 18, rx: 3 }),
    React.createElement('path', { d: 'M8 8h8M8 11.5h8M8 15h7' }),
    React.createElement('circle', { cx: 17, cy: 16.5, r: 0.9 })
  )
}

function GlyphPlus() {
  return React.createElement('svg', {
    width: 14, height: 14, viewBox: '0 0 24 24', fill: 'none',
    stroke: 'currentColor', strokeWidth: 1.6, strokeLinecap: 'round', strokeLinejoin: 'round',
    'aria-hidden': 'true',
  }, React.createElement('path', { d: 'M12 5v14M5 12h14' }))
}

function GlyphChevron(props) {
  var dir = props && props.dir === 'left' ? 'left' : 'right'
  var path = dir === 'left' ? 'M14.5 5.5 8 12l6.5 6.5' : 'M9.5 5.5 16 12l-6.5 6.5'
  return React.createElement('svg', {
    width: 14, height: 14, viewBox: '0 0 24 24', fill: 'none',
    stroke: 'currentColor', strokeWidth: 1.6, strokeLinecap: 'round', strokeLinejoin: 'round',
    'aria-hidden': 'true',
  }, React.createElement('path', { d: path }))
}

function GlyphDownload() {
  return React.createElement('svg', {
    width: 14, height: 14, viewBox: '0 0 24 24', fill: 'none',
    stroke: 'currentColor', strokeWidth: 1.6, strokeLinecap: 'round', strokeLinejoin: 'round',
    'aria-hidden': 'true',
  },
    React.createElement('path', { d: 'M12 4v10' }),
    React.createElement('path', { d: 'm8 10 4 4 4-4' }),
    React.createElement('path', { d: 'M5 18v2h14v-2' })
  )
}

// ---------------------------------------------------------------------------
// tiles

function MiniTile(props) {
  var tile = props.tile
  if (!tileValid(tile)) return null
  return React.createElement('span', {
    className: 'mj-mini mj-suit-' + tileSuit(tile),
    title: props.title || tileName(tile),
  },
    React.createElement('span', { className: 'r' }, String(tileRank(tile))),
    React.createElement('span', { className: 's' }, SUIT_NAMES[tileSuit(tile)])
  )
}

function Meld(props) {
  var meld = props.meld || {}
  var tile = pick(meld.tile, Array.isArray(meld.tiles) ? meld.tiles[0] : null, null)
  if (!tileValid(tile)) return null
  var kind = meld.kind
  var copies = kind === 'peng' ? 3 : 4
  var label = kind === 'angang' ? '暗杠' : kind === 'bu' ? '补杠' : kind === 'peng' ? '碰' : '杠'
  var children = []
  for (var i = 0; i < copies; i += 1) {
    children.push(React.createElement(MiniTile, { key: i, tile: tile }))
  }
  return React.createElement('span', { className: 'mj-meld', title: label + ' ' + tileName(tile) }, children)
}

function HandTile(props) {
  var tile = props.tile
  if (!tileValid(tile)) return null
  return React.createElement('button', {
    type: 'button',
    className: cx('mj-tile', 'mj-suit-' + tileSuit(tile), props.drawn ? 'drawn' : ''),
    disabled: !!props.disabled,
    title: tileName(tile) + (props.drawn ? ' · 刚摸到' : '') + (props.disabled ? '' : ' · 点击打出'),
    'aria-label': tileName(tile) + (props.disabled ? '' : '，点击打出'),
    onClick: props.disabled ? undefined : props.onPick,
  },
    React.createElement('span', { className: 'r' }, String(tileRank(tile))),
    React.createElement('span', { className: 's' }, SUIT_NAMES[tileSuit(tile)])
  )
}

function StaticTile(props) {
  var tile = props.tile
  if (!tileValid(tile)) return null
  return React.createElement('span', {
    className: cx('mj-tile', 'mj-suit-' + tileSuit(tile), 'static', props.drawn ? 'drawn' : ''),
    title: tileName(tile),
  },
    React.createElement('span', { className: 'r' }, String(tileRank(tile))),
    React.createElement('span', { className: 's' }, SUIT_NAMES[tileSuit(tile)])
  )
}

// ---------------------------------------------------------------------------
// table pieces

function SeatCard(props) {
  var snap = props.snap
  var seat = props.seat
  var humanSeat = props.humanSeat
  var melds = meldsOf(snap, seat)
  var discards = discardsOf(snap, seat)
  var lack = lackOf(snap, seat)
  var count = handCountOf(snap, seat)
  var points = pointsOf(snap, seat)
  var hand = props.reveal ? handOf(snap, seat) : []
  var turn = !isOver(snap) && isNum(snap.turn) && snap.turn === seat
  var out = isOut(snap, seat)

  var shelf = null
  if (melds.length === 0 && discards.length === 0) {
    // One compact line instead of two mostly-empty blocks; on a 360px column
    // the saved height matters more than repeating "无".
    shelf = React.createElement('div', { className: 'mj-seat-block' },
      React.createElement('span', { className: 'mj-caption' }, '副露 / 弃牌'),
      React.createElement('span', { className: 'mj-seat-empty' }, '无副露，尚未出牌')
    )
  } else {
    shelf = [
      React.createElement('div', { key: 'melds', className: 'mj-seat-block' },
        React.createElement('span', { className: 'mj-caption' }, '副露'),
        melds.length > 0
          ? React.createElement('div', { className: 'mj-melds' }, melds.map(function (meld, index) {
            return React.createElement(Meld, { key: index, meld: meld })
          }))
          : React.createElement('span', { className: 'mj-seat-empty' }, '无副露')
      ),
      React.createElement('div', { key: 'discards', className: 'mj-seat-block' },
        React.createElement('span', { className: 'mj-caption' }, '弃牌 ' + discards.length),
        discards.length > 0
          ? React.createElement('div', { className: 'mj-river' }, discards.map(function (tile, index) {
            return React.createElement(MiniTile, { key: index, tile: tile })
          }))
          : React.createElement('span', { className: 'mj-seat-empty' }, '尚未出牌')
      ),
    ]
  }

  return React.createElement('div', { className: cx('mj-seat', turn ? 'turn' : '', out ? 'out' : '') },
    React.createElement('div', { className: 'mj-seat-head' },
      React.createElement('div', { className: 'mj-seat-name' },
        relationOf(seat, humanSeat),
        React.createElement('span', { className: 'mj-seat-rel' }, '座位 ' + (seat + 1))
      ),
      turn ? React.createElement('span', { className: 'mj-chip on' }, '出牌中') : null,
      out ? React.createElement('span', { className: 'mj-chip' }, '已离场') : null
    ),
    React.createElement('div', { className: 'mj-seat-meta' },
      React.createElement('span', null, '手牌 ', React.createElement('b', { className: 'mj-num' }, shown(count))),
      React.createElement('span', null, '缺 ', React.createElement('b', null, lack === null ? '—' : SUIT_NAMES[lack])),
      React.createElement('span', null, '得分 ', React.createElement('b', { className: 'mj-num' }, signed(points)))
    ),
    shelf,
    props.reveal
      ? React.createElement('div', { className: 'mj-seat-block' },
        React.createElement('span', { className: 'mj-caption' }, '手牌 ' + hand.length),
        hand.length > 0
          ? React.createElement('div', { className: 'mj-hand' }, hand.map(function (tile, index) {
            return React.createElement(StaticTile, { key: index, tile: tile })
          }))
          : React.createElement('span', { className: 'mj-seat-empty' }, '无手牌')
      )
      : null
  )
}

function TableView(props) {
  var snap = props.snap
  var humanSeat = props.humanSeat
  var order = [(humanSeat + 3) % 4, (humanSeat + 2) % 4, (humanSeat + 1) % 4]
  return React.createElement(React.Fragment, null,
    props.replay
      ? React.createElement('div', { className: 'mj-seats four' }, [0, 1, 2, 3].map(function (seat) {
        return React.createElement(SeatCard, { key: seat, snap: snap, seat: seat, humanSeat: humanSeat, reveal: true })
      }))
      : React.createElement('div', { className: 'mj-seats' }, order.map(function (seat) {
        return React.createElement(SeatCard, { key: seat, snap: snap, seat: seat, humanSeat: humanSeat })
      })),
    props.replay
      ? null
      : React.createElement(HumanCard, {
        snap: snap,
        humanSeat: humanSeat,
        busy: props.busy,
        onAction: props.onAction,
        onAutoplay: props.onAutoplay,
      })
  )
}

function ActionBar(props) {
  var snap = props.snap
  var humanSeat = props.humanSeat
  var busy = !!props.busy
  var over = isOver(snap)

  if (snap.phase === 'lack') {
    var hand = handOf(snap, humanSeat)
    var counts = suitCounts(hand)
    return React.createElement('div', { className: 'mj-actions' },
      React.createElement('span', { className: 'mj-action-hint' }, '先定缺：选一门花色，之后手上这门牌必须先打出。'),
      SUIT_NAMES.map(function (name, suit) {
        return React.createElement('button', {
          key: suit,
          type: 'button',
          className: 'mj-action',
          disabled: busy,
          onClick: function () { props.onAction({ type: 'lack', suit: suit }) },
        }, '定缺 ' + name + ' · ' + counts[suit] + ' 张')
      }),
      React.createElement('button', {
        type: 'button',
        className: 'mj-action quiet',
        disabled: busy,
        onClick: props.onAutoplay,
      }, props.busy === 'autoplay' ? '托管中' : '托管到底')
    )
  }

  var options = sortedActionOptions(snap)
  var claim = claimOf(snap)
  var hint = null
  if (over) {
    hint = '对局结束。'
  } else if (options.length > 0 && claim && tileValid(claim.tile)) {
    hint = relationOf(isNum(claim.from) ? claim.from : null, humanSeat) + ' 打出 ' + tileName(claim.tile) + '，请选择。'
  } else if (options.length > 0) {
    hint = '轮到你决策。'
  } else if (isHumanTurn(snap)) {
    hint = '轮到你出牌：点一张手牌打出。'
  } else if (claim) {
    hint = '等待其他家响应。'
  } else if (isNum(snap.turn)) {
    hint = '等待 ' + relationOf(snap.turn, humanSeat) + ' 出牌。'
  } else {
    hint = '等待牌局推进。'
  }

  return React.createElement('div', { className: 'mj-actions' },
    React.createElement('span', { className: 'mj-action-hint' }, hint),
    options.map(function (action) {
      var primary = action.type === 'hu' || action.type === 'peng'
      var quiet = action.type === 'pass'
      return React.createElement('button', {
        key: actionKey(action),
        type: 'button',
        className: cx('mj-action', primary ? 'primary' : '', quiet ? 'quiet' : ''),
        disabled: busy,
        onClick: function () { props.onAction(actionFor(action)) },
      }, actionLabel(action))
    }),
    over ? null : React.createElement('button', {
      type: 'button',
      className: 'mj-action quiet',
      disabled: busy,
      onClick: props.onAutoplay,
      title: '由 AI 替你打完这一局（含你自己的决策），直到局末',
    }, busy === 'autoplay' ? '托管中' : '托管到底')
  )
}

function HumanCard(props) {
  var snap = props.snap
  var humanSeat = props.humanSeat
  var hand = handOf(snap, humanSeat)
  var drawn = drawnOf(snap)
  var lack = lackOf(snap, humanSeat)
  var points = pointsOf(snap, humanSeat)
  var over = isOver(snap)
  var turn = isHumanTurn(snap)
  var canDiscard = !props.busy && !over && snap.phase === 'play' && turn
  var waits = waitDetailsOf(snap, humanSeat)
  var waitsKnown = waitsKnownOf(snap)
  var showWaits = !over && (snap.phase === 'play' || snap.phase === 'claim') && hand.length > 0 && hand.length % 3 === 1
  var drawnIndex = -1
  if (isNum(drawn)) {
    for (var i = hand.length - 1; i >= 0; i -= 1) {
      if (hand[i] === drawn) {
        drawnIndex = i
        break
      }
    }
  }

  var waitRow = null
  if (showWaits) {    if (waits.length > 0) {
      waitRow = React.createElement('div', { className: 'mj-waits' },
        React.createElement('span', null, '听牌'),
        waits.map(function (wait) {
          return React.createElement('span', { key: wait.tile, className: 'mj-wait' },
            tileName(wait.tile),
            React.createElement('span', { className: 'mj-num' }, '余 ' + shown(wait.remaining))
          )
        })
      )
    } else if (waitsKnown) {
      waitRow = React.createElement('div', { className: 'mj-waits' },
        React.createElement('span', { className: 'mj-wait none' }, '未听牌')
      )
    } else {
      waitRow = React.createElement('div', { className: 'mj-waits' },
        React.createElement('span', { className: 'mj-wait none' }, '听牌数据未提供')
      )
    }
  }

  var note = null
  if (over) note = '对局已结束，手牌只读。'
  else if (snap.phase === 'lack') note = '定缺后进入出牌。'
  else if (!props.busy && !canDiscard) {
    // Only show the line when the action bar is not already saying it.
    note = sortedActionOptions(snap).length > 0
      ? null
      : snap.phase === 'claim'
        ? '等待其他家响应。'
        : '等待其他家出牌。'
  }

  return React.createElement('div', { className: 'mj-card mj-human' },
    React.createElement('div', { className: 'mj-card-head' },
      React.createElement('div', { className: 'mj-card-title' }, '自己 · 座位 ' + (humanSeat + 1)),
      React.createElement('div', { className: 'mj-seat-meta' },
        React.createElement('span', null, '手牌 ', React.createElement('b', { className: 'mj-num' }, String(hand.length))),
        React.createElement('span', null, '缺 ', React.createElement('b', null, lack === null ? '—' : SUIT_NAMES[lack])),
        React.createElement('span', null, '得分 ', React.createElement('b', { className: 'mj-num' }, signed(points)))
      )
    ),
    waitRow,
    React.createElement('div', { className: 'mj-hand' }, hand.map(function (tile, index) {
      return React.createElement(HandTile, {
        key: index,
        tile: tile,
        drawn: index === drawnIndex,
        disabled: !canDiscard,
        onPick: function () { props.onAction({ type: 'discard', tile: tile }) },
      })
    })),
    note ? React.createElement('div', { className: 'mj-hand-note' }, note) : null,
    React.createElement(ActionBar, {
      snap: snap,
      humanSeat: humanSeat,
      busy: props.busy,
      onAction: props.onAction,
      onAutoplay: props.onAutoplay,
    })
  )
}

function ResultCard(props) {
  var snap = props.snap
  var humanSeat = props.humanSeat
  var result = snap.result || {}
  var winners = Array.isArray(result.winners) ? result.winners : winnersOf(snap).map(function (seat) { return seat })
  var rows = settlementOf(snap)
  var shownRows = rows.slice(0, 10)
  var net = [0, 1, 2, 3].map(function (seat) { return pointsOf(snap, seat) })
  // The table above is taller than the fold on a laptop, so the settlement
  // would otherwise appear off-screen at the exact moment it matters. Bring it
  // into view once, when the result card first mounts.
  var cardRef = React.useRef(null)
  React.useEffect(function () {
    var node = cardRef.current
    if (!node || typeof node.scrollIntoView !== 'function') return
    try {
      node.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
    } catch (error) {
      // older engines ignore the options object
    }
  }, [])

  return React.createElement('div', { ref: cardRef, className: 'mj-card mj-result' },
    React.createElement('div', { className: 'mj-result-title' }, reasonText(result.reason)),
    React.createElement('div', { className: 'mj-result-sub' },
      '种子 ' + shown(snap.seed) + ' · 事件 ' + shown(pick(snap.event, snap.eventCount, '—')) +
      (winners.length > 0 ? ' · 赢家 ' + winners.map(function (entry) { return winnerLabel(entry, humanSeat) }).join('、') : '')
    ),
    rows.length > 0
      ? React.createElement('div', { className: 'mj-settle' }, shownRows.map(function (row) {
        return React.createElement('div', { key: row.key, className: 'mj-settle-row' },
          React.createElement('span', null,
            (isNum(row.from) ? relationOf(row.from, humanSeat) : '—') + ' → ' + (isNum(row.to) ? relationOf(row.to, humanSeat) : '—') +
            (row.reason ? ' · ' + row.reason : '')
          ),
          React.createElement('span', { className: 'mj-num' }, signed(row.points))
        )
      }).concat(rows.length > shownRows.length
        ? [React.createElement('div', { key: 'more', className: 'mj-settle-row' },
          React.createElement('span', null, '还有 ' + (rows.length - shownRows.length) + ' 笔结算'),
          React.createElement('span', { className: 'mj-num' }, '—'))]
        : []))
      : React.createElement('div', { className: 'mj-card-meta' }, '没有转账结算。'),
    React.createElement('div', { className: 'mj-settle' },
      net.map(function (value, seat) {
        return React.createElement('div', { key: seat, className: 'mj-settle-row' },
          React.createElement('span', null, relationOf(seat, humanSeat) + ' 净得分'),
          React.createElement('span', { className: 'mj-num ' + (isNum(value) && value < 0 ? 'neg' : '') }, signed(value))
        )
      })
    ),
    React.createElement('div', { className: 'mj-row' },
      props.recordName
        ? React.createElement('button', {
          type: 'button',
          className: 'mj-btn primary',
          onClick: function () { props.onExport(props.recordName) },
        }, React.createElement(GlyphDownload, null), '导出牌谱')
        : React.createElement('span', { className: 'mj-card-meta' }, '牌谱未落盘，无法导出。'),
      props.recordName
        ? React.createElement('button', {
          type: 'button',
          className: 'mj-btn',
          disabled: !!props.busy,
          onClick: function () { props.onReplay(props.recordName) },
        }, '复盘')
        : null,
      React.createElement('button', {
        type: 'button',
        className: 'mj-btn',
        disabled: !!props.busy,
        onClick: props.onNew,
      }, '再来一局')
    )
  )
}

// ---------------------------------------------------------------------------
// side column

function ScoresCard(props) {
  var snap = props.snap
  if (!snap) return null
  var humanSeat = props.humanSeat
  return React.createElement('div', { className: 'mj-card' },
    React.createElement('div', { className: 'mj-card-head' },
      React.createElement('div', { className: 'mj-card-title' }, '四家得分'),
      React.createElement('div', { className: 'mj-card-meta' }, '本局 · 种子 ' + shown(snap.seed))
    ),
    React.createElement('div', { className: 'mj-scores' },
      React.createElement('div', { className: 'mj-score head' },
        React.createElement('span', null, '座位'),
        React.createElement('span', { className: 'mj-score-num' }, '胡'),
        React.createElement('span', { className: 'mj-score-num' }, '点炮'),
        React.createElement('span', { className: 'mj-score-num' }, '得分')
      ),
      [0, 1, 2, 3].map(function (seat) {
        var points = pointsOf(snap, seat)
        var wins = winsOf(snap, seat)
        var dealIns = dealInsOf(snap, seat)
        return React.createElement('div', {
          key: seat,
          className: cx('mj-score', seat === humanSeat ? 'self' : ''),
        },
          React.createElement('span', { className: 'mj-score-seat' },
            relationOf(seat, humanSeat),
            React.createElement('span', null, '座位 ' + (seat + 1))
          ),
          React.createElement('span', { className: 'mj-score-num' }, shown(wins)),
          React.createElement('span', { className: 'mj-score-num' }, shown(dealIns)),
          React.createElement('span', {
            className: cx('mj-score-num', isNum(points) && points > 0 ? 'pos' : '', isNum(points) && points < 0 ? 'neg' : ''),
          }, signed(points))
        )
      })
    )
  )
}

function eventText(event, humanSeat) {
  if (event && typeof event.text === 'string' && event.text) return event.text
  var who = event && isNum(event.seat) ? relationOf(event.seat, humanSeat) : '牌局'
  var tile = event && tileValid(event.tile) ? ' ' + tileName(event.tile) : ''
  var type = event && event.type
  if (type === 'draw') return who + ' 摸牌'
  if (type === 'discard') return who + ' 打出' + tile
  if (type === 'peng') return who + ' 碰' + tile
  if (type === 'gang') return who + ' 杠' + tile
  if (type === 'hu') return who + ' 胡牌'
  if (type === 'pass') return who + ' 过'
  if (type === 'lack') return who + ' 定缺'
  return who + ' ' + shown(type)
}

function EventsCard(props) {
  var snap = props.snap
  if (!snap) return null
  var humanSeat = props.humanSeat
  var events = asArray(snap.events)
  if (isNum(props.upto)) {
    events = events.filter(function (event) {
      return !event || !isNum(event.i) || event.i <= props.upto
    })
  }
  var list = events.slice(-14).reverse()
  return React.createElement('div', { className: 'mj-card' },
    React.createElement('div', { className: 'mj-card-head' },
      React.createElement('div', { className: 'mj-card-title' }, '事件流'),
      React.createElement('div', { className: 'mj-card-meta' }, events.length + ' 条 · 最新在前')
    ),
    list.length > 0
      ? React.createElement('div', { className: 'mj-events' }, list.map(function (event, index) {
        var key = event && isNum(event.i) ? 'e' + event.i : 'e' + index
        var human = event && isNum(event.seat) && event.seat === humanSeat
        return React.createElement('div', { key: key, className: 'mj-event' },
          React.createElement('span', { className: 'mj-event-i' }, event && isNum(event.i) ? String(event.i) : '·'),
          React.createElement('span', { className: cx('mj-event-text', human ? 'human' : '') }, eventText(event, humanSeat))
        )
      }))
      : React.createElement('div', { className: 'mj-card-meta' }, '本局还没有事件。')
  )
}

function RecordsCard(props) {
  var records = asArray(props.records).filter(function (record) {
    return record && typeof record.name === 'string' && record.seed !== null && record.seed !== undefined
  }).slice(0, 6)
  return React.createElement('div', { className: 'mj-card' },
    React.createElement('div', { className: 'mj-card-head' },
      React.createElement('div', { className: 'mj-card-title' }, '牌谱记录'),
      React.createElement('div', { className: 'mj-card-meta' }, records.length > 0 ? '点选进入复盘' : '本机空')
    ),
    records.length > 0
      ? React.createElement('div', { className: 'mj-records' }, records.map(function (record) {
        return React.createElement('button', {
          key: record.name,
          type: 'button',
          className: 'mj-record',
          disabled: !!props.busy,
          onClick: function () { props.onReplay(record.name) },
        },
          React.createElement('span', { className: 'mj-record-name' }, record.name),
          React.createElement('span', { className: 'mj-record-meta' },
            React.createElement('span', null, '种子 ', React.createElement('span', { className: 'mj-num' }, shown(record.seed))),
            React.createElement('span', { className: 'mj-num' }, shortIso(record.at))
          )
        )
      }))
      : React.createElement('div', { className: 'mj-card-meta' }, '还没有牌谱。对局结束后自动落盘。')
  )
}

// ---------------------------------------------------------------------------
// replay

function ReplayPanel(props) {
  var replay = props.replay
  var record = replay.record || {}
  var snap = replay.snap
  var humanSeat = isNum(record.humanSeat) ? record.humanSeat : 0
  var progress = replay.total > 0 ? Math.round((replay.upto / replay.total) * 100) : 0

  return React.createElement('div', { className: 'mj-card mj-replay' },
    React.createElement('div', { className: 'mj-card-head' },
      React.createElement('div', { className: 'mj-card-title' }, '复盘'),
      React.createElement('div', { className: 'mj-card-meta' },
        '种子 ' + shown(record.seed) + ' · 事件 ' + replay.upto + ' / ' + replay.total
      )
    ),
    React.createElement('div', { className: 'mj-replay-meta' },
      React.createElement('button', {
        type: 'button',
        className: 'mj-btn',
        disabled: replay.upto <= 0 || replay.loading,
        onClick: function () { props.onStep(-1) },
      }, React.createElement(GlyphChevron, { dir: 'left' }), '上一步'),
      React.createElement('button', {
        type: 'button',
        className: 'mj-btn',
        disabled: replay.loading || replay.upto >= replay.total,
        onClick: function () { props.onStep(1) },
      }, '下一步', React.createElement(GlyphChevron, { dir: 'right' })),
      React.createElement('input', {
        type: 'range',
        className: 'mj-range',
        min: 0,
        max: replay.total > 0 ? replay.total : 0,
        step: 1,
        value: props.rangeDraft === null ? replay.upto : props.rangeDraft,
        'aria-label': '复盘进度',
        onChange: props.onRange,
        onPointerUp: props.onRangeDone,
        onKeyUp: props.onRangeDone,
        onMouseUp: props.onRangeDone,
      }),
      React.createElement('button', {
        type: 'button',
        className: 'mj-btn',
        disabled: replay.total <= 0,
        onClick: props.onTogglePlay,
      }, replay.playing ? '暂停' : '自动播放'),
      React.createElement('button', {
        type: 'button',
        className: 'mj-btn quiet',
        onClick: props.onExit,
      }, '退出复盘')
    ),
    React.createElement('div', { className: 'mj-replay-meta' },
      React.createElement('span', null, '进度 ' + progress + '%'),
      replay.loading ? React.createElement('span', null, '载入中') : null,
      replay.verified === true ? React.createElement('span', { className: 'mj-verify' }, '哈希校验通过') : null,
      replay.verified === false ? React.createElement('span', { className: 'mj-verify bad' }, '哈希不一致') : null,
      replay.hash ? React.createElement('span', { className: 'mj-num' }, replay.hash.slice(0, 10)) : null
    ),
    snap
      ? React.createElement('div', { className: 'mj-seats four' }, [0, 1, 2, 3].map(function (seat) {
        return React.createElement(SeatCard, {
          key: seat,
          snap: snap,
          seat: seat,
          humanSeat: humanSeat,
          reveal: true,
        })
      }))
      : React.createElement('div', { className: 'mj-card-meta' },
        replay.loading ? '正在载入该事件的状态。' : '该进度没有可显示的快照。')
  )
}

// ---------------------------------------------------------------------------
// data hook

function useMahjong() {
  var mounted = React.useRef(true)
  var lastLocal = React.useRef(0)
  var stateSeq = React.useRef(0)
  var busyRef = React.useRef(false)

  var bootPair = React.useState(null)
  var boot = bootPair[0]
  var setBoot = bootPair[1]
  var gamePair = React.useState(null)
  var game = gamePair[0]
  var setGame = gamePair[1]
  var errorPair = React.useState(null)
  var error = errorPair[0]
  var setError = errorPair[1]
  var busyPair = React.useState(null)
  var busy = busyPair[0]
  var setBusy = busyPair[1]
  var loadedPair = React.useState(false)
  var loaded = loadedPair[0]
  var setLoaded = loadedPair[1]
  var rulesPair = React.useState(normalizeRules(null))
  var rules = rulesPair[0]
  var setRules = rulesPair[1]
  var seedPair = React.useState('')
  var seedText = seedPair[0]
  var setSeedText = seedPair[1]
  var replayPair = React.useState(null)
  var replay = replayPair[0]
  var replayRef = React.useRef(null)
  replayRef.current = replay
  var replayToken = React.useRef(0)
  var rangeTimer = React.useRef(null)
  var draftPair = React.useState(null)
  var rangeDraft = draftPair[0]
  var setRangeDraft = draftPair[1]
  var rulesDirty = React.useRef(false)

  function setReplayState(next) {
    replayRef.current = next
    setRangeDraft(null)
    replayPair[1](next)
  }

  function patchReplay(patch) {
    replayPair[1](function (prev) {
      if (!prev) return prev
      var next = typeof patch === 'function' ? patch(prev) : Object.assign({}, prev, patch)
      replayRef.current = next
      return next
    })
  }

  function begin(label) {
    if (busyRef.current) return false
    busyRef.current = true
    setBusy(label)
    setError(null)
    return true
  }

  function end() {
    busyRef.current = false
    setBusy(null)
  }

  function adopt(nextGame) {
    if (nextGame) {
      setGame(nextGame)
      lastLocal.current = Date.now()
    }
  }

  function rememberRecord(info) {
    if (!info || typeof info !== 'object') return
    setBoot(function (prev) {
      return Object.assign({}, prev || {}, { record: info })
    })
  }

  function applyState(payload) {
    setBoot(payload)
    setGame(payload.game || null)
    setLoaded(true)
    if (typeof payload.error === 'string' && payload.error) setError(payload.error)
    else setError(null)
    // A local rules edit is not in any game yet; don't let the 1.5s poll
    // overwrite the switches the user just set.
    if (payload.rules && !rulesDirty.current) setRules(normalizeRules(payload.rules))
  }

  React.useEffect(function () {
    mounted.current = true
    var timer = null
    var seq = 0
    function load() {
      if (document.hidden) return
      if (Date.now() - lastLocal.current < 1200) return
      var mine = ++seq
      request('/state').then(function (payload) {
        if (!mounted.current || mine !== seq) return
        applyState(payload)
      }, function (err) {
        if (!mounted.current || mine !== seq) return
        setLoaded(true)
        setError(err.message)
      })
    }
    function forceLoad() {
      if (document.hidden) return
      var mine = ++seq
      request('/state').then(function (payload) {
        if (!mounted.current || mine !== seq) return
        applyState(payload)
      }, function (err) {
        if (!mounted.current || mine !== seq) return
        setLoaded(true)
        setError(err.message)
      })
    }
    forceLoad()
    timer = setInterval(load, POLL_MS)
    function onVisibility() {
      if (!document.hidden) forceLoad()
    }
    document.addEventListener('visibilitychange', onVisibility)
    return function () {
      mounted.current = false
      seq += 1
      if (timer !== null) clearInterval(timer)
      if (rangeTimer.current) clearTimeout(rangeTimer.current)
      document.removeEventListener('visibilitychange', onVisibility)
    }
    // The effect only touches refs and state setters, never rendered values.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  function startGame() {
    if (!begin('new')) return
    var body = { rules: rules }
    var text = seedText.trim()
    if (text) body.seed = text
    post('/new', body).then(function (data) {
      if (!mounted.current) return
      end()
      setReplayState(null)
      adopt(data.game)
      rulesDirty.current = false
      if (data.game && data.game.rules) setRules(normalizeRules(data.game.rules))
      setBoot(function (prev) {
        var next = Object.assign({}, prev || {}, { game: data.game || null, record: null })
        if (isNum(data.seed)) next.seed = data.seed
        if (data.stats) next.stats = data.stats
        return next
      })
      setSeedText('')
    }, function (err) {
      if (!mounted.current) return
      end()
      setError(err.message)
    })
  }

  function sendAction(action) {
    if (!action || !begin('action')) return
    post('/action', action).then(function (data) {
      if (!mounted.current) return
      end()
      adopt(data.game)
      if (data.record) rememberRecord(data.record)
    }, function (err) {
      if (!mounted.current) return
      end()
      if (err.data && err.data.game) setGame(err.data.game)
      setError(err.message)
    })
  }

  function autoplay() {
    if (!begin('autoplay')) return
    post('/autoplay', { steps: 400 }).then(function (data) {
      if (!mounted.current) return
      end()
      adopt(data.game)
      if (data.record) rememberRecord(data.record)
    }, function (err) {
      if (!mounted.current) return
      end()
      setError(err.message)
    })
  }

  function toggleRule(key) {
    rulesDirty.current = true
    setRules(function (prev) {
      var next = Object.assign({}, prev)
      next[key] = !prev[key]
      return next
    })
  }

  function downloadRecord(name) {
    if (!name) return
    var anchor = document.createElement('a')
    anchor.href = API + '/record?name=' + encodeURIComponent(name)
    anchor.download = 'dsh-mahjong-' + name
    anchor.rel = 'noopener'
    document.body.appendChild(anchor)
    anchor.click()
    document.body.removeChild(anchor)
  }

  function loadReplayFrame(upto) {
    var current = replayRef.current
    if (!current) return
    var cached = current.cache[upto]
    var mine = ++replayToken.current
    if (cached) {
      patchReplay({
        snap: cached.snap,
        hash: cached.hash,
        verified: cached.verified,
        eventCount: cached.eventCount,
        upto: upto,
        loading: false,
      })
      return
    }
    patchReplay({ upto: upto, loading: true })
    var record = current.record || {}
    // The final frame carries the payload the record claims to reproduce, so the
    // host can check the wall and the event list too, not just the state hash.
    var whole = isNum(current.total) && upto >= current.total
    post('/replay', {
      seed: record.seed,
      humanSeat: isNum(record.humanSeat) ? record.humanSeat : 0,
      rules: record.rules || {},
      humanActions: Array.isArray(record.humanActions) ? record.humanActions : [],
      upto: upto,
      hash: record.hash,
      seedWall: whole && Array.isArray(record.seedWall) ? record.seedWall : undefined,
      events: whole && Array.isArray(record.events) ? record.events : undefined,
    }).then(function (data) {
      if (!mounted.current || mine !== replayToken.current) return
      var frame = {
        snap: data.game || null,
        hash: typeof data.hash === 'string' ? data.hash : null,
        verified: typeof data.verified === 'boolean' ? data.verified : null,
        eventCount: isNum(data.eventCount) ? data.eventCount : upto,
      }
      var latest = replayRef.current
      if (latest && latest.cache) latest.cache[upto] = frame
      patchReplay(Object.assign({ loading: false, upto: upto }, frame))
    }, function (err) {
      if (!mounted.current || mine !== replayToken.current) return
      patchReplay({ loading: false })
      setError('复盘请求失败：' + err.message)
    })
  }

  function startReplay(name) {
    if (!name || !begin('replay')) return
    replayToken.current += 1
    setReplayState(null)
    request('/record?name=' + encodeURIComponent(name)).then(function (record) {
      if (!mounted.current) return
      var total = Array.isArray(record.events) ? record.events.length : 0
      var next = {
        name: name,
        record: record,
        total: total,
        upto: total,
        snap: null,
        hash: null,
        verified: null,
        eventCount: total,
        playing: false,
        loading: true,
        cache: {},
      }
      setReplayState(next)
      end()
      loadReplayFrame(total)
    }, function (err) {
      if (!mounted.current) return
      end()
      setError('牌谱读取失败：' + err.message)
    })
  }

  function replayGo(target, keepPlaying) {
    var current = replayRef.current
    if (!current) return
    var clamped = Math.max(0, Math.min(current.total, target))
    if (keepPlaying) patchReplay({ upto: clamped })
    else patchReplay({ upto: clamped, playing: false })
    loadReplayFrame(clamped)
  }

  function exitReplay() {
    replayToken.current += 1
    setReplayState(null)
    setError(null)
    lastLocal.current = 0
  }

  function togglePlay() {
    var current = replayRef.current
    if (!current) return
    if (current.playing) {
      patchReplay({ playing: false })
      return
    }
    if (current.total <= 0) return
    if (current.upto >= current.total) {
      patchReplay({ upto: 0, playing: true })
      loadReplayFrame(0)
      return
    }
    patchReplay({ playing: true })
  }

  function onRangeChange(event) {
    var value = Number(event.target.value)
    if (!isNum(value)) return
    setRangeDraft(value)
    if (rangeTimer.current) clearTimeout(rangeTimer.current)
    rangeTimer.current = setTimeout(function () {
      replayGo(value, false)
    }, 140)
  }

  function onRangeDone() {
    setRangeDraft(null)
  }

  // Autoplay: wait for each frame to land before asking for the next one, so a
  // slow replay never queues a burst of posts.
  React.useEffect(function () {
    if (!replay || !replay.playing || replay.loading) return undefined
    if (replay.upto >= replay.total) {
      patchReplay({ playing: false })
      return undefined
    }
    var timer = setTimeout(function () {
      replayGo(replay.upto + 1, true)
    }, 600)
    return function () { clearTimeout(timer) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [replay])

  return {
    boot: boot,
    game: game,
    loaded: loaded,
    error: error,
    busy: busy,
    rules: rules,
    seedText: seedText,
    setSeedText: setSeedText,
    replay: replay,
    rangeDraft: rangeDraft,
    startGame: startGame,
    sendAction: sendAction,
    autoplay: autoplay,
    toggleRule: toggleRule,
    downloadRecord: downloadRecord,
    startReplay: startReplay,
    exitReplay: exitReplay,
    replayGo: replayGo,
    togglePlay: togglePlay,
    onRangeChange: onRangeChange,
    onRangeDone: onRangeDone,
  }
}

// ---------------------------------------------------------------------------
// panel

function Panel() {
  var state = useMahjong()
  var replay = state.replay
  var snap = replay ? replay.snap : state.game
  var humanSeat = replay && replay.record && isNum(replay.record.humanSeat) ? replay.record.humanSeat : humanSeatOf(state.game)
  var boot = state.boot || {}
  var records = asArray(boot.records)
  var phase = snap && snap.phase
  var over = snap && snap.phase === 'over'
  var seed = snap && isNum(snap.seed) ? snap.seed : isNum(boot.seed) ? boot.seed : null
  var wall = wallOf(snap)
  var turnSeat = snap && isNum(snap.turn) ? snap.turn : null
  var eventCount = snap ? pick(snap.event, snap.eventCount, null) : null

  function currentRecordName() {
    if (!snap || snap.phase !== 'over') return null
    if (boot.record && typeof boot.record.name === 'string' && boot.record.name) return boot.record.name
    if (isNum(snap.seed)) {
      for (var i = 0; i < records.length; i += 1) {
        if (records[i] && records[i].seed === snap.seed && typeof records[i].name === 'string') return records[i].name
      }
    }
    return null
  }

  var recordName = currentRecordName()
  var notice = state.error
  var hostError = typeof boot.error === 'string' && boot.error ? boot.error : null
  if (!notice && hostError) notice = hostError

  var header = React.createElement('div', { className: 'mj-head' },
    React.createElement('div', null,
      React.createElement('h1', { className: 'mj-title' }, '血战到底 · 单人'),
      React.createElement('div', { className: 'mj-sub' },
        '四川麻将 · 四家 · 108 张 · 无字牌',
        replay ? ' · 复盘模式' : over ? ' · 对局结束' : ''
      )
    ),
    React.createElement('div', { className: 'mj-head-side' },
      replay ? React.createElement('span', { className: 'mj-chip on' }, '复盘') : null,
      over ? React.createElement('span', { className: 'mj-chip alert' }, '已结束')
        : snap ? React.createElement('span', { className: 'mj-chip' }, '阶段 ', React.createElement('b', null, PHASE_LABELS[phase] || '—'))
          : null,
      state.busy ? React.createElement('span', { className: 'mj-chip' }, '处理中') : null
    )
  )

  var status = snap
    ? React.createElement('div', { className: 'mj-status' },
      React.createElement('span', { className: 'mj-chip' }, '种子 ', React.createElement('b', { className: 'mj-num' }, shown(seed))),
      React.createElement('span', { className: 'mj-chip' }, '牌墙 ', React.createElement('b', { className: 'mj-num' }, shown(wall)), ' 张'),
      React.createElement('span', { className: 'mj-chip' }, '轮到 ', React.createElement('b', null, over ? '—' : isNum(turnSeat) ? relationOf(turnSeat, humanSeat) : '—')),
      React.createElement('span', { className: 'mj-chip' }, '事件 ', React.createElement('b', { className: 'mj-num' }, shown(eventCount))),
      replay
        ? React.createElement('span', { className: 'mj-chip on' }, '回放 ', React.createElement('b', { className: 'mj-num' }, replay.upto + '/' + replay.total))
        : null
    )
    : null

  var controls = React.createElement('div', { className: 'mj-card mj-controls' },
    React.createElement('div', { className: 'mj-row' },
      React.createElement('div', { className: 'mj-field' },
        React.createElement('label', { className: 'mj-label', htmlFor: 'mj-seed-input' }, '种子'),
        React.createElement('input', {
          id: 'mj-seed-input',
          className: 'mj-input',
          type: 'text',
          value: state.seedText,
          placeholder: seed === null ? '留空随机' : '留空随机 · 当前 ' + seed,
          autoComplete: 'off',
          spellCheck: false,
          onChange: function (event) { state.setSeedText(event.target.value) },
          onKeyDown: function (event) {
            if (event.key === 'Enter' && !state.busy) state.startGame()
          },
        })
      ),
      React.createElement('button', {
        type: 'button',
        className: 'mj-btn primary',
        disabled: !!state.busy,
        onClick: state.startGame,
      }, React.createElement(GlyphPlus, null), state.busy === 'new' ? '开局中' : '开新局'),
      React.createElement('span', { className: 'mj-card-meta' }, '同一种子牌墙一致')
    ),
    React.createElement('div', { className: 'mj-row' },
      React.createElement('span', { className: 'mj-label' }, '规则'),
      React.createElement('div', { className: 'mj-toggles' },
        [['duoXiang', '多响'], ['chaDaJiao', '查大叫'], ['huaZhu', '查花猪']].map(function (pair) {
          var key = pair[0]
          var label = pair[1]
          return React.createElement('button', {
            key: key,
            type: 'button',
            className: cx('mj-toggle', state.rules[key] ? 'on' : ''),
            'aria-pressed': !!state.rules[key],
            onClick: function () { state.toggleRule(key) },
          }, label)
        })
      ),
      React.createElement('span', { className: 'mj-card-meta' }, '新局生效')
    )
  )

  var mainContent
  if (replay) {
    mainContent = React.createElement(ReplayPanel, {
      replay: replay,
      rangeDraft: state.rangeDraft,
      onStep: function (delta) { state.replayGo(replay.upto + delta, false) },
      onRange: state.onRangeChange,
      onRangeDone: state.onRangeDone,
      onTogglePlay: state.togglePlay,
      onExit: state.exitReplay,
    })
  } else if (!snap) {
    mainContent = React.createElement('div', { className: 'mj-empty' },
      React.createElement('div', null, state.loaded ? '未开局。输入种子或留空，点“开新局”；规则改动在下一局生效。' : '正在读取 /state。'),
      React.createElement('button', {
        type: 'button',
        className: 'mj-btn primary',
        disabled: !!state.busy,
        onClick: state.startGame,
      }, React.createElement(GlyphPlus, null), '开新局')
    )
  } else {
    mainContent = React.createElement(React.Fragment, null,
      React.createElement(TableView, {
        snap: snap,
        humanSeat: humanSeat,
        replay: false,
        busy: state.busy,
        onAction: state.sendAction,
        onAutoplay: state.autoplay,
      }),
      over
        ? React.createElement(ResultCard, {
          snap: snap,
          humanSeat: humanSeat,
          recordName: recordName,
          busy: state.busy,
          onExport: state.downloadRecord,
          onReplay: state.startReplay,
          onNew: state.startGame,
        })
        : null
    )
  }

  return React.createElement('div', { className: 'mj-root' },
    header,
    status,
    notice ? React.createElement('div', { className: 'mj-line error' },
      React.createElement('span', { className: 'mj-line-tag' }, '接口'),
      React.createElement('span', null, notice)
    ) : null,
    controls,
    React.createElement('div', { className: 'mj-layout' },
      React.createElement('div', { className: 'mj-col' }, mainContent),
      React.createElement('div', { className: 'mj-col' },
        React.createElement(ScoresCard, { snap: snap, humanSeat: humanSeat }),
        React.createElement(EventsCard, {
          snap: snap,
          humanSeat: humanSeat,
          upto: replay ? replay.upto : null,
        }),
        React.createElement(RecordsCard, {
          records: records,
          busy: state.busy,
          onReplay: state.startReplay,
        })
      )
    )
  )
}

// ---------------------------------------------------------------------------
// plugin wiring

function SidebarIcon(props) {
  return React.createElement(GlyphTile, { size: props && isNum(props.size) ? props.size : 18 })
}

function safeRegister(register) {
  try {
    var dispose = register()
    return typeof dispose === 'function' ? dispose : function () {}
  } catch (error) {
    try {
      // Boot must survive a broken slot: the host can unload a plugin mid-session.
      console.error('[dsh-mahjong-solo] slot registration failed', error)
    } catch (ignored) {}
    return function () {}
  }
}

function apply(ctx) {
  try {
    ctx.effect(function () {
      var style = document.createElement('style')
      style.setAttribute('data-plugin', 'dsh-mahjong-solo')
      style.textContent = CSS
      document.head.appendChild(style)
      return function () { style.remove() }
    })
  } catch (error) {
    try { console.error('[dsh-mahjong-solo] style injection failed', error) } catch (ignored) {}
  }

  var slots = ctx && ctx.slots
  if (!slots || typeof slots.inject !== 'function' || typeof slots.register !== 'function') {
    try { console.error('[dsh-mahjong-solo] slots service missing; panel not registered') } catch (ignored) {}
    return
  }

  function inject(slot, register) {
    try {
      slots.inject(slot, register)
    } catch (error) {
      try { console.error('[dsh-mahjong-solo] slot inject failed: ' + slot, error) } catch (ignored) {}
    }
  }

  inject('sidebar.panellist', function () {
    return safeRegister(function () {
      return slots.register(
        { name: 'sidebar.panellist', id: 'mahjong', order: 70, label: '麻将' },
        SidebarIcon
      )
    })
  })
  inject('main', function () {
    return safeRegister(function () {
      return slots.register({ name: 'main', key: 'mahjong' }, Panel)
    })
  })
}

module.exports = { name: 'dsh-mahjong-solo', inject: ['slots'], apply: apply }
    return module.exports;
  },
});
