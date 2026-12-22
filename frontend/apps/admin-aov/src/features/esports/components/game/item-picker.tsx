import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from "react"
import type { Reference, Selection } from "@aov/community-contracts"
import { Search, X } from "lucide-react"
import { Input } from "@aov/ui/components/input"
import { ItemCategoryArtwork, itemCategoryTone } from "@aov/ui/components/item-category-icons"
import { cn } from "@aov/ui/lib/utils"
import { formatClock } from "@/lib/clock"
import { matchesQuery } from "@/lib/text"
import {
  BUILD_REFUSALS,
  beginsWith,
  itemGroups,
  itemKey,
  unlisted,
  type ItemGroup,
  type ItemIndex,
  type SeenItem,
} from "../../model/build"
import { shopGroups, type ShopTab } from "../../model/item-shop"
import { nameKey } from "../../model/name-key"
import { takenTimes, type Suggested } from "../../model/suggestions"
import { ChosenMark, ItemIcon } from "./build-item"
import { RemovedMark } from "./loadout-fields"

/** An item that is recorded already: what became of it, and whether it is one of those being chosen. */
export type ItemMark = { label: string; here: boolean }

type Option = { key: string; item: Reference; atSeconds: number | null; note?: string }
type Group = { code: string; title: string; options: Option[] }

const tierTitle = (tier: number | null) => (tier == null ? "Chưa rõ cấp" : `Cấp ${tier}`)

const seenGroup = (seen: SeenItem[], query: string): Group => ({
  code: "seen",
  title: "Đã thấy",
  options: seen
    .filter(({ item }) => matchesQuery(query, item.name, item.code))
    .map(({ item, atSeconds }) => ({ key: `seen-${item.id}`, item, atSeconds })),
})

const suggestedGroup = (suggested: Suggested[], query: string): Group => ({
  code: "suggested",
  title: "Gợi ý",
  options: suggested
    .filter(({ reference }) => matchesQuery(query, reference.name, reference.code))
    .map(({ pick, reference }) => ({
      key: `suggested-${reference.id}`,
      item: reference,
      atSeconds: null,
      note: takenTimes(pick.games),
    })),
})

const tierGroup = ({ tier, items }: ItemGroup): Group => ({
  code: `tier-${tier ?? "none"}`,
  title: tierTitle(tier),
  options: items.map((item) => ({ key: item.id, item, atSeconds: null })),
})

/**
 * Without a search an item seen at a moment or suggested also stands in its group, where the eye looks for it by name.
 * The parts of an item are looked for among all items, so nothing is suggested then.
 */
function pickerGroups(
  index: ItemIndex,
  seen: SeenItem[],
  suggested: Suggested[],
  query: string,
  partsOf: Selection | null,
): Group[] {
  const offered = partsOf ? [] : suggested
  const above = new Set([...seen.map((entry) => entry.item.id), ...offered.map((entry) => entry.reference.id)])
  return [
    seenGroup(seen, query),
    suggestedGroup(offered, query),
    ...itemGroups(index, query, partsOf).map((group) =>
      tierGroup({ ...group, items: group.items.filter((item) => !query.trim() || !above.has(item.id)) }),
    ),
  ].filter((group) => group.options.length)
}

/** One tab of the shop, under what was seen at the moments of the player and what the hero is likely to take. */
const tabGroups = (index: ItemIndex, seen: SeenItem[], suggested: Suggested[], tabs: ShopTab[], tab: string): Group[] =>
  [seenGroup(seen, ""), suggestedGroup(suggested, ""), ...shopGroups(index, tabs, tab).map(tierGroup)].filter(
    (group) => group.options.length,
  )

/** The tabs of the shop the catalogue browses by, and the one open; the caller keeps it from one opening to the next. */
export type ShopBrowse = { tabs: ShopTab[]; tab: string; onTab: (tab: string) => void }

const NOTHING_SEEN: SeenItem[] = []
const NOTHING_SUGGESTED: Suggested[] = []

/** Whether an item may be picked here, at the second it was seen: what may not is not shown at all. */
export type Offers = (item: Reference, atSeconds: number | null) => boolean

