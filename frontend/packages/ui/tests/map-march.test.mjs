import assert from "node:assert/strict"
import { test } from "node:test"
import { marchTo, settled, soldiersAt, soldiersOf } from "../src/lib/map-march.ts"
import { besiegedOf } from "../src/lib/map-siege.ts"
import { departures, MELEE, pressTower, waveLanes } from "../src/lib/map-waves.ts"
import { content, lanesLost } from "./fixtures/lanes-map.mjs"

const lanes = waveLanes(content)
const [top, mid, low] = lanes
const field = { content, lanes: [mid], fallen: new Set(), clearers: new Map() }
const outer = pressTower(lanes, new Set(), "outer.red-mid")
const blueClears = new Map([["mid", "BLUE"]])

const of = (soldiers, side) => soldiers.filter((one) => one.side === side)
/** How far the first soldier of a side has come, as a share of the lane from the blue base; NaN without one. */
function front(soldiers, side, lane = mid) {
  const far = Math.max(...of(soldiers, side).map(({ stride }) => stride)) / lane.length
  return Number.isFinite(far) ? (side === "BLUE" ? far : 1 - far) : NaN
}
/** Where the two sides fight over a stretch of the match, second by second. */
const fights = (on, from, to) =>
  Array.from({ length: to - from }, (_, second) => soldiersAt(on, from + second))
    .filter((all) => ["BLUE", "RED"].every((side) => of(all, side).some(({ fighting }) => fighting)))
    .map((all) => (front(all, "BLUE") + front(all, "RED")) / 2)

test("nobody walks before the first wave has set out", () => {
  assert.deepEqual(soldiersAt({ ...field, lanes }, 9), [])
})

test("soldiers walk from their base and stop where they fight", () => {
  const [early, later] = [soldiersAt(field, 15), soldiersAt(field, 20)]
  assert.ok(front(later, "BLUE") > front(early, "BLUE"))
  assert.ok(early.every(({ fighting }) => !fighting))
  assert.ok(front(soldiersAt(field, 40), "BLUE") < 0.53)
})

test("the first waves meet shortly after 0:33 in every lane, however long it is", () => {
  for (const lane of lanes) {
    const meets = (seconds) => soldiersAt({ ...field, lanes: [lane] }, seconds).some(({ fighting }) => fighting)
    assert.equal(meets(31), false)
    assert.equal(meets(35), true)
  }
})

test("both sides walk alike until they meet, so the lane mirrors itself", () => {
  const all = soldiersAt(field, 25)
  const [blue, red] = [of(all, "BLUE"), of(all, "RED")]
  assert.equal(blue.length, 4)
  assert.equal(red.length, 4)
  for (const [index, { x, y }] of blue.entries()) {
    assert.ok(Math.abs(x + red[index].x - 100) < 0.01)
    assert.ok(Math.abs(y + red[index].y - 100) < 0.01)
  }
})

test("two even waves fight each other down over most of the time to the next ones, not in a moment", () => {
  const alone = (seconds) => soldiersAt(field, seconds).filter(({ id }) => id.includes(".10."))
  assert.equal(alone(32).length, 8)
  assert.ok(alone(42).length > 4)
  assert.ok(alone(75).length <= 2)
})

test("a lane nobody clears never fills up with soldiers, however long the match goes on", () => {
  let march
  for (let seconds = 10; seconds < 900; seconds++) {
    march = marchTo({ ...field, lanes }, seconds, march)
    for (const lane of lanes) assert.ok(march.get(lane.lane.code).BLUE.length <= 9)
  }
})

test("even waves fight round the middle, and who is left of one carries the fight a little way on", () => {
  const places = fights(field, 560, 690)
  assert.ok(places.length > 60 && places.every((place) => Math.abs(place - 0.5) < 0.2))
  assert.ok(Math.max(...places) - Math.min(...places) > 0.02)
})

test("soldiers who shoot stand behind those who strike", () => {
  const blue = of(soldiersAt(field, 38), "BLUE").filter(({ fighting }) => fighting)
  const far = (code) => Math.max(...blue.filter((soldier) => soldier.code === code).map(({ stride }) => stride))
  assert.ok(far("linh-can-chien") > far("linh-danh-xa") + 2)
})

test("no two soldiers of a side stand in one another", () => {
  for (const seconds of [40, 300, 610, 760]) {
    const standing = soldiersAt({ ...field, lanes }, seconds).filter(({ fighting }) => fighting)
    for (const one of standing)
      for (const next of standing)
        if (one.id < next.id && one.side === next.side)
          assert.ok(Math.hypot(one.x - next.x, one.y - next.y) > 0.6, `${one.id} and ${next.id} at ${seconds}`)
  }
})

