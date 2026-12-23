import { useEffect, useMemo } from "react"
import { Link, useSearchParams } from "react-router"
import { EntityReferenceArtwork } from "@aov/ui/components/entity-reference-icon"
import { InfiniteScroll } from "@aov/ui/components/infinite-scroll"
import { useRevealedRows } from "@aov/ui/hooks/use-revealed-rows"
import { EmptyState, ErrorState, LoadingState } from "@/components/query-state"
import { SearchField } from "@/components/search-field"
import { useListSteps } from "@/hooks/use-list-steps"
import { formatNumber } from "@/lib/text"
import { entryKey, entryName, glossaryGroups, textIn } from "./glossary-model"
import type { Glossary } from "./use-glossary"
import "./glossary-list.css"

const LOCALE = "vi-VN"

/** The address with an entry opened, without what was asked of the one before it. */
export function glossaryLink(params: URLSearchParams, entry: string) {
  const next = new URLSearchParams(params)
  for (const key of ["term", "locale"]) next.delete(key)
  if (entry) next.set("entry", entry)
  else next.delete("entry")
  return next
}

/** Every term by name, and under a search every hero and item too. */
export function GlossaryList({
  glossary,
  current,
  beside,
  query,
  onQuery,
}: {
  glossary: Glossary
  current: string
  /** What is opened stands next to the list, so moving along the list opens each entry in passing. */
  beside: boolean
  query: string
  onQuery: (query: string) => void
}) {
  const { entities, own, edits, settings, resolveIcon } = glossary
  const [params] = useSearchParams()
  const { list, step, linkOf } = useListSteps<HTMLDivElement>(beside && !!current)
  const groups = useMemo(
    () => glossaryGroups(entities, new Set(own.keys()), query, LOCALE, settings.fallbackLocale),
    [entities, own, query, settings.fallbackLocale],
  )
  const flat = useMemo(() => groups.flatMap((group) => group.rows.map((entity) => ({ group, entity }))), [groups])
  const { rows, loader } = useRevealedRows(flat, query, 80)
  const listed = rows.some(({ entity }) => entryKey(entity) === current)
  // The open entry stays in sight, also when a link opened it or the list was narrowed around it.
  useEffect(() => {
    if (listed) linkOf(current)?.scrollIntoView?.({ block: "nearest" })
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `linkOf` only reads the list as it stands.
  }, [current, listed])

  return (
    <>
      <div className="gls-lead">
        <SearchField
          shortcut
          label="Tìm thuật ngữ, tướng, trang bị"
          placeholder="Tìm thuật ngữ, tướng, trang bị"
          value={query}
          onChange={onQuery}
          onKeyDown={(event) => event.key === "ArrowDown" && step(event)}
        />
        {glossary.partial && <p className="type-meta">Chưa tải được tướng và trang bị.</p>}
      </div>
      {glossary.error ? (
        <ErrorState className="gls-state" error={glossary.error} onRetry={glossary.retry} />
      ) : glossary.pending ? (
        <LoadingState className="gls-state" />
      ) : (
        !flat.length && (
          <EmptyState className="gls-state">{query ? "Không có mục nào khớp" : "Chưa có thuật ngữ nào"}</EmptyState>
        )
      )}
      {!glossary.pending && !glossary.error && (
        <div ref={list} className="gls-groups" onKeyDown={step}>
          {groups.map((group) => {
            const shown = rows.filter((row) => row.group === group)
            if (!shown.length) return null
            return (
              <section key={group.key} aria-label={group.label}>
                <h2 className="gls-group type-meta">
                  {group.label} <span className="tabular-nums">{formatNumber(group.rows.length)}</span>
                </h2>
                <ul>
                  {shown.map(({ entity }) => {
                    const key = entryKey(entity)
                    const others = textIn(entity, LOCALE)?.aliases
                    return (
                      <li key={key}>
                        <Link
                          to={{ search: glossaryLink(params, key).toString() }}
                          replace={beside}
                          state={{ fromList: !beside }}
                          data-entry={key}
                          aria-current={key === current ? "page" : undefined}
                          className="gls-row"
                        >
                          <span className="gls-art">
                            <EntityReferenceArtwork
                              entity={entity}
                              resolveIcon={resolveIcon}
                              defer
                              className="size-8"
                            />
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="type-label block truncate">
                              {entryName(entity, LOCALE, settings.fallbackLocale) || "Thuật ngữ mới"}
                            </span>
                            {!!others?.length && <span className="type-meta block truncate">{others.join(", ")}</span>}
                          </span>
                          {edits.has(key) && (
                            <span role="img" aria-label="Chưa lưu" title="Chưa lưu" className="gls-unsaved" />
                          )}
                        </Link>
                      </li>
                    )
                  })}
                </ul>
              </section>
            )
          })}
        </div>
      )}
      <InfiniteScroll query={loader} label="Đang tải thêm" />
    </>
  )
}
