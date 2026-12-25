// The way of a role from its base to its place, as the game shows it when it deals out the roles: a ribbon of gold light
// that shoots along the ground and then keeps flowing. It lies just over the floor, so what stands there hides it. The way
// to a place the player could take instead is a row of dashes.

import { alongPath, type MapPoint } from "@aov/ui/lib/battle-map"
import type { LitWay } from "@aov/ui/lib/map-roles"
import { lengthOf } from "@aov/ui/lib/map-waves"
import { buildProgram } from "./gl-kit"
import type { Matrix } from "./relief-view"

/** How far the light reaches to either side of the way, and how high over the floor it lies, in map units. */
const REACH = 2.6
const OVER = 0.12
/** Pieces the ribbon is made of. */
const PIECES = 160
const CORNERS = 2 * (PIECES + 1)

const VERTEX = `#version 300 es
in vec4 spot;
uniform mat4 view;
out vec2 at;
void main() {
  gl_Position = view * vec4(spot.xy, ${OVER}, 1.);
  at = spot.zw;
}`

// Three fine threads wind around a bright core. All meet at both ends, and light runs along them towards the place.
const FRAGMENT = `#version 300 es
precision highp float;
/** How far along the way in map units, and how far beside it from -1 to 1. */
in vec2 at;
uniform float reach;
uniform float grown;
uniform float time;
/** 1 for a way that could be taken instead. */
uniform float other;
out vec4 color;
const vec3 GOLD = vec3(1., .74, .22);
float thread(float beside, float wide) {
  float off = beside / wide;
  return exp(-off * off);
}
void main() {
  float share = at.x / reach;
  float open = smoothstep(0., .16, share) * (1. - smoothstep(.86, 1., share));
  float side = at.y;
  float head = grown * (reach + 6.);
  float there = 1. - smoothstep(head - 1.5, head, at.x);
  float swing = open * .30;
  float a = sin(at.x * .21 - time * 1.3) * swing;
  float b = sin(at.x * .16 - time * .9 + 2.1) * swing * 1.25;
  float c = sin(at.x * .27 - time * 1.7 + 4.2) * swing * .8;
  float threads = thread(side - a, .055) + thread(side - b, .045) * .75 + thread(side - c, .045) * .75;
  float core = thread(side - (a + b + c) * .33, .12);
  float glow = thread(side, .42);
  // Pulses that run ahead, and the bright tip while it still grows.
  float run = pow(.5 + .5 * sin(at.x * .42 - time * 5.), 6.);
  float tip = exp(-max(0., head - at.x) * .22) * step(at.x, head) * (1. - smoothstep(.92, 1., grown));
  float bright = threads * (.75 + .5 * run) + core * (.55 + .7 * run + tip);
  vec3 light = GOLD * (glow * (.42 + .3 * tip) + bright * .95) + vec3(1., .95, .72) * bright * bright * .2;
  float covers = clamp(glow * .34 + bright * .85, 0., 1.);
  float beat = abs(fract((at.x - time * 1.6) / 3.4) - .5);
  float dash = thread(side, .1) * (1. - smoothstep(.27, .33, beat));
  light = mix(light, vec3(1., .86, .5) * dash * .8, other);
  covers = mix(covers, dash * .8, other);
  color = vec4(min(light, vec3(1.)), covers) * there * (1. - smoothstep(.8, 1., abs(side)));
}`

export interface Beam {
  /** Lays the light along these ways; none takes it away. */
  lay: (ways: readonly LitWay[]) => void
  /** How much of it is there from 0 to 1, and a clock in seconds for its flow. */
  flow: (grown: number, time: number) => void
  paint: (view: Matrix) => void
}

/** The corners of the ribbon along a way, each with how far along and beside it, and the length of the way. */
function ribbon(way: readonly MapPoint[]) {
  const long = lengthOf(way)
  const values = Array.from({ length: PIECES + 1 }, (_, piece) => {
    const share = piece / PIECES
    const { x, y } = alongPath(way, share)
    const [before, after] = [alongPath(way, Math.max(0, share - 0.01)), alongPath(way, Math.min(1, share + 0.01))]
    const step = Math.hypot(after.x - before.x, after.y - before.y) || 1
    const [across, down] = [(-(after.y - before.y) / step) * REACH, ((after.x - before.x) / step) * REACH]
    return [x + across, y + down, share * long, 1, x - across, y - down, share * long, -1]
  }).flat()
  return { long, values }
}

export function createBeam(gl: WebGL2RenderingContext): Beam | null {
  const program = buildProgram(gl, VERTEX, FRAGMENT)
  if (!program) return null
  const array = gl.createVertexArray()
  const corners = gl.createBuffer()
  gl.bindVertexArray(array)
  gl.bindBuffer(gl.ARRAY_BUFFER, corners)
  const at = gl.getAttribLocation(program, "spot")
  gl.enableVertexAttribArray(at)
  gl.vertexAttribPointer(at, 4, gl.FLOAT, false, 0, 0)
  gl.bindVertexArray(null)
  const uniform = (name: string) => gl.getUniformLocation(program, name)
  const [viewAt, longAt, grownAt, timeAt, otherAt] = ["view", "reach", "grown", "time", "other"].map(uniform)
  let laid: { long: number; other: boolean }[] = []
  let now = { grown: 1, time: 0 }
  return {
    lay(ways) {
      // The way taken is painted last, over what the others share with it.
      const drawn = ways.filter(({ way }) => way.length > 1).sort((a, b) => Number(b.other) - Number(a.other))
      const ribbons = drawn.map(({ way }) => ribbon(way))
      laid = drawn.map(({ other }, index) => ({ other, long: ribbons[index]!.long }))
      gl.bindBuffer(gl.ARRAY_BUFFER, corners)
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(ribbons.flatMap(({ values }) => values)), gl.STATIC_DRAW)
    },
    flow(grown, time) {
      now = { grown, time }
    },
    paint(view) {
      if (!laid.length || now.grown <= 0) return
      gl.useProgram(program)
      gl.uniformMatrix4fv(viewAt!, true, view as number[])
      gl.uniform1f(grownAt!, now.grown)
      gl.uniform1f(timeAt!, now.time)
      gl.bindVertexArray(array)
      gl.enable(gl.BLEND)
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
      gl.depthMask(false)
      laid.forEach(({ long, other }, index) => {
        gl.uniform1f(longAt!, long)
        gl.uniform1f(otherAt!, other ? 1 : 0)
        gl.drawArrays(gl.TRIANGLE_STRIP, index * CORNERS, CORNERS)
      })
      gl.depthMask(true)
      gl.disable(gl.BLEND)
      gl.bindVertexArray(null)
    },
  }
}
