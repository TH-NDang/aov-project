// The life of who is in a fight, as a bar over the head of each soldier who has been hit and over each tower in a siege,
// as the game draws it. What the last blow took stays pale for a moment. A bar grows with what it hangs over, but never
// gets too small to read.

import { BAR, GROWN } from "./crowd-size"
import { buildProgram } from "./gl-kit"
import type { Matrix } from "./relief-view"

const VERTEX = `#version 300 es
/** What it hangs over, and how high. */
in vec4 foot;
/** The colour of its side, and 1 for a tower. */
in vec4 look;
/** How much of its life is left, and was a moment ago. */
in vec2 life;
uniform mat4 view;
/** The size of the drawing, and how many of its pixels one of the page takes. */
uniform vec2 screen;
uniform float dense;
${GROWN}
/** Along and across the bar and its size, in pixels of the page. */
out vec2 at;
flat out vec2 size;
flat out vec2 left;
flat out vec3 light;
void main() {
  vec4 ground = view * vec4(foot.xyz, 1.);
  // Only soldiers are drawn larger from afar.
  float taller = look.w > .5 ? 1. : grown(ground);
  float wide = clamp(${BAR.wide.toFixed(1)} * taller * across / ground.w, ${BAR.pixels.map((most) => most.toFixed(1)).join(", ")});
  wide *= mix(1., ${BAR.stone.toFixed(1)}, look.w);
  size = floor(vec2(wide, max(4., wide * ${BAR.high.toFixed(2)})) + .5);
  vec2 corner = vec2(gl_VertexID & 1, gl_VertexID >> 1);
  gl_Position = view * vec4(foot.xy, foot.z + foot.w * taller, 1.);
  gl_Position.xy += (corner - vec2(.5, 0.)) * size * dense / screen * 2. * gl_Position.w;
  at = corner * size;
  left = life;
  light = look.rgb;
}`

const FRAGMENT = `#version 300 es
precision highp float;
in vec2 at;
flat in vec2 size;
flat in vec2 left;
flat in vec3 light;
out vec4 color;
void main() {
  vec2 rim = min(at, size - at);
  bool inside = min(rim.x, rim.y) > .9;
  float along = (at.x - 1.) / (size.x - 2.);
  vec4 empty = vec4(.03, .04, .06, 1.) * .8;
  color = !inside || along > left.y ? empty : along > left.x ? vec4(1., .95, .8, 1.) : vec4(light, 1.);
}`

/**
 * One bar: what it hangs over, how high, the colour of its side, 1 for a tower and 0 for a soldier, and how much of its
 * life is left and was a moment ago.
 */
export type Life = readonly [
  foot: readonly number[],
  high: number,
  tint: readonly number[],
  stone: number,
  left: number,
  had: number,
]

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
  for (const [index, [name, wide]] of (
    [
      ["foot", 4],
      ["look", 4],
      ["life", 2],
    ] as const
  ).entries()) {
    const at = gl.getAttribLocation(program, name)
    gl.enableVertexAttribArray(at)
    gl.vertexAttribPointer(at, wide, gl.FLOAT, false, 40, index * 16)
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