test("a soldier who fights looks at an enemy, not down the lane past them", () => {
  const all = soldiersAt(field, 40)
  const striking = all.filter(({ fighting, code }) => fighting && code === MELEE)
  assert.ok(striking.length > 0)
  for (const { side, x, y, turn } of striking) {
    const off = all
      .filter((enemy) => enemy.side !== side && Math.hypot(enemy.x - x, enemy.y - y) < 4)
      .map((enemy) => Math.abs(((Math.atan2(enemy.y - y, enemy.x - x) * 180) / Math.PI - 90 - turn + 540) % 360) - 180)
    assert.ok(off.some((degrees) => Math.abs(degrees) < 1))
  }
})

test("nobody sways from side to side on the way", () => {
  let march
  const last = new Map()
  let turns = 0
  for (let seconds = 0; seconds <= 400; seconds += 0.25) {
    march = marchTo({ ...field, lanes }, seconds, march)
    for (const { BLUE, RED } of march.values())
      for (const { id, aside, at } of [...BLUE, ...RED]) {
        const before = last.get(id) ?? { aside, way: 0 }
        const way = at > 0 ? Math.sign(Math.round((aside - before.aside) * 1000)) : 0
        if (way && before.way && way !== before.way) turns++
        last.set(id, { aside, way: way || before.way })
      }
  }
  assert.ok(turns < last.size, `${turns} turns of ${last.size} soldiers`)
})

test("a wave that heroes clear falls within seconds, and what is left of the other walks on to the tower", () => {
  const cleared = { ...field, clearers: blueClears }
  const [meet, after] = [soldiersAt(cleared, 36), soldiersAt(cleared, 44)]
  assert.ok(of(meet, "RED").length > 0)
  assert.equal(of(after, "RED").length, 0)
  assert.ok(front(after, "BLUE") > 0.52)
  const tower = mid.towers.RED[0].at / mid.length
  for (let seconds = 400; seconds < 460; seconds++) {
    const far = front(soldiersAt(cleared, seconds), "BLUE")
    assert.ok(Number.isNaN(far) || far < tower)
  }
})

test("with the front tower down the winners meet the next wave far down the lane, before the next tower", () => {
  const places = fights({ ...field, fallen: outer, clearers: blueClears }, 30, 75)
  assert.ok(places.some((place) => Math.abs(place - 0.5) < 0.02))
  const next = mid.towers.RED[1].at / mid.length
  assert.ok(places.some((place) => place > next - 0.1 && place < next))
})

test("super minions push waves without any back to where the last tower stood", () => {
  const places = fights({ ...field, lanes: [mid], fallen: lanesLost(lanes, "RED", 3) }, 560, 690)
  const last = mid.towers.RED.at(-1).at / mid.length
  assert.ok(places.length > 0 && Math.max(...places) > last - 0.1)
})

test("a tower keeps to one soldier until that one has fallen", () => {
  const cleared = { ...field, clearers: blueClears }
  let march
  let [last, changed] = [null, 0]
  for (let seconds = 36; seconds < 60; seconds += 0.25) {
    march = marchTo(cleared, seconds, march)
    const all = soldiersOf([mid], march)
    const shot = all.filter(({ shotBy }) => shotBy)
    assert.ok(shot.length <= 1)
    if (!shot.length || shot[0].id === last) continue
    if (last) assert.ok(!all.some((one) => one.id === last && one.shown === 1))
    last = shot[0].id
    changed++
  }
  assert.ok(changed > 1)
})

test("a tower shoots who has come within its reach, and nobody where the first even waves fight", () => {
  const shot = (on, from) =>
    Array.from({ length: 30 }, (_, second) => soldiersAt(on, from + second)).flatMap((all) =>
      all.filter(({ shotBy }) => shotBy),
    )
  assert.deepEqual(shot(field, 30), [])
  const under = shot({ ...field, clearers: blueClears }, 580)
  assert.ok(under.length > 0)
  for (const { side, x, y, shotBy } of under) {
    assert.deepEqual([side, shotBy.ref], ["BLUE", "outer.red-mid"])
    assert.ok(Math.hypot(x - shotBy.x, y - shotBy.y) < shotBy.reach + 1)
  }
})

