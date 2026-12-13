import { useEffect, useRef, type RefObject } from "react"
import { Link } from "react-router"
import { InfiniteScroll } from "@aov/ui/components/infinite-scroll"
import { useRevealedRows } from "@aov/ui/hooks/use-revealed-rows"
import { useWikiContext, useWikiText } from "../../context/wiki-context"
import { MATCH_RANK, snippet, type RankedEntry, type RankedGroup } from "../../lib/site-search"
import { SECTION_NAMES, wikiSections } from "../../lib/wiki-sections"
import { WikiIcon, type WikiIconName } from "../wiki-icon"
import { WikiTip } from "../wiki-tip"
import { SEARCH_KIND_NAMES, type SearchEntry, type SearchKind } from "./search-entries"
import { SearchName, SearchNoteView, SearchPictureView, noteWords } from "./search-parts"
import { SearchTabs, type SearchTab } from "./search-tabs"
import { SearchTopCard } from "./search-top-card"
import "./search-results.css"

/** What the search found, gathered for the panel. */
export interface SearchFindings {
  /** Every result, best first. */
  ranked: RankedEntry<SearchEntry>[]
  groups: RankedGroup<SearchEntry>[]
  /** The best result, when it is close enough to be what the reader meant. */
  top?: SearchEntry
}

/** One step of the arrow keys: a result or a link to open, or a tab to show. */
export interface SearchOption {
  id: string
  entry?: SearchEntry
  to?: string
  tab?: SearchKind | "all"
}

/** How many results of a kind "All" shows before its "All N" link. */
const SHOWN: Partial<Record<SearchKind, number>> = { hero: 4, skin: 6, item: 4, filter: 6 }
const SHOWN_OTHERS = 3
/** Results of one kind drawn at a time as the reader scrolls. */
const STEP = 40

const TILES: ReadonlySet<SearchKind> = new Set(["skin"])
const CHIPS: ReadonlySet<SearchKind> = new Set(["filter"])

function ResultRow({
  result,
  search,
  option,
  marked,
  replace,
  onHover,
  onPick,
}: {
  result: RankedEntry<SearchEntry>
  search: string
  option: string
  marked: string | undefined
  replace: boolean
  onHover: (id: string) => void
  onPick: (entry: SearchEntry) => void
}) {
  const text = useWikiText()
  const { entry, rank } = result
  // A result found in its text shows the piece of the text that answered.
  const read = entry.found ?? entry.text
  const piece = rank >= MATCH_RANK.text && read ? snippet(read, search, 72) : undefined
  const look = TILES.has(entry.kind) ? "tile" : CHIPS.has(entry.kind) ? "chip" : "row"
  return (
    // A name or a note cut short to fit is given whole on the Wiki's card while the pointer rests on the result.
    <WikiTip cut title={entry.name} line={piece ?? noteWords(entry.note)}>
      <Link
        id={option}
        role="option"
        aria-selected={marked === option}
        className={`wiki-search-${look}`}
        data-retired={entry.retired || undefined}
        to={entry.to}
        state={entry.state}
        replace={replace}
        tabIndex={-1}
        onClick={() => onPick(entry)}
        onMouseEnter={() => onHover(option)}
      >
        <SearchPictureView picture={entry.picture} size={look === "chip" ? "chip" : "row"} />
        <span className="wiki-search-row-text">
          <strong data-cut="">
            <SearchName name={entry.name} search={search} />
          </strong>
          {piece ? (
            <span className="wiki-search-note" data-cut="">
              <SearchName name={piece} search={search} />
            </span>
          ) : (
            entry.note && <SearchNoteView note={entry.note} />
          )}
        </span>
        {entry.retired && look === "row" && <span className="wiki-search-row-tag">{text("Đã gỡ", "Removed")}</span>}
      </Link>
    </WikiTip>
  )
}

/**
 * Nothing found: says so with the words typed, then offers the sections of the Wiki to browse, as chips the arrow keys
 * reach like results.
 */
function NoResults({
  search,
  add,
  marked,
  replace,
  onHover,
  onPick,
}: {
  search: string
  add: (option: Omit<SearchOption, "id">) => string
  marked: string | undefined
  replace: boolean
  onHover: (id: string) => void
  onPick: (entry: SearchEntry | undefined, to?: string) => void
}) {
  const text = useWikiText()
  const { href } = useWikiContext()
  return (
    <div className="wiki-search-none" role="status">
      <p className="wiki-search-none-title">
        {text("Không thấy", "Nothing for")} <q>{search.trim()}</q>
      </p>
      <p className="wiki-search-none-hint">
        {text("Thử ít chữ hơn, hoặc mở một mục:", "Try fewer letters, or open a section:")}
      </p>
      <div className="wiki-search-chips" role="group" aria-label={text("Các mục", "Sections")}>
        {wikiSections.map((section) => {
          const to = href(section.path)
          const option = add({ to })
          return (
            <Link
              key={section.key}
              id={option}
              role="option"
              aria-selected={marked === option}
              className="wiki-search-chip"
              to={to}
              replace={replace}
              tabIndex={-1}
              onClick={() => onPick(undefined, to)}
              onMouseEnter={() => onHover(option)}
            >
              <span className="wiki-search-picture" data-shape="mark" data-size="chip">
                <WikiIcon name={section.icon as WikiIconName} size={18} />
              </span>
              <span className="wiki-search-row-text">
                <strong>
                  {section.key === "updates"
                    ? text(...SECTION_NAMES.updatesShort!)
                    : text(...SECTION_NAMES[section.key]!)}
                </strong>
              </span>
            </Link>
          )
        })}
      </div>
    </div>
  )
}