const offeredOnly = (groups: Group[], offers: Offers | undefined) =>
  offers
    ? groups
        .map((group) => ({
          ...group,
          options: group.options.filter((option) => offers(option.item, option.atSeconds)),
        }))
        .filter((group) => group.options.length)
    : groups

const finePointer = () => !window.matchMedia?.("(pointer: coarse)").matches

/** The option a key leads to: beside it, or above or below it as the grid lies on screen. */
function neighbour(options: HTMLElement[], from: number, key: string) {
  const step = key === "ArrowLeft" || key === "ArrowUp" ? -1 : 1
  if (key === "ArrowLeft" || key === "ArrowRight") return from + step
  const here = options[from]!.getBoundingClientRect()
  const rows = options
    .map((option, position) => ({ position, box: option.getBoundingClientRect() }))
    .filter(({ box }) => (step > 0 ? box.top >= here.bottom : box.bottom <= here.top))
  // A page without a layout has no rows; the next option is then the next one listed.
  if (!rows.length) return here.height ? (step > 0 ? from : -1) : from + step
  const row = step > 0 ? Math.min(...rows.map(({ box }) => box.top)) : Math.max(...rows.map(({ box }) => box.top))
  return rows
    .filter(({ box }) => Math.abs(box.top - row) < 1)
    .sort((a, b) => Math.abs(a.box.left - here.left) - Math.abs(b.box.left - here.left))[0]!.position
}

/**
 * The catalogue's items as pictures with their names, the finished ones first. With the groups of the game's shop it is
 * browsed a tab at a time, in the shop's order, and typing any letter searches it all. It stays open while several are
 * added: Enter takes the marked one and selects the search text, so the next name is typed over it. What is recorded
 * already is marked with what became of it, and pressing it is the caller's to answer: it never adds the same item
 * twice.
 */
