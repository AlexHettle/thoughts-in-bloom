export type Point = { x: number; y: number }

type Frame = Point & { id: string; w: number; h: number }
export type BoardText = Frame & { type: 'text'; text: string; color: string; size: number }
export type BoardStroke = Frame & { type: 'pen'; points: Point[]; color: string; size: number }
export type BoardImage = Frame & { type: 'image'; src: string }
export type BoardItem = BoardText | BoardStroke | BoardImage

const finite = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n)
const positive = (n: unknown) => finite(n) && n > 0
const point = (p: unknown): p is Point =>
  !!p && typeof p === 'object' && 'x' in p && 'y' in p && finite(p.x) && finite(p.y)

/** Only raster data URLs produced by the whiteboard may be restored from a backup. */
export function isBoardItem(value: unknown): value is BoardItem {
  if (!point(value)) return false
  const item = value as Partial<BoardItem>
  if (typeof item.id !== 'string' || !item.id || !positive(item.w) || !positive(item.h)) return false
  if (item.type === 'image') {
    return typeof item.src === 'string' && /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(item.src)
  }
  if (item.type !== 'text' && item.type !== 'pen') return false
  if (typeof item.color !== 'string' || !/^#[0-9a-f]{6}$/i.test(item.color) || !positive(item.size)) return false
  if (item.type === 'text') return typeof item.text === 'string'
  return item.type === 'pen' && Array.isArray(item.points) && item.points.length > 0 && item.points.every(point)
}

export function getBoardText(items: BoardItem[]) {
  return items.filter(item => item.type === 'text').map(item => item.text).join('\n')
}

/** Score the content on the paper, independent of how often it was moved or edited. */
export function getGrowth(items: BoardItem[]): number {
  let score = 0
  for (const item of items) {
    if (item.type === 'text') {
      score += item.text.trim().replace(/\s+/g, ' ').length
    } else if (item.type === 'image') {
      score += 58
    } else {
      // One long stroke should still feel like a single addition. Ignore tap jitter.
      let length = 0
      for (let i = 1; i < item.points.length && length < 360; i++) {
        const a = item.points[i - 1], b = item.points[i]
        length += Math.hypot(a.x - b.x, a.y - b.y)
      }
      if (length >= 3) score += Math.min(24, 3 + length / 17)
    }
    if (score >= 280) return 4
  }
  return score >= 140 ? 3 : score >= 60 ? 2 : score > 0 ? 1 : 0
}
