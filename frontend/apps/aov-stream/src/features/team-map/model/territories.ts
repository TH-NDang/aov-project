import { cellAt, type LandGrid } from "./land-grid.ts"
import { wobbleStep, type Wobble } from "./wobble.ts"

/**
 * A team's place in its country. The border between two teams lies where the squares of the distances to their sites,
 * each less the weight of the site, are the same: a team with more weight reaches farther.
 */
export type Site = { id: string; x: number; y: number; weight: number }

/** What a territory is asked to be: its share of the country, and the point it should lie around, where it has one. */
export type TerritoryWish = { id: string; share: number; seat?: [number, number] }

/** How many points of a country speak for its land while the borders are moved. */
const SAMPLES = 3200
/** The turns in which the sites move to the middle of their land, fewer when the teams stand in their places already. */
const MOVING = 60
const MOVING_AGAIN = 30
/** The most turns there are, and how many points a territory may be off when the borders are done, a small one fewer. */
const MOST_TURNS = 400
const CLOSE = 4
/** How near two sites may come, as a part of the distance at which two round lands of their size would touch. */
const APART = 0.7

type Points = { xs: Float64Array; ys: Float64Array; each: number }

/** Points spread evenly over the land, and how much land each stands for. */
function samplePoints(grid: LandGrid): Points {
  const step = Math.max(1, Math.floor(grid.count / SAMPLES))
  const size = Math.ceil(grid.count / step)
  const [xs, ys] = [new Float64Array(size), new Float64Array(size)]
  let [seen, kept] = [0, 0]
  grid.land.forEach((land, index) => {
    if (!land) return
    if (seen % step === 0) {
      ;[xs[kept], ys[kept]] = cellAt(grid, index)
      kept += 1
    }
    seen += 1
  })
  return { xs, ys, each: (grid.count * grid.cell * grid.cell) / size }
}

/** How far a place is from a site, for the borders: the square of the distance, less the weight of the site. */
const reachTo = (site: Site, x: number, y: number) => (x - site.x) ** 2 + (y - site.y) ** 2 - site.weight

/** The site a place belongs to, by its number; -1 without sites. */
export function ownerAt(sites: readonly Site[], x: number, y: number) {
  let [owner, least] = [-1, Infinity]
  for (let at = 0; at < sites.length; at += 1) {
    const away = reachTo(sites[at]!, x, y)
    if (away < least) {
      owner = at
      least = away
    }
  }
  return owner
}

/**
 * Where the borders start: a team that had a place before keeps it, one with a seat stands there, and each of the
 * others, the strongest first, takes the point of land farthest from the teams placed before it. It starts with just
 * enough weight to own land there, so nobody is swallowed by a neighbour from the start.
 */
function firstSites(wishes: readonly TerritoryWish[], points: Points, before: ReadonlyMap<string, Site>): Site[] {
  const share = (points.each * points.xs.length) / wishes.length / Math.PI
  const placed = new Map<string, Site>()
  for (const { id, seat } of wishes) {
    const known = before.get(id)
    if (known) placed.set(id, { ...known })
    else if (seat) placed.set(id, { id, x: seat[0], y: seat[1], weight: share })
  }
  for (const { id } of wishes) {
    if (placed.has(id)) continue
    let [best, room] = [Math.floor(points.xs.length / 2), -Infinity]
    for (let at = 0; at < points.xs.length && placed.size; at += 1) {
      const [x, y] = [points.xs[at]!, points.ys[at]!]
      let least = Infinity
      for (const site of placed.values()) least = Math.min(least, reachTo(site, x, y))
      if (least > room) {
        best = at
        room = least
      }
    }
    const weight = before.size && placed.size ? share * 0.1 - room : share
    placed.set(id, { id, x: points.xs[best]!, y: points.ys[best]!, weight })
  }
  return wishes.map(({ id }) => placed.get(id)!)
}

/** How many points each territory is to hold: whole numbers in the ratio of the shares, at least one each. */
function pointGoals(wishes: readonly TerritoryWish[], count: number) {
  const total = wishes.reduce((sum, { share }) => sum + share, 0)
  const exact = wishes.map(({ share }) => (share / total) * count)
  const goals = exact.map((goal) => Math.max(1, Math.floor(goal)))
  const byRest = exact.map((goal, at) => [goal - goals[at]!, at] as const).sort(([a], [b]) => b - a)
  const left = count - goals.reduce((sum, goal) => sum + goal, 0)
  for (let turn = 0; turn < left; turn += 1) goals[byRest[turn % byRest.length]![1]]! += 1
  // Too many were given where many teams asked for less than a point: the largest gives them back.
  if (left < 0) goals[exact.indexOf(Math.max(...exact))]! += left
  return goals
}

