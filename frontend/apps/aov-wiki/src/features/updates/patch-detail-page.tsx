import { localeText } from "@aov/ui/lib/locale-text"
import { useQuery } from "@tanstack/react-query"
import { Navigate, useLocation, useParams } from "react-router"
import { useWikiContext, wikiText } from "../../context/wiki-context"
import { patchPath } from "../../lib/patch-address"
import { findPatch } from "../../lib/patch-places"
import { notFoundMeta } from "../../lib/seo/page-meta"
import { usePageHead } from "../../lib/seo/use-page-head"
import { patchReleasesQuery, testServerQuery } from "../../lib/updates-api"
import { PatchContent } from "./patch-content"
import { UpdatesPage } from "./updates-page"
import "./updates.css"

/** The query of an address, to carry on to another page that already has one. */
const carried = (path: string, search: string) =>
  search ? `${path}${path.includes("?") ? "&" : "?"}${search.slice(1)}` : path

/**
 * The page of one patch. Its address never ends on an error (ADR-087): a patch named by its id or with a stray mark
 * goes to its own address, one that is still on the test server to its page there, and a name no patch has shows the
 * list of patches with a line saying which one is nearest. What the link names inside the notes goes along.
 */
export function PatchDetailPage() {
  const scope = useWikiContext()
  const { locale, href } = scope
  const t = localeText(locale)
  const { patchCode = "" } = useParams()
  const { search, hash } = useLocation()
  const releases = useQuery(patchReleasesQuery(scope))
  const release = findPatch(patchCode, releases.data ?? [])
  const unknown = releases.isSuccess && !release
  const testServer = useQuery({ ...testServerQuery(scope), enabled: unknown })
  const onTest = unknown ? findPatch(patchCode, testServer.data ?? []) : undefined
  // The patch's own head comes from PatchContent, which knows the art it is drawn over.
  const nowhere = unknown && !testServer.isPending && !onTest
  usePageHead(nowhere ? notFoundMeta(locale, `/updates/${encodeURIComponent(patchCode)}`, "updates") : null)

  if (release)
    return release.code === patchCode ? (
      <PatchContent key={release.id} release={release} />
    ) : (
      <Navigate replace to={`${href(carried(patchPath(release), search))}${hash}`} />
    )
  if (onTest)
    return <Navigate replace to={`${href(carried(patchPath({ code: onTest.code, onTest: true }), search))}${hash}`} />
  if (nowhere) return <UpdatesPage unknown={patchCode} />
  return releases.isError ? (
    <div role="status" className="wiki-updates-state">
      <p>{wikiText(locale, "Chưa tải được bản cập nhật.", "Could not load this update.")}</p>
      <button type="button" onClick={() => void releases.refetch()}>
        {t("Thử lại", "Retry")}
      </button>
    </div>
  ) : (
    <div className="wiki-updates-skeleton" role="status">
      <span className="sr-only">{t("Đang tải…", "Loading…")}</span>
      <span />
      <span />
      <span />
    </div>
  )
}
