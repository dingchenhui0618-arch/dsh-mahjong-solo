#!/usr/bin/env node
// The three checks that must pass before anything is pushed (see AGENTS.md):
//
//   1. secret scan        — API keys, tokens, private keys, .env files
//   2. .gitignore audit   — the credential / dependency / artefact rules exist
//   3. stray-file sweep   — temp files, debug scripts, local config, big blobs
//
// Exit code 1 on any hit. Nothing here rewrites files; it only reports.

import { readFileSync, readdirSync, statSync } from 'node:fs'
import { dirname, join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const SKIP_DIRS = new Set(['.git', 'node_modules', '.npm-cache', 'coverage', '_preview'])
const BINARY_EXT = /\.(png|jpe?g|gif|ico|webp|zip|gz|tgz|mp4|mp3|woff2?|ttf|otf|pdf|exe|dll|node)$/i
const MAX_SCAN_BYTES = 1024 * 1024

const SECRET_PATTERNS = [
  ['openai-style key', /\bsk-[A-Za-z0-9_-]{20,}/],
  ['github token', /\b(ghp|gho|ghu|ghs)_[A-Za-z0-9]{20,}/],
  ['github fine-grained token', /\bgithub_pat_[A-Za-z0-9_]{20,}/],
  ['aws access key id', /\bAKIA[0-9A-Z]{16}\b/],
  ['google api key', /\bAIza[0-9A-Za-z_-]{30,}/],
  ['slack token', /\bxox[abprs]-[A-Za-z0-9-]{10,}/],
  ['private key block', /-----BEGIN [A-Z ]*PRIVATE KEY-----/],
  ['jwt', /\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}/],
  ['assigned credential', /(password|passwd|secret|api[_-]?key|access[_-]?token|auth[_-]?token)\s*[:=]\s*['"][^'"\s]{8,}['"]/i],
]

const FORBIDDEN_FILE = /(^|\/)(\.env(\..*)?|\.npmrc|id_rsa|id_ed25519|credentials(\..*)?|secrets(\..*)?)$|\.(pem|key|p12|pfx|keystore)$/i
const STRAY_FILE = /(^|\/)(_?tmp|_debug|_scratch|scratch|debug)(\/|$)|(^|\/)[^/]*\.(tmp|bak|orig|rej|log)$|~$/i
const LOCAL_MACHINE = /C:\\Users\\[A-Za-z0-9._-]+/g

function walk(dir, out = []) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      if (SKIP_DIRS.has(entry.name)) continue
      walk(join(dir, entry.name), out)
    } else if (entry.isFile()) {
      out.push(join(dir, entry.name))
    }
  }
  return out
}

function rel(file) {
  return relative(root, file).split('\\').join('/')
}

const files = walk(root)
const hits = []

// ---- 1. secret scan ---------------------------------------------------------
let scanned = 0
for (const file of files) {
  const name = rel(file)
  if (FORBIDDEN_FILE.test('/' + name)) {
    hits.push({ check: 'secrets', file: name, detail: 'forbidden credential file name' })
    continue
  }
  if (BINARY_EXT.test(name)) continue
  let info
  try {
    info = statSync(file)
  } catch (error) {
    continue
  }
  if (info.size > MAX_SCAN_BYTES) continue
  scanned += 1
  let text
  try {
    text = readFileSync(file, 'utf8')
  } catch (error) {
    continue
  }
  const lines = text.split(/\r?\n/)
  for (let i = 0; i < lines.length; i += 1) {
    for (const [label, pattern] of SECRET_PATTERNS) {
      if (pattern.test(lines[i])) {
        hits.push({ check: 'secrets', file: name, line: i + 1, detail: label })
      }
    }
    const local = lines[i].match(LOCAL_MACHINE)
    if (local) {
      hits.push({ check: 'secrets', file: name, line: i + 1, detail: 'local machine path: ' + local[0] })
    }
  }
}

// ---- 2. .gitignore audit ----------------------------------------------------
const REQUIRED_IGNORES = ['node_modules/', '.env', '*.pem', '*.key', '*.log', 'credentials*']
let ignoreText = ''
try {
  ignoreText = readFileSync(join(root, '.gitignore'), 'utf8')
} catch (error) {
  hits.push({ check: 'gitignore', file: '.gitignore', detail: 'missing .gitignore' })
}
for (const rule of REQUIRED_IGNORES) {
  if (!ignoreText.split(/\r?\n/).some((line) => line.trim() === rule)) {
    hits.push({ check: 'gitignore', file: '.gitignore', detail: 'missing rule: ' + rule })
  }
}

// ---- 3. stray-file sweep ----------------------------------------------------
const tracked = files.map(rel).filter((name) => !FORBIDDEN_FILE.test('/' + name))
for (const name of tracked) {
  if (STRAY_FILE.test('/' + name)) {
    hits.push({ check: 'stray', file: name, detail: 'temporary / debug / local artefact' })
  }
  let info
  try {
    info = statSync(join(root, name))
  } catch (error) {
    continue
  }
  if (info.size > 3 * 1024 * 1024) {
    hits.push({ check: 'stray', file: name, detail: (info.size / 1024 / 1024).toFixed(1) + ' MB repository bloat' })
  }
}

// ---- report -----------------------------------------------------------------
const label = { secrets: '[1/3] 密钥扫描', gitignore: '[2/3] .gitignore 核对', stray: '[3/3] 无关文件清理' }
console.log('== 推送前三步检查 ==')
for (const key of ['secrets', 'gitignore', 'stray']) {
  const own = hits.filter((hit) => hit.check === key)
  const detail = key === 'secrets' ? '（扫描 ' + scanned + ' 个文件）' : ''
  console.log((own.length === 0 ? 'PASS ' : 'HIT  ') + label[key] + ' ' + detail)
  for (const hit of own) {
    console.log('      ' + hit.file + (hit.line ? ':' + hit.line : '') + ' — ' + hit.detail)
  }
}
console.log(hits.length === 0 ? '结果：PASS，可以推送。' : '结果：命中 ' + hits.length + ' 项，禁止推送。')
process.exitCode = hits.length === 0 ? 0 : 1
