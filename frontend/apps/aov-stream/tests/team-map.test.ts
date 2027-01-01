import assert from "node:assert/strict"
import { test } from "node:test"
import { cellAt, insideRings } from "../src/features/tournaments/team-map/model/land-grid.ts"
import { FREE, landShape, placesOf, planLand, teamAt } from "../src/features/tournaments/team-map/model/land-plan.ts"
import { ARCHIPELAGOS, LANDS, MAP_SIZE, NEIGHBOURS } from "../src/features/tournaments/team-map/model/lands.ts"
import { ownerOnMap } from "../src/features/tournaments/team-map/model/territories.ts"
import {
  cameraBetween,
  cameraOn,
  farthest,
  mapPlace,
  nearer,
} from "../src/features/tournaments/team-map/model/map-camera.ts"
import { LAND_CODES, type LandCode, type MapTeam } from "../src/features/tournaments/team-map/model/team-influence.ts"

const team = (id: string, share: number, land: LandCode = "VN"): MapTeam => ({
  id,
  land,
  share,
  name: id,
  shortName: id,
  logoUrl: null,
  logoDarkUrl: null,
  influence: share,
  rank: 1,
  feats: [],
})

/** The part of a country each team holds, counted on the grid the plan was made on. */
function held(plan: ReturnType<typeof planLand>) {
  const { grid, wobble } = plan.shape
  const counts = new Map<string, number>()
  let land = 0
  for (let index = 0; index < grid.land.length; index += 7) {
    if (!grid.land[index]) continue
    const { id } = plan.sites[ownerOnMap(plan.sites, wobble, ...cellAt(grid, index))]!
    counts.set(id, (counts.get(id) ?? 0) + 1)
    land += 1
  }
  return (id: string) => (counts.get(id) ?? 0) / land
}

test("each team's land is as large a part of its country as its share, on every outline", () => {
  const wanted = { a: 0.4, b: 0.3, c: 0.17, d: 0.1, e: 0.03 }
  for (const code of LAND_CODES) {
    const part = held(
      planLand(
        code,
        Object.entries(wanted).map(([id, share]) => team(id, share, code)),
      ),
    )
    for (const [id, share] of Object.entries(wanted))
      assert.ok(Math.abs(part(id) - share) < 0.02, `${code} ${id}: ${part(id).toFixed(3)} for ${share}`)
  }
})

test("land that no team has won stays free, and a press there finds nobody", () => {
  const plan = planLand("ID", [team("a", 0.3, "ID"), team("b", 0.1, "ID")])
  const part = held(plan)
  assert.ok(Math.abs(part(FREE) - 0.6) < 0.02 && Math.abs(part("a") - 0.3) < 0.02, `${part(FREE)} ${part("a")}`)
  const [{ x, y }] = placesOf(plan).get(FREE) as [{ x: number; y: number }]
  assert.equal(teamAt(new Map([["ID", plan]]), x, y), null)
})

test("a hundred teams in one country all find land", () => {
  const small = Array.from({ length: 96 }, (_, index) => team(`s${index}`, 0.0025))
  const plan = planLand("VN", [team("a", 0.4), team("b", 0.2), team("c", 0.1), team("d", 0.06), ...small])
  const places = placesOf(plan)
  const landless = plan.sites.filter(({ id }) => !places.get(id)?.length)
  assert.deepEqual(landless, [])
  assert.ok(Math.abs(held(plan)("a") - 0.4) < 0.03)
})

test("a team keeps its place when the shares change", () => {
  const before = planLand("VN", [team("a", 0.5), team("b", 0.3), team("c", 0.2)])
  const after = planLand("VN", [team("a", 0.4), team("b", 0.35), team("c", 0.25)], before)
  const { bounds } = before.shape
  for (const site of after.sites) {
    const old = before.sites.find(({ id }) => id === site.id)!
    const moved = Math.hypot(site.x - old.x, site.y - old.y)
    assert.ok(moved < (bounds.bottom - bounds.top) / 6, `${site.id} moved ${Math.round(moved)}`)
  }
})

test("a logo stands on the land of its team, and a press there finds the team", () => {
  const plan = planLand("TW", [team("a", 0.6, "TW"), team("b", 0.4, "TW")])
  for (const [id, places] of placesOf(plan)) {
    assert.ok(places.length > 0, id)
    for (const { x, y } of places) {
      assert.ok(insideRings(LANDS.TW, x, y), `${id} stands in the sea`)
      assert.equal(teamAt(new Map([["TW", plan]]), x, y), id)
    }
  }
  assert.equal(teamAt(new Map([["TW", plan]]), 0, 0), null)
})

test("Hoang Sa and Truong Sa are Vietnam's on the map, and no neighbour's outline holds an island of theirs", () => {
  assert.deepEqual(
    ARCHIPELAGOS.map(({ name }) => name[0]),
    ["Quần đảo Hoàng Sa", "Quần đảo Trường Sa"],
  )
  for (const { islands } of ARCHIPELAGOS)
    for (const [x, y] of islands) {
      assert.ok(x > 0 && y > 0 && x < MAP_SIZE.width && y < MAP_SIZE.height)
      const near = NEIGHBOURS.some((ring) =>
        ring.some((value, at) => at % 2 === 0 && Math.hypot(value - x, ring[at + 1]! - y) < 30),
      )
      assert.ok(!near, `an outline stands at ${Math.round(x)}, ${Math.round(y)}`)
    }
})

const view = { width: 800, height: 600 }

test("the map opens on a country as large as it fits beside what covers the edges", () => {
  const { bounds } = landShape("VN")
  const insets = { top: 20, right: 20, bottom: 60, left: 300 }
  const camera = cameraOn(bounds, view, insets)
  const [left, top] = mapPlace(camera, view, insets.left, insets.top)
  const [right, bottom] = mapPlace(camera, view, view.width - insets.right, view.height - insets.bottom)
  assert.ok(
    left <= bounds.left + 1 && top <= bounds.top + 1 && right >= bounds.right - 1 && bottom >= bounds.bottom - 1,
  )
})

test("zooming keeps the place under the pointer, and stops where the map would no longer fill the view", () => {
  const camera = { x: 6000, y: 6000, scale: 0.3 }
  const closer = nearer(camera, view, MAP_SIZE, 2, 500, 200)
  const [before, after] = [camera, closer].map((at) => mapPlace(at, view, 500, 200))
  assert.ok(Math.hypot(before![0] - after![0], before![1] - after![1]) < 1e-6)
  assert.equal(nearer(camera, view, MAP_SIZE, 0.0001, 0, 0).scale, farthest(view, MAP_SIZE))
})

test("a flight from one country to another starts and ends exactly on them", () => {
  const [from, to] = [
    { x: 1000, y: 2000, scale: 0.2 },
    { x: 9000, y: 5000, scale: 0.8 },
  ]
  for (const [part, end] of [
    [0, from],
    [1, to],
  ] as const) {
    const at = cameraBetween(from, to, part)
    for (const key of ["x", "y", "scale"] as const) assert.ok(Math.abs(at[key] - end[key]) < 1e-6)
  }
})
