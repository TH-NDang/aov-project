import type { WikiPatch } from "../context/wiki-context"
import { playedSince } from "./home-version.ts"
import { patchPath } from "./patch-address.ts"
import type { PatchRelease } from "./updates-api"

/**
 * A patch on the game's test server as the version a page is read at (ADR-052). The market has not reached it, so it
 * has no day and no season of its own here, and it comes after every version that is out. Where the reader's own market,
 * `homeMarket`, plays it already, it has the day it came out there (ADR-105).
 */
export function testBuildPatch(
  release: Pick<PatchRelease, "id" | "variantId" | "code" | "title" | "markets">,
  rulesetId: string,
  homeMarket?: string,
): WikiPatch {
  const day = homeMarket && playedSince(release, homeMarket)
  return {
    id: release.variantId,
    patchId: release.id,
    seasonId: "",
    code: release.code,
    title: release.title,
    rulesetId,
    ordinal: Number.MAX_SAFE_INTEGER,
    published: false,
    regionalDate: day,
    unknownDate: !day,
    isCurrent: false,
    onTest: true,
    playedIn: day ? homeMarket : undefined,
  }
}

/** The page of a version's full notes; a test build's are on the page of the test server. */
export const patchNotesPath = ({ code, onTest }: Pick<WikiPatch, "code" | "onTest">) => patchPath({ code, onTest })

/** Where the notes of a test build tell about something that has no page of its own yet, or none any more. */
export const testNotesPlace = (kind: "hero" | "item", code: string, build: string) =>
  patchPath({ code: build, onTest: true }, { part: kind, entry: code })

/** The path of a page read at one version, also when the path already carries a query or an anchor. */
export function pathAtVersion(path: string, version: { seasonId?: string | null; patchVariantId?: string | null }) {
  const target = new URL(path, "https://wiki.invalid")
  if (version.seasonId) target.searchParams.set("season", version.seasonId)
  if (version.patchVariantId) target.searchParams.set("patch", version.patchVariantId)
  return `${target.pathname}${target.search}${target.hash}`
}
