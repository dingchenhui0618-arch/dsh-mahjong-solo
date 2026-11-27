// Tile encoding: integers 0..26, three suits (万/条/筒) of nine ranks, four
// copies each — 108 tiles, no honours, no flowers. That is the Sichuan 血战到底
// deck this game plays.

export const TILE_TYPES = 27
export const SUIT_NAMES = ['万', '条', '筒']
export const SUIT_SLUGS = ['wan', 'tiao', 'tong']

export function suitOf(tile) {
  return Math.floor(tile / 9)
}

export function rankOf(tile) {
  return (tile % 9) + 1
}

export function tileName(tile) {
  if (!Number.isInteger(tile) || tile < 0 || tile >= TILE_TYPES) return '?'
  return String(rankOf(tile)) + SUIT_NAMES[suitOf(tile)]
}

export function tileCount() {
  return TILE_TYPES * 4
}

export function toCounts(tiles) {
  const counts = new Array(TILE_TYPES).fill(0)
  for (const tile of tiles) {
    if (Number.isInteger(tile) && tile >= 0 && tile < TILE_TYPES) counts[tile] += 1
  }
  return counts
}

export function countsToTiles(counts) {
  const tiles = []
  for (let tile = 0; tile < TILE_TYPES; tile += 1) {
    for (let n = 0; n < counts[tile]; n += 1) tiles.push(tile)
  }
  return tiles
}

export function fullWall() {
  const wall = []
  for (let tile = 0; tile < TILE_TYPES; tile += 1) {
    for (let n = 0; n < 4; n += 1) wall.push(tile)
  }
  return wall
}

export function remainingCounts(known) {
  const out = new Array(TILE_TYPES).fill(4)
  for (let tile = 0; tile < TILE_TYPES; tile += 1) {
    const used = known[tile] || 0
    out[tile] = used >= 4 ? 0 : 4 - used
  }
  return out
}

export function sumCounts(counts) {
  let total = 0
  for (let i = 0; i < counts.length; i += 1) total += counts[i]
  return total
}

export function sameSuit(tiles) {
  if (tiles.length === 0) return true
  const suit = suitOf(tiles[0])
  for (const tile of tiles) if (suitOf(tile) !== suit) return false
  return true
}
