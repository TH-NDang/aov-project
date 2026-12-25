// How large the soldiers and their bars are drawn, for all that is drawn of them or beside them.

/** How many pixels a unit of a soldier has at least, and how much larger than life that may make one. */
const READABLE = 10
const MOST = 1.8

/** On the whole map a soldier of its true size is a few pixels, so there it is drawn larger; closer it is true again. */
export const GROWN = `
/** The pixels a unit across takes on the screen, one unit from the eye. */
uniform float across;
float grown(vec4 foot) {
  return clamp(${READABLE.toFixed(1)} * foot.w / across, 1., ${MOST.toFixed(1)});
}`

/**
 * How wide the bar of a soldier's life is in map units, but between how many pixels of the page, how high for its width,
 * and how much wider that of a tower is.
 */
export const BAR = { wide: 1.7, pixels: [20, 44], high: 0.16, stone: 1.9 } as const

/** How wide the bar of a tower is where a map unit takes so many pixels of the page. */
export const towerBar = (unit: number) => Math.max(BAR.pixels[0], Math.min(BAR.pixels[1], BAR.wide * unit)) * BAR.stone
