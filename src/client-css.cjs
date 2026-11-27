// Stylesheet for the dsh-mahjong-solo client panel.
//
// One stylesheet, one set of tokens, no bundler: scripts/build.mjs inlines this
// module's export into the client bundle, so it has to stay a plain CommonJS
// string. Every colour is a --mj-* token defined once on .mj-root; every gap,
// padding and margin is 0 or one of 4/8/12/16/24/32. No colour ramps, no
// pictographs, no raster tiles — the tiles are CSS boxes with a glyph pair inside.
'use strict'

module.exports = [
  '.mj-root{',
  '  --mj-bg:#0a0c0b;',
  '  --mj-surface:#101412;',
  '  --mj-border:#222923;',
  '  --mj-text:#e8e5da;',
  '  --mj-muted:#89938b;',
  '  --mj-accent:#93b096;',
  '  --mj-tile:#efe9d8;',
  '  --mj-red:#b9553f;',
  '  box-sizing:border-box;',
  '  min-height:100%;',
  '  padding:24px;',
  '  background:var(--mj-bg);',
  '  color:var(--mj-text);',
  '  color-scheme:dark;',
  '  font-family:"Inter","PingFang SC","Microsoft YaHei",sans-serif;',
  '  font-size:14px;',
  '  line-height:1.55;',
  '  -webkit-font-smoothing:antialiased;',
  '}',
  '.mj-root *,.mj-root *::before,.mj-root *::after{box-sizing:border-box}',
  '.mj-root h1,.mj-root h2,.mj-root h3,.mj-root h4,.mj-root p,.mj-root ul{margin:0;padding:0}',
  '.mj-root button{font-family:inherit}',
  '.mj-root ::selection{background:color-mix(in srgb,var(--mj-accent) 30%,transparent)}',
  '.mj-num,.mj-mono{font-family:ui-monospace,"SFMono-Regular",Menlo,Consolas,monospace;font-variant-numeric:tabular-nums}',

  // head
  '.mj-head{display:flex;align-items:flex-start;justify-content:space-between;gap:16px;flex-wrap:wrap;padding-bottom:16px;border-bottom:1px solid var(--mj-border)}',
  '.mj-title{font-size:20px;font-weight:500;letter-spacing:.01em}',
  '.mj-sub{color:var(--mj-muted);font-size:12px;margin-top:4px}',
  '.mj-head-side{display:flex;align-items:center;gap:8px;flex-wrap:wrap;justify-content:flex-end}',

  // status chips
  '.mj-status{display:flex;flex-wrap:wrap;gap:8px;margin-top:16px}',
  '.mj-chip{display:inline-flex;align-items:center;gap:4px;border:1px solid var(--mj-border);border-radius:999px;padding:4px 8px;font-size:12px;color:var(--mj-muted);white-space:nowrap}',
  '.mj-chip b{font-weight:500;color:var(--mj-text)}',
  '.mj-chip.on{border-color:color-mix(in srgb,var(--mj-accent) 60%,var(--mj-border));color:var(--mj-accent)}',
  '.mj-chip.alert{border-color:color-mix(in srgb,var(--mj-red) 55%,var(--mj-border));color:color-mix(in srgb,var(--mj-red) 72%,var(--mj-text))}',

  // messages
  '.mj-line{display:flex;gap:8px;align-items:flex-start;margin-top:12px;padding:8px 12px;border-radius:8px;border:1px solid var(--mj-border);font-size:12px;color:var(--mj-muted)}',
  '.mj-line.error{border-color:color-mix(in srgb,var(--mj-red) 55%,var(--mj-border));color:color-mix(in srgb,var(--mj-red) 72%,var(--mj-text))}',
  '.mj-line .mj-line-tag{flex:0 0 auto;color:inherit;opacity:.75}',

  // cards
  '.mj-card{background:var(--mj-surface);border:1px solid var(--mj-border);border-radius:12px;padding:16px;min-width:0}',
  '.mj-card-head{display:flex;align-items:baseline;justify-content:space-between;gap:12px;flex-wrap:wrap;margin-bottom:12px}',
  '.mj-card-title{font-size:13px;font-weight:500;letter-spacing:.02em}',
  '.mj-card-meta{font-size:12px;color:var(--mj-muted)}',
  '.mj-caption{font-size:12px;letter-spacing:.02em;color:var(--mj-muted)}',

  // controls
  '.mj-controls{display:grid;gap:12px;margin-top:16px}',
  '.mj-row{display:flex;align-items:center;gap:8px;flex-wrap:wrap}',
  '.mj-field{display:flex;align-items:center;gap:8px;flex:1 1 240px;min-width:0}',
  '.mj-label{font-size:12px;color:var(--mj-muted);white-space:nowrap}',
  '.mj-input{flex:1 1 auto;min-width:0;height:36px;padding:0 12px;border:1px solid var(--mj-border);border-radius:8px;background:var(--mj-bg);color:var(--mj-text);font:inherit;font-variant-numeric:tabular-nums}',
  '.mj-input::placeholder{color:color-mix(in srgb,var(--mj-muted) 65%,var(--mj-bg))}',
  '.mj-input:focus-visible,.mj-btn:focus-visible,.mj-action:focus-visible,.mj-tile:focus-visible,.mj-toggle:focus-visible,.mj-record:focus-visible,.mj-range:focus-visible{outline:2px solid color-mix(in srgb,var(--mj-accent) 80%,transparent);outline-offset:2px}',
  '.mj-btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;min-height:36px;padding:0 12px;border:1px solid var(--mj-border);border-radius:8px;background:transparent;color:var(--mj-text);font-size:13px;cursor:pointer;transition:border-color .12s ease,background-color .12s ease,color .12s ease}',
  '.mj-btn:hover:not(:disabled){border-color:color-mix(in srgb,var(--mj-accent) 55%,var(--mj-border));background:color-mix(in srgb,var(--mj-accent) 8%,transparent)}',
  '.mj-btn:disabled{opacity:.45;cursor:not-allowed}',
  '.mj-btn.primary{background:var(--mj-accent);border-color:var(--mj-accent);color:var(--mj-bg);font-weight:500}',
  '.mj-btn.primary:hover:not(:disabled){background:color-mix(in srgb,var(--mj-accent) 86%,var(--mj-text));border-color:color-mix(in srgb,var(--mj-accent) 86%,var(--mj-text));color:var(--mj-bg)}',
  '.mj-btn.quiet{border-color:transparent;color:var(--mj-muted)}',
  '.mj-btn.quiet:hover:not(:disabled){color:var(--mj-text)}',
  '.mj-btn svg{flex:0 0 auto}',

  // rule toggles
  '.mj-toggles{display:flex;flex-wrap:wrap;gap:8px}',
  '.mj-toggle{min-height:32px;padding:0 12px;border:1px solid var(--mj-border);border-radius:999px;background:transparent;color:var(--mj-muted);font-size:12px;cursor:pointer}',
  '.mj-toggle.on{border-color:color-mix(in srgb,var(--mj-accent) 55%,var(--mj-border));background:color-mix(in srgb,var(--mj-accent) 10%,transparent);color:var(--mj-accent)}',

  // layout
  '.mj-layout{display:grid;grid-template-columns:minmax(0,1fr);gap:16px;align-items:start;margin-top:16px}',
  '.mj-col{display:flex;flex-direction:column;gap:16px;min-width:0}',
  '@media (min-width:960px){.mj-layout{grid-template-columns:minmax(0,1fr) 320px}}',

  // seats
  '.mj-seats{display:grid;grid-template-columns:minmax(0,1fr);gap:12px}',
  '@media (min-width:640px){.mj-seats{grid-template-columns:repeat(3,minmax(0,1fr))}}',
  '@media (min-width:640px){.mj-seats.four{grid-template-columns:repeat(2,minmax(0,1fr))}}',
  '@media (min-width:1040px){.mj-seats.four{grid-template-columns:repeat(4,minmax(0,1fr))}}',
  '.mj-seat{position:relative;display:flex;flex-direction:column;gap:8px;min-width:0;padding:12px;background:var(--mj-surface);border:1px solid var(--mj-border);border-radius:12px}',
  '.mj-seat.turn{border-color:color-mix(in srgb,var(--mj-accent) 55%,var(--mj-border))}',
  '.mj-seat.turn::before{content:"";position:absolute;left:0;top:12px;bottom:12px;width:2px;border-radius:2px;background:var(--mj-accent)}',
  '.mj-seat.out{background:color-mix(in srgb,var(--mj-surface) 72%,var(--mj-bg));border-style:dashed}',
  '.mj-seat-head{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap}',
  '.mj-seat-name{display:inline-flex;align-items:baseline;gap:8px;font-size:13px;font-weight:500;min-width:0}',
  '.mj-seat-rel{font-size:12px;font-weight:400;color:var(--mj-muted)}',
  '.mj-seat-meta{display:flex;align-items:center;gap:8px;flex-wrap:wrap;font-size:12px;color:var(--mj-muted)}',
  '.mj-seat-meta b{font-weight:500;color:var(--mj-text)}',
  '.mj-seat-empty{font-size:12px;color:var(--mj-muted)}',
  '.mj-seat-block{display:flex;flex-direction:column;gap:4px;padding-top:8px;border-top:1px solid var(--mj-border)}',

  // melds and rivers
  '.mj-melds,.mj-river{display:flex;flex-wrap:wrap;gap:8px;align-items:flex-end}',
  '.mj-river{gap:4px}',
  '.mj-meld{display:inline-flex;flex:0 0 auto}',
  '.mj-meld .mj-mini{border-radius:0}',
  '.mj-meld .mj-mini:first-child{border-radius:4px 0 0 4px}',
  '.mj-meld .mj-mini:last-child{border-radius:0 4px 4px 0}',
  '.mj-meld .mj-mini+.mj-mini{border-left-color:color-mix(in srgb,var(--mj-tile) 74%,var(--mj-bg))}',
  '.mj-mini{display:inline-flex;flex:0 0 auto;flex-direction:column;align-items:center;justify-content:center;width:24px;height:32px;border:1px solid color-mix(in srgb,var(--mj-tile) 58%,var(--mj-bg));border-radius:4px;background:var(--mj-tile);box-shadow:inset 0 -2px 0 color-mix(in srgb,var(--mj-tile) 70%,var(--mj-bg));line-height:1.1}',
  '.mj-mini .r{font-size:12px;font-weight:600;line-height:1.1}',
  '.mj-mini .s{font-size:12px;line-height:1.1}',
  '.mj-suit-0{color:color-mix(in srgb,var(--mj-red) 82%,var(--mj-bg))}',
  '.mj-suit-1{color:color-mix(in srgb,var(--mj-accent) 42%,var(--mj-bg))}',
  '.mj-suit-2{color:color-mix(in srgb,var(--mj-muted) 52%,var(--mj-bg))}',

  // human hand
  '.mj-human{display:flex;flex-direction:column;gap:12px}',
  '.mj-hand{display:flex;flex-wrap:wrap;align-items:flex-end;gap:4px;padding-top:8px}',
  '.mj-tile{position:relative;display:inline-flex;flex:0 0 auto;flex-direction:column;align-items:center;justify-content:center;width:36px;height:48px;padding:0;border:1px solid color-mix(in srgb,var(--mj-tile) 58%,var(--mj-bg));border-radius:6px;background:var(--mj-tile);box-shadow:inset 0 -2px 0 color-mix(in srgb,var(--mj-tile) 70%,var(--mj-bg));cursor:pointer;transition:transform .12s ease,border-color .12s ease}',
  '.mj-tile .r{font-size:14px;font-weight:600;line-height:1;font-family:ui-monospace,"SFMono-Regular",Menlo,Consolas,monospace}',
  '.mj-tile .s{font-size:12px;line-height:1.2}',
  '.mj-tile:hover:not(:disabled){transform:translateY(-2px);border-color:color-mix(in srgb,var(--mj-accent) 60%,var(--mj-tile))}',
  '.mj-tile:disabled{opacity:.82;cursor:default}',
  '.mj-tile.drawn{box-shadow:inset 0 -2px 0 color-mix(in srgb,var(--mj-tile) 70%,var(--mj-bg)),0 0 0 2px color-mix(in srgb,var(--mj-accent) 60%,transparent)}',
  '.mj-tile.static{cursor:default}',
  '.mj-hand-note{font-size:12px;color:var(--mj-muted)}',

  // tenpai waits
  '.mj-waits{display:flex;flex-wrap:wrap;align-items:center;gap:8px;font-size:12px;color:var(--mj-muted)}',
  '.mj-wait{display:inline-flex;align-items:center;gap:4px;padding:4px 8px;border:1px solid color-mix(in srgb,var(--mj-accent) 45%,var(--mj-border));border-radius:999px;font-size:12px;color:var(--mj-text)}',
  '.mj-wait .mj-num{font-size:12px;color:var(--mj-accent)}',
  '.mj-wait.none{border-style:dashed;border-color:var(--mj-border);color:var(--mj-muted)}',

  // action bar
  '.mj-actions{display:flex;flex-wrap:wrap;align-items:center;gap:8px;padding-top:12px;border-top:1px solid var(--mj-border)}',
  '.mj-action{min-height:40px;padding:0 16px;border:1px solid color-mix(in srgb,var(--mj-accent) 40%,var(--mj-border));border-radius:8px;background:color-mix(in srgb,var(--mj-accent) 10%,transparent);color:var(--mj-text);font-size:14px;font-weight:500;cursor:pointer;transition:background-color .12s ease,border-color .12s ease}',
  '.mj-action:hover:not(:disabled){background:color-mix(in srgb,var(--mj-accent) 20%,transparent)}',
  '.mj-action:disabled{opacity:.5;cursor:not-allowed}',
  '.mj-action.primary{background:var(--mj-accent);border-color:var(--mj-accent);color:var(--mj-bg)}',
  '.mj-action.primary:hover:not(:disabled){background:color-mix(in srgb,var(--mj-accent) 86%,var(--mj-text))}',
  '.mj-action.quiet{background:transparent;border-color:var(--mj-border);color:var(--mj-muted);font-weight:400}',
  '.mj-action.quiet:hover:not(:disabled){background:transparent;color:var(--mj-text)}',
  '.mj-action-hint{flex:1 1 100%;font-size:12px;color:var(--mj-muted)}',

  // event feed
  '.mj-events{display:flex;flex-direction:column;gap:8px;max-height:260px;overflow-y:auto;padding-right:4px}',
  '.mj-event{display:grid;grid-template-columns:32px minmax(0,1fr);gap:8px;align-items:baseline}',
  '.mj-event-i{font-family:ui-monospace,"SFMono-Regular",Menlo,Consolas,monospace;font-size:12px;color:var(--mj-muted);text-align:right}',
  '.mj-event-text{font-size:12px;min-width:0;overflow-wrap:anywhere}',
  '.mj-event-text.human{color:var(--mj-accent)}',
  '.mj-events::-webkit-scrollbar,.mj-records::-webkit-scrollbar{width:4px}',
  '.mj-events::-webkit-scrollbar-thumb,.mj-records::-webkit-scrollbar-thumb{border-radius:999px;background:var(--mj-border)}',

  // scores
  '.mj-scores{display:flex;flex-direction:column}',
  '.mj-score{display:grid;grid-template-columns:minmax(0,1fr) 56px 40px 40px;gap:8px;align-items:baseline;padding:8px 0;border-top:1px solid var(--mj-border);font-size:12px}',
  '.mj-score:first-child{border-top:0}',
  '.mj-score.head{color:var(--mj-muted);font-size:12px;letter-spacing:.02em}',
  '.mj-score.self .mj-score-seat{color:var(--mj-accent)}',
  '.mj-score-seat{display:flex;align-items:baseline;gap:8px;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
  '.mj-score-seat span{font-size:12px;color:var(--mj-muted)}',
  '.mj-score-num{text-align:right;font-family:ui-monospace,"SFMono-Regular",Menlo,Consolas,monospace;font-variant-numeric:tabular-nums}',
  '.mj-score-num.neg{color:color-mix(in srgb,var(--mj-red) 62%,var(--mj-text))}',
  '.mj-score-num.pos{color:var(--mj-accent)}',

  // result
  '.mj-result{border-color:color-mix(in srgb,var(--mj-accent) 45%,var(--mj-border));background:color-mix(in srgb,var(--mj-accent) 6%,var(--mj-surface))}',
  '.mj-result-title{font-size:16px;font-weight:500}',
  '.mj-result-sub{font-size:12px;color:var(--mj-muted);margin-top:4px}',
  '.mj-settle{display:flex;flex-direction:column;gap:4px;margin-top:12px;font-size:12px}',
  '.mj-settle-row{display:flex;align-items:baseline;justify-content:space-between;gap:8px;padding-top:4px;border-top:1px solid color-mix(in srgb,var(--mj-border) 70%,transparent)}',
  '.mj-settle-row .mj-num{color:var(--mj-accent)}',

  // replay
  '.mj-replay{display:flex;flex-direction:column;gap:12px}',
  '.mj-replay-meta{display:flex;align-items:center;gap:8px;flex-wrap:wrap;font-size:12px;color:var(--mj-muted)}',
  '.mj-range{flex:1 1 160px;min-width:120px;height:24px;background:transparent;accent-color:var(--mj-accent);cursor:pointer}',
  '.mj-verify{padding:4px 8px;border:1px solid color-mix(in srgb,var(--mj-accent) 45%,var(--mj-border));border-radius:999px;font-size:12px;color:var(--mj-accent)}',
  '.mj-verify.bad{border-color:color-mix(in srgb,var(--mj-red) 55%,var(--mj-border));color:color-mix(in srgb,var(--mj-red) 72%,var(--mj-text))}',

  // records
  '.mj-records{display:flex;flex-direction:column;gap:8px;max-height:200px;overflow-y:auto}',
  '.mj-record{display:flex;flex-direction:column;gap:4px;min-width:0;padding:8px 12px;border:1px solid var(--mj-border);border-radius:8px;background:transparent;color:var(--mj-text);text-align:left;cursor:pointer}',
  '.mj-record:hover{border-color:color-mix(in srgb,var(--mj-accent) 50%,var(--mj-border))}',
  '.mj-record-name{font-family:ui-monospace,"SFMono-Regular",Menlo,Consolas,monospace;font-size:12px;color:var(--mj-muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
  '.mj-record-meta{display:flex;align-items:baseline;justify-content:space-between;gap:8px;font-size:12px}',
  '.mj-record-meta .mj-num{color:var(--mj-muted)}',

  // empty state
  '.mj-empty{display:flex;flex-direction:column;align-items:flex-start;gap:12px;padding:24px;border:1px dashed var(--mj-border);border-radius:12px;font-size:13px;color:var(--mj-muted)}',

  // narrow
  '@media (max-width:520px){',
  '  .mj-root{padding:12px}',
  '  .mj-title{font-size:16px}',
  '  .mj-head{padding-bottom:12px}',
  '  .mj-card{padding:12px}',
  '  .mj-status{margin-top:12px}',
  '  .mj-seat{padding:12px}',
  '  .mj-tile{width:32px;height:44px}',
  '  .mj-tile .r{font-size:14px}',
  '  .mj-tile .s{font-size:12px}',
  '}',
  '@media (prefers-reduced-motion:reduce){',
  '  .mj-root *{transition:none !important}',
  '}',
  '',
].join('\n')
