// The bushes in the pictures of the ground, taken away and brought back: both looks draw their ground with this.

import type { MapContent } from "@aov/ui/lib/battle-map"
import { clearBushes, type FloorColor } from "./clearing"
import { attribute } from "./gl-kit"
import type { Heights } from "./relief-ground"

/** For the vertex shader of a ground with pictures: `risen` is where a point lies by how far the bushes are gone. */
export const CLEARING_VERTEX = `
in vec4 floor_;
uniform float gone;
out vec3 firstFloor;
out vec3 secondFloor;
out float bare;
vec3 cleared(vec3 point, mat4x3 first, mat4x3 second) {
  vec4 beside = vec4(point.xy + floor_.xy, floor_.z, 1.);
  firstFloor = first * beside;
  secondFloor = second * beside;
  bare = floor_.w * gone;
  return vec3(point.xy, mix(point.z, floor_.z, bare));
}`

/** For its fragment shader: the colour of the ground with the floor in place of the bushes that are gone. */
export const CLEARING_FRAGMENT = `
in vec3 firstFloor;
in vec3 secondFloor;
in float bare;
uniform float gone;
vec3 cleared(vec3 ground, sampler2D first, sampler2D second, float behind) {
  if (gone <= 0.) return ground;
  vec3 a = texture(first, firstFloor.xy / firstFloor.z).rgb;
  vec3 b = texture(second, secondFloor.xy / secondFloor.z).rgb;
  return mix(ground, mix(a, b, behind), bare);
}`

/** The side of the small copy of a picture the colours of the floor are read from. */
const SMALL = 512

function colorsOf(picture: ImageBitmap, camera: readonly number[]): FloorColor {
  const canvas = document.createElement("canvas")
  canvas.width = canvas.height = SMALL
  const paint = canvas.getContext("2d", { willReadFrequently: true })
  paint?.drawImage(picture, 0, 0, SMALL, SMALL)
  const data = paint?.getImageData(0, 0, SMALL, SMALL).data ?? []
  const row = (from: number, x: number, y: number) => camera[from]! * x + camera[from + 1]! * y + camera[from + 3]!
  const pixel = (share: number) => Math.min(SMALL - 1, Math.max(0, Math.floor(share * SMALL)))
  return (x, y) => {
    const far = row(8, x, y)
    const at = (pixel(row(4, x, y) / far) * SMALL + pixel(row(0, x, y) / far)) * 4
    return [data[at] ?? 0, data[at + 1] ?? 0, data[at + 2] ?? 0]
  }
}

/**
 * Sets the ground of a program up to lose its bushes. The answer says before each drawing how much of them is gone;
 * the floor for them is only looked for the first time some are.
 */
export function createClearing(
  gl: WebGL2RenderingContext,
  program: WebGLProgram,
  ground: WebGLVertexArrayObject,
  content: Pick<MapContent, "objects" | "terrain" | "lanes">,
  heights: Heights,
  { picture, camera }: { picture: ImageBitmap; camera: readonly number[] },
) {
  const goneAt = gl.getUniformLocation(program, "gone")
  const color = colorsOf(picture, camera)
  let ready = false
  return (gone: number) => {
    if (gone > 0 && !ready) {
      ready = true
      gl.bindVertexArray(ground)
      attribute(gl, program, "floor_", clearBushes(content, heights, color), 4)
    }
    gl.uniform1f(goneAt, gone)
  }
}
