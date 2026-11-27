// Client-bundle wrapper, same contract as the warden skeleton: the Web GUI
// loads plugin bundles through window.__ModuleLoader__, so the CommonJS output
// has to be wrapped in a factory that receives the harness require().
export function wrapClient(source, name) {
  return [
    `/* ${name} client bundle — generated from src/client.cjs by scripts/build.mjs */`,
    'window.__ModuleLoader__.load({',
    `  id: ${JSON.stringify(name)},`,
    '  factory: (require) => {',
    '    var module = { exports: {} };',
    '    var exports = module.exports;',
    source.replace(/\s+$/, ''),
    '    return module.exports;',
    '  },',
    '});',
    '',
  ].join('\n')
}
