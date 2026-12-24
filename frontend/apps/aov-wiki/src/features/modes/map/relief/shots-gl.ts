// What the towers and the bases shoot: a line of light from the head of each to the soldier it has picked, as the game
// draws it, with a bolt running down and a flash where it strikes. Its width is one of the page and not of the map, so
// it is seen on the whole map too.

import { buildProgram } from "./gl-kit"
import type { Matrix } from "./relief-view"

/** How far the light of a line reaches to either side of it and past its ends, in pixels of the page. */
const GLOW = 15

const VERTEX = `#version 300 es
in vec3 from;
in vec3 to;
in vec3 tint;
uniform mat4 view;
/** The size of the drawing and how far the light reaches, in its own pixels. */
uniform vec2 screen;
uniform float glow;
/** Along the line from its start and beside it, both by how far the light reaches; and how long the line is so. */
out vec2 at;
flat out float reach;
flat out vec3 light;
void main() {
  vec4 start = view * vec4(from, 1.);
  vec4 end = view * vec4(to, 1.);
  vec2 way = (end.xy / end.w - start.xy / start.w) * screen * .5;
  float size = max(1., length(way));
  vec2 along = way / size;
  bool last = (gl_VertexID >> 1) == 1;
  float side = float((gl_VertexID & 1) * 2 - 1);
  reach = size / glow;
  at = vec2(last ? reach + 1. : -1., side);
  gl_Position = last ? end : start;
  vec2 off = along * (last ? glow : -glow) + vec2(-along.y, along.x) * side * glow;
  gl_Position.xy += off / screen * 2. * gl_Position.w;
  light = tint;
}`

const FRAGMENT = `#version 300 es
precision highp float;
in vec2 at;
flat in float reach;
flat in vec3 light;
uniform float time;
out vec4 color;
float spot(vec2 from, float size) { return exp(-dot(from, from) / (size * size)); }
void main() {
  float beside = length(vec2(at.x - clamp(at.x, 0., reach), at.y));
  float core = exp(-pow(beside / .1, 2.));
  float shine = exp(-pow(beside / .38, 2.)) * .5;
  float bolt = spot(vec2((at.x - fract(time * 1.6) * reach) * .5, at.y), .26);
  // Where it leaves the tower and where it strikes, which beats.
  float ends = spot(at, .3) * .8 + spot(at - vec2(reach, 0.), .34 + .1 * sin(time * 20.));
  float covers = min(1., core + shine + bolt + ends);
  color = vec4(mix(light, vec3(1.), min(1., core * .35 + bolt * .8 + ends * .45)) * covers, covers);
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
  const [viewAt, screenAt, glowAt, timeAt] = ["view", "screen", "glow", "time"].map((name) =>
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
      gl.uniform1f(glowAt!, GLOW * Math.min(window.devicePixelRatio || 1, 2))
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
