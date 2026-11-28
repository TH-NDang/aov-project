import type { ItemContent, WarehouseEntry } from "./warehouse-content"

export interface Point {
  x: number
  y: number
}
export interface CardRect {
  left: number
  right: number
  top: number
  bottom: number
}
export interface ItemEdge {
  from: string
  to: string
  quantity: number
}
export function itemEdges(items: WarehouseEntry<ItemContent>[]): ItemEdge[] {
  return items.flatMap((item) =>
    item.content.recipeStatus === "VERIFIED"
      ? item.content.components.map((part) => ({ from: part.itemId, to: item.id, quantity: part.quantity }))
      : [],
  )
}
export function relatedItemEdges(edges: ItemEdge[], selected: string): ItemEdge[] {
  const included = new Set<ItemEdge>()
  for (const direction of ["from", "to"] as const) {
    const seen = new Set<string>(),
      queue = [selected]
    while (queue.length) {
      const id = queue.pop()!
      if (seen.has(id)) continue
      seen.add(id)
      for (const edge of edges)
        if (edge[direction] === id) {
          included.add(edge)
          queue.push(edge[direction === "from" ? "to" : "from"])
        }
    }
  }
  return [...included]
}

export function selectedItemEdges(edges: ItemEdge[], selected: string | null) {
  return selected ? relatedItemEdges(edges, selected).map((edge) => ({ ...edge, direct: edge.to === selected })) : []
}
/** Adding an ingredient must not introduce a cycle into the direct recipe graph. */
export function recipeConnectionError(items: WarehouseEntry<ItemContent>[], from: string, to: string): string | null {
  if (from === to) return "Không thể nối trang bị với chính nó."
  const byId = new Map(items.map((item) => [item.id, item]))
  if (!byId.has(from) || !byId.has(to)) return "Trang bị không còn trong bộ quy tắc này."
  const seen = new Set<string>(),
    queue = [from]
  while (queue.length) {
    const id = queue.pop()!
    if (id === to) return "Đường nối này tạo vòng lặp trong công thức."
    if (seen.has(id)) continue
    seen.add(id)
    queue.push(...(byId.get(id)?.content.components.map((part) => part.itemId) ?? []))
  }
  return null
}
export function crossesCard(a: Point, b: Point, card: CardRect): boolean {
  return a.x === b.x
    ? a.x > card.left && a.x < card.right && Math.max(a.y, b.y) > card.top && Math.min(a.y, b.y) < card.bottom
    : a.y > card.top && a.y < card.bottom && Math.max(a.x, b.x) > card.left && Math.min(a.x, b.x) < card.right
}
/** What a turn costs, in pixels of wire: a route takes a short detour rather than a jog. */
const BEND_COST = 24
/**
 * How close a wire may run along a card before it starts to cost more, so it keeps to the middle of a gap. The cost
 * grows with the length of the run, so it does not depend on how the search divides a run into steps.
 */
const CLEARANCE = 12
/** A tie-break too small to outweigh a pixel of wire: per pixel of vertical run, per pixel away from the source lane. */
const LEAN = 1e-5

/** The distance from a horizontal run at `y` to the nearest card edge it passes over or under. */
function clearance(y: number, from: number, to: number, cards: CardRect[]) {
  let nearest = Infinity
  for (const card of cards)
    if (Math.max(from, to) > card.left && Math.min(from, to) < card.right)
      nearest = Math.min(nearest, y <= card.top ? card.top - y : y >= card.bottom ? y - card.bottom : 0)
  return nearest
}

/**
 * Route orthogonal wires through free lanes, never through another item card. Runs between two rows keep to the
 * middle of the gap, and turns cost extra, so a wire bends as little as it can. `lane` sets how far from the source the
 * wire turns and `targetLane` how far from the target, so wires that share an end can share that stretch of wire.
 */
export function routeItemWire(
  source: CardRect,
  target: CardRect,
  cards: CardRect[],
  lane = 0,
  portGap = 0,
  targetLane = lane,
): Point[] | null {
  return routeItemWires(source, [{ card: target, lane: targetLane }], cards, lane, portGap)[0]
}

/** How far from a card a wire in the given lane turns. */
function laneGap(lane: number) {
  return 8 + (lane % 4) * 4
}

/**
 * Routes the wires from one card to several as one tree: they leave by the same lane and keep one path until they
 * part, so a bundle reads as one line that branches rather than as parallel lines a few pixels apart. Returns one route
 * per target, in order, or null where no free way exists.
 */