test("a tower that stands again shoots nobody who is past its ring", () => {
  const open = { ...field, fallen: outer, clearers: blueClears }
  let march = marchTo(open, 620)
  const past = soldiersOf([mid], march).filter(({ side, x, y }) => {
    const { x: atX, y: atY, reach } = mid.towers.RED[0]
    return side === "BLUE" && x > atX && Math.hypot(x - atX, y - atY) > reach
  })
  assert.ok(past.length > 0)
  for (let seconds = 620; seconds < 640; seconds += 0.5) {
    march = marchTo({ ...open, fallen: new Set() }, seconds, march)
    for (const { x, y, shotBy } of soldiersOf([mid], march))
      if (shotBy) assert.ok(Math.hypot(x - shotBy.x, y - shotBy.y) <= shotBy.reach + 0.01)
  }
})

/** One wave of each side at the outer red tower, the blue one just before its ring: how many of each are left after it. */
function siege(lane, clearers) {
  const { code } = lane.lane
  const on = { content, lanes: [lane], fallen: new Set(), clearers }
  const [wave] = departures(content, 580, 1)
  let march = marchTo(on, wave + 2)
  const own = (side) => march.get(code)[side].filter(({ id }) => id.includes(`.${wave}.`))
  const [blue, red] = [own("BLUE"), own("RED")]
  const [tower] = lane.towers.RED
  for (const [walkers, to] of [
    [blue, tower.at - tower.reach - 1],
    [red, lane.length - tower.at - 12],
  ]) {
    const first = Math.max(...walkers.map(({ at }) => at))
    for (const walker of walkers) walker.at += to - first
  }
  Object.assign(march.get(code), { BLUE: blue, RED: red })
  const alive = (side) => own(side).filter(({ left }) => left > 0).length
  for (let seconds = wave + 2; seconds < wave + 28 && alive("BLUE") && alive("RED"); seconds += 0.25)
    march = marchTo(on, seconds, march)
  return [alive("BLUE"), alive("RED")]
}

test("a wave that comes under a tower loses against an even one that has the tower with it, pushed or not", () => {
  for (const lane of lanes)
    for (const clearers of [new Map(), new Map([[lane.lane.code, "BLUE"]])]) {
      const [blue, red] = siege(lane, clearers)
      assert.equal(blue, 0)
      assert.ok(red > 0)
    }
})

test("a soldier tells how much of its life is left, all of it until the first blow", () => {
  assert.ok(soldiersAt(field, 25).every(({ left }) => left === 1))
  const hit = soldiersAt(field, 40).map(({ left }) => left)
  assert.ok(hit.every((left) => left >= 0 && left <= 1))
  assert.ok(hit.some((left) => left > 0 && left < 1))
})

/** How much of its life the outer red tower of the middle lane has at each of some times, the lanes played on. */
function towerLife(on, times) {
  let march
  return times.map((seconds) => {
    march = marchTo(on, seconds, march)
    return besiegedOf(on, march).find(({ tower }) => tower.ref === "outer.red-mid")?.left ?? 1
  })
}

test("soldiers who get to a tower take its life, which never comes back, until nothing of it is left", () => {
  const pushed = { ...field, clearers: blueClears }
  const lives = towerLife(
    pushed,
    Array.from({ length: 400 }, (_, index) => 490 + index),
  )
  assert.ok(lives.every((left, index) => index === 0 || left <= lives[index - 1]))
  assert.equal(lives.at(-1), 0)
})

test("a tower that nobody has come to has all of its life", () => {
  assert.deepEqual(towerLife(field, [40, 60]), [1, 1])
})

test("a tower found standing at a time of the match has lost only what the last wave took", () => {
  const pushed = { ...field, clearers: blueClears }
  assert.ok(towerLife(pushed, [600])[0] > towerLife(pushed, [500, 600])[1])
})

test("a base found standing behind broken towers is whole, whatever has walked to it before", () => {
  const open = { ...field, fallen: pressTower(lanes, new Set(), "inner.red-mid") }
  for (const seconds of [300, 480, 605, 900, 1000]) {
    const march = marchTo(open, seconds)
    assert.ok(besiegedOf(open, march).every(({ tower, left }) => tower.ref !== "base.red" || left === 1))
  }
})

test("super soldiers who get to a base take its life", () => {
  const open = { ...field, fallen: pressTower(lanes, new Set(), "inner.red-mid") }
  let march = marchTo(open, 900)
  for (let seconds = 900; seconds < 960; seconds += 0.25) march = marchTo(open, seconds, march)
  assert.ok(besiegedOf(open, march).find(({ tower }) => tower.ref === "base.red").left < 0.9)
})

test("what a shot takes from a soldier stays to be seen for a moment, and then is gone", () => {
  let march = marchTo({ ...field, clearers: blueClears }, 580)
  const gaps = []
  for (let seconds = 580; seconds < 620; seconds += 0.25) {
    march = marchTo({ ...field, clearers: blueClears }, seconds, march)
    const shot = soldiersOf([mid], march).find(({ shotBy }) => shotBy)
    if (shot) gaps.push(shot.had - shot.left)
  }
  assert.ok(gaps.every((gap) => gap >= 0))
  assert.ok(Math.max(...gaps) > 0.05)
  assert.ok(Math.min(...gaps) < 0.02)
})

