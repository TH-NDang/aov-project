// The soldiers on the lanes and the ruins of the towers they broke, drawn over the ground of either look. There are up
// to two hundred of them and they move all the time, so every kind is drawn in one go and none throws a true shadow.

import { refOf, type MapContent } from "@aov/ui/lib/battle-map"
import type { Soldier } from "@aov/ui/lib/map-march"
import { GROWN } from "./crowd-size"
import { buildProgram } from "./gl-kit"
import { eyeOf, type Matrix } from "./relief-view"
import { createLives } from "./life-gl"
import { createShots } from "./shots-gl"
import { SIGHT_FRAGMENT, type Sight } from "./sight-gl"
import { RUIN, type SoldierFigure } from "./model/soldiers"

const VERTEX = `#version 300 es
in vec3 point;
in vec4 normal;
in vec4 paint;
/** The foot, and which way it looks. */
in vec4 spot;
/** Its size, how much of it is there, where it is in its step or blow, and whether it fights. */
in vec4 pose;
uniform mat4 view;
${GROWN}
out vec3 place;
out vec3 faces;
out vec4 look;
flat out int kind;
void main() {
  float beat = sin(pose.z);
  vec3 body = point * pose.x * grown(view * vec4(spot.xyz, 1.)) * mix(.35, 1., pose.y);
  // It rocks from foot to foot on its way, throws itself forward in the fight, and falls on its back.
  float roll = beat * .10 * (1. - pose.w);
  float fall = -(1. - pose.y) * 1.1;
  float lean = fall + max(0., beat) * .30 * pose.w;
  body = vec3(body.x * cos(roll) + body.z * sin(roll), body.y, body.z * cos(roll) - body.x * sin(roll));
  body = vec3(body.x, body.y * cos(lean) + body.z * sin(lean), body.z * cos(lean) - body.y * sin(lean));
  body.z += abs(beat) * .07 * (1. - pose.w);
  body.y += max(0., beat) * .22 * pose.w;
  float c = cos(spot.w);
  float s = sin(spot.w);
  place = vec3(body.x * c - body.y * s, body.x * s + body.y * c, body.z) + spot.xyz;
  faces = vec3(normal.x * c - normal.y * s, normal.x * s + normal.y * c, normal.z);
  gl_Position = view * vec4(place, 1.);
  look = paint;
  kind = int(normal.w * 127. + .5);
}`

// The light of the model's figures, without its shadows and its stone.
const FRAGMENT = `#version 300 es
precision highp float;
precision highp int;
in vec3 place;
in vec3 faces;
in vec4 look;
flat in int kind;
uniform vec3 eye;
out vec4 color;
const vec3 SUN = vec3(-.553, .143, .821);
${SIGHT_FRAGMENT}
void main() {
  vec3 toEye = normalize(eye - place);
  vec3 n = normalize(faces);
  if (kind == 3) {
    n = normalize(cross(dFdx(place), dFdy(place)));
    if (dot(n, toEye) < 0.) n = -n;
  }
  vec3 paint = look.rgb;
  vec3 sky = mix(vec3(.38, .43, .54), vec3(.66, .72, .82), n.z * .5 + .5);
  float front = max(0., dot(n, normalize(vec3(-.25, .8, .5))));
  vec3 seen = paint * (sky * .92 + vec3(.26, .25, .24) * front + vec3(1., .94, .82) * max(0., dot(n, SUN)) * .55);
  seen += pow(max(0., dot(n, normalize(SUN + toEye))), 26.) * .22;
  seen += pow(1. - max(0., dot(n, toEye)), 3.) * paint * .3;
  color = vec4(inSight(mix(seen, min(vec3(1.), paint * 1.15 + .08), look.a), place.xy), 1.);
}`

// A soft disc in the colour of the side under each of them: it holds them to the ground and tells whose they are.
const DISC_VERTEX = `#version 300 es
in vec4 spot;
in vec4 pose;
uniform mat4 view;
uniform vec3 side;
${GROWN}
out vec2 at;
out float shown;
flat out vec3 tint;
void main() {
  at = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2. - 1.;
  float size = pose.x * grown(view * vec4(spot.xyz, 1.)) * .82;
  gl_Position = view * vec4(spot.xy + (at + vec2(.12, 0.)) * size, spot.z + .03, 1.);
  shown = pose.y;
  tint = side;
}`