export function ItemPicker({
  label,
  index,
  status,
  marks,
  seen = NOTHING_SEEN,
  suggested = NOTHING_SUGGESTED,
  partsOf = null,
  shop = null,
  offers,
  message,
  footer,
  onPick,
}: {
  label: string
  index: ItemIndex
  /** Where what is picked goes, and how full that is. */
  status?: ReactNode
  /** By the item's key. */
  marks: Map<string, ItemMark>
  /** Items the sources of this player name and the list does not, offered first. */
  seen?: SeenItem[]
  /** Items the hero is likely to take, offered next. */
  suggested?: Suggested[]
  /** The item whose parts are looked for. */
  partsOf?: Selection | null
  /** The groups of the shop to browse by; without them the catalogue is one list by tier. */
  shop?: ShopBrowse | null
  /**
   * What the game still allows beside what the player holds, as the build rules say; the rest is not shown, and a tab
   * with nothing left to offer goes with it.
   */
  offers?: Offers
  /** Why the last pick was refused. */
  message?: string | null
  footer?: ReactNode
  onPick: (item: Selection, atSeconds: number | null) => void
}) {
  const id = useId()
  const input = useRef<HTMLInputElement>(null)
  const list = useRef<HTMLDivElement>(null)
  const [query, setQuery] = useState("")
  // The marked option; arrow keys walk the grid once one was pressed and the text before that.
  const [marked, setMarked] = useState<string | null>(null)
  const [walking, setWalking] = useState(false)
  const tabs = !partsOf && shop?.tabs.length ? shop : null
  // A shop is searched once asked for; until then its tabs stand where the search field would.
  const [searching, setSearching] = useState(false)
  const browsing = !!tabs && !searching

  const allTabs = tabs?.tabs
  // A tab with nothing the player may take now is left out; the one open then falls back to the first shown.
  const tabList = useMemo(
    () =>
      allTabs && offers
        ? allTabs.filter((entry) =>
            shopGroups(index, allTabs, entry.code).some((group) => group.items.some((item) => offers(item, null))),
          )
        : allTabs,
    [allTabs, offers, index],
  )
  const tab = tabList?.some((entry) => entry.code === tabs?.tab) ? tabs?.tab : tabList?.[0]?.code
  const found = useMemo(
    () =>
      browsing && tabList && tab != null
        ? tabGroups(index, seen, suggested, tabList, tab)
        : pickerGroups(index, seen, suggested, query, partsOf),
    [browsing, tabList, tab, index, seen, suggested, query, partsOf],
  )
  const groups = useMemo(() => offeredOnly(found, offers), [found, offers])
  const options = groups.flatMap((group) => group.options)
  const typed = browsing ? "" : query.trim()
  const exact = index.items.some((item) => nameKey(item.name) === nameKey(typed))
  // A search that found only what the rules keep out says so, rather than that nothing matched.
  const why = options.length || browsing ? null : found.length ? "ONE" : unlisted(index, query, partsOf)
  const at = options.findIndex((option) => option.key === marked)
  const optionId = (option: Option) => `${id}-${option.key}`
  // A shop opens on its pictures, a list on its search; later the focus is where the hand put it.
  const opensOnList = useRef(!!tabs)

  // A finger that opened the picker came for the pictures: the keyboard of a phone would cover them.
  useEffect(() => {
    if (finePointer()) (opensOnList.current ? list : input).current?.focus({ preventScroll: true })
  }, [])
  useEffect(() => {
    if (!searching) return
    const field = input.current
    field?.focus({ preventScroll: true })
    // The letter that opened the search stands in it, and the next one goes after it.
    field?.setSelectionRange(field.value.length, field.value.length)
  }, [searching])
  useEffect(() => {
    if (marked) list.current?.querySelector("[data-marked]")?.scrollIntoView?.({ block: "nearest" })
  }, [marked])

  const pick = (option: Option) => {
    onPick({ id: option.item.id, name: option.item.name }, option.atSeconds)
    // Selecting would also focus the field, which raises the keyboard of a phone.
    if (document.activeElement === input.current) input.current?.select()
    // A second Enter after a typed name would take the item out again.
    if (!walking) setMarked(null)
  }
  const search = (text: string) => {
    const found = offeredOnly(pickerGroups(index, seen, suggested, text, partsOf), offers).flatMap(
      (group) => group.options,
    )
    const meant = found.find((option) => beginsWith(option.item, text)) ?? found[0]
    setQuery(text)
    setMarked(text.trim() && meant ? meant.key : null)
    setWalking(false)
  }
  const browse = (tab: string) => {
    tabs?.onTab(tab)
    setMarked(null)
    setWalking(false)
    list.current?.scrollTo?.({ top: 0 })
  }
  const leaveSearch = () => {
    search("")
    setSearching(false)
    if (finePointer()) list.current?.focus({ preventScroll: true })
  }
  const walk = (event: KeyboardEvent) => {
    if (event.key === "Enter") {
      event.preventDefault()
      if (options[at]) pick(options[at])
      return
    }
    const sideways = event.key === "ArrowLeft" || event.key === "ArrowRight"
    // Without a field, no text cursor wants the keys that go sideways.
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp" && !(sideways && (walking || browsing))) return
    event.preventDefault()
    const shown = [...(list.current?.querySelectorAll<HTMLElement>('[role="option"]') ?? [])]
    if (!shown.length) return
    const next = at < 0 ? 0 : Math.min(neighbour(shown, at, event.key), shown.length - 1)
    setWalking(next >= 0)
    if (next >= 0) setMarked(options[next]!.key)
  }
  // Keys pressed while the shop is browsed: a letter searches, arrows walk the tabs or the pictures.
  const keys = (event: KeyboardEvent<HTMLDivElement>) => {
    if (!tabs || searching || event.defaultPrevented || !(event.target instanceof Element)) return
    const tab = event.target.closest<HTMLElement>('[role="tab"]')
    if (tab && (event.key === "ArrowLeft" || event.key === "ArrowRight")) {
      event.preventDefault()
      const shown = tabList ?? tabs.tabs
      const from = shown.findIndex((entry) => entry.code === tab.dataset.tab)
      const next = shown[(from + (event.key === "ArrowLeft" ? -1 : 1) + shown.length) % shown.length]!
      browse(next.code)
      list.current?.parentElement?.querySelector<HTMLElement>(`[data-tab="${CSS.escape(next.code)}"]`)?.focus()
      return
    }
    if (event.key.length === 1 && event.key !== " " && !event.ctrlKey && !event.metaKey && !event.altKey) {
      event.preventDefault()
      search(event.key)
      setSearching(true)
      return
    }
    if (!event.target.closest("button")) walk(event)
  }

  const field = (
    <span className="relative min-w-0 flex-1">
      <Search
        size={14}
        className="absolute top-1/2 left-2.5 -translate-y-1/2 text-muted-foreground"
        aria-hidden="true"
      />
      <Input
        ref={input}
        role="combobox"
        aria-label="Tìm trang bị"
        aria-expanded="true"
        aria-autocomplete="list"
        aria-controls={`${id}-list`}
        aria-activedescendant={options[at] ? optionId(options[at]) : undefined}
        // Escape here leaves the search alone; a popover around the picker asks for this before it closes.
        data-leaves-search={tabs ? "" : undefined}
        value={query}
        maxLength={100}
        placeholder="Tìm trang bị…"
        onChange={(event) => search(event.target.value)}
        onKeyDown={(event) => {
          if (tabs && event.key === "Escape") {
            // Out of the search, back to the tab it left; the catalogue stays open.
            event.preventDefault()
            event.stopPropagation()
            leaveSearch()
            return
          }
          walk(event)
        }}
        className="h-8 pl-8"
      />
    </span>
  )

  return (
    <div className="@container flex max-h-[inherit] min-h-0 flex-1 flex-col" onKeyDown={keys}>
      {tabs ? (
        <div className="border-b">
          {searching ? (
            <div className="flex items-center gap-2 p-2">
              {field}
              <button
                type="button"
                aria-label="Về nhóm"
                title="Về nhóm"
                onClick={leaveSearch}
                className="grid size-8 shrink-0 place-items-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                <X size={16} aria-hidden="true" />
              </button>
            </div>
          ) : (
            <ShopTabs
              tabs={tabList ?? tabs.tabs}
              tab={tab ?? tabs.tab}
              onTab={browse}
              onSearch={() => setSearching(true)}
            />
          )}
          {message && (
            <p role="alert" className="mx-2 mb-2 rounded-md bg-destructive/10 px-2 py-1 text-xs text-destructive">
              {message}
            </p>
          )}
        </div>
      ) : (
        <div className="space-y-2 border-b p-2">
          <div className="flex items-center gap-3 pr-1">
            {field}
            {status && <span className="esp-num type-meta shrink-0">{status}</span>}
          </div>
          {message && (
            <p role="alert" className="rounded-md bg-destructive/10 px-2 py-1 text-xs text-destructive">
              {message}
            </p>
          )}
        </div>
      )}
      <div
        ref={list}
        id={`${id}-list`}
        role="listbox"
        aria-label={label}
        aria-multiselectable="true"
        tabIndex={browsing ? 0 : undefined}
        aria-activedescendant={browsing && options[at] ? optionId(options[at]) : undefined}
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-2 pb-2 outline-none"
      >
        {groups.map((group) => (
          <div key={group.code} role="group" aria-labelledby={`${id}-${group.code}`}>
            <h5
              id={`${id}-${group.code}`}
              className="type-label sticky top-0 z-10 bg-popover px-1 pt-2 pb-1 text-muted-foreground"
            >
              {group.title}
            </h5>
            <div className="grid grid-cols-3 gap-1 @xs:grid-cols-4 @sm:grid-cols-5 @lg:grid-cols-6">
              {group.options.map((option) => (
                <OptionTile
                  key={option.key}
                  id={optionId(option)}
                  option={option}
                  index={index}
                  mark={marks.get(itemKey(option.item, index))}
                  marked={option.key === marked}
                  onPick={() => pick(option)}
                />
              ))}
            </div>
          </div>
        ))}
        {!options.length && (
          <p className="px-1 py-3 text-xs text-muted-foreground">
            {why ? BUILD_REFUSALS[why] : "Không có trang bị phù hợp."}
          </p>
        )}
      </div>
      {((typed && !exact) || footer || (tabs && status)) && (
        <div className="flex flex-wrap items-center gap-2 border-t p-2 text-xs">
          {typed && !exact && (
            <button
              type="button"
              className="rounded-md border px-2 py-1 hover:bg-muted"
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => {
                onPick({ id: null, name: typed }, null)
                search("")
              }}
            >
              Dùng tên “{typed}”
            </button>
          )}
          {footer}
          {tabs && status && <span className="esp-num type-meta ml-auto shrink-0">{status}</span>}
        </div>
      )}
    </div>
  )
}

