import { useQueries } from "@tanstack/react-query"
import { useWikiContext } from "../../context/wiki-context"
import { patchChangesQuery, testServerChangesQuery, type PatchRelease } from "../../lib/updates-api"
import { changedVariantsQuery, type ChangeDomain } from "../../lib/wiki-patch-changes"
import type { HeroRow } from "./updates-showcase"

/** The parts of the armory a patch can change, in the order a row counts them. */
export const ARMORY_DOMAINS = ["ITEM", "ENCHANTMENT", "ARCANA", "SPELL"] as const satisfies readonly ChangeDomain[]

export type ArmoryDomain = (typeof ARMORY_DOMAINS)[number]

/**
 * What a patch of the list changed: its hero rows, and how many entries it changed in each part of the armory. A small
 * list per part names the patches that changed it, so a row reads a part's notes only when it has some; a patch on the
 * test server (ADR-052) is not on those lists and reads every part.
 */
export function usePatchTally(release: PatchRelease, testServer = false) {
  const scope = useWikiContext()
  const marks = useQueries({
    queries: ARMORY_DOMAINS.map((domain) => ({ ...changedVariantsQuery(scope, domain), enabled: !testServer })),
  })
  const read = (domain: ChangeDomain) =>
    testServer ? testServerChangesQuery(scope, release, domain) : patchChangesQuery(scope, release, domain)
  const [heroes, ...armory] = useQueries({
    queries: [
      read("HERO"),
      ...ARMORY_DOMAINS.map((domain, index) => ({
        ...read(domain),
        enabled: testServer || !!marks[index].data?.variantIds.includes(release.variantId),
      })),
    ],
  })
  const counts = ARMORY_DOMAINS.flatMap((domain, index) => {
    const count = armory[index].data?.length ?? 0
    return count ? [{ domain, count }] : []
  })
  return {
    heroes: (heroes.data ?? []) as HeroRow[],
    counts,
    pending: heroes.isPending,
    failed: heroes.isError,
  }
}