const DISC_FRAGMENT = `#version 300 es
precision highp float;
in vec2 at;
in float shown;
flat in vec3 tint;
out vec4 color;
void main() {
  float far = length(at);
  float ring = smoothstep(.62, .78, far) * (1. - smoothstep(.86, 1., far));
  float dark = (1. - smoothstep(.2, .85, far)) * .5;
  float covers = max(ring, dark) * shown;
  color = vec4(tint * ring * shown, covers);
}`

const TINTS = { blue: [0.45, 0.78, 1], red: [1, 0.42, 0.34] } as const

/** How many numbers a soldier takes: where it stands and which way, then its pose. */
const WIDE = 8

/** Where a line of fire leaves a tower or a base and where it meets a soldier, in map units over the ground. */
const MUZZLE = 4.6
const CHEST = 0.8
/** How high the head of a soldier of common size is over its foot. */
const HEAD = 2.3

/** How fast legs go over the ground, and how fast blows fall, in turns of the sine a unit walked and a second. */
const STEPS = 3.4
const BLOWS = 7

export interface Crowd {
  /** The soldiers of the next drawing, at a time of the match. */
  march: (soldiers: readonly Soldier[], seconds: number) => void
  /** How much is left of each tower, by its place, and which of them leave a ruin; what is not named stands. */
  fell: (towers: ReadonlyMap<string, number>, ruins: ReadonlySet<string>) => void
  paint: (view: Matrix) => void
  /** Draws what the towers shoot and the life of who is hit, over all that stands on the ground. */
  shoot: (view: Matrix) => void
}

