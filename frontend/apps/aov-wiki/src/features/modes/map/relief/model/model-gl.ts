import type { MapContent } from "@aov/ui/lib/battle-map"
import {
  buildProgram,
  fillTexture,
  openCanvas,
  pictureTexture,
  release,
  snapshot,
  type ReliefRenderer,
} from "../gl-kit"
import { eyeOf, type Matrix } from "../relief-view"
import { MARGIN } from "./fields"
import type { Model } from "./build-model"
import { unit, type Vec } from "./mesh"
import { LAND_FRAGMENT, LAND_VERTEX, SHADOW_FRAGMENT, SHADOW_VERTEX, THING_FRAGMENT, THING_VERTEX } from "./shaders"

/** The sun stands over the left edge of the map, so shadows fall to the right as they do in the game. */
const SUN: Vec = unit([-0.62, 0.16, 0.92])
/** The side of the shadow picture. */
const SHADOW_SIDE = 4096
/** Where the river's water stands. */
const WATER = -0.24

/** The map as the sun sees it: a box round the whole field seen along the light, row by row. */
function sunMatrix(): Matrix {
  const right = unit([SUN[2], 0, -SUN[0]])
  const up: Vec = [
    SUN[1] * right[2] - SUN[2] * right[1],
    SUN[2] * right[0] - SUN[0] * right[2],
    SUN[0] * right[1] - SUN[1] * right[0],
  ]
  const reach = 50 + MARGIN
  const middle: Vec = [50, 50, 0]
  const row = (axis: Vec, by: number) => {
    const at = axis[0] * middle[0] + axis[1] * middle[1] + axis[2] * middle[2]
    return [axis[0] * by, axis[1] * by, axis[2] * by, -at * by]
  }
  return [...row(right, 1 / reach), ...row(up, 1 / reach), ...row(SUN, -1 / 70), 0, 0, 0, 1]
}

