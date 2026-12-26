// What the towers and the bases shoot: a line of light from the head of each to the soldier it has picked, as the game
// draws it. Every shot is a bolt of its own that runs down the line and flashes where it strikes, at the moment the life
// of the soldier drops. Its width is one of the page and not of the map, so it is seen on the whole map too.

import { buildProgram } from "./gl-kit"
import type { Matrix } from "./relief-view"

/** How far the light of a line reaches to either side of it and past its ends, in pixels of the page. */
const GLOW = 15
/** From which part of the time between two shots on the next one is on its way. */
const LEAVES = 0.6

const VERTEX = `#version 300 es
in vec3 from;
in vec3 to;
/** The colour, and how much of the time to the next shot has passed. */
in vec4 tint;
uniform mat4 view;
/** The size of the drawing and how far the light reaches, in its own pixels. */
uniform vec2 screen;
uniform float glow;
/** Along the line from its start and beside it, both by how far the light reaches; and how long the line is so. */
out vec2 at;
flat out float reach;
flat out vec3 light;
flat out float loaded;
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
  light = tint.rgb;
  loaded = tint.w;
}`

const FRAGMENT = `#version 300 es
precision highp float;
in vec2 at;
flat in float reach;
flat in vec3 light;
flat in float loaded;
out vec4 color;
float spot(vec2 from, float size) { return exp(-dot(from, from) / (size * size)); }
void main() {
  float beside = length(vec2(at.x - clamp(at.x, 0., reach), at.y));
  float core = exp(-pow(beside / .08, 2.)) * .6;
  float shine = exp(-pow(beside / .3, 2.)) * .25;
  float flown = (loaded - ${LEAVES.toFixed(1)}) / ${(1 - LEAVES).toFixed(1)};
  float bolt = flown < 0. ? 0. : spot(vec2((at.x - flown * reach) * .45, at.y), .34);
  // Where it leaves the tower and where the last one struck, which fades.
  float ends = spot(at, .3) * .6 + spot(at - vec2(reach, 0.), .55) * exp(-loaded * 5.);
  float covers = min(1., core + shine + bolt + ends);
  color = vec4(mix(light, vec3(1.), min(1., core * .35 + bolt * .8 + ends * .45)) * covers, covers);
}`

/**
 * A line from the head of a tower to who it shoots, both in map units with their height, in a colour, and how much of
 * the time to the next shot has passed, from 0 to 1.
 */
export type Shot = readonly [from: readonly number[], to: readonly number[], tint: readonly number[], loaded: number]

export interface Shots {
  /** The lines of the next drawing. */
  aim: (shots: readonly Shot[]) => void
  paint: (view: Matrix) => void
}

export function createShots(gl: WebGL2RenderingContext): Shots | null {
  const program = buildProgram(gl, VERTEX, FRAGMENT)
  if (!program) return null
  const array = gl.createVertexArray()
  const lines = gl.createBuffer()
  gl.bindVertexArray(array)
  gl.bindBuffer(gl.ARRAY_BUFFER, lines)
  for (const [index, [name, wide]] of (
    [
      ["from", 3],
      ["to", 3],
      ["tint", 4],
    ] as const
  ).entries()) {
    const at = gl.getAttribLocation(program, name)
    gl.enableVertexAttribArray(at)
    gl.vertexAttribPointer(at, wide, gl.FLOAT, false, 40, index * 12)
    gl.vertexAttribDivisor(at, 1)
  }
  gl.bindVertexArray(null)
  const [viewAt, screenAt, glowAt] = ["view", "screen", "glow"].map((name) => gl.getUniformLocation(program, name))
  let count = 0
  return {
    aim(shots) {
      if (count || shots.length) {
        gl.bindBuffer(gl.ARRAY_BUFFER, lines)
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(shots.flat(2)), gl.DYNAMIC_DRAW)
      }
      count = shots.length
    },
    paint(view) {
      if (!count) return
      gl.useProgram(program)
      gl.uniformMatrix4fv(viewAt!, true, view as number[])
      gl.uniform2f(screenAt!, gl.drawingBufferWidth, gl.drawingBufferHeight)
      gl.uniform1f(glowAt!, GLOW * Math.min(window.devicePixelRatio || 1, 2))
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
