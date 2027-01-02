import { LocalTime } from "@aov/ui/components/local-time"
import { useWikiContext, wikiText, type WikiPatch } from "../context/wiki-context"

/**
 * A version as the page names it, the same way the version picker does: the day it took effect, or its title or code
 * while that day is not known. A patch on the test server goes by that, since it has no day yet, unless the reader's own
 * market plays it already.
 */
export function PatchName({
  patch,
}: {
  patch: Pick<WikiPatch, "regionalDate" | "title" | "code" | "onTest" | "playedIn">
}) {
  const { locale } = useWikiContext()
  if (patch.onTest && !patch.playedIn) return <>{wikiText(locale, "thử nghiệm", "test build")}</>
  return <LocalTime value={patch.regionalDate} locale={locale} fallback={patch.title || patch.code} />
}