test("a march goes on from an earlier moment as if it had been reckoned at once", () => {
  const whole = soldiersAt({ ...field, lanes }, 300)
  const parts = soldiersOf(lanes, marchTo({ ...field, lanes }, 300, marchTo({ ...field, lanes }, 290)))
  assert.deepEqual(
    parts.map(({ id }) => id),
    whole.map(({ id }) => id),
  )
  for (const [index, { stride }] of parts.entries()) assert.ok(Math.abs(stride - whole[index].stride) < 0.6)
})

test("a tower that falls while they walk moves nobody: they go on from where they are", () => {
  const before = marchTo({ ...field, clearers: blueClears }, 340)
  const now = soldiersOf([mid], marchTo({ ...field, fallen: outer, clearers: blueClears }, 340.1, before))
  const was = new Map(soldiersOf([mid], before).map((soldier) => [soldier.id, soldier]))
  assert.ok(now.length > 0)
  for (const { id, stride } of now) assert.ok(Math.abs(stride - was.get(id).stride) < 0.7)
})

test("a jump back in time begins anew", () => {
  const later = marchTo(field, 600)
  assert.deepEqual(soldiersOf([mid], marchTo(field, 100, later)), soldiersAt(field, 100))
})

test("a clearer in one lane changes nothing in the others", () => {
  const all = { ...field, lanes: [top, low], clearers: new Map([["top", "BLUE"]]) }
  const inLow = (on) => soldiersAt(on, 500).filter(({ id }) => id.startsWith("low."))
  assert.deepEqual(inLow(all), inLow({ ...all, clearers: new Map() }))
})

const alive = (soldiers, side) => of(soldiers, side).filter(({ left }) => left > 0)
/** The first soldier of a side in the middle lane at a time of the match, killed then with those around it. */
const killAt = (side, at) => {
  const [{ id }] = of(soldiersAt(field, at), side).sort((a, b) => b.stride - a.stride)
  return { lane: "mid", side, id, at }
}

test("a killed group falls at once, and only that of the side that was meant", () => {
  const kills = [killAt("RED", 40)]
  const [before, then] = [soldiersAt({ ...field, kills }, 39.9), soldiersAt({ ...field, kills }, 40)]
  assert.ok(alive(before, "RED").length > 1)
  assert.equal(alive(then, "RED").length, 0)
  assert.equal(alive(then, "BLUE").length, alive(before, "BLUE").length)
  assert.equal(of(soldiersAt({ ...field, kills }, 42), "RED").length, 0)
})

test("the soldiers of the other side walk on over a killed group, up to the next wave", () => {
  const kills = [killAt("RED", 40)]
  assert.ok(front(soldiersAt({ ...field, kills }, 50), "BLUE") > front(soldiersAt(field, 50), "BLUE") + 0.05)
  assert.ok(alive(soldiersAt({ ...field, kills }, 70), "RED").length > 3)
})

test("the wave behind a killed group lives on", () => {
  const there = (soldiers) => new Set(alive(soldiers, "RED").map(({ id }) => id.split(".")[2])).size
  assert.equal(there(soldiersAt(field, 50)), 2)
  assert.equal(there(soldiersAt({ ...field, kills: [killAt("RED", 50)] }, 50)), 1)
})

test("a second kill on a soldier that is dead already takes the next group", () => {
  const first = killAt("RED", 40)
  const both = { ...field, kills: [first, { ...first, at: 66 }] }
  assert.ok(alive(soldiersAt({ ...field, kills: [first] }, 66), "RED").length > 3)
  assert.equal(alive(soldiersAt(both, 66), "RED").length, 0)
})

test("a kill comes once to a march that goes on, also at the very moment it has reached", () => {
  const march = marchTo(field, 40)
  const on = { ...field, kills: [killAt("RED", 40)] }
  const hit = marchTo(on, 40, march)
  assert.equal(alive(soldiersOf([mid], hit), "RED").length, 0)
  const later = marchTo(on, 66, hit)
  assert.ok(alive(soldiersOf([mid], marchTo(on, 66.1, later)), "RED").length > 3)
})

test("a board at rest shows nobody who is about to fall", () => {
  const march = settled(marchTo({ ...field, kills: [killAt("RED", 40)] }, 40))
  assert.equal(of(soldiersOf([mid], march), "RED").length, 0)
  assert.ok(of(soldiersOf([mid], march), "BLUE").length > 1)
})
