import type { CompetitionDraw } from "./competition.ts"

/** The rounds a draw can name, as the backend checks them. */
export const MAX_DRAW_ROUND = 64

/**
 * The round of a stage a draw paired: the one it names, else the number its short name ends with, as draws saved
 * before rounds were named say it ("Round 2" in any language); null when it says none.
 */
export function drawRound(draw: CompetitionDraw): number | null {
  if (draw.round != null) return draw.round
  const found = draw.label?.trim().match(/(\d+)$/)
  return found ? Number(found[1]) : null
}

/** The draw that paired a round of a stage, the newest when several did. */
export function drawOfRound(draws: readonly CompetitionDraw[] | null | undefined, stageCode: string, round: number) {
  return (
    [...(draws ?? [])]
      .filter((draw) => draw.stageCode === stageCode && drawRound(draw) === round)
      .sort((a, b) => (b.heldOn ?? "").localeCompare(a.heldOn ?? ""))[0] ?? null
  )
}

/** Seconds of a clock written as "9:06:58", "6:58", "58", "32818s" or "1h2m3s"; null when it does not read. */
export function clockSeconds(text: string | null | undefined): number | null {
  const value = text?.trim().toLowerCase()
  if (!value) return null
  if (/^\d+s?$/.test(value)) return Number(value.replace("s", ""))
  const units = value.match(/^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?$/)
  if (units && (units[1] || units[2] || units[3]))
    return Number(units[1] ?? 0) * 3600 + Number(units[2] ?? 0) * 60 + Number(units[3] ?? 0)
  const parts = value.split(":")
  if (parts.length > 3 || parts.some((part) => !/^\d+$/.test(part))) return null
  const numbers = parts.map(Number)
  if (numbers.slice(1).some((part) => part >= 60)) return null
  return numbers.reduce((sum, part) => sum * 60 + part, 0)
}

/** A count of seconds as a clock: "9:06:58", "6:58", "0:58". */
export function secondsClock(seconds: number) {
  const whole = Math.max(0, Math.floor(seconds))
  const [hours, minutes, rest] = [Math.floor(whole / 3600), Math.floor((whole % 3600) / 60), whole % 60]
  const two = (value: number) => String(value).padStart(2, "0")
  return hours ? `${hours}:${two(minutes)}:${two(rest)}` : `${minutes}:${two(rest)}`
}

/** Where a video link starts playing, in seconds, as its `t` or `start` says; null when it starts at the beginning. */
export function videoStart(url: string): number | null {
  let parsed: URL
  try {
    parsed = new URL(url)
  } catch {
    return null
  }
  const seconds = clockSeconds(parsed.searchParams.get("t") ?? parsed.searchParams.get("start"))
  return seconds ? seconds : null
}

/** The same video link starting at `seconds` (`t=…s`), or from the beginning when that is null or 0. */
export function withVideoStart(url: string, seconds: number | null): string {
  let parsed: URL
  try {
    parsed = new URL(url)
  } catch {
    return url
  }
  parsed.searchParams.delete("start")
  if (seconds && seconds > 0) parsed.searchParams.set("t", `${Math.floor(seconds)}s`)
  else parsed.searchParams.delete("t")
  return parsed.toString()
}