/** The value that `rank` of the values are below or at (Hoare); it reorders them. */
function ranked(values: Float64Array, rank: number) {
  let [low, high] = [0, values.length - 1]
  while (low < high) {
    const middle = values[(low + high) >> 1]!
    let [from, to] = [low, high]
    while (from <= to) {
      while (values[from]! < middle) from += 1
      while (values[to]! > middle) to -= 1
      if (from > to) break
      const kept = values[from]!
      values[from] = values[to]!
      values[to] = kept
      from += 1
      to -= 1
    }
    if (rank <= to) high = to
    else if (rank >= from) low = from
    else break
  }
  return values[rank]!
}

/** The nearest and the second nearest site of every point, weights counted, kept while one weight after another changes. */
function nearestSites(sites: readonly Site[], { xs, ys }: Points) {
  const count = xs.length
  const [owners, seconds] = [new Int32Array(count), new Int32Array(count)]
  const [least, next] = [new Float64Array(count), new Float64Array(count)]
  const scan = (at: number) => {
    let [owner, second, best, after] = [-1, -1, Infinity, Infinity]
    for (let own = 0; own < sites.length; own += 1) {
      const away = reachTo(sites[own]!, xs[at]!, ys[at]!)
      if (away < best) {
        second = owner
        after = best
        owner = own
        best = away
      } else if (away < after) {
        second = own
        after = away
      }
    }
    owners[at] = owner
    seconds[at] = second
    least[at] = best
    next[at] = after
  }
  const scanAll = () => {
    for (let at = 0; at < count; at += 1) scan(at)
  }
  const margins = new Float64Array(count)
  /** Gives a site the weight with which it holds `goal` points among the others as they are. */
  const balance = (own: number, goal: number) => {
    const site = sites[own]!
    for (let at = 0; at < count; at += 1)
      margins[at] = reachTo(site, xs[at]!, ys[at]!) - (owners[at] === own ? next[at]! : least[at]!)
    site.weight += ranked(margins, goal - 1) + 1e-6
    for (let at = 0; at < count; at += 1) {
      const away = reachTo(site, xs[at]!, ys[at]!)
      if (owners[at] === own || seconds[at] === own || away < next[at]!) {
        if (owners[at] === own && away <= next[at]!) least[at] = away
        else scan(at)
      }
    }
  }
  return { owners, scanAll, balance }
}

/**
 * Moves sites apart that stand closer than their lands leave room for, the smaller one of two. On nearly the same spot the
 * least change of a weight would hand the land of one to the other.
 */
function keepApart(sites: readonly Site[], radii: readonly number[]) {
  sites.forEach((site, at) => {
    for (let other = 0; other < at; other += 1) {
      const rival = sites[other]!
      const room = (radii[at]! + radii[other]!) * APART
      const [x, y] = [site.x - rival.x, site.y - rival.y]
      const away = Math.hypot(x, y)
      if (away >= room) continue
      const [own, base, way] = radii[at]! <= radii[other]! ? [site, rival, 1] : [rival, site, -1]
      own.x = base.x + (away ? (x / away) * room : room) * way
      own.y = base.y + (away ? (y / away) * room : 0) * way
    }
  })
}

/**
 * Divides a country among its teams: each gets its share of the land in one piece as round as the country allows. Turn
 * by turn every site takes the weight that gives it its points among its neighbours, and moves to the middle of its
 * land; a team with a seat stays around it. No team can be swallowed, however many there are, since each takes its own
 * points back in its turn. `before` holds the sites of the same teams at another time, so a team keeps its place from
 * year to year.
 */
export function divideLand(
  grid: LandGrid,
  wishes: readonly TerritoryWish[],
  before: ReadonlyMap<string, Site> = new Map(),
): Site[] {
  if (!wishes.length) return []
  const points = samplePoints(grid)
  const sites = firstSites(wishes, points, before)
  if (sites.length === 1) return sites
  const { xs, ys } = points
  const goals = pointGoals(wishes, xs.length)
  const radii = goals.map((goal) => Math.sqrt((goal * points.each) / Math.PI))
  const { owners, scanAll, balance } = nearestSites(sites, points)
  const [counts, sumX, sumY] = [0, 1, 2].map(() => new Float64Array(sites.length)) as [
    Float64Array,
    Float64Array,
    Float64Array,
  ]
  const moving = before.size ? MOVING_AGAIN : MOVING
  scanAll()
  for (let turn = 0; turn < MOST_TURNS; turn += 1) {
    // One way, then the other: a change runs through a long country in a single turn.
    for (let at = 0; at < sites.length; at += 1) {
      const own = turn % 2 ? sites.length - 1 - at : at
      balance(own, goals[own]!)
    }
    counts.fill(0)
    sumX.fill(0)
    sumY.fill(0)
    owners.forEach((owner, at) => {
      counts[owner]! += 1
      sumX[owner]! += xs[at]!
      sumY[owner]! += ys[at]!
    })
    if (turn >= moving) {
      if (counts.every((count, at) => Math.abs(count - goals[at]!) <= Math.min(CLOSE, Math.ceil(goals[at]! / 3)))) break
      continue
    }
    sites.forEach((site, at) => {
      const count = counts[at]!
      if (!count) return
      const seat = wishes[at]!.seat
      const pull = seat ? 0.4 : 0
      const [middleX, middleY] = [sumX[at]! / count, sumY[at]! / count]
      site.x += (middleX + ((seat?.[0] ?? middleX) - middleX) * pull - site.x) * 0.35
      site.y += (middleY + ((seat?.[1] ?? middleY) - middleY) * pull - site.y) * 0.35
    })
    keepApart(sites, radii)
    scanAll()
  }
  // What is left to miss is for the large ones: the smallest take their points last.
  for (const [own, goal] of [...goals.entries()].sort(([, a], [, b]) => b - a)) balance(own, goal)
  return sites
}

