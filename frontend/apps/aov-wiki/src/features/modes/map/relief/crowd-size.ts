// How large the soldiers are drawn, for all that is drawn of them.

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
