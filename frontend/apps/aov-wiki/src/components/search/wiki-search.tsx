import {
  useDeferredValue,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from "react"
import { useLocation, useNavigate } from "react-router"
import { useWikiContext, wikiText, useWikiText } from "../../context/wiki-context"
import { CONFIDENT_RANK, MATCH_RANK, groupResults, rankEntries, searchQuery } from "../../lib/site-search"
import { rememberSearch } from "../../lib/recent-searches"
import { SITE_NAME } from "../../lib/seo/page-meta"
import { WikiIcon } from "../wiki-icon"
import { SEARCH_KINDS, searchKindOfPage, type SearchEntry } from "./search-entries"
import { SearchResults, type SearchFindings, type SearchOption } from "./search-results"
import type { SearchTab } from "./search-tabs"
import { useAddressSearch, useSearchShortcut } from "./search-entry-points"
import { useSearchEntries } from "./use-search-entries"
import { WikiSearchStart, type StartEntry } from "./wiki-search-start"
import "./wiki-search.css"

/** Sections and quick filters are offered for a close match only, so a loose one never fills the list with them. */
const WORST_RANK = { page: MATCH_RANK.words, filter: MATCH_RANK.words }

/** The results of a search: every match best first, gathered by kind, and the best one when it is close enough. */
function useFindings(entries: SearchEntry[], search: string, locale: string, pageKind: string | undefined) {
  return useMemo<SearchFindings>(() => {
    const query = searchQuery(search)
    if (!query) return { ranked: [], groups: [] }
    const ranked = rankEntries(entries, query, locale, { worstRank: WORST_RANK })
    const best = ranked.find((result) => result.entry.kind !== "filter")
    const filter = ranked.find((result) => result.entry.kind === "filter")
    // Quick filters come last, unless one answers better than anything else, as a role or a lane typed in full does.
    const filtersFirst = !!filter && (!best || filter.rank < best.rank)
    return {
      ranked,
      groups: groupResults(
        ranked,
        SEARCH_KINDS,
        filtersFirst ? { first: "filter" } : { first: pageKind, last: "filter" },
      ),
      top: best && best.rank <= CONFIDENT_RANK ? best.entry : undefined,
    }
  }, [entries, search, locale, pageKind])
}

/**
 * The one search of the Wiki, on every page: heroes, skins, equipment, enchantments, arcana, talents, modes, terms,
 * patch notes and the sections, found by name without accents, with a slip of one letter forgiven; a stat or a word of
 * a description finds what holds it. Before any word it offers suggestions with pictures (`WikiSearchStart`). The arrow
 * keys move through everything the panel shows, Enter opens the marked one, Escape empties the field and then closes it.
 * Pressing / or Ctrl K on any page brings the reader here.
 */
export function WikiSearch({
  size = "bar",
  autoFocus = false,
  replace = false,
  shortcut = false,
  initialText = "",
  onDone,
  onCancel,
}: {
  /** `bar` sits in the header, `hero` is the large box on the not-found page, `sheet` fills the compact header. */
  size?: "bar" | "hero" | "sheet"
  autoFocus?: boolean
  /** Opens a picked result in place of the current history entry, for a search that is an entry of its own. */
  replace?: boolean
  /** Brings the reader into this field with / or Ctrl K from anywhere on the page. */
  shortcut?: boolean
  /** What the field holds when it opens, such as a search an older address carried. */
  initialText?: string
  /** Called after the reader picks a result or submits, so the caller can close what holds the search. */
  onDone?: () => void
  /** Called when Escape is pressed on an empty field; without it the field just loses the focus. */
  onCancel?: () => void
}) {
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const { locale } = useWikiContext()
  const text = useWikiText()
  const [search, setSearch] = useState(initialText)
  const [focused, setFocused] = useState(false)
  const [active, setActive] = useState(-1)
  const [tab, setTab] = useState<SearchTab>("all")
  const input = useRef<HTMLInputElement>(null)
  const startEntries = useRef<StartEntry[]>([])
  const options = useRef<SearchOption[]>([])
  const listId = useId()
  const sheet = size === "sheet"
  const typed = !!searchQuery(search)
  // On phones the search is a screen of its own while it is open; elsewhere the panel follows the focus.
  const shown = focused || sheet
  const starting = shown && !typed
  const open = shown && typed
  const { entries, pending, failed, retry } = useSearchEntries(shown)
  // The list follows the deferred search, so a key press redraws the field first and the list when there is time.
  const deferred = useDeferredValue(search)
  const findings = useFindings(entries, deferred, locale, searchKindOfPage(pathname))

  useSearchShortcut(() => {
    input.current?.focus()
    input.current?.select()
  }, shortcut)
  // The search of the header also takes the one an older address carries.
  useAddressSearch((carried) => {
    setSearch(carried)
    input.current?.focus()
  }, shortcut)

  // A new search starts on "All", with nothing marked until the arrow keys move.
  useEffect(() => {
    setTab("all")
    setActive(-1)
  }, [deferred])

  function finish(picked?: boolean) {
    if (picked && typed) rememberSearch(search)
    setSearch("")
    setActive(-1)
    setTab("all")
    input.current?.blur()
    onDone?.()
  }
  function openOption(option: SearchOption | undefined) {
    if (!option) return
    if (option.tab) {
      setTab(option.tab)
      setActive(-1)
      return
    }
    const target = option.to ?? option.entry?.to
    if (!target) return
    void navigate(target, { replace, state: option.to ? undefined : option.entry?.state })
    // A section offered when nothing was found is no search worth remembering.
    finish(!!option.entry)
  }
  function openStart(entry: StartEntry | undefined) {
    if (!entry) return
    if (entry.query !== undefined) {
      setSearch(entry.query)
      setActive(-1)
      return
    }
    void navigate(entry.to, { replace })
    finish()
  }
  function submit(event: FormEvent) {
    event.preventDefault()
    if (!typed) return openStart(startEntries.current[active])
    // Enter with nothing marked opens the first result.
    openOption(options.current[Math.max(active, 0)])
  }
  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    const sideways = starting && (event.key === "ArrowRight" || event.key === "ArrowLeft")
    if (event.key === "ArrowDown" || event.key === "ArrowUp" || sideways) {
      if (!shown) return
      event.preventDefault()
      const step = event.key === "ArrowDown" || event.key === "ArrowRight" ? 1 : -1
      const count = starting ? startEntries.current.length : options.current.length
      if (!count) return
      // From the latest value, so keys pressed faster than the list redraws are all counted.
      setActive((current) =>
        current < 0 ? (step > 0 ? 0 : count - 1) : (Math.min(current, count - 1) + step + count) % count,
      )
    } else if (event.key === "Escape") {
      event.preventDefault()
      if (search) {
        setSearch("")
        setActive(-1)
      } else if (onCancel) onCancel()
      else {
        input.current?.blur()
        onDone?.()
      }
    }
  }
  const optionAt = (id: string) => Number(id.slice(listId.length + 1))
  const marked = active >= 0 ? `${listId}-${active}` : undefined

  // The marked option stays in view as the arrow keys move.
  useEffect(() => {
    if (marked) document.getElementById(marked)?.scrollIntoView({ block: "nearest" })
  }, [marked])

  return (
    <form
      role="search"
      className="wiki-search"
      data-size={size}
      data-open={open || undefined}
      onSubmit={submit}
      onFocus={() => setFocused(true)}
      // The panel stays open while the focus moves inside the search, such as to a tab.
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setFocused(false)
      }}
    >
      <WikiIcon name="search" size={size === "hero" ? 22 : 18} className="wiki-search-icon" />
      <input
        ref={input}
        type="search"
        role="combobox"
        aria-expanded={shown}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={shown ? marked : undefined}
        aria-label={wikiText(locale, `Tìm trong ${SITE_NAME}`, `Search ${SITE_NAME}`)}
        placeholder={text("Tìm trong Wiki", "Search the Wiki")}
        enterKeyHint="search"
        autoComplete="off"
        spellCheck={false}
        maxLength={120}
        autoFocus={autoFocus}
        value={search}
        onChange={(event) => {
          setSearch(event.target.value)
          if (failed) retry()
        }}
        onKeyDown={onKeyDown}
      />
      {search ? (
        <button
          type="button"
          className="wiki-search-clear"
          aria-label={text("Xóa từ khóa", "Clear search")}
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => {
            setSearch("")
            setActive(-1)
            input.current?.focus()
          }}
        >
          <WikiIcon name="close" size={16} />
        </button>
      ) : (
        shortcut && (
          <kbd className="wiki-search-key" aria-hidden="true">
            /
          </kbd>
        )
      )}
      {shown && (
        // Keeps the focus in the field while a result is pressed, so the panel does not close before the click lands.
        <div
          className="wiki-search-panel"
          data-start={starting || undefined}
          onMouseDown={(event) => event.preventDefault()}
        >
          {starting ? (
            <WikiSearchStart
              listId={listId}
              marked={active}
              entries={startEntries}
              replace={replace}
              onHover={setActive}
              onPick={() => finish()}
              onQuery={(query) => {
                setSearch(query)
                input.current?.focus()
              }}
            />
          ) : (
            <SearchResults
              listId={listId}
              search={deferred}
              findings={findings}
              tab={tab}
              onTab={(next) => {
                setTab(next)
                setActive(-1)
                input.current?.focus()
              }}
              marked={marked}
              options={options}
              replace={replace}
              pending={pending}
              failed={failed}
              onHover={(id) => setActive(optionAt(id))}
              onPick={(entry) => finish(!!entry)}
            />
          )}
          {size !== "sheet" && (
            <p className="wiki-search-keys" aria-hidden="true">
              <span>
                <kbd>↑</kbd>
                <kbd>↓</kbd>
                {text("chọn", "move")}
              </span>
              <span>
                <kbd>↵</kbd>
                {text("mở", "open")}
              </span>
              <span>
                <kbd>Esc</kbd>
                {text("đóng", "close")}
              </span>
            </p>
          )}
        </div>
      )}
    </form>
  )
}
