import type { MapReliefFigure } from "@aov/ui/lib/battle-map"
import { buildProgram, pictureTexture, type StandingFigure } from "./gl-kit"
import { along, eyeOf, type Matrix } from "./relief-view"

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
out vec4 color;
void main() {
  color = texture(picture, at) * shown;
}`

/** The first picture of a figure sits after those of the ground. */
const FIRST_UNIT = 3

/**
 * Monsters cut out of game pictures, each standing on its foot and turned to the reader. A picture is read when its
 * monster first stands somewhere; `changed` then asks for a new drawing. They are drawn over the ground without its
 * depth: a flat picture through the foot would sink into the floor in front of it.
 */
export function createFigures(
  gl: WebGL2RenderingContext,
  figures: readonly MapReliefFigure[],
  heightAt: (x: number, y: number) => number,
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
  const ready = new Map<string, { unit: number; tall: number } | null>()
  let standing: readonly StandingFigure[] = []

  const load = async (figure: MapReliefFigure) => {
    if (!figure.assetId || ready.has(figure.objectCode)) return
    const unit = FIRST_UNIT + ready.size
    ready.set(figure.objectCode, null)
    const picture = await read(figure.assetId).catch(() => null)
    if (!picture || gl.isContextLost()) return
    pictureTexture(gl, unit, picture)
    ready.set(figure.objectCode, { unit, tall: picture.height / picture.width })
    picture.close()
    changed()
  }

  return {
    headAt(x: number, y: number) {
      const heads = standing.map((figure) => {
        const cutOut = figures.find(({ objectCode }) => objectCode === figure.code)
        const picture = ready.get(figure.code)
        const here = Math.hypot(figure.x - x, figure.y - y) < 0.5
        return here && cutOut && picture ? cutOut.footY * cutOut.width * picture.tall : 0
      })
      return Math.max(0, ...heads)
    },
    stand(next: readonly StandingFigure[]) {
      standing = next
      for (const { code } of next) {
        const figure = figures.find(({ objectCode }) => objectCode === code)
        if (figure) void load(figure)
      }
    },
    paint(view: Matrix) {
      const [ex, ey] = eyeOf(view)
      const right = along(view, 0)
      const up = along(view, 4)
      const far = ({ x, y }: StandingFigure) => Math.hypot(x - ex, y - ey)
      const drawn = [...standing].sort((a, b) => far(b) - far(a))
      gl.useProgram(program)
      gl.bindVertexArray(nothing)
      gl.disable(gl.DEPTH_TEST)
      gl.enable(gl.BLEND)
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
      for (const { code, x, y, shown } of drawn) {
        const figure = figures.find(({ objectCode }) => objectCode === code)
        const picture = ready.get(code)
        if (!figure || !picture || shown <= 0) continue
        const { width, footX, footY } = figure
        const foot = [x, y, heightAt(x, y)] as const
        const corners = [0, 1, 2, 3].flatMap((corner) => {
          const across = ((corner & 1) - footX) * width
          const above = (footY - (corner >> 1)) * width * picture.tall
          const [px, py, pz] = [0, 1, 2].map((axis) => foot[axis]! + right[axis]! * across + up[axis]! * above)
          return [0, 4, 8, 12].map(
            (row) => view[row]! * px! + view[row + 1]! * py! + view[row + 2]! * pz! + view[row + 3]!,
          )
        })
        gl.uniformMatrix4fv(cornersAt, false, corners)
        gl.uniform1i(pictureAt, picture.unit)
        gl.uniform1f(shownAt, shown)
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
      }
      gl.disable(gl.BLEND)
      gl.enable(gl.DEPTH_TEST)
      gl.bindVertexArray(null)
    },
  }
}
