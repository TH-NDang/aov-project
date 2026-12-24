/** What the tests of the soldiers walk on. */
export const object = (code, more = {}) => ({
  code,
  name: code,
  category: "MINION",
  tags: [],
  sections: [],
  positions: [],
  ...more,
})
const tower = (code, spots) =>
  object(code, {
    category: "STRUCTURE",
    glyph: "TOWER",
    positions: spots.map(([key, side, x, y]) => ({ key, side, x, y })),
  })

/** A map of one side lane along the bottom and the right, one along the left and the top, and the middle. */
export const content = {
  objects: [
    tower("inner", [
      ["blue-top", "BLUE", 5, 75],
      ["blue-mid", "BLUE", 20, 80],
      ["blue-low", "BLUE", 25, 95],
      ["red-top", "RED", 75, 5],
      ["red-mid", "RED", 80, 20],
      ["red-low", "RED", 95, 25],
    ]),
    tower("outer", [
      ["blue-top", "BLUE", 5, 30],
      ["blue-mid", "BLUE", 40, 60],
      ["blue-low", "BLUE", 70, 95],
      ["red-top", "RED", 30, 5],
      ["red-mid", "RED", 60, 40],
      ["red-low", "RED", 95, 70],
    ]),
    object("base", {
      category: "STRUCTURE",
      glyph: "BASE",
      positions: [
        { key: "blue", side: "BLUE", x: 10, y: 90 },
        { key: "red", side: "RED", x: 90, y: 10 },
      ],
    }),
    object("linh-can-chien", { firstSpawn: { seconds: 10 }, respawn: { seconds: 33 } }),
    object("linh-danh-xa", { family: "linh-can-chien" }),
    object("no-cong-thanh", { family: "linh-can-chien", firstSpawn: { seconds: 240 }, respawn: { seconds: 30 } }),
  ],
  lanes: [
    {
      code: "top",
      glyph: "TOP",
      positions: [],
      heroCodes: [],
      name: "Top",
      path: [
        { x: 4, y: 88 },
        { x: 4, y: 4 },
        { x: 88, y: 4 },
      ],
    },
    {
      code: "mid",
      glyph: "MID",
      positions: [],
      heroCodes: [],
      name: "Mid",
      path: [
        { x: 12, y: 88 },
        { x: 88, y: 12 },
      ],
    },
    {
      code: "low",
      glyph: "DRAGON",
      positions: [],
      heroCodes: [],
      name: "Low",
      path: [
        { x: 12, y: 96 },
        { x: 96, y: 96 },
        { x: 96, y: 12 },
      ],
    },
  ],
}

/** The fallen towers when a side has lost every tower of so many lanes, the middle lane last. */
export function lanesLost(lanes, side, count) {
  const order = [...lanes].sort((a, b) => Number(a.middle) - Number(b.middle))
  return new Set(order.slice(0, count).flatMap(({ towers }) => towers[side].map(({ ref }) => ref)))
}
