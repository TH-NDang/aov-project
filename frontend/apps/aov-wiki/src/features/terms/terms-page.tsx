import { localeText } from "@aov/ui/lib/locale-text"
import { useEffect, useMemo, useRef } from "react"
import { useQuery } from "@tanstack/react-query"
import { useParams } from "react-router"
import { createEntityIndex, referenceTranslation } from "@aov/ui/lib/entity-rich-text"
import { useWikiContext, useWikiText } from "../../context/wiki-context"
import { CatalogHeading } from "../../layout/catalog-heading"
import { inWikiGlossary, wikiReferencesQuery } from "../../lib/wiki-references"
import { notFoundMeta, termMeta } from "../../lib/seo/page-meta"
import { usePageHead } from "../../lib/seo/use-page-head"
import "./terms.css"
import { readsWide } from "@aov/ui/lib/term-layout"
import { SECTION_NAMES } from "../../lib/wiki-sections"
import { clipsByTerm } from "./term-clip-model"
import { termClipsQuery } from "./term-clips-api"
import { TermCard } from "./term-card"

/** The public glossary. Term mentions anywhere in the wiki link to /terms/{id}. */
export function TermsPage() {
  const scope = useWikiContext()
  const { locale } = scope
  const t = localeText(locale)
  const text = useWikiText()
  const { termId } = useParams()
  const references = useQuery(wikiReferencesQuery(scope))
  // The clips illustrate the terms: when they cannot be had, the page shows the explanations without them.
  const clips = useQuery(termClipsQuery())
  const pictured = useMemo(() => clipsByTerm(clips.data, locale), [clips.data, locale])
  const settings = references.data
  const fallback = settings?.fallbackLocale ?? "vi-VN"
  const index = useMemo(
    () => createEntityIndex(settings?.entities ?? [], locale, fallback),
    [settings, locale, fallback],
  )
  const terms = useMemo(
    () =>
      (settings?.entities ?? [])
        .filter(inWikiGlossary)
        .flatMap((entity) => {
          const translation = referenceTranslation(entity, locale, fallback)
          return translation ? [{ entity, translation, wide: readsWide(translation.description) }] : []
        })
        // By name; the few long explanations follow the short ones, where a full row does not break the grid.
        .sort(
          (a, b) => Number(a.wide) - Number(b.wide) || a.translation.name.localeCompare(b.translation.name, locale),
        ),
    [settings, locale, fallback],
  )
  // Short terms come first, two to a row; the last one of an odd number takes its row alone.
  const short = terms.filter(({ wide }) => !wide).length
  const target = useRef<HTMLLIElement>(null)
  const known = !termId || terms.some(({ entity }) => entity.id === termId)
  const opened = terms.find(({ entity }) => entity.id === termId)
  usePageHead(
    opened
      ? termMeta({ id: opened.entity.id, ...opened.translation }, locale)
      : termId && references.isSuccess
        ? notFoundMeta(locale, `/terms/${encodeURIComponent(termId)}`, "terms")
        : null,
  )
  useEffect(() => {
    if (!termId || !terms.length || clips.isPending) return
    // The app returns to the top of the page on every new address after this runs; the term is shown once it has.
    const frame = requestAnimationFrame(() => target.current?.scrollIntoView({ block: "center" }))
    return () => cancelAnimationFrame(frame)
  }, [termId, terms.length, clips.isPending])

  return (
    <>
      <CatalogHeading title={text(...SECTION_NAMES.terms)} count={terms.length || undefined} />

      {references.isPending || clips.isPending ? (
        <>
          <p className="sr-only" role="status">
            {t("Đang tải…", "Loading…")}
          </p>
          <ul className="wiki-terms-list" aria-hidden="true">
            {Array.from({ length: 12 }, (_, position) => (
              <li className="wiki-term-skeleton" key={position} />
            ))}
          </ul>
        </>
      ) : references.isError ? (
        <div role="status" className="wiki-terms-state">
          <p>{text("Chưa tải được thuật ngữ.", "Could not load the glossary.")}</p>
          <button type="button" onClick={() => void references.refetch()}>
            {t("Thử lại", "Retry")}
          </button>
        </div>
      ) : (
        <>
          {!known && (
            <p role="status" className="wiki-terms-notice">
              {text(
                "Không tìm thấy thuật ngữ này. Bạn có thể xem danh sách bên dưới.",
                "This term was not found. See the list below.",
              )}
            </p>
          )}
          {terms.length ? (
            <ul className="wiki-terms-list">
              {terms.map(({ entity, translation, wide }, position) => (
                <TermCard
                  key={entity.id}
                  ref={entity.id === termId ? target : undefined}
                  entity={entity}
                  translation={translation}
                  clip={pictured.get(entity.id)}
                  row={wide || (short % 2 === 1 && position === short - 1)}
                  current={entity.id === termId}
                  index={index}
                  fallbackLocale={fallback}
                />
              ))}
            </ul>
          ) : (
            <p role="status" className="wiki-terms-state wiki-mascot-state">
              {text("Chưa có thuật ngữ được công bố.", "No terms have been published yet.")}
            </p>
          )}
        </>
      )}
    </>
  )
}
