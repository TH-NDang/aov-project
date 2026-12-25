// The few steps of WebGL2 both looks of the relief map share: programs, vertex data and pictures.

import type { Side } from "@aov/ui/lib/battle-map"
import type { Besieged, Soldier } from "@aov/ui/lib/map-march"
import type { LitWay } from "@aov/ui/lib/map-roles"
import type { Lights } from "./sight-gl"

/** A big monster where the board has it stand: which one, where, and how much of it shows from 0 to 1. */
export interface StandingFigure {
  code: string
  /** Whose half its camp lies in, for one that each side has. */
  side?: Side | null
  x: number
  y: number
  shown: number
}

/** One on its way over the map, and which way it looks, in degrees from facing the reader. */
export interface WalkingFigure extends StandingFigure {
  turn: number
}

export interface ReliefRenderer {
  /** How far the ground runs past the map, in percent of it; what is laid over it covers that too. */
  margin: number
  /** Draws the ground for a camera; `behind` is how far the reader has gone round to the far side of the map. */
  draw: (view: readonly number[], behind: number) => void
  /** Lays a picture of lit lanes and areas over the ground, or takes it away. */
  light: (picture: HTMLCanvasElement | null) => void
  /** Puts the big monsters of a time of the match in their places; the next drawing shows them. */
  stand: (figures: readonly StandingFigure[]) => void
  /** Puts the big monster that walks the map where it is by now, or takes it off. */
  walk: (figure: WalkingFigure | null) => void
  /**
   * How much of each building and jungle monster is left, from 0 to 1, by its place; what is not named stands. The
   * towers among `ruins` leave rubble.
   */
  thin: (left: ReadonlyMap<string, number>, ruins: ReadonlySet<string>) => void
  /** Lays the light of a role's ways along the ground; none takes it away. */
  lay: (ways: readonly LitWay[]) => void
  /** How much of that light is there, from 0 to 1, and a clock in seconds for its flow. */
  flow: (grown: number, time: number) => void
  /**
   * What the two sides see from here on, twice the same for the sight of one, or null for as before; and how far the
   * dark over the rest has come, from 0 to 1.
   */
  see: (lights: Lights | null, dark: number) => void
  /** Puts the soldiers of a time of the match on the lanes, and shows the life of the towers they besiege. */
  march: (soldiers: readonly Soldier[], seconds: number, besieged: readonly Besieged[]) => void
  /** How far the big monster standing at a spot reaches up the screen from it, in map units; 0 where none is drawn. */
  headAt: (x: number, y: number) => number
  dispose: () => void
}

export function openCanvas(canvas: HTMLCanvasElement) {
  return canvas.getContext("webgl2", { alpha: true, antialias: true, powerPreference: "low-power" })
}

/** A compiled program, or null with the browser's reason in the console. */
export function buildProgram(gl: WebGL2RenderingContext, vertex: string, fragment: string) {
  const program = gl.createProgram()
  const parts = [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, fragment],
  ] as const
  for (const [kind, source] of parts) {
    const shader = gl.createShader(kind)
    if (!shader) return null
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    gl.attachShader(program, shader)
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS) && !gl.isContextLost())
      console.warn("Relief map shader:", gl.getShaderInfoLog(shader))
  }
  gl.linkProgram(program)
  return gl.getProgramParameter(program, gl.LINK_STATUS) ? program : null
}

/** Uploads one value per vertex and points the attribute at it. */
export function attribute(
  gl: WebGL2RenderingContext,
  program: WebGLProgram,
  name: string,
  values: Float32Array | Uint8Array,
  width: number,
) {
  const at = gl.getAttribLocation(program, name)
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
  gl.bufferData(gl.ARRAY_BUFFER, values, gl.STATIC_DRAW)
  if (at < 0) return
  const bytes = values instanceof Uint8Array
  gl.enableVertexAttribArray(at)
  gl.vertexAttribPointer(at, width, bytes ? gl.UNSIGNED_BYTE : gl.FLOAT, bytes, 0, 0)
}

/** A 3 by 4 camera, row by row, in the column order the graphics card reads. */
export const columns = (camera: readonly number[]) =>
  [0, 1, 2, 3].flatMap((column) => [camera[column]!, camera[4 + column]!, camera[8 + column]!])

/** A picture on the graphics card, sharp at a slant and calm when small. */
export function pictureTexture(gl: WebGL2RenderingContext, unit: number, picture: TexImageSource | null) {
  const made = gl.createTexture()
  gl.activeTexture(gl.TEXTURE0 + unit)
  gl.bindTexture(gl.TEXTURE_2D, made)
  fillTexture(gl, unit, made, picture)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
  const slant = gl.getExtension("EXT_texture_filter_anisotropic")
  if (slant) {
    const most = gl.getParameter(slant.MAX_TEXTURE_MAX_ANISOTROPY_EXT) as number
    gl.texParameterf(gl.TEXTURE_2D, slant.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, most))
  }
  return made
}

/** Puts a new picture into a texture; one clear point stands for none. */
export function fillTexture(
  gl: WebGL2RenderingContext,
  unit: number,
  texture: WebGLTexture,
  picture: TexImageSource | null,
) {
  gl.activeTexture(gl.TEXTURE0 + unit)
  gl.bindTexture(gl.TEXTURE_2D, texture)
  if (picture) {
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, picture)
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false)
  } else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4))
  gl.generateMipmap(gl.TEXTURE_2D)
}

export const release = (gl: WebGL2RenderingContext) => gl.getExtension("WEBGL_lose_context")?.loseContext()
