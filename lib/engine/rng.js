// Seeded randomness. Every random decision in this plugin goes through here so
// that one seed reproduces one whole game — wall order and AI choices alike.

export function mulberry32(seed) {
  let state = seed >>> 0
  return function next() {
    state = (state + 0x6d2b79f5) >>> 0
    let t = state
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function shuffle(items, rand) {
  const out = items.slice()
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1))
    const tmp = out[i]
    out[i] = out[j]
    out[j] = tmp
  }
  return out
}

export function seedFromString(text) {
  const input = String(text === undefined || text === null ? '' : text)
  let hash = 0x811c9dc5
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i)
    hash = Math.imul(hash, 0x01000193) >>> 0
  }
  return hash >>> 0
}

// AI draws come from a serialisable stream stored on the game object, so a game
// can be checkpointed and hashed without losing where the AI was in the stream.
export function aiNext(game) {
  const state = (game.ai.state + 0x6d2b79f5) >>> 0
  game.ai.state = state
  game.ai.steps += 1
  let t = state
  t = Math.imul(t ^ (t >>> 15), t | 1)
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}

export function aiRand(game) {
  return function next() {
    return aiNext(game)
  }
}