/** The look drawn by ourselves: ground, stones, grass, buildings and creatures as one lit model. */
export function createModelRenderer(
  canvas: HTMLCanvasElement,
  content: MapContent,
  { fields, land, things }: Model,
): ReliefRenderer | null {
  const gl = openCanvas(canvas)
  if (!gl) return null
  const landProgram = buildProgram(gl, LAND_VERTEX, LAND_FRAGMENT)
  const thingProgram = buildProgram(gl, THING_VERTEX, THING_FRAGMENT)
  const shadowProgram = buildProgram(gl, SHADOW_VERTEX, SHADOW_FRAGMENT)
  if (!landProgram || !thingProgram || !shadowProgram) return null

  const buffer = (target: number, values: ArrayBufferView) => {
    gl.bindBuffer(target, gl.createBuffer())
    gl.bufferData(target, values, gl.STATIC_DRAW)
  }
  const point = (program: WebGLProgram, name: string, width: number, kind: number, stride: number, offset: number) => {
    const at = gl.getAttribLocation(program, name)
    if (at < 0) return
    gl.enableVertexAttribArray(at)
    gl.vertexAttribPointer(at, width, kind, kind !== gl.FLOAT, stride, offset)
  }
  // The ground, with a flat sheet of water as its last four points.
  const landArray = gl.createVertexArray()
  gl.bindVertexArray(landArray)
  buffer(gl.ARRAY_BUFFER, land.points)
  point(landProgram, "point", 3, gl.FLOAT, 0, 0)
  buffer(gl.ELEMENT_ARRAY_BUFFER, land.triangles)
  const waterArray = gl.createVertexArray()
  gl.bindVertexArray(waterArray)
  const far = 100 + MARGIN
  buffer(
    gl.ARRAY_BUFFER,
    new Float32Array([-MARGIN, -MARGIN, WATER, far, -MARGIN, WATER, -MARGIN, far, WATER, far, far, WATER]),
  )
  point(landProgram, "point", 3, gl.FLOAT, 0, 0)
  // Everything that stands on it: place, normal with the kind of paint, colour with its glow; 20 bytes a point.
  const thingArray = gl.createVertexArray()
  gl.bindVertexArray(thingArray)
  buffer(gl.ARRAY_BUFFER, new Uint8Array(things.points))
  point(thingProgram, "point", 3, gl.FLOAT, 20, 0)
  point(thingProgram, "normal", 4, gl.BYTE, 20, 12)
  point(thingProgram, "paint", 4, gl.UNSIGNED_BYTE, 20, 16)
  buffer(gl.ELEMENT_ARRAY_BUFFER, things.triangles)
  const shadowArray = gl.createVertexArray()
  const thingPoints = gl.createBuffer()
  gl.bindVertexArray(shadowArray)
  gl.bindBuffer(gl.ARRAY_BUFFER, thingPoints)
  gl.bufferData(gl.ARRAY_BUFFER, new Uint8Array(things.points), gl.STATIC_DRAW)
  point(shadowProgram, "point", 3, gl.FLOAT, 20, 0)
  buffer(gl.ELEMENT_ARRAY_BUFFER, things.triangles)

  const field = (unitAt: number, values: Float32Array) => {
    gl.activeTexture(gl.TEXTURE0 + unitAt)
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, fields.size, fields.size, 0, gl.RGBA, gl.FLOAT, values)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
  }
  field(0, fields.ground)
  field(1, fields.places)
  const lit = pictureTexture(gl, 2, null)

  // The shadows never move, so they are drawn once.
  const fromSun = sunMatrix()
  const side = Math.min(SHADOW_SIDE, gl.getParameter(gl.MAX_TEXTURE_SIZE) as number)
  gl.activeTexture(gl.TEXTURE3)
  const shadows = gl.createTexture()
  gl.bindTexture(gl.TEXTURE_2D, shadows)
  gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, side, side)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
  const frame = gl.createFramebuffer()
  gl.bindFramebuffer(gl.FRAMEBUFFER, frame)
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, shadows, 0)
  gl.enable(gl.DEPTH_TEST)
  gl.viewport(0, 0, side, side)
  gl.clear(gl.DEPTH_BUFFER_BIT)
  gl.useProgram(shadowProgram)
  gl.uniformMatrix4fv(gl.getUniformLocation(shadowProgram, "fromSun"), true, fromSun as number[])
  gl.enable(gl.POLYGON_OFFSET_FILL)
  gl.polygonOffset(1.5, 3)
  gl.drawElements(gl.TRIANGLES, things.triangles.length, gl.UNSIGNED_INT, 0)
  gl.disable(gl.POLYGON_OFFSET_FILL)
  gl.bindFramebuffer(gl.FRAMEBUFFER, null)
  gl.deleteFramebuffer(frame)
  gl.deleteBuffer(thingPoints)

  const uniforms = new Map<string, WebGLUniformLocation | null>()
  const at = (program: WebGLProgram, name: string) => {
    const key = `${program === landProgram ? "land" : "thing"}.${name}`
    if (!uniforms.has(key)) uniforms.set(key, gl.getUniformLocation(program, name))
    return uniforms.get(key)!
  }
  for (const program of [landProgram, thingProgram]) {
    gl.useProgram(program)
    gl.uniformMatrix4fv(at(program, "fromSun"), true, fromSun as number[])
    gl.uniform3fv(at(program, "sun"), SUN as unknown as number[])
    gl.uniform1i(at(program, "shadows"), 3)
  }
  gl.useProgram(landProgram)
  gl.uniform1i(at(landProgram, "ground"), 0)
  gl.uniform1i(at(landProgram, "places"), 1)
  gl.uniform1i(at(landProgram, "lit"), 2)
  gl.uniform1f(at(landProgram, "margin"), MARGIN)
  const base = (color: "BLUE" | "RED") =>
    content.objects.find((object) => object.glyph === "BASE")?.positions.find((spot) => spot.side === color)
  const [blue, red] = [base("BLUE"), base("RED")]
  gl.uniform3fv(at(landProgram, "bases"), [blue?.x ?? 8, blue?.y ?? 92, 0, red?.x ?? 92, red?.y ?? 8, 0])
  gl.clearColor(0, 0, 0, 0)
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)

  const paint = (view: Matrix, fade: number) => {
    gl.viewport(0, 0, canvas.width, canvas.height)
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
    // What stands on the ground first: the ground behind it then costs nothing.
    gl.useProgram(thingProgram)
    gl.uniformMatrix4fv(at(thingProgram, "view"), true, view as number[])
    gl.uniform3fv(at(thingProgram, "eye"), eyeOf(view))
    gl.uniform1f(at(thingProgram, "fade"), fade)
    gl.bindVertexArray(thingArray)
    gl.drawElements(gl.TRIANGLES, things.triangles.length, gl.UNSIGNED_INT, 0)
    gl.useProgram(landProgram)
    gl.uniformMatrix4fv(at(landProgram, "view"), true, view as number[])
    gl.uniform1f(at(landProgram, "fade"), fade)
    gl.uniform1i(at(landProgram, "water"), 0)
    gl.bindVertexArray(landArray)
    gl.drawElements(gl.TRIANGLES, land.triangles.length, gl.UNSIGNED_INT, 0)
    gl.enable(gl.BLEND)
    gl.uniform1i(at(landProgram, "water"), 1)
    gl.bindVertexArray(waterArray)
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
    gl.disable(gl.BLEND)
  }
  return {
    margin: MARGIN,
    draw: (view) => paint(view, MARGIN * 0.86),
    light: (picture) => lit && fillTexture(gl, 2, lit, picture),
    plan: (view, size) => snapshot(canvas, size, () => paint(view, MARGIN)),
    dispose: () => release(gl),
  }
}
