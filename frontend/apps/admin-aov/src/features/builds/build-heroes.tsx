import { useEffect, type ReactNode } from "react"
import { Flag } from "lucide-react"
import { useSearchParams } from "react-router"
import { FilterTab, FilterTabs } from "@aov/ui/components/filter-tabs"
import { HeroLine } from "@/components/hero-line"
import { EmptyState } from "@/components/query-state"
import { SearchField } from "@/components/search-field"
import { useListSteps } from "@/hooks/use-list-steps"
import type { BuildHero, CaptureDetail } from "./builds-api"
import { heroName, openBuilds, RESULT_LABELS } from "./builds-model"
import "./build-heroes.css"

/** The heroes of a capture in the order they were captured, found by name or by what still waits for a review. */
export function BuildHeroes({
  capture,
  regions,
  rows,
  faceOf,
  search,
  onSearch,
  reviewOnly,
  onReviewOnly,
  current,
  beside,
}: {
  capture: CaptureDetail
  regions: ReactNode
  rows: BuildHero[]
  faceOf: (hero: BuildHero) => string | undefined
  search: string
  onSearch: (search: string) => void
  reviewOnly: boolean
  onReviewOnly: (on: boolean) => void
  current?: string
  /** The builds stand next to the list, so moving along the list opens each hero in passing. */
  beside: boolean
}) {
  const [params] = useSearchParams()
  const { list, step, linkOf } = useListSteps<HTMLUListElement>(beside && !!current)
  useEffect(() => {
    if (current) linkOf(current)?.scrollIntoView?.({ block: "nearest" })
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `linkOf` only reads the list as it stands.
  }, [current])

  const waiting = capture.heroes.filter((hero) => openBuilds(hero) > 0).length
  const addressOf = (heroId: string) => {
    const next = new URLSearchParams(params)
    next.set("hero", heroId)
    return next.toString()
  }
  return (
    <>
      <div className="bhs-lead">
        {regions}
        <SearchField
          label="Tìm tướng"
          placeholder={`Tìm trong ${capture.heroes.length} tướng`}
          shortcut
          value={search}
          onChange={onSearch}
          onKeyDown={(event) => event.key === "ArrowDown" && step(event)}
        />
        {(waiting > 0 || reviewOnly) && (
          <FilterTabs label="Nhóm tướng" className="bhs-scopes">
            <FilterTab active={!reviewOnly} onClick={() => onReviewOnly(false)}>
              Tất cả
            </FilterTab>
            <FilterTab active={reviewOnly} count={waiting} onClick={() => onReviewOnly(true)}>
              Chờ duyệt
            </FilterTab>
          </FilterTabs>
        )}
      </div>
      {!rows.length && (
        <EmptyState className="bhs-state">
          {reviewOnly && !search ? "Không còn bộ nào chờ duyệt" : "Không có tướng nào"}
        </EmptyState>
      )}
      <ul ref={list} className="bhs-rows" onKeyDown={step}>
        {rows.map((hero) => {
          const open = openBuilds(hero)
          return (
            <li key={hero.heroId}>
              <HeroLine
                to={{ search: addressOf(hero.heroId) }}
                replace={beside}
                state={{ fromList: !beside }}
                data-entry={hero.heroId}
                current={hero.heroId === current}
                faceUrl={faceOf(hero)}
                name={heroName(hero)}
                note={hero.builds.length ? undefined : RESULT_LABELS[hero.result]}
              >
                {open > 0 && (
                  <span className="bhs-open type-meta">
                    <Flag aria-hidden className="size-3.5" />
                    <span className="sr-only">Chờ duyệt</span> {open}
                  </span>
                )}
              </HeroLine>
            </li>
          )
        })}
      </ul>
    </>
  )
}