/**
 * The panel of a typed search: tabs by kind with their counts; under "All", the best answer on a card of its own and a
 * few results of each kind, the kind of the page first; under a kind, every one of its results as the reader scrolls.
 * Skins stand as portrait tiles, quick filters as chips, the rest as rows. Every result is an option of one list that
 * the field's arrow keys move through, in reading order (`options`).
 */
export function SearchResults({
  listId,
  search,
  findings,
  tab,
  onTab,
  marked,
  options,
  replace,
  pending,
  failed,
  onHover,
  onPick,
}: {
  listId: string
  search: string
  findings: SearchFindings
  tab: SearchTab
  onTab: (tab: SearchTab) => void
  marked: string | undefined
  /** Receives every option in reading order, for the field's arrow keys. */
  options: RefObject<SearchOption[]>
  replace: boolean
  pending: boolean
  failed: boolean
  onHover: (id: string) => void
  /** A result was opened; a section offered when nothing was found opens without one. */
  onPick: (entry: SearchEntry | undefined, to?: string) => void
}) {
  const text = useWikiText()
  const scroller = useRef<HTMLDivElement>(null)
  const { groups, top, ranked } = findings
  const counted = groups.filter((group) => group.kind !== "filter")
  const shownTab = tab === "all" || groups.some((group) => group.kind === tab) ? tab : "all"
  const listed = shownTab === "all" ? [] : (groups.find((group) => group.kind === shownTab)?.results ?? [])
  const revealed = useRevealedRows(listed, `${shownTab}|${search}`, STEP)

  // A new search or tab starts at the top of the list.
  useEffect(() => {
    scroller.current?.scrollTo({ top: 0 })
  }, [shownTab, search])

  const list: SearchOption[] = []
  const add = (option: Omit<SearchOption, "id">) => {
    const id = `${listId}-${list.length}`
    list.push({ ...option, id })
    return id
  }
  useEffect(() => {
    options.current = list
  })

  const row = (result: RankedEntry<SearchEntry>) => {
    const option = add({ entry: result.entry })
    return (
      <ResultRow
        key={result.entry.key}
        result={result}
        search={search}
        option={option}
        marked={marked}
        replace={replace}
        onHover={onHover}
        onPick={onPick}
      />
    )
  }
  const look = (kind: string) =>
    TILES.has(kind as SearchKind) ? "tiles" : CHIPS.has(kind as SearchKind) ? "chips" : "rows"

  let body
  if (!ranked.length && !pending && !failed) {
    body = <NoResults search={search} add={add} marked={marked} replace={replace} onHover={onHover} onPick={onPick} />
  } else if (!ranked.length) {
    body = (
      <p className="wiki-search-empty" role="status">
        {pending
          ? text("Đang tải…", "Loading…")
          : text("Chưa tải được dữ liệu. Gõ tiếp để thử lại.", "The Wiki could not be read. Keep typing to try again.")}
      </p>
    )
  } else if (shownTab === "all") {
    const topId = top ? add({ entry: top }) : undefined
    const linkIds = (top?.links ?? []).map((link) => add({ entry: top, to: link.to }))
    body = (
      <>
        {top && topId && (
          <SearchTopCard
            entry={top}
            search={search}
            id={topId}
            linkIds={linkIds}
            marked={marked}
            replace={replace}
            onHover={onHover}
            onPick={onPick}
          />
        )}
        {groups.map((group) => {
          const results = group.results.filter((result) => result.entry !== top)
          if (!results.length) return null
          const kind = group.kind as SearchKind
          const shown = SHOWN[kind] ?? SHOWN_OTHERS
          const name = text(...SEARCH_KIND_NAMES[kind])
          return (
            <section key={kind} className="wiki-search-group" aria-label={name}>
              <header>
                <h3>{name}</h3>
                {kind !== "filter" && group.results.length > shown && (
                  <SeeAll
                    id={add({ tab: kind })}
                    marked={marked}
                    count={group.results.length}
                    onHover={onHover}
                    onOpen={() => onTab(kind)}
                  />
                )}
              </header>
              <div className={`wiki-search-${look(kind)}`} role="group" aria-label={name}>
                {results.slice(0, shown).map(row)}
              </div>
            </section>
          )
        })}
      </>
    )
  } else {
    body = (
      <>
        <div className={`wiki-search-${look(shownTab)}`} role="group" aria-label={text(...SEARCH_KIND_NAMES[shownTab])}>
          {revealed.rows.map(row)}
        </div>
        <InfiniteScroll query={revealed.loader} rootRef={scroller} label={text("Đang tải thêm…", "Loading more…")} />
      </>
    )
  }

  return (
    <div className="wiki-search-results">
      {counted.length > 1 && (
        <SearchTabs
          kinds={counted.map((group) => ({ kind: group.kind as SearchKind, count: group.results.length }))}
          tab={shownTab}
          onTab={onTab}
        />
      )}
      <div
        ref={scroller}
        id={listId}
        role="listbox"
        className="wiki-search-scroll"
        aria-label={text("Kết quả", "Results")}
      >
        {body}
      </div>
    </div>
  )
}

function SeeAll({
  id,
  marked,
  count,
  onHover,
  onOpen,
}: {
  id: string
  marked: string | undefined
  count: number
  onHover: (id: string) => void
  onOpen: () => void
}) {
  const text = useWikiText()
  return (
    <button
      type="button"
      id={id}
      role="option"
      aria-selected={marked === id}
      className="wiki-search-see-all"
      tabIndex={-1}
      onClick={onOpen}
      onMouseEnter={() => onHover(id)}
    >
      {text(`Tất cả ${count}`, `All ${count}`)}
      <WikiIcon name="chevronRight" size={14} />
    </button>
  )
}
