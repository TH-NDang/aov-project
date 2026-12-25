// The dark over what a side does not see: every painter of the relief, in either look, takes its light from this.

import { CELLS, PAST } from "@aov/ui/lib/map-sight"

/** What the blue and the red side see, cell by cell (map-sight.ts). */
export type Lights = readonly [blue: Uint8Array, red: Uint8Array]

/** The unit the light of the map is kept in; those before it hold pictures and shadows. */
const UNIT = 5

/**
 * For a fragment shader: a colour as it looks at a place of the map, in the dark of the game itself where nobody who
 * looks has anybody near. Where only one of two sides sees, its own colour lies over the ground.
 */
export const SIGHT_FRAGMENT = `
uniform sampler2D sight;
uniform float night;
vec3 inSight(vec3 paint, vec2 place) {
  vec2 seen = texture(sight, (place + ${PAST.toFixed(1)}) / ${(100 + 2 * PAST).toFixed(1)}).rg;
  float dark = night * (1. - max(seen.r, seen.g));
  float alone = night * (seen.r - seen.g);
  vec3 side = alone > 0. ? vec3(.16, .42, 1.) : vec3(1., .24, .2);
  paint = mix(paint, paint * .62 + side * .24, abs(alone));
  return paint * (1. - .56 * dark) + vec3(.012, .012, .039) * dark;
}`

/** Keeps the light of the map for the painters. */
export function createSight(gl: WebGL2RenderingContext) {
  const kept = gl.createTexture()
  gl.activeTexture(gl.TEXTURE0 + UNIT)
  gl.bindTexture(gl.TEXTURE_2D, kept)
  gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RG8, CELLS, CELLS)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
  let night = 0
  const both = new Uint8Array(CELLS * CELLS * 2)
  return {
    /** The light of the two sides from here on, twice the same for one, and how far the dark has come, from 0 to 1. */
    see(lights: Lights | null, dark: number) {
      night = dark
      if (!lights) return
      const [blue, red] = lights
      for (let cell = 0; cell < blue.length; cell++) {
        both[cell * 2] = blue[cell]!
        both[cell * 2 + 1] = red[cell]!
      }
      gl.activeTexture(gl.TEXTURE0 + UNIT)
      gl.bindTexture(gl.TEXTURE_2D, kept)
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1)
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, CELLS, CELLS, gl.RG, gl.UNSIGNED_BYTE, both)
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4)
    },
    /** What a program that paints by it calls before each drawing, in use. */
    readerOf(program: WebGLProgram) {
      const [lightAt, nightAt] = [gl.getUniformLocation(program, "sight"), gl.getUniformLocation(program, "night")]
      return () => {
        gl.uniform1i(lightAt, UNIT)
        gl.uniform1f(nightAt, night)
      }
    },
  }
}

export type Sight = ReturnType<typeof createSight>
