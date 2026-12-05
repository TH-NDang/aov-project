/**
 * A team plate: the team's logo standing on a ground of the team's own colour, the way tournament graphics show teams.
 * The colour is stored on the team (`brandColor`); the logo is drawn in one ink, white or black by the colour's
 * lightness, so a logo of that very colour does not sink into its own plate. The community service suggests the colour
 * from the logo (ADR-050) with the same lightness threshold as here.
 */

/** How a logo is drawn on its team's colour; the same codes as `brandLogo` of a team. */
export type PlateLogo = "SOLID" | "CUTOUT" | "ORIGINAL"
export type PlateInk = "white" | "black"

export type PlateTeam = {
  brandColor?: string | null
  brandLogo?: PlateLogo | null
  logoUrl?: string | null
  logoDarkUrl?: string | null
  /** The logo redrawn for plates: one colour, its inner parts left open, drawn in the plate's ink. */
  plateLogoUrl?: string | null
}

export type PlateLook = {
  /** The ground, as `#rrggbb`. */
  color: string
  ink: PlateInk
  logo: PlateLogo
  /** The version of the logo that suits a ground this light or dark, then the other one. */
  sources: string[]
  /** The redrawn logo, shown first and always in the ink; the sources stand in when it cannot load. */
  drawn: string | null
}

/** Above this relative luminance a plate takes black ink; the service decides its suggestions the same way. */
export const BLACK_INK_ABOVE = 0.36

const HEX = /^#[0-9a-f]{6}$/i

/** A colour written as `#rrggbb`, as channels from 0 to 1; anything else is not a plate colour. */
export function plateRgb(color: string | null | undefined): [number, number, number] | null {
  if (!color || !HEX.test(color.trim())) return null
  const value = color.trim().slice(1)
  return [0, 2, 4].map((at) => Number.parseInt(value.slice(at, at + 2), 16) / 255) as [number, number, number]
}

const linear = (channel: number) => (channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4)

/** WCAG relative luminance. */
export function luminance([red, green, blue]: [number, number, number]) {
  return 0.2126 * linear(red) + 0.7152 * linear(green) + 0.0722 * linear(blue)
}

/** The ink a logo is drawn in on this ground. */
export function plateInk(color: string): PlateInk {
  const rgb = plateRgb(color)
  return rgb && luminance(rgb) > BLACK_INK_ABOVE ? "black" : "white"
}

/**
 * How a team stands on its plate, or null when it has no colour of its own: then it keeps the usual logo. A plate that
 * takes white ink is dark, so it shows the logo drawn for a dark background first.
 */
export function plateLook(team: PlateTeam | null | undefined): PlateLook | null {
  const rgb = plateRgb(team?.brandColor)
  if (!team || !rgb) return null
  const color = team.brandColor!.trim().toLowerCase()
  const ink = plateInk(color)
  const ordered = ink === "white" ? [team.logoDarkUrl, team.logoUrl] : [team.logoUrl, team.logoDarkUrl]
  const sources = [...new Set(ordered.filter((url): url is string => !!url && /^https?:\/\//i.test(url)))]
  // A picture made in the browser (a redraw not uploaded yet) is previewed as a data or blob address.
  const drawn =
    team.plateLogoUrl && /^(https?:\/\/|data:image\/|blob:)/i.test(team.plateLogoUrl) ? team.plateLogoUrl : null
  return { color, ink, logo: team.brandLogo ?? "SOLID", sources, drawn }
}

/** The ink as channels from 0 to 1; black ink is a near black, softer on a coloured ground. */
export function inkRgb(ink: PlateInk): [number, number, number] {
  return ink === "white" ? [1, 1, 1] : [0.07, 0.07, 0.07]
}

const round = (value: number) => Math.round(value * 10000) / 10000

/**
 * The `feColorMatrix` values of a cut-out logo: each pixel's opacity is how far its colour lies from the plate toward
 * the ink, steepened so edges stay crisp. A pixel of the plate's colour, or darker than it under white ink, opens onto
 * the plate; the rest is then filled with the ink. The filter must work in sRGB (`color-interpolation-filters`).
 */
export function cutoutMatrix(color: string, ink: PlateInk = plateInk(color), steepness = 1.6) {
  const plate = plateRgb(color) ?? [0, 0, 0]
  const target = inkRgb(ink)
  const toward = target.map((value, index) => value - plate[index]!)
  const length = toward.reduce((sum, value) => sum + value * value, 0) || 1
  const gains = toward.map((value) => (steepness * value) / length)
  const offset = -gains.reduce((sum, gain, index) => sum + gain * plate[index]!, 0) + 0.5 - steepness * 0.5
  return ["0 0 0 0 0", "0 0 0 0 0", "0 0 0 0 0", [...gains, 0, offset].map(round).join(" ")].join(" ")
}
