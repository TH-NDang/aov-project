/*
 * Writes the outlines of the team map (src/features/tournaments/team-map/model/lands-data.ts) from Natural Earth's 1:10m countries,
 * which are in the public domain. The tools are not dependencies of the app, since the outlines are made once:
 *
 *   npm install --prefix /tmp/lands world-atlas@2 topojson-client@3 topojson-simplify@3
 *   node scripts/team-map-lands.mjs /tmp/lands
 *
 * Natural Earth files the Hoang Sa and Truong Sa islands under other names, or under none. They are taken out here and
 * the map draws them itself, as Vietnamese islands (model/lands.ts), as the law asks of every map shown in Vietnam.
 */
import { readFileSync, writeFileSync } from "node:fs"
import { createRequire } from "node:module"
import { join, resolve } from "node:path"

const tools = resolve(process.argv[2] ?? "")
const require = createRequire(join(tools, "package.json"))
const { feature, merge, mesh } = require("topojson-client")
const { filter, filterWeight, presimplify } = require("topojson-simplify")

/** The part of the world the map shows: west, south, east, north. */
const BOX = [78, -26, 158, 44]
/** Map units to a degree of longitude. */
const SCALE = 200
/** The countries that are divided among their teams, by their ISO number. */
const DIVIDED = { 704: "VN", 764: "TH", 158: "TW", 360: "ID" }
/** The neighbours between which borders are drawn. */
const NEAR = new Set(["116", "418", "104", "458", "096", "626", "598"])
/** Open sea around the two archipelagos, where every small ring is one of their islands. */
const ISLANDS = [110.9, 7.5, 116.2, 17.4]

const world = JSON.parse(readFileSync(join(tools, "node_modules/world-atlas/countries-10m.json"), "utf8"))
const countries = world.objects.countries

const mercator = (latitude) => (180 / Math.PI) * Math.log(Math.tan(Math.PI / 4 + (latitude * Math.PI) / 360))
const top = mercator(BOX[3])
const project = ([longitude, latitude]) => [
  Math.round((longitude - BOX[0]) * SCALE),
  Math.round((top - mercator(latitude)) * SCALE),
]
const [width, height] = project([BOX[2], BOX[1]])

function boxOf(geometry) {
  const box = [Infinity, Infinity, -Infinity, -Infinity]
  const walk = (part) => {
    if (typeof part[0] !== "number") return part.forEach(walk)
    box[0] = Math.min(box[0], part[0])
    box[1] = Math.min(box[1], part[1])
    box[2] = Math.max(box[2], part[0])
    box[3] = Math.max(box[3], part[1])
  }
  walk(feature(world, geometry).geometry.coordinates)
  return box
}
countries.geometries = countries.geometries.filter((geometry) => {
  const [west, south, east, north] = boxOf(geometry)
  // Countries across the date line, as Russia, stand far from the box.
  return east - west < 180 && west < BOX[2] && east > BOX[0] && south < BOX[3] && north > BOX[1]
})

/** How much a point must bend its line to stay, by the area it takes in: finer on the coasts the map comes near to. */
const DETAIL = { near: 0.00004, nearWide: 0.0003, far: 0.0007 }
const weighed = presimplify(world)
const arcsOf = (geometry) => geometry.arcs.flat(Infinity).map((arc) => (arc < 0 ? ~arc : arc))
const detail = weighed.arcs.map(() => DETAIL.far)
for (const geometry of weighed.objects.countries.geometries) {
  const code = DIVIDED[geometry.id]
  if (code) for (const arc of arcsOf(geometry)) detail[arc] = code === "ID" ? DETAIL.nearWide : DETAIL.near
}
const thinned = {
  ...weighed,
  arcs: weighed.arcs.map((arc, at) => arc.filter(([, , weight]) => weight >= detail[at]).map(([x, y]) => [x, y])),
}
const topology = filter(thinned, filterWeight(thinned, 0.001))
const shapes = topology.objects.countries.geometries