/** The groups of the shop, each with its picture in its own colour, and the way into the search after them. */
function ShopTabs({
  tabs,
  tab,
  onTab,
  onSearch,
}: {
  tabs: ShopTab[]
  tab: string
  onTab: (tab: string) => void
  onSearch: () => void
}) {
  return (
    <div className="flex">
      <div
        role="tablist"
        aria-label="Nhóm trang bị"
        className="flex min-w-0 flex-1 scrollbar-none overflow-x-auto overscroll-x-contain"
      >
        {tabs.map((entry) => {
          const on = entry.code === tab
          const tone = itemCategoryTone(entry.code) ?? "var(--foreground)"
          return (
            <button
              key={entry.code}
              type="button"
              role="tab"
              data-tab={entry.code}
              aria-selected={on}
              tabIndex={on ? 0 : -1}
              // The pictures keep the focus, so a letter typed next still searches.
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => onTab(entry.code)}
              style={
                on
                  ? {
                      borderColor: tone,
                      background: `linear-gradient(to top, color-mix(in srgb, ${tone} 20%, transparent), transparent 85%)`,
                    }
                  : undefined
              }
              className={cn(
                "flex shrink-0 grow basis-auto flex-col items-center gap-1 border-b-2 border-transparent px-1.5 pt-2 pb-1.5 text-xs leading-none font-semibold text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring",
                on && "text-foreground",
              )}
            >
              {entry.iconUrl ? (
                <img src={entry.iconUrl} alt="" className="size-[18px] object-contain" />
              ) : (
                // The items of no group take the plain picture of an unknown one.
                <ItemCategoryArtwork code={entry.code} size={18} />
              )}
              <span className="whitespace-nowrap">{entry.name}</span>
            </button>
          )
        })}
      </div>
      <button
        type="button"
        aria-label="Tìm theo tên"
        title="Tìm theo tên, hoặc gõ chữ bất kỳ"
        onClick={onSearch}
        className="grid w-10 shrink-0 place-items-center border-l text-muted-foreground hover:bg-muted hover:text-foreground"
      >
        <Search size={17} aria-hidden="true" />
      </button>
    </div>
  )
}

