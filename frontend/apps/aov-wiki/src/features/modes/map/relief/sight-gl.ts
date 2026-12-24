// The dark over what a side does not see: every painter of the relief, in either look, takes its light from this.

import { CELLS, PAST } from "@aov/ui/lib/map-sight"

/** The unit the light of the map is kept in; those before it hold pictures and shadows. */
const UNIT = 5

/**
 * For a fragment shader: a colour as it looks at a place of the map, in the dark of the game itself where the side has
 * nobody near.
 */
export const SIGHT_FRAGMENT = `
uniform sampler2D sight;
uniform float night;
vec3 inSight(vec3 paint, vec2 place) {
  float dark = night * (1. - texture(sight, (place + ${PAST.toFixed(1)}) / ${(100 + 2 * PAST).toFixed(1)}).r);
  return paint * (1. - .56 * dark) + vec3(.012, .012, .039) * dark;
}`

/** Keeps the light of the map for the painters. */
export function createSight(gl: WebGL2RenderingContext) {
  const kept = gl.createTexture()
  gl.activeTexture(gl.TEXTURE0 + UNIT)
  gl.bindTexture(gl.TEXTURE_2D, kept)
  gl.texStorage2D(gl.TEXTURE_2D, 1, gl.R8, CELLS, CELLS)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
  let night = 0
  return {
    /** The light from here on, and how far the dark has come, from 0 to 1. */
    see(light: Uint8Array<ArrayBuffer> | null, dark: number) {
      night = dark
      if (!light) return
      gl.activeTexture(gl.TEXTURE0 + UNIT)
      gl.bindTexture(gl.TEXTURE_2D, kept)
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1)
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, CELLS, CELLS, gl.RED, gl.UNSIGNED_BYTE, light)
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
