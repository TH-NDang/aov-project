import type { PatchRelease } from "./updates-api"

/** A version as any market got it; `ahead` while the Wiki's own market still has it on the test server (ADR-052). */
export interface MarketRelease extends PatchRelease {
  ahead?: boolean
}

/** One list of the two; a version both name, while one answer is older than the other, is out. */
export function marketReleases(released: readonly PatchRelease[], testing: readonly PatchRelease[]): MarketRelease[] {
  const out = new Set(released.map((release) => release.variantId))
  return [
    ...released,
    ...testing.filter((release) => !out.has(release.variantId)).map((release) => ({ ...release, ahead: true })),
  ]
}
