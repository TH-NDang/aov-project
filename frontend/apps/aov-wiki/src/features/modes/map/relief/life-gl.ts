// The life of the soldiers in a fight, as a bar over the head of each who has been hit, as the game draws it. A bar grows
// with its soldier, but never gets too small to read.

import { GROWN } from "./crowd-size"
import { buildProgram } from "./gl-kit"
import type { Matrix } from "./relief-view"

/** How wide a bar is in map units, but between how many pixels of the page, and how high for its width. */
const WIDE = 1.5
const PIXELS = [16, 36] as const
const HIGH = 0.17

const VERTEX = `#version 300 es
/** The foot of a soldier, and how much of its life is left. */
in vec4 foot;
/** The colour of its side, and how high the bar hangs. */
in vec4 look;
uniform mat4 view;
/** The size of the drawing, and how many of its pixels one of the page takes. */
uniform vec2 screen;
uniform float dense;
${GROWN}
/** Along and across the bar and its size, in pixels of the page. */
out vec2 at;
flat out vec2 size;
flat out float left;
flat out vec3 light;
void main() {
  vec4 ground = view * vec4(foot.xyz, 1.);
  float taller = grown(ground);
  float wide = clamp(${WIDE.toFixed(1)} * taller * across / ground.w, ${PIXELS.map((most) => most.toFixed(1)).join(", ")});
  size = floor(vec2(wide, max(4., wide * ${HIGH.toFixed(2)})) + .5);
  vec2 corner = vec2(gl_VertexID & 1, gl_VertexID >> 1);
  gl_Position = view * vec4(foot.xy, foot.z + look.w * taller, 1.);
  gl_Position.xy += (corner - vec2(.5, 0.)) * size * dense / screen * 2. * gl_Position.w;
  at = corner * size;
  left = foot.w;
  light = look.rgb;
}`

const FRAGMENT = `#version 300 es
precision highp float;
in vec2 at;
flat in vec2 size;
flat in float left;
flat in vec3 light;
out vec4 color;
void main() {
  vec2 rim = min(at, size - at);
  bool inside = min(rim.x, rim.y) > .9;
  bool full = at.x - 1. < (size.x - 2.) * left;
  color = inside && full ? vec4(light, 1.) : vec4(.03, .04, .06, 1.) * .8;
}`

/** The bar of a soldier: its foot, how much of its life is left, the colour of its side, and how high the bar hangs. */
export type Life = readonly [foot: readonly number[], left: number, tint: readonly number[], tall: number]

export interface Lives {
  /** The bars of the next drawing. */
  show: (lives: readonly Life[]) => void
  /** Draws them, with the pixels a unit across takes one unit from the eye. */
  paint: (view: Matrix, across: number) => void
}

export function createLives(gl: WebGL2RenderingContext): Lives | null {
  const program = buildProgram(gl, VERTEX, FRAGMENT)
  if (!program) return null
  const array = gl.createVertexArray()
  const bars = gl.createBuffer()
  gl.bindVertexArray(array)
  gl.bindBuffer(gl.ARRAY_BUFFER, bars)
  for (const [index, name] of ["foot", "look"].entries()) {
    const at = gl.getAttribLocation(program, name)
    gl.enableVertexAttribArray(at)
    gl.vertexAttribPointer(at, 4, gl.FLOAT, false, 32, index * 16)
    gl.vertexAttribDivisor(at, 1)
  }
  gl.bindVertexArray(null)
  const [viewAt, screenAt, denseAt, acrossAt] = ["view", "screen", "dense", "across"].map((name) =>
    gl.getUniformLocation(program, name),
  )
  let count = 0
  return {
    show(lives) {
      if (count || lives.length) {
        gl.bindBuffer(gl.ARRAY_BUFFER, bars)
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(lives.flat(2)), gl.DYNAMIC_DRAW)
      }
      count = lives.length
    },
    paint(view, across) {
      if (!count) return
      gl.useProgram(program)
      gl.uniformMatrix4fv(viewAt!, true, view as number[])
      gl.uniform2f(screenAt!, gl.drawingBufferWidth, gl.drawingBufferHeight)
      gl.uniform1f(denseAt!, Math.min(window.devicePixelRatio || 1, 2))
      gl.uniform1f(acrossAt!, across)
      gl.bindVertexArray(array)
      gl.enable(gl.BLEND)
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
      gl.depthMask(false)
      gl.disable(gl.DEPTH_TEST)
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count)
      gl.enable(gl.DEPTH_TEST)
      gl.depthMask(true)
      gl.disable(gl.BLEND)
      gl.bindVertexArray(null)
    },
  }
}
