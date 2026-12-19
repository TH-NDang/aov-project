import { useId, useRef, useState, type FormEvent, type KeyboardEvent, type RefObject } from "react"
import { useNavigate } from "react-router"
import { StreamIcon } from "./stream-icon"
import { useStreamLocale } from "./stream-locale"
import { SearchTabs, searchOptions, StreamSearchMatches } from "./stream-search-matches"
import { StreamSearchStart, type StartEntry } from "./stream-search-start"
import { rememberSearch } from "../lib/recent-searches"
import { useSearchKindList, type SearchTab } from "../lib/use-search-kind-list"
import { useSearchSuggestions } from "../lib/use-search-suggestions"
import "./stream-search.css"

/** The search of a page's own list, typed into the bar's field. */
export type PageSearch = { value: string; onChange: (value: string) => void; placeholder: string; label: string }

/**
 * The search of the bar, which is also where its results are read: no page of results stands apart. As the reader
 * types it finds teams, players, staff, competitions, pages and posts, the closest name as a card and each group drawn
 * its own way; tabs over them open all of one kind, loading as the reader scrolls. Words that ask for a page (the
 * schedule, the results, the videos, the Wiki for words about the game) lead to it first, and "a vs b" finds the
 * matches of two teams. Before any word it offers the last
 * searches, the competitions under way and the teams seen last. Arrow keys move through what is offered, Enter opens
 * the marked one, Escape goes back to every kind, then clears the field, then closes. On wide screens the panel drops
 * under the field while it has the focus; on compact ones it is a screen of its own under the bar while `sheetOpen`.
 */
