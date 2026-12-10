import { localeText } from "@aov/ui/lib/locale-text"
import { useQuery } from "@tanstack/react-query"
import { Link, useSearchParams } from "react-router"
import { WikiIcon } from "../../components/wiki-icon"
import { useWikiContext, useWikiText } from "../../context/wiki-context"
import { CatalogHeading } from "../../layout/catalog-heading"
import { testServerQuery } from "../../lib/updates-api"
import { PatchContent } from "./patch-detail-page"
import "./updates.css"
import "./test-server-page.css"

/**
 * The patches on the game's test server that the reader's market has not reached yet (ADR-052). Usually one; when the
 * test server holds two, the reader picks one by its title and the address keeps the choice.
 */
export function TestServerPage() {
  const scope = useWikiContext()
  const { locale, href } = scope
  const t = localeText(locale)
  const text = useWikiText()
  const [params, setParams] = useSearchParams()
  const patches = useQuery(testServerQuery(scope))
  const list = patches.data ?? []
  const picked = list.find((patch) => patch.code === params.get("patch")) ?? list[0]
  const title = t("Máy chủ thử nghiệm", "Test server")

  if (patches.isPending)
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
        <CatalogHeading
          title={title}
          trail={[
            { label: t("Trang chủ", "Home"), to: href("/") },
            { label: t("Ghi chú cập nhật", "Patch notes"), to: href("/updates") },
            { label: title },
          ]}
        />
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
              onClick={() =>
                setParams(
                  (current) => {
                    const next = new URLSearchParams(current)
                    next.set("patch", patch.code)
                    return next
                  },
                  { replace: true },
                )
              }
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
