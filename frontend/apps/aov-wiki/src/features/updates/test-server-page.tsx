import { localeText } from "@aov/ui/lib/locale-text"
import { useQuery } from "@tanstack/react-query"
import { Link, Navigate, useLocation, useSearchParams } from "react-router"
import { WikiIcon } from "../../components/wiki-icon"
import { useWikiContext, useWikiText } from "../../context/wiki-context"
import { CatalogHeading } from "../../layout/catalog-heading"
import { patchPath, readPlace, readPlaceHash, TEST_PATCH_PARAM } from "../../lib/patch-address"
import { findPatch } from "../../lib/patch-places"
import { patchesNewestFirst } from "../../lib/seo/patch-notes"
import { patchReleasesQuery, testServerQuery } from "../../lib/updates-api"
import { PatchContent } from "./patch-content"
import "./updates.css"
import "./test-server-page.css"

/**
 * The patches on the game's test server that the reader's market has not reached yet (ADR-052). Usually one; when the
 * test server holds two, the reader picks one by its title and the address keeps the choice. A link to one that has
 * come out since goes on to its notes there, at the same place (ADR-087).
 */
export function TestServerPage() {
  const scope = useWikiContext()
  const { locale, href } = scope
  const t = localeText(locale)
  const text = useWikiText()
  const [params, setParams] = useSearchParams()
  const patches = useQuery(testServerQuery(scope))
  const { search, hash } = useLocation()
  const list = patches.data ?? []
  const wanted = params.get(TEST_PATCH_PARAM)
  const found = wanted ? findPatch(wanted, list) : undefined
  const picked = found ?? list[0]
  const place = readPlace(search) ?? readPlaceHash(hash) ?? null
  // Old links name a place without the patch it was in: with nothing on test any more, that patch is the newest one.
  const gone = patches.isSuccess && (wanted ? !found : !picked && !!place)
  const releases = useQuery({ ...patchReleasesQuery(scope), enabled: gone })
  const released = gone
    ? ((wanted ? findPatch(wanted, releases.data ?? []) : undefined) ??
      (picked ? undefined : patchesNewestFirst(releases.data ?? [])[0]))
    : undefined
  const title = t("Máy chủ thử nghiệm", "Test server")

  if (released) return <Navigate replace to={href(patchPath(released, place))} />
  if (patches.isPending || (gone && releases.isPending))
    return (
      <div className="wiki-updates-skeleton" role="status">
        <span className="sr-only">{t("Đang tải…", "Loading…")}</span>
        <span />
        <span />
        <span />
      </div>
    )
  if (patches.isError)
    return (
      <div role="status" className="wiki-updates-state">
        <p>{text("Chưa tải được bản thử nghiệm.", "Could not load the test server.")}</p>
        <button type="button" onClick={() => void patches.refetch()}>
          {t("Thử lại", "Retry")}
        </button>
      </div>
    )
  if (!picked)
    return (
      <>
        <CatalogHeading title={title} up={{ label: t("Ghi chú cập nhật", "Patch notes"), to: href("/updates") }} />
        <div role="status" className="wiki-updates-state wiki-mascot-state">
          <p>{text("Hiện chưa có bản thử nghiệm.", "Nothing on the test server right now.")}</p>
          <Link to={href("/updates")}>{text("Xem ghi chú cập nhật", "See the patch notes")}</Link>
        </div>
      </>
    )
  return (
    <>
      {list.length > 1 && (
        <nav className="wiki-test-picker" aria-label={text("Bản thử nghiệm", "Test builds")}>
          {list.map((patch) => (
            <button
              key={patch.variantId}
              type="button"
              aria-pressed={patch === picked}
              onClick={() => {
                if (patch === picked) return
                // Each build has a link of its own, so Back returns to the one before.
                setParams((current) => {
                  const next = new URLSearchParams(current)
                  next.set(TEST_PATCH_PARAM, patch.code)
                  return next
                })
              }}
            >
              <WikiIcon name="flask" size={14} />
              {patch.title || patch.code}
            </button>
          ))}
        </nav>
      )}
      <PatchContent key={picked.variantId} release={picked} testServer />
    </>
  )
}
