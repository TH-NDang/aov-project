import { onTestServer } from "@/features/publishing/components/setup/patch-test-server"
import type { PublicationOverview, Variant } from "@/features/publishing/api/publication-overview"

/** A patch that is not live yet but already holds data, as the lists of what it changes speak of it. */
export interface ComingPatch {
  id: string
  /** The tab over what it changes. */
  tab: string
  /** The same inside a sentence. */
  noun: string
}

/** The patch to show beside the one in play: the one players already try on the test server, else the nearest. */
export function comingPatch(later: readonly Variant[], data: PublicationOverview): ComingPatch | undefined {
  const testing = later.find((variant) => onTestServer(variant, data))
  if (testing) return { id: testing.id, tab: "Thử nghiệm", noun: "bản thử nghiệm" }
  return later[0] && { id: later[0].id, tab: "Bản tới", noun: "bản tới" }
}
