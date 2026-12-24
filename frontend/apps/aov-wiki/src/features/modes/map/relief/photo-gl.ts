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
} from "./gl-kit"
import { createBeam } from "./beam-gl"
import { CLEARING_FRAGMENT, CLEARING_VERTEX, createClearing } from "./clearing-gl"
import { createCrowd } from "./crowd-gl"
import { createFigures } from "./figures-gl"
import { bushPlace } from "./model/cast"
import type { SoldierFigure } from "./model/soldiers"
import { heightAt, type Ground, type Heights } from "./relief-ground"
import { createSight, SIGHT_FRAGMENT } from "./sight-gl"

const VERTEX = `#version 300 es
in vec3 point;
in float hidden;
uniform mat4 view;
uniform mat4x3 first;
uniform mat4x3 second;
out vec3 inFirst;
out vec3 inSecond;
out vec3 place;
out float missed;
${CLEARING_VERTEX}
void main() {
  place = cleared(point, first, second);
  gl_Position = view * vec4(place, 1.);
  inFirst = first * vec4(point, 1.);
  inSecond = second * vec4(point, 1.);
  missed = hidden;
}`

// The pictures are lit already, so the ground takes their colours as they are. Past the wall it fades into the page.
const FRAGMENT = `#version 300 es
precision highp float;
in vec3 inFirst;
in vec3 inSecond;
in vec3 place;
in float missed;
uniform sampler2D firstPicture;
uniform sampler2D secondPicture;
uniform sampler2D lit;
uniform float behind;
uniform float margin;
uniform float fade;
out vec4 color;
${CLEARING_FRAGMENT}
${SIGHT_FRAGMENT}
void main() {
  vec3 a = texture(firstPicture, inFirst.xy / inFirst.z).rgb;
  vec3 b = texture(secondPicture, inSecond.xy / inSecond.z).rgb;
  vec3 ground = cleared(mix(a, b, max(missed, behind)), firstPicture, secondPicture, behind);
  ground = inSight(ground, place.xy);
  vec4 light = texture(lit, (place.xy + margin) / (100. + 2. * margin));
  light *= 1. - smoothstep(.14, .38, place.z);
  ground = ground * (1. - light.a) + light.rgb;
  float past = max(max(-place.x, place.x - 100.), max(-place.y, place.y - 100.));
  float shown = 1. - smoothstep(0.6, fade, past);
  color = vec4(ground * shown, shown);
}`

/**
 * The look of the game itself: pictures of the map laid over its relief from where they were taken, so every point of
 * the ground, a rock or a tower shows the pixel the game drew there. Null where the browser cannot draw it.
 */
export function createPhotoRenderer(
  canvas: HTMLCanvasElement,
  content: Pick<MapContent, "objects" | "terrain" | "lanes">,
  relief: MapRelief,
  heights: Heights,
  ground: Ground,
  pictures: readonly ImageBitmap[],
  soldiers: readonly SoldierFigure[],
  readFigure: (assetId: string) => Promise<ImageBitmap>,
  changed: () => void,
): ReliefRenderer | null {
  const gl = openCanvas(canvas)
  const program = gl && pictures.length ? buildProgram(gl, VERTEX, FRAGMENT) : null
  if (!gl || !program) return null
  gl.useProgram(program)
  const field = gl.createVertexArray()
  gl.bindVertexArray(field)
  attribute(gl, program, "point", ground.points, 3)
  attribute(gl, program, "hidden", ground.hidden, 1)
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer())
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, ground.triangles, gl.STATIC_DRAW)

  const uniform = (name: string) => gl.getUniformLocation(program, name)
  // A relief with one picture shows it from every side.
  const first = relief.pictures[0]!
  const second = relief.pictures[1] ?? first
  pictureTexture(gl, 0, pictures[0]!)
  pictureTexture(gl, 1, pictures[1] ?? pictures[0]!)
  const lit = pictureTexture(gl, 2, null)
  gl.uniform1i(uniform("firstPicture"), 0)
  gl.uniform1i(uniform("secondPicture"), 1)
  gl.uniform1i(uniform("lit"), 2)
  gl.uniform1f(uniform("margin"), relief.margin)
  gl.uniformMatrix4x3fv(uniform("first"), false, columns(first.camera))
  gl.uniformMatrix4x3fv(uniform("second"), false, columns(second.camera))
  const viewAt = uniform("view")
  const behindAt = uniform("behind")
  gl.uniform1f(uniform("fade"), relief.margin * 0.55)
  const clear = createClearing(gl, program, field, content, heights, { picture: pictures[0]!, camera: first.camera })
  const sight = createSight(gl)
  const readSight = sight.readerOf(program)
  const bushes = bushPlace(content)
  let gone = 0
  gl.enable(gl.DEPTH_TEST)
  gl.clearColor(0, 0, 0, 0)

  const figures = createFigures(
    gl,
    content,
    relief.figures ?? [],
    (x, y) => heightAt(heights, x, y),
    sight,
    readFigure,
    changed,
  )

  const crowd = createCrowd(gl, content, soldiers, (x, y) => heightAt(heights, x, y), sight)

  const beam = createBeam(gl)

  return {
    margin: relief.margin,
    draw: (view, behind) => {
      gl.useProgram(program)
      gl.bindVertexArray(field)
      gl.viewport(0, 0, canvas.width, canvas.height)
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
      gl.uniformMatrix4fv(viewAt, true, view as number[])
      gl.uniform1f(behindAt, behind)
      clear(gone)
      readSight()
      gl.drawElements(gl.TRIANGLES, ground.triangles.length, gl.UNSIGNED_INT, 0)
      beam?.paint(view)
      crowd?.paint(view)
      figures?.paint(view)
      crowd?.shoot(view)
    },
    stand: (standing) => figures?.stand(standing),
    walk: (walking) => figures?.walk(walking),
    thin: (left, ruins) => {
      gone = 1 - (left.get(bushes ?? "") ?? 1)
      figures?.thin(left)
      crowd?.fell(left, ruins)
    },
    lay: (ways) => beam?.lay(ways),
    flow: (grown, time) => beam?.flow(grown, time),
    see: sight.see,
    march: (walkers, seconds) => crowd?.march(walkers, seconds),
    headAt: (x, y) => figures?.headAt(x, y) ?? 0,
    light: (picture) => lit && fillTexture(gl, 2, lit, picture),
    dispose: () => release(gl),
  }
}