/** Cuts a ring at the edges of the box, one edge after another. */
function cut(ring) {
  const edges = [
    { axis: 0, at: 0, inside: (value) => value >= 0 },
    { axis: 0, at: width, inside: (value) => value <= width },
    { axis: 1, at: 0, inside: (value) => value >= 0 },
    { axis: 1, at: height, inside: (value) => value <= height },
  ]
  return edges.reduce((points, { axis, at, inside }) => {
    const kept = []
    points.forEach((to, index) => {
      const from = points[(index + points.length - 1) % points.length]
      if (inside(from[axis]) !== inside(to[axis])) {
        const part = (at - from[axis]) / (to[axis] - from[axis])
        kept.push([0, 1].map((side) => Math.round(from[side] + (to[side] - from[side]) * part)))
      }
      if (inside(to[axis])) kept.push(to)
    })
    return kept
  }, ring)
}

function area(ring) {
  return Math.abs(
    ring.reduce((sum, [x, y], at) => {
      const [nextX, nextY] = ring[(at + 1) % ring.length]
      return sum + x * nextY - nextX * y
    }, 0) / 2,
  )
}

const DIGITS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_"
/** Writes a number in groups of five bits, the sign first; the sixth bit says that more follow. */
function digits(value) {
  let rest = value < 0 ? -value * 2 + 1 : value * 2
  let text = ""
  do {
    const group = rest % 32
    rest = Math.floor(rest / 32)
    text += DIGITS[group + (rest ? 32 : 0)]
  } while (rest)
  return text
}
/** Writes a line as the steps from each point to the next, from the corner of the box on. */
function pack(points) {
  let [x, y] = [0, 0]
  let text = ""
  points.forEach(([nextX, nextY], at) => {
    if (at && nextX === x && nextY === y) return
    text += digits(nextX - x) + digits(nextY - y)
    ;[x, y] = [nextX, nextY]
  })
  return text
}

const isIsland = (ring) =>
  ring.every(
    ([longitude, latitude]) =>
      longitude > ISLANDS[0] && latitude > ISLANDS[1] && longitude < ISLANDS[2] && latitude < ISLANDS[3],
  )
const rings = (multi, least) =>
  multi.coordinates
    .flat()
    .filter((ring) => !isIsland(ring))
    .map((ring) => cut(ring.slice(0, -1).map(project)))
    .filter((ring) => ring.length > 2 && area(ring) >= least)
    .map(pack)

const divided = Object.entries(DIVIDED).map(([number, code]) => [
  code,
  rings(
    merge(
      topology,
      shapes.filter(({ id }) => id === number),
    ),
    6,
  ),
])
const around = rings(
  merge(
    topology,
    shapes.filter(({ id }) => !(id in DIVIDED)),
  ),
  40,
)
const borders = mesh(
  topology,
  topology.objects.countries,
  (one, other) =>
    one !== other && !(one.id in DIVIDED) && !(other.id in DIVIDED) && (NEAR.has(one.id) || NEAR.has(other.id)),
).coordinates.map((line) => pack(line.map(project)))

const list = (lines, indent) => lines.map((line) => `${indent}"${line}",\n`).join("")
writeFileSync(
  new URL("../src/features/tournaments/team-map/model/lands-data.ts", import.meta.url),
  `// Written by scripts/team-map-lands.mjs from Natural Earth's 1:10m countries (public domain). Not to be edited by hand.

export const MAP_WIDTH = ${width}
export const MAP_HEIGHT = ${height}

/** The outlines of the countries that are divided among their teams. */
export const DIVIDED = {
${divided.map(([code, lines]) => `  ${code}: [\n${list(lines, "    ")}  ],\n`).join("")}}

/** The coasts of the other countries, those that touch each other as one. */
export const AROUND = [
${list(around, "  ")}]

/** The borders between the neighbours of the divided countries. */
export const BORDERS = [
${list(borders, "  ")}]
`,
)
