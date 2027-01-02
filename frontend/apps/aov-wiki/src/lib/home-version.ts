import { dayKeyInZone } from "@aov/ui/lib/time-zone"
import type { PatchRelease } from "./updates-api"

/*
 * Markets get a version weeks apart. A reader whose own market already plays one the market on the page is still
 * waiting for reads the Wiki at that version, unless the address names another (ADR-105). The address never says so, and
 * a link they pass on opens at the version of whoever follows it.
 */

/** The day a market got a version, on its own calendar; undefined while it has not. */
export function playedSince(release: Pick<PatchRelease, "markets">, market: string, now = new Date()) {
  const own = release.markets?.find((row) => row.region === market)
  if (!own) return undefined
  if (own.effectiveAt)
    return Date.parse(own.effectiveAt) <= now.getTime() ? dayKeyInZone(own.effectiveAt, own.timeZone) : undefined
  return own.effectiveOn && own.effectiveOn <= dayKeyInZone(now, own.timeZone) ? own.effectiveOn : undefined
}

/** The version the reader's market plays ahead of the market on the page; `waiting` is newest first. */
export const homeVersion = <T extends Pick<PatchRelease, "markets">>(
  waiting: readonly T[],
  market: string,
  now?: Date,
) => waiting.find((release) => playedSince(release, market, now))

export interface VersionsAtHand {
  /** The version in force in the market on the page. */
  current: string | null | undefined
  /** The version the reader's own market plays, when it is ahead. */
  home: string | undefined
}

/** The version a page is read at, empty for the one in force: what the address names, else the reader's own. */
export function versionRead(address: { season: string; patch: string }, { current, home }: VersionsAtHand) {
  if (address.patch) return address.patch === current ? "" : address.patch
  return address.season ? "" : (home ?? "")
}

/** What the address says for a version to be read, which is nothing for the one the reader gets by themselves. */
export function versionNamed(wanted: { season: string; patch: string }, { current, home }: VersionsAtHand) {
  const patch = wanted.patch || (wanted.season ? "" : (current ?? ""))
  return patch === (home ?? current ?? "") ? "" : patch
}