export function routeItemWires(
  source: CardRect,
  targets: { card: CardRect; lane?: number }[],
  cards: CardRect[],
  lane = 0,
  portGap = 0,
): (Point[] | null)[] {
  const start = { x: source.right + portGap, y: (source.top + source.bottom) / 2 }
  const a = { x: start.x + laneGap(lane), y: start.y }
  const ends = targets.map(({ card, lane: targetLane = lane }) => {
    const end = { x: card.left - portGap, y: (card.top + card.bottom) / 2 }
    return { end, b: { x: end.x - laneGap(targetLane), y: end.y } }
  })
  const obstacles = cards.map((r) => ({ left: r.left - 4, right: r.right + 4, top: r.top - 4, bottom: r.bottom + 4 }))
  const xs = [
    ...new Set([a.x, ...ends.map(({ b }) => b.x), ...obstacles.flatMap((r) => [r.left - 4, r.right + 4])]),
  ].sort((x, y) => x - y)
  // Besides the lines just off each card, the middle of every gap between a card and the one under it.
  const middles = cards.flatMap((upper) =>
    cards
      .filter((lower) => lower.top > upper.bottom && lower.left < upper.right && lower.right > upper.left)
      .map((lower) => (upper.bottom + lower.top) / 2),
  )
  const ys = [
    ...new Set([a.y, ...ends.map(({ b }) => b.y), ...middles, ...obstacles.flatMap((r) => [r.top - 4, r.bottom + 4])]),
  ].sort((x, y) => x - y)
  const key = (x: number, y: number) => y * xs.length + x
  const point = (k: number): Point => ({ x: xs[k % xs.length], y: ys[Math.floor(k / xs.length)] })
  const first = key(xs.indexOf(a.x), ys.indexOf(a.y))
  const lasts = ends.map(({ b }) => key(xs.indexOf(b.x), ys.indexOf(b.y)))
  // The search runs over states, a point and the way the wire runs through it, so the cost of a turn is exact: a node
  // reached cheaply but in the wrong direction does not hide a better way that arrives in the right one.
  const state = (k: number, vertical: boolean) => k * 2 + (vertical ? 1 : 0)
  const distance = new Map([[state(first, false), 0]]),
    previous = new Map<number, number>(),
    queue = new CostQueue(),
    closed = new Set<number>()
  queue.push(state(first, false), 0)
  // One search from the source to every target: each state keeps one way back, so routes that pass it share it.
  while (queue.size) {
    const s = queue.pop()
    if (closed.has(s)) continue
    closed.add(s)
    const k = s >> 1,
      incoming = s & 1 ? "v" : "h"
    const ix = k % xs.length,
      iy = Math.floor(k / xs.length),
      p = point(k)
    for (const [x, y] of [
      [ix - 1, iy],
      [ix + 1, iy],
      [ix, iy - 1],
      [ix, iy + 1],
    ]) {
      if (x < 0 || y < 0 || x >= xs.length || y >= ys.length) continue
      const n = key(x, y),
        q = point(n)
      const step = p.x === q.x ? "v" : "h"
      const next = state(n, step === "v")
      if (closed.has(next) || obstacles.some((r) => crossesCard(p, q, r))) continue
      const run = Math.abs(p.x - q.x)
      const tight = step === "h" ? (Math.max(0, CLEARANCE - clearance(p.y, p.x, q.x, cards)) * run) / 16 : 0
      // Of two equal ways, the one that runs down nearer the source wins, so the wires keep one trunk and branch late.
      const lean = step === "v" ? Math.abs(p.y - q.y) * Math.abs(p.x - a.x) * LEAN : 0
      const d =
        distance.get(s)! +
        Math.abs(p.x - q.x) +
        Math.abs(p.y - q.y) +
        (step === incoming ? 0 : BEND_COST) +
        tight +
        lean
      if (d < (distance.get(next) ?? Infinity)) {
        distance.set(next, d)
        previous.set(next, s)
        queue.push(next, d)
      }
    }
  }
  return ends.map(({ end }, index) => {
    // The wire enters the target sideways, so arriving on a vertical run costs one more turn.
    const across = distance.get(state(lasts[index], false)) ?? Infinity,
      down = (distance.get(state(lasts[index], true)) ?? Infinity) + BEND_COST
    if (across === Infinity && down === Infinity) return null
    const path: Point[] = []
    for (let s: number | undefined = state(lasts[index], down < across); s !== undefined; s = previous.get(s))
      path.push(point(s >> 1))
    path.reverse()
    const clean: Point[] = []
    for (const p of [start, ...path, end]) {
      while (clean.length > 1) {
        const u = clean.at(-2)!,
          v = clean.at(-1)!
        if ((u.x === v.x && v.x === p.x) || (u.y === v.y && v.y === p.y)) clean.pop()
        else break
      }
      clean.push(p)
    }
    return clean
  })
}

/**
 * A wire whose ends differ in height by a few pixels at most, and which only runs forward, is drawn as one straight line
 * at the target's height instead of with a small jog in the middle. The tolerance stays under the port's radius and the
 * 4px clearance of the route, so the line still leaves its port and never enters a card.
 */
export function straightenWire(points: Point[], tolerance = 3): Point[] {
  const first = points[0],
    last = points.at(-1)
  if (!first || !last || points.length < 3) return points
  const level = points.every((p) => Math.abs(p.y - last.y) <= tolerance)
  const forward = points.every((p, i) => i === 0 || p.x >= points[i - 1].x)
  return level && forward ? [{ x: first.x, y: last.y }, last] : points
}

/** A binary heap of search states (a point and the way the wire runs through it) by cost, cheapest first. */
class CostQueue {
  private keys: number[] = []
  private costs: number[] = []

  get size() {
    return this.keys.length
  }

  push(key: number, cost: number) {
    this.keys.push(key)
    this.costs.push(cost)
    let i = this.keys.length - 1
    while (i > 0) {
      const parent = (i - 1) >> 1
      if (this.costs[parent] <= this.costs[i]) break
      this.swap(i, parent)
      i = parent
    }
  }

  pop(): number {
    const top = this.keys[0]
    const lastKey = this.keys.pop()!,
      lastCost = this.costs.pop()!
    if (this.keys.length) {
      this.keys[0] = lastKey
      this.costs[0] = lastCost
      let i = 0
      for (;;) {
        const left = 2 * i + 1,
          right = left + 1
        let smallest = i
        if (left < this.keys.length && this.costs[left] < this.costs[smallest]) smallest = left
        if (right < this.keys.length && this.costs[right] < this.costs[smallest]) smallest = right
        if (smallest === i) break
        this.swap(i, smallest)
        i = smallest
      }
    }
    return top
  }

  private swap(i: number, j: number) {
    ;[this.keys[i], this.keys[j]] = [this.keys[j], this.keys[i]]
    ;[this.costs[i], this.costs[j]] = [this.costs[j], this.costs[i]]
  }
}