function OptionTile({
  id,
  option,
  index,
  mark,
  marked,
  onPick,
}: {
  id: string
  option: Option
  index: ItemIndex
  mark?: ItemMark
  marked: boolean
  onPick: () => void
}) {
  return (
    <button
      type="button"
      id={id}
      role="option"
      tabIndex={-1}
      aria-selected={!!mark?.here}
      aria-label={mark ? `${option.item.name}, ${mark.label}` : option.item.name}
      data-option={option.item.code}
      data-marked={marked || undefined}
      title={mark ? `${option.item.name}: ${mark.label}` : option.item.name}
      // The search keeps the focus, so typing the next name needs no second press.
      onMouseDown={(event) => event.preventDefault()}
      onClick={onPick}
      className={cn(
        // The heading of a group stays over the top of the list, so an option is brought out from under it.
        "relative flex min-w-0 scroll-mt-8 flex-col items-center gap-1 rounded-md px-1 py-1.5 text-center text-xs leading-tight hover:bg-muted",
        mark?.here && "bg-foreground/10",
        marked && "outline-2 -outline-offset-2 outline-foreground",
      )}
    >
      <span className="relative inline-flex">
        <ItemIcon item={option.item} index={index} size={40} className={cn(mark && !mark.here && "opacity-60")} />
        {mark?.here && <ChosenMark />}
      </span>
      <span className="line-clamp-2 w-full text-balance">{option.item.name}</span>
      <RemovedMark reference={option.item} />
      {(mark || option.atSeconds != null || option.note) && (
        <span className={cn("esp-num w-full truncate", !mark?.here && "text-muted-foreground")}>
          {mark ? mark.label : option.atSeconds != null ? formatClock(option.atSeconds) : option.note}
        </span>
      )}
    </button>
  )
}
