import type { MapContent, MapRelief } from "@aov/ui/lib/battle-map"
import {
  attribute,
  buildProgram,
  columns,
  fillTexture,
  openCanvas,
  pictureTexture,
  release,
  type ReliefRenderer,
  type StandingFigure,
  type WalkingFigure,
} from "../gl-kit"
import { createBeam } from "../beam-gl"
import { createClearing } from "../clearing-gl"
import { createCrowd } from "../crowd-gl"
import { createSight } from "../sight-gl"
import { heightAt, type Ground, type Heights } from "../relief-ground"
import { eyeOf, type Matrix } from "../relief-view"
import { groundHeight, MARGIN, readField } from "./fields"
import type { Model, Settled } from "./build-model"
import { bushPlace, giantOf, lateKey } from "./cast"
import { unit, type Vec } from "./mesh"
import type { SoldierFigure } from "./soldiers"
import type { Things } from "./things"
import {
  LAND_FRAGMENT,
  LAND_VERTEX,
  PICTURED_FRAGMENT,
  PICTURED_VERTEX,
  SHADOW_FRAGMENT,
  SHADOW_VERTEX,
  THING_FRAGMENT,
  THING_VERTEX,
} from "./shaders"

/** The sun stands over the left edge of the map, so shadows fall to the right as they do in the game. */
const SUN: Vec = unit([-0.62, 0.16, 0.92])
/** The side of the shadow picture. */
const SHADOW_SIDE = 4096
/** How far a big monster of the model reaches up the screen from its spot, in map units, from any side. */
const GIANT_HEAD = 6.5

/** How far down a tower goes when it falls, in map units: its whole height. */
const TOWER = 7

/** How far down the blades of the bushes go when they are turned off: the tallest over the highest ground. */
const GRASS = 4

/** A figure of the model in its place, named by its key. */
interface Upright extends StandingFigure {
  sunk?: number
  turn?: number
}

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

/** The ground of a map that has pictures of it with nothing standing on it, and those pictures. */
export interface Pictured {
  relief: MapRelief
  heights: Heights
  ground: Ground
  pictures: readonly ImageBitmap[]
}

/**
 * The look drawn by ourselves: buildings and creatures as one lit model. They stand on the game's own ground where the
 * map has bare pictures of it, else on ground, stones and grass drawn from its outlines.
 */
