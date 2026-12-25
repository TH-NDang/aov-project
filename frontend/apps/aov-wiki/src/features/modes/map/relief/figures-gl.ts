import { refOf, type MapContent, type MapReliefFigure } from "@aov/ui/lib/battle-map"
import { buildProgram, pictureTexture, type StandingFigure, type WalkingFigure } from "./gl-kit"
import { giantOf } from "./model/cast"
import { along, eyeOf, type Matrix } from "./relief-view"
import { SIGHT_FRAGMENT, type Sight } from "./sight-gl"

const VERTEX = `#version 300 es
uniform mat4 corners;
out vec2 at;
void main() {
  gl_Position = corners[gl_VertexID];
  at = vec2(gl_VertexID & 1, gl_VertexID >> 1);
}`

const FRAGMENT = `#version 300 es
precision highp float;
in vec2 at;
uniform sampler2D picture;
uniform float shown;
uniform vec2 stands;
out vec4 color;
${SIGHT_FRAGMENT}
void main() {
  color = texture(picture, at) * shown;
  if (color.a > 0.) color.rgb = inSight(color.rgb / color.a, stands) * color.a;
}`

/** The pictures of the figures take turns in the unit after those of the ground. */
const UNIT = 3

/** A figure in its place, and how much of it shows from 0 to 1. */
interface Placed {
  figure: MapReliefFigure
  x: number
  y: number
  shown: number
  /** Which way one on its way looks, in degrees from facing the reader. */
  turn?: number
  /** The place of the map it belongs to, for what stays in one. */
  ref?: string
}

/** The towers, bases and small monsters that stay in their places through the match. */
const settled = (content: Pick<MapContent, "objects">, figures: readonly MapReliefFigure[]): Placed[] =>
  content.objects.flatMap((object) =>
    giantOf(object)
      ? []
      : object.positions.flatMap(({ x, y, side, key }) => {
          const figure = figures.find((one) => one.objectCode === object.code && (!one.side || one.side === side))
          return figure ? [{ figure, x, y, shown: 1, ref: refOf(object.code, key) }] : []
        }),
  )

/**
 * Towers and monsters cut out of game pictures, each standing on its foot and turned to the reader. A picture is read
 * when what it shows first stands somewhere; `changed` then asks for a new drawing. A flat picture
 * through the foot would sink into the floor in front of it, so all of it counts as standing a little nearer: only a
 * wall well before it hides it.
 */
export function createFigures(
  gl: WebGL2RenderingContext,
  content: Pick<MapContent, "objects">,
  figures: readonly MapReliefFigure[],
  heightAt: (x: number, y: number) => number,
  sight: Sight,
  read: (assetId: string) => Promise<ImageBitmap>,
  changed: () => void,
) {
  const program = figures.length ? buildProgram(gl, VERTEX, FRAGMENT) : null
  if (!program) return null
  // The corners come from the vertex number alone, so this keeps the ground's attributes out.
  const nothing = gl.createVertexArray()
  const cornersAt = gl.getUniformLocation(program, "corners")
  const pictureAt = gl.getUniformLocation(program, "picture")
  const shownAt = gl.getUniformLocation(program, "shown")
  const standsAt = gl.getUniformLocation(program, "stands")
  const readSight = sight.readerOf(program)
  /** By picture: the towers of a side share one. */
  const ready = new Map<string, { texture: WebGLTexture; tall: number } | null>()
  const pictureOf = ({ assetId }: MapReliefFigure) => (assetId && ready.get(assetId)) || null

  const load = async ({ assetId }: MapReliefFigure) => {
    if (!assetId || ready.has(assetId)) return
    ready.set(assetId, null)
    const picture = await read(assetId).catch(() => null)
    if (!picture || gl.isContextLost()) return
    ready.set(assetId, { texture: pictureTexture(gl, UNIT, picture), tall: picture.height / picture.width })
    picture.close()
    changed()
  }
  let still = settled(content, figures)
  for (const { figure } of still) void load(figure)
  /** What is settled stands already, whatever the board says of the camps. */
  const rests = new Set(still.map(({ figure }) => figure.objectCode))
  let standing: Placed[] = []
  let walking: Placed[] = []
  const asPlaced = ({ code, side: half, ...at }: StandingFigure): Placed[] => {
    const its = ({ objectCode, side }: MapReliefFigure) => objectCode === code && (!side || side === half)
    const figure = rests.has(code) ? undefined : figures.find(its)
    if (figure) void load(figure)
    return figure ? [{ figure, ...at }] : []
  }

  return {
    headAt(x: number, y: number) {
      const heads = [...still, ...standing, ...walking].map(({ figure, ...at }) => {
        const picture = pictureOf(figure)
        const here = Math.hypot(at.x - x, at.y - y) < 0.5
        return here && picture ? figure.footY * figure.width * picture.tall : 0
      })
      return Math.max(0, ...heads)
    },
    stand(next: readonly StandingFigure[]) {
      standing = next.flatMap(asPlaced)
    },
    walk(next: WalkingFigure | null) {
      walking = next ? asPlaced(next) : []
    },
    /** How much of the towers and the monsters of the jungle is left, by their places. */
    thin(left: ReadonlyMap<string, number>) {
      still = still.map((one) => ({ ...one, shown: left.get(one.ref!) ?? 1 }))
    },
    paint(view: Matrix) {
      const eye = eyeOf(view)
      const right = along(view, 0)
      const up = along(view, 4)
      const far = ({ x, y }: Placed) => Math.hypot(x - eye[0], y - eye[1])
      const drawn = [...still, ...standing, ...walking].sort((a, b) => far(b) - far(a))
      gl.useProgram(program)
      gl.bindVertexArray(nothing)
      gl.depthMask(false)
      gl.enable(gl.BLEND)
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
      gl.activeTexture(gl.TEXTURE0 + UNIT)
      gl.uniform1i(pictureAt, UNIT)
      readSight()
      for (const { figure, x, y, shown, turn } of drawn) {
        const picture = pictureOf(figure)
        if (!picture || shown <= 0) continue
        const { width, footX, footY } = figure
        // The pictures look to the left, so one that walks to the right of the screen is drawn the other way round.
        const ahead = turn == null ? 0 : ((turn + 90) * Math.PI) / 180
        const mirrored = turn != null && Math.cos(ahead) * right[0] + Math.sin(ahead) * right[1] > 0 ? -1 : 1
        const foot = [x, y, heightAt(x, y)] as const
        const seen = (row: number, [px, py, pz]: readonly number[]) =>
          view[row]! * px! + view[row + 1]! * py! + view[row + 2]! * pz! + view[row + 3]!
        const nearer = Math.min(1, Math.max(width, 2) / Math.hypot(...foot.map((at, axis) => eye[axis]! - at)))
        const front = foot.map((at, axis) => at + (eye[axis]! - at) * nearer)
        const depth = seen(8, front) / seen(12, front)
        const corners = [0, 1, 2, 3].flatMap((corner) => {
          const across = ((corner & 1) - footX) * width * mirrored
          const above = (footY - (corner >> 1)) * width * picture.tall
          const point = foot.map((at, axis) => at + right[axis]! * across + up[axis]! * above)
          const w = seen(12, point)
          return [seen(0, point), seen(4, point), depth * w, w]
        })
        gl.uniformMatrix4fv(cornersAt, false, corners)
        gl.bindTexture(gl.TEXTURE_2D, picture.texture)
        gl.uniform1f(shownAt, shown)
        gl.uniform2f(standsAt, x, y)
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
      }
      gl.disable(gl.BLEND)
      gl.depthMask(true)
      gl.bindVertexArray(null)
    },
  }
}
