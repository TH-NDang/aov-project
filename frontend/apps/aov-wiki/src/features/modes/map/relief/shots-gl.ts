// What the towers and the bases shoot: a thin line of light from the head of each to the soldier it has picked, as the
// game draws it, with a bolt running down.

import { buildProgram } from "./gl-kit"
import type { Matrix } from "./relief-view"

/** How wide a line is on the page, its glow included, in pixels. */
const WIDE = 9

const VERTEX = `#version 300 es
in vec3 from;
in vec3 to;
in vec3 tint;
uniform mat4 view;
/** The size of the drawing and the width of a line, in its own pixels. */
uniform vec2 screen;
uniform float wide;
/** How far along the line, and how far beside it from -1 to 1. */
out vec2 at;
flat out vec3 light;
void main() {
  at = vec2(gl_VertexID >> 1, (gl_VertexID & 1) * 2 - 1);
  vec4 start = view * vec4(from, 1.);
  vec4 end = view * vec4(to, 1.);
  vec2 way = (end.xy / end.w - start.xy / start.w) * screen;
  vec2 beside = vec2(-way.y, way.x) / max(1., length(way));
  gl_Position = mix(start, end, at.x);
  gl_Position.xy += beside * at.y * wide / screen * gl_Position.w;
  light = tint;
}`

const FRAGMENT = `#version 300 es
precision highp float;
in vec2 at;
flat in vec3 light;
uniform float time;
out vec4 color;
void main() {
  float core = exp(-pow(at.y / .16, 2.));
  float glow = exp(-pow(at.y / .5, 2.)) * .4;
  float gone = at.x - fract(time * 1.6);
  float bolt = exp(-pow(gone / .08, 2.)) * exp(-pow(at.y / .45, 2.));
  float covers = min(1., core * .8 + glow + bolt);
  color = vec4(mix(light, vec3(1.), min(1., core * .45 + bolt)) * covers, covers);
}`

/** A line from the head of a tower to who it shoots, both in map units with their height, in a colour. */
export type Shot = readonly [from: readonly number[], to: readonly number[], tint: readonly number[]]

export interface Shots {
  /** The lines of the next drawing, and a clock in seconds for the bolts. */
  aim: (shots: readonly Shot[], seconds: number) => void
  paint: (view: Matrix) => void
}

export function createShots(gl: WebGL2RenderingContext): Shots | null {
  const program = buildProgram(gl, VERTEX, FRAGMENT)
  if (!program) return null
  const array = gl.createVertexArray()
  const lines = gl.createBuffer()
  gl.bindVertexArray(array)
  gl.bindBuffer(gl.ARRAY_BUFFER, lines)
  for (const [index, name] of ["from", "to", "tint"].entries()) {
    const at = gl.getAttribLocation(program, name)
    gl.enableVertexAttribArray(at)
    gl.vertexAttribPointer(at, 3, gl.FLOAT, false, 36, index * 12)
    gl.vertexAttribDivisor(at, 1)
  }
  gl.bindVertexArray(null)
  const [viewAt, screenAt, wideAt, timeAt] = ["view", "screen", "wide", "time"].map((name) =>
    gl.getUniformLocation(program, name),
  )
  let [count, time] = [0, 0]
  return {
    aim(shots, seconds) {
      if (count || shots.length) {
        gl.bindBuffer(gl.ARRAY_BUFFER, lines)
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(shots.flat(2)), gl.DYNAMIC_DRAW)
      }
      count = shots.length
      time = seconds % 1000
    },
    paint(view) {
      if (!count) return
      gl.useProgram(program)
      gl.uniformMatrix4fv(viewAt!, true, view as number[])
      gl.uniform2f(screenAt!, gl.drawingBufferWidth, gl.drawingBufferHeight)
      gl.uniform1f(wideAt!, WIDE * Math.min(window.devicePixelRatio || 1, 2))
      gl.uniform1f(timeAt!, time)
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