export function createModelRenderer(
  canvas: HTMLCanvasElement,
  content: MapContent,
  { drawn, things, grass, figures, settled }: Model,
  soldiers: readonly SoldierFigure[],
  pictured?: Pictured | null,
): ReliefRenderer | null {
  const gl = openCanvas(canvas)
  if (!gl) return null
  const landProgram = pictured
    ? buildProgram(gl, PICTURED_VERTEX, PICTURED_FRAGMENT)
    : buildProgram(gl, LAND_VERTEX, LAND_FRAGMENT)
  const margin = pictured?.relief.margin ?? MARGIN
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
  const land = pictured?.ground ?? drawn?.land
  if (!land) return null
  attribute(gl, landProgram, "point", land.points, 3)
  if (pictured) attribute(gl, landProgram, "hidden", pictured.ground.hidden, 1)
  buffer(gl.ELEMENT_ARRAY_BUFFER, land.triangles)
  const waterArray = gl.createVertexArray()
  gl.bindVertexArray(waterArray)
  const far = 100 + MARGIN
  buffer(
    gl.ARRAY_BUFFER,
    new Float32Array([-MARGIN, -MARGIN, WATER, far, -MARGIN, WATER, -MARGIN, far, WATER, far, far, WATER]),
  )
  point(landProgram, "point", 3, gl.FLOAT, 0, 0)
  // Everything that stands on it: place, normal with the kind of paint, colour with its glow; 20 bytes a point. The
  // second array reads only the places, for the shadow the figures throw.
  const upload = ({ points, triangles }: Things) => {
    const [corners, order] = [gl.createBuffer(), gl.createBuffer()]
    const [lit, dark] = [gl.createVertexArray(), gl.createVertexArray()]
    gl.bindVertexArray(lit)
    gl.bindBuffer(gl.ARRAY_BUFFER, corners)
    gl.bufferData(gl.ARRAY_BUFFER, new Uint8Array(points), gl.STATIC_DRAW)
    point(thingProgram, "point", 3, gl.FLOAT, 20, 0)
    point(thingProgram, "normal", 4, gl.BYTE, 20, 12)
    point(thingProgram, "paint", 4, gl.UNSIGNED_BYTE, 20, 16)
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, order)
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, triangles, gl.STATIC_DRAW)
    gl.bindVertexArray(dark)
    gl.bindBuffer(gl.ARRAY_BUFFER, corners)
    point(shadowProgram, "point", 3, gl.FLOAT, 20, 0)
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, order)
    return { lit, dark, count: triangles.length }
  }
  const fixed = upload(things)
  const blades = upload(grass)
  const uploaded = new Map(figures.map((figure) => [figure.key, upload(figure.things)]))
  const highAt = (x: number, y: number) =>
    pictured ? heightAt(pictured.heights, x, y) : drawn ? groundHeight(readField(drawn.fields, "ground", 0, x, y)) : 0
  /** Where a figure stands; a tower that falls goes down into the ground. */
  const footOf = ({ x, y, sunk = 0 }: Upright): Vec => [x, y, Math.max(-0.25, highAt(x, y)) - sunk]
  /** How each big monster looks in its pit: one on its way turns on from there. */
  const looks = new Map(content.objects.map((object) => [object.code, giantOf(object)?.turn ?? 0]))
  const poseOf = ({ code, turn }: Upright): [number, number] => {
    const round = turn == null ? 0 : ((turn - (looks.get(code) ?? 0)) * Math.PI) / 180
    return [Math.cos(round), Math.sin(round)]
  }
  const sight = createSight(gl)
  const lightLand = sight.readerOf(landProgram)
  const lightThings = sight.readerOf(thingProgram)
  const crowd = createCrowd(gl, content, soldiers, highAt, sight)

  const field = (unitAt: number, size: number, values: Float32Array) => {
    gl.activeTexture(gl.TEXTURE0 + unitAt)
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, size, size, 0, gl.RGBA, gl.FLOAT, values)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
  }
  if (pictured) {
    pictureTexture(gl, 0, pictured.pictures[0]!)
    pictureTexture(gl, 1, pictured.pictures[1] ?? pictured.pictures[0]!)
  } else if (drawn) {
    field(0, drawn.fields.size, drawn.fields.ground)
    field(1, drawn.fields.size, drawn.fields.places)
  }
  const lit = pictureTexture(gl, 2, null)

  // The shadows of what stands are drawn again only when a tower or a monster comes or goes. One on its way throws its
  // own into a copy of them, which costs nothing beside drawing them all.
  const fromSun = sunMatrix()
  const side = Math.min(SHADOW_SIDE, gl.getParameter(gl.MAX_TEXTURE_SIZE) as number)
  gl.activeTexture(gl.TEXTURE3)
  const shadowPicture = () => {
    const picture = gl.createTexture()
    gl.bindTexture(gl.TEXTURE_2D, picture)
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, side, side)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
    const frame = gl.createFramebuffer()
    gl.bindFramebuffer(gl.FRAMEBUFFER, frame)
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, picture, 0)
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    return { picture, frame }
  }
  const still = shadowPicture()
  /** Made for the first monster that walks. */
  let moving: typeof still | null = null
  gl.enable(gl.DEPTH_TEST)
  gl.useProgram(shadowProgram)
  gl.uniformMatrix4fv(gl.getUniformLocation(shadowProgram, "fromSun"), true, fromSun as number[])
  const shadowFoot = gl.getUniformLocation(shadowProgram, "foot")
  const shadowPose = gl.getUniformLocation(shadowProgram, "pose")
  let standing: readonly StandingFigure[] = []
  let walking: WalkingFigure | null = null
  let left: ReadonlyMap<string, number> = new Map()
  const bushes = bushPlace(content)
  /** How much of the bushes stands. */
  const grown = () => left.get(bushes ?? "") ?? 1
  let cast: string | null = null
  const upright = ({ key, x, y, ref, tower }: Settled): Upright => {
    const shown = left.get(ref) ?? 1
    return tower ? { code: key, x, y, shown: Math.ceil(shown), sunk: (1 - shown) * TOWER } : { code: key, x, y, shown }
  }
  const throws = ({ shown, sunk = 0 }: Upright) => shown > 0.3 && sunk < TOWER / 2
  /** Draws into a picture of shadows with what `draw` sends. */
  const intoShadows = (frame: WebGLFramebuffer, draw: () => void) => {
    gl.bindFramebuffer(gl.FRAMEBUFFER, frame)
    gl.viewport(0, 0, side, side)
    gl.useProgram(shadowProgram)
    gl.enable(gl.POLYGON_OFFSET_FILL)
    gl.polygonOffset(1.5, 3)
    draw()
    gl.disable(gl.POLYGON_OFFSET_FILL)
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
  }
  const throwShadow = (figure: Upright) => {
    const monster = uploaded.get(figure.code)
    if (!monster) return
    gl.uniform3fv(shadowFoot, footOf({ ...figure, sunk: 0 }))
    gl.uniform2fv(shadowPose, poseOf(figure))
    gl.bindVertexArray(monster.dark)
    gl.drawElements(gl.TRIANGLES, monster.count, gl.UNSIGNED_INT, 0)
  }
  const castShadows = (there: readonly Upright[]) => {
    const throwing = there.filter(throws)
    const mown = grown() < 0.5
    const now = [mown, ...throwing.map(({ code, x, y }) => `${code} ${x} ${y}`)].join()
    if (now !== cast) {
      cast = now
      intoShadows(still.frame, () => {
        gl.clear(gl.DEPTH_BUFFER_BIT)
        gl.uniform3f(shadowFoot, 0, 0, 0)
        gl.uniform2f(shadowPose, 1, 0)
        for (const { dark, count } of mown ? [fixed] : [fixed, blades]) {
          gl.bindVertexArray(dark)
          gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_INT, 0)
        }
        throwing.forEach(throwShadow)
      })
    }
    const walker = walking && throws(walking) ? walking : null
    gl.activeTexture(gl.TEXTURE3)
    if (walker) {
      moving ??= shadowPicture()
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, still.frame)
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, moving.frame)
      gl.blitFramebuffer(0, 0, side, side, 0, 0, side, side, gl.DEPTH_BUFFER_BIT, gl.NEAREST)
      intoShadows(moving.frame, () => throwShadow(walker))
    }
    gl.bindTexture(gl.TEXTURE_2D, walker ? moving!.picture : still.picture)
  }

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
  gl.uniform1i(at(landProgram, pictured ? "firstPicture" : "ground"), 0)
  gl.uniform1i(at(landProgram, pictured ? "secondPicture" : "places"), 1)
  gl.uniform1i(at(landProgram, "lit"), 2)
  gl.uniform1f(at(landProgram, "margin"), margin)
  if (pictured) {
    const [first, second = first] = pictured.relief.pictures
    gl.uniformMatrix4x3fv(at(landProgram, "first"), false, columns(first!.camera))
    gl.uniformMatrix4x3fv(at(landProgram, "second"), false, columns(second!.camera))
    gl.useProgram(thingProgram)
    gl.uniform1i(at(thingProgram, "firstPicture"), 0)
    gl.uniformMatrix4x3fv(at(thingProgram, "first"), false, columns(first!.camera))
    gl.useProgram(landProgram)
  }
  const base = (color: "BLUE" | "RED") =>
    content.objects.find((object) => object.glyph === "BASE")?.positions.find((spot) => spot.side === color)
  const [blue, red] = [base("BLUE"), base("RED")]
  gl.uniform3fv(at(landProgram, "bases"), [blue?.x ?? 8, blue?.y ?? 92, 0, red?.x ?? 92, red?.y ?? 8, 0])
  gl.clearColor(0, 0, 0, 0)
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)

  const clear =
    pictured &&
    createClearing(gl, landProgram, landArray, content, pictured.heights, {
      picture: pictured.pictures[0]!,
      camera: pictured.relief.pictures[0]!.camera,
    })

  const beam = createBeam(gl)

  const drawFigure = (figure: Upright) => {
    const monster = uploaded.get(figure.code)
    if (!monster) return
    gl.uniform3fv(at(thingProgram, "foot"), footOf(figure))
    gl.uniform2fv(at(thingProgram, "pose"), poseOf(figure))
    gl.bindVertexArray(monster.lit)
    gl.drawElements(gl.TRIANGLES, monster.count, gl.UNSIGNED_INT, 0)
  }
  /** A monster that is not there for certain lets the ground through, but never its own far side. */
  const drawFaint = (figure: Upright) => {
    gl.useProgram(thingProgram)
    gl.colorMask(false, false, false, false)
    drawFigure(figure)
    gl.colorMask(true, true, true, true)
    gl.enable(gl.BLEND)
    gl.blendFunc(gl.CONSTANT_ALPHA, gl.ONE_MINUS_CONSTANT_ALPHA)
    gl.blendColor(0, 0, 0, figure.shown)
    gl.depthFunc(gl.LEQUAL)
    drawFigure(figure)
    gl.depthFunc(gl.LESS)
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
    gl.disable(gl.BLEND)
  }

  const fade = margin * (pictured ? 0.55 : 0.86)
  const paint = (view: Matrix, behind: number) => {
    const stood = [...settled.map(upright), ...standing]
    castShadows(stood)
    const there = walking ? [...stood, walking] : stood
    gl.viewport(0, 0, canvas.width, canvas.height)
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
    // What stands on the ground first: the ground behind it then costs nothing.
    gl.useProgram(thingProgram)
    gl.uniformMatrix4fv(at(thingProgram, "view"), true, view as number[])
    gl.uniform3fv(at(thingProgram, "eye"), eyeOf(view))
    gl.uniform1f(at(thingProgram, "fade"), fade)
    lightThings()
    gl.uniform3f(at(thingProgram, "foot"), 0, 0, 0)
    gl.uniform2f(at(thingProgram, "pose"), 1, 0)
    gl.bindVertexArray(fixed.lit)
    gl.drawElements(gl.TRIANGLES, fixed.count, gl.UNSIGNED_INT, 0)
    if (grown() > 0) {
      gl.uniform3f(at(thingProgram, "foot"), 0, 0, (grown() - 1) * GRASS)
      gl.bindVertexArray(blades.lit)
      gl.drawElements(gl.TRIANGLES, blades.count, gl.UNSIGNED_INT, 0)
    }
    for (const figure of there) if (figure.shown >= 1) drawFigure(figure)
    gl.useProgram(landProgram)
    gl.uniformMatrix4fv(at(landProgram, "view"), true, view as number[])
    gl.uniform1f(at(landProgram, "fade"), fade)
    gl.uniform1f(at(landProgram, "behind"), behind)
    gl.uniform1i(at(landProgram, "water"), 0)
    lightLand()
    clear?.(1 - grown())
    gl.bindVertexArray(landArray)
    gl.drawElements(gl.TRIANGLES, land.triangles.length, gl.UNSIGNED_INT, 0)
    if (!pictured) {
      gl.enable(gl.BLEND)
      gl.uniform1i(at(landProgram, "water"), 1)
      gl.bindVertexArray(waterArray)
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
      gl.disable(gl.BLEND)
    }
    beam?.paint(view)
    crowd?.paint(view)
    for (const figure of there) if (figure.shown > 0 && figure.shown < 1) drawFaint(figure)
    crowd?.shoot(view)
  }
  return {
    margin,
    draw: paint,
    headAt: () => GIANT_HEAD,
    stand: (monsters) => {
      standing = monsters.map((monster) => ({ ...monster, code: lateKey(monster.code, monster.side) }))
    },
    walk: (monster) => {
      walking = monster
    },
    thin: (next, ruins) => {
      left = next
      crowd?.fell(next, ruins)
    },
    lay: (ways) => beam?.lay(ways),
    flow: (grown, time) => beam?.flow(grown, time),
    see: sight.see,
    march: (walkers, seconds) => crowd?.march(walkers, seconds),
    light: (picture) => lit && fillTexture(gl, 2, lit, picture),
    dispose: () => release(gl),
  }
}