export function createCrowd(
  gl: WebGL2RenderingContext,
  content: Pick<MapContent, "objects">,
  figures: readonly SoldierFigure[],
  heightAt: (x: number, y: number) => number,
  sight: Sight,
): Crowd | null {
  const program = buildProgram(gl, VERTEX, FRAGMENT)
  const disc = buildProgram(gl, DISC_VERTEX, DISC_FRAGMENT)
  if (!program || !disc) return null

  /** Points an attribute at each soldier instead of each corner. */
  const perSoldier = (of: WebGLProgram, name: string, offset: number) => {
    const at = gl.getAttribLocation(of, name)
    if (at < 0) return
    gl.enableVertexAttribArray(at)
    gl.vertexAttribPointer(at, 4, gl.FLOAT, false, WIDE * 4, offset)
    gl.vertexAttribDivisor(at, 1)
  }
  const kinds = new Map(
    figures.map(({ key, things, size }) => {
      const [bodies, discs] = [gl.createVertexArray(), gl.createVertexArray()]
      const placed = gl.createBuffer()
      gl.bindVertexArray(bodies)
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
      gl.bufferData(gl.ARRAY_BUFFER, new Uint8Array(things.points), gl.STATIC_DRAW)
      for (const [name, wide, kind, offset] of [
        ["point", 3, gl.FLOAT, 0],
        ["normal", 4, gl.BYTE, 12],
        ["paint", 4, gl.UNSIGNED_BYTE, 16],
      ] as const) {
        const at = gl.getAttribLocation(program, name)
        gl.enableVertexAttribArray(at)
        gl.vertexAttribPointer(at, wide, kind, kind !== gl.FLOAT, 20, offset)
      }
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer())
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, things.triangles, gl.STATIC_DRAW)
      gl.bindBuffer(gl.ARRAY_BUFFER, placed)
      perSoldier(program, "spot", 0)
      perSoldier(program, "pose", 16)
      gl.bindVertexArray(discs)
      perSoldier(disc, "spot", 0)
      perSoldier(disc, "pose", 16)
      gl.bindVertexArray(null)
      const tint = TINTS[key.endsWith(".red") ? "red" : "blue"]
      const kind = { bodies, discs, placed, tint, size, corners: things.triangles.length, count: 0 }
      return [key, kind] as const
    }),
  )

  const set = (key: string, values: readonly number[]) => {
    const kind = kinds.get(key)
    if (!kind) return
    kind.count = values.length / WIDE
    if (!kind.count) return
    gl.bindBuffer(gl.ARRAY_BUFFER, kind.placed)
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(values), gl.DYNAMIC_DRAW)
  }
  const colorOf = (side: string | null | undefined) => (side === "RED" ? "red" : "blue")
  const towers = content.objects
    .filter(({ glyph }) => glyph === "TOWER")
    .flatMap(({ code, positions }) => positions.map((spot) => ({ ...spot, ref: refOf(code, spot.key) })))
  const viewAt = gl.getUniformLocation(program, "view")
  const eyeAt = gl.getUniformLocation(program, "eye")
  const discViewAt = gl.getUniformLocation(disc, "view")
  const sideAt = gl.getUniformLocation(disc, "side")
  const acrossAt = gl.getUniformLocation(program, "across")
  const discAcrossAt = gl.getUniformLocation(disc, "across")
  /** The pixels of the page, not of the screen, that a unit one away from the eye takes. */
  const acrossOf = (view: Matrix) => {
    const dense = Math.min(window.devicePixelRatio || 1, 2)
    return (Math.hypot(view[0]!, view[1]!, view[2]!) * gl.drawingBufferWidth) / 2 / dense
  }
  const readSight = sight.readerOf(program)
  const shots = createShots(gl)
  const lives = createLives(gl)

  return {
    march(soldiers, seconds) {
      const lines = new Map<string, number[]>(
        [...kinds.keys()].filter((key) => !key.startsWith(RUIN)).map((k) => [k, []]),
      )
      for (const [index, { code, side, x, y, turn, shown, stride, fighting }] of soldiers.entries()) {
        const key = `${code}.${colorOf(side)}`
        const step = fighting ? seconds * BLOWS + index * 1.7 : stride * STEPS + index
        const size = kinds.get(key)?.size ?? 1
        lines.get(key)?.push(x, y, heightAt(x, y), (turn * Math.PI) / 180, size, shown, step, fighting ? 1 : 0)
      }
      for (const [key, values] of lines) set(key, values)
      const aimed = soldiers.flatMap(({ x, y, shotBy, shown }) =>
        shotBy && shown > 0.5
          ? [
              [
                [shotBy.x, shotBy.y, heightAt(shotBy.x, shotBy.y) + MUZZLE],
                [x, y, heightAt(x, y) + CHEST],
                TINTS[colorOf(shotBy.side)],
              ] as const,
            ]
          : [],
      )
      shots?.aim(aimed, seconds)
      lives?.show(
        soldiers
          .filter(({ left, shown }) => left > 0 && left < 1 && shown === 1)
          .map(({ code, side, x, y, left }) => {
            const color = colorOf(side)
            const tall = HEAD * (kinds.get(`${code}.${color}`)?.size ?? 1)
            return [[x, y, heightAt(x, y)], left, TINTS[color], tall]
          }),
      )
    },
    fell(left, ruins) {
      for (const color of ["blue", "red"])
        set(
          `${RUIN}.${color}`,
          towers.flatMap(({ ref, side, x, y }) => {
            const gone = ruins.has(ref) ? 1 - (left.get(ref) ?? 1) : 0
            return colorOf(side) === color && gone > 0 ? [x, y, heightAt(x, y) - (1 - gone), 0, 1, 1, 0, 0] : []
          }),
        )
    },
    paint(view) {
      const there = [...kinds].filter(([, { count }]) => count > 0)
      if (!there.length) return
      gl.useProgram(program)
      gl.uniformMatrix4fv(viewAt, true, view as number[])
      gl.uniform3fv(eyeAt, eyeOf(view))
      readSight()
      const across = acrossOf(view)
      for (const [key, { bodies, corners, count }] of there) {
        // What is left of a tower keeps its size.
        gl.uniform1f(acrossAt, key.startsWith(RUIN) ? 1e6 : across)
        gl.bindVertexArray(bodies)
        gl.drawElementsInstanced(gl.TRIANGLES, corners, gl.UNSIGNED_INT, 0, count)
      }
      gl.useProgram(disc)
      gl.uniformMatrix4fv(discViewAt, true, view as number[])
      gl.uniform1f(discAcrossAt, across)
      gl.enable(gl.BLEND)
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
      gl.depthMask(false)
      for (const [key, { discs, tint, count }] of there) {
        if (key.startsWith(RUIN)) continue
        gl.uniform3fv(sideAt, tint)
        gl.bindVertexArray(discs)
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count)
      }
      gl.depthMask(true)
      gl.disable(gl.BLEND)
      gl.bindVertexArray(null)
    },
    shoot(view) {
      shots?.paint(view)
      lives?.paint(view, acrossOf(view))
    },
  }
}