/** A territory before the coast cuts it: its corners, and the team on the other side of each edge from a corner on. */
type Cell = { corners: [number, number][]; beyond: number[] }

/** The straight-edged territory of a site inside a box, or null where stronger neighbours leave it nothing. */
function cellOf(sites: readonly Site[], own: number, box: [number, number][]): Cell | null {
  let corners = box
  let beyond = box.map(() => -1)
  const site = sites[own]!
  for (let other = 0; other < sites.length && corners.length; other += 1) {
    if (other === own) continue
    const rival = sites[other]!
    // Inside where this is not positive: nearer to the site than to its rival, weights counted.
    const side = ([x, y]: [number, number]) => reachTo(site, x, y) - reachTo(rival, x, y)
    const nextCorners: [number, number][] = []
    const nextBeyond: number[] = []
    corners.forEach((from, at) => {
      const to = corners[(at + 1) % corners.length]!
      const [a, b] = [side(from), side(to)]
      const cut = (): [number, number] => {
        const part = a / (a - b)
        return [from[0] + (to[0] - from[0]) * part, from[1] + (to[1] - from[1]) * part]
      }
      if (a <= 0) {
        nextCorners.push(from)
        nextBeyond.push(beyond[at]!)
        if (b > 0) {
          nextCorners.push(cut())
          nextBeyond.push(other)
        }
      } else if (b <= 0) {
        nextCorners.push(cut())
        nextBeyond.push(beyond[at]!)
      }
    })
    corners = nextCorners
    beyond = nextBeyond
  }
  return corners.length > 2 ? { corners, beyond } : null
}

/** The land of a team as the map draws it: its outline, and the borders it shares with teams listed after it. */
export type Territory = { id: string; outline: number[]; borders: number[][] }

/**
 * The outlines of the territories with their bends. They reach past the coast, which cuts them when they are drawn; a
 * team that has no land has no territory.
 */
export function territoriesOf(
  sites: readonly Site[],
  bounds: { left: number; top: number; right: number; bottom: number },
  size: number,
  wobble: Wobble,
): Territory[] {
  const { left, top, right, bottom } = bounds
  const box: [number, number][] = [
    [left - size, top - size],
    [right + size, top - size],
    [right + size, bottom + size],
    [left - size, bottom + size],
  ]
  const step = wobbleStep(size)
  const bend = (from: [number, number], to: [number, number]) => {
    const count = Math.max(1, Math.ceil(Math.hypot(to[0] - from[0], to[1] - from[1]) / step))
    const line: number[] = []
    for (let at = 0; at <= count; at += 1) {
      const [x, y] = [from[0] + ((to[0] - from[0]) * at) / count, from[1] + ((to[1] - from[1]) * at) / count]
      const [dx, dy] = wobble(x, y)
      line.push(x + dx, y + dy)
    }
    return line
  }
  return sites.flatMap((site, own) => {
    const cell = cellOf(sites, own, box)
    if (!cell) return []
    const outline: number[] = []
    const borders: number[][] = []
    cell.corners.forEach((from, at) => {
      const line = bend(from, cell.corners[(at + 1) % cell.corners.length]!)
      outline.push(...line.slice(0, -2))
      if (cell.beyond[at]! > own) borders.push(line)
    })
    return [{ id: site.id, outline, borders }]
  })
}

/** The team a place on the drawn map belongs to: the bends of the borders are taken back first. */
export function ownerOnMap(sites: readonly Site[], wobble: Wobble, x: number, y: number) {
  let [straightX, straightY] = [x, y]
  for (let turn = 0; turn < 2; turn += 1) {
    const [dx, dy] = wobble(straightX, straightY)
    ;[straightX, straightY] = [x - dx, y - dy]
  }
  return ownerAt(sites, straightX, straightY)
}