export function StreamSearch({
  inputRef,
  initial = "",
  sheet,
  sheetOpen,
  onSheetOpen,
  onDismiss,
  onDone,
}: {
  inputRef: RefObject<HTMLInputElement | null>
  /** The words the field opens with, as an old link to the results asks. */
  initial?: string
  sheet: boolean
  sheetOpen: boolean
  onSheetOpen: (open: boolean) => void
  /** Escape on an empty field: the bar gives the search up. */
  onDismiss: () => void
  /** After a pick, which leaves the search for what was picked. */
  onDone: () => void
}) {
  const { text, languageTag } = useStreamLocale()
  const navigate = useNavigate()
  const [value, setValue] = useState(initial)
  const [tab, setTab] = useState<SearchTab>("all")
  const [focused, setFocused] = useState(false)
  const [active, setActive] = useState(-1)
  const startEntries = useRef<StartEntry[]>([])
  const listId = useId()
  const typed = value.trim()
  const shown = sheet ? sheetOpen : focused
  const suggestions = useSearchSuggestions(value, sheet ? 4 : 3, shown)
  const sections = useSearchKindList(shown ? tab : "all", typed ? suggestions.term : "")
  const listed = !!typed || tab !== "all"
  const options = listed ? searchOptions(suggestions.groups, tab, sections, languageTag) : []
  const marked = listed && options.length ? Math.min(Math.max(active, 0), options.length - 1) : active
  const panel = useRef<HTMLDivElement>(null)

  function openTab(next: SearchTab) {
    setTab(next)
    setActive(-1)
    panel.current?.scrollTo({ top: 0 })
  }
  /** After a pick: the words go to the recent searches, and the panel closes. */
  function finish() {
    if (typed) rememberSearch(typed)
    setActive(-1)
    if (!sheet) inputRef.current?.blur()
    onDone()
  }
  function type(words: string) {
    setValue(words)
    setActive(-1)
    setTab("all")
    inputRef.current?.focus()
  }
  function submit(event: FormEvent) {
    event.preventDefault()
    if (listed) {
      const option = options[marked]
      if (!option) return
      if (option.tab) return openTab(option.tab)
      finish()
      // The Wiki is another site: its pages open as a link does.
      if (option.href) window.location.assign(option.href)
      else if (option.to) void navigate(option.to)
      return
    }
    const entry = startEntries.current[active]
    if (!entry) return
    if (entry.search) return type(entry.search)
    void navigate(entry.to)
    finish()
  }
  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    const sideways = !listed && (event.key === "ArrowRight" || event.key === "ArrowLeft")
    if (event.key === "ArrowDown" || event.key === "ArrowUp" || sideways) {
      const count = listed ? options.length : startEntries.current.length
      if (!shown || !count) return
      event.preventDefault()
      const step = event.key === "ArrowDown" || event.key === "ArrowRight" ? 1 : -1
      // From the latest value, so keys pressed faster than the list redraws all count.
      setActive((current) =>
        current < 0 ? (step > 0 ? 0 : count - 1) : (Math.min(current, count - 1) + step + count) % count,
      )
    } else if (event.key === "Escape") {
      if (tab !== "all") openTab("all")
      else if (value) type("")
      else onDismiss()
    }
  }
  const found = suggestions.groups

  return (
    <form
      id="stream-global-search"
      className="hub-search"
      role="search"
      aria-label={text("Tìm kiếm chung", "Global search")}
      data-open={shown || undefined}
      onSubmit={submit}
    >
      <input
        ref={inputRef}
        type="search"
        role="combobox"
        aria-expanded={shown}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={shown && marked >= 0 ? `${listId}-${marked}` : undefined}
        enterKeyHint="search"
        autoComplete="off"
        maxLength={100}
        aria-label={text("Tìm kiếm trên AOV Stream", "Search AOV Stream")}
        placeholder={text("Tìm đội, tuyển thủ, giải đấu…", "Search teams, players, tournaments…")}
        value={value}
        onChange={(event) => {
          setValue(event.target.value)
          setActive(-1)
          if (!event.target.value.trim()) setTab("all")
          if (suggestions.failed) suggestions.retry()
        }}
        onFocus={() => {
          setFocused(true)
          if (sheet) onSheetOpen(true)
        }}
        onBlur={() => setFocused(false)}
        onKeyDown={onKeyDown}
      />
      {value ? (
        <button
          type="button"
          aria-label={text("Xóa từ khóa", "Clear the search")}
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => type("")}
        >
          <StreamIcon name="close" size={16} />
        </button>
      ) : (
        <>
          <kbd className="hub-search-key" aria-hidden="true">
            /
          </kbd>
          <button type="submit" aria-label={text("Tìm kiếm", "Search")}>
            <StreamIcon name="search" size={16} />
          </button>
        </>
      )}
      {shown && (
        // Keeps the focus in the field while an entry is pressed, so the panel does not close before the click lands.
        <div
          ref={panel}
          className="hub-search-panel"
          data-sheet={sheet || undefined}
          data-tabs={(listed && (found.length > 1 || tab !== "all")) || undefined}
          onMouseDown={(event) => event.preventDefault()}
        >
          {listed && (found.length > 1 || tab !== "all") && (
            <SearchTabs groups={found} value={tab} onChange={openTab} />
          )}
          {listed ? (
            <StreamSearchMatches
              listId={listId}
              search={typed}
              suggestions={suggestions}
              tab={tab}
              sections={sections}
              marked={marked}
              onHover={setActive}
              onPick={finish}
              onTab={openTab}
            />
          ) : (
            <StreamSearchStart
              listId={listId}
              marked={active}
              entries={startEntries}
              onHover={setActive}
              onPick={finish}
              onSearch={type}
            />
          )}
        </div>
      )}
    </form>
  )
}

/** The bar's field while a page searches its own list with it: every key narrows the list, Escape clears it. */
export function ListSearch({
  search,
  inputRef,
  onDismiss,
}: {
  search: PageSearch
  inputRef: RefObject<HTMLInputElement | null>
  onDismiss: () => void
}) {
  const { text } = useStreamLocale()
  return (
    <form
      id="stream-global-search"
      className="hub-search"
      role="search"
      aria-label={search.label}
      onSubmit={(event) => {
        event.preventDefault()
        inputRef.current?.blur()
      }}
    >
      <input
        ref={inputRef}
        type="search"
        enterKeyHint="search"
        maxLength={100}
        aria-label={search.label}
        placeholder={search.placeholder}
        value={search.value}
        onChange={(event) => search.onChange(event.target.value)}
        onKeyDown={(event) => {
          if (event.key !== "Escape") return
          if (search.value) search.onChange("")
          else onDismiss()
        }}
      />
      <button
        type="button"
        aria-label={search.value ? text("Xóa từ khóa", "Clear the search") : text("Tìm kiếm", "Search")}
        onClick={() => {
          if (search.value) search.onChange("")
          inputRef.current?.focus()
        }}
      >
        <StreamIcon name={search.value ? "close" : "search"} size={16} />
      </button>
    </form>
  )
}
