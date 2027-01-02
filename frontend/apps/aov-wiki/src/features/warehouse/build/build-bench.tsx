import { useMemo, useState, type ReactNode } from "react"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { WikiIcon } from "../../../components/wiki-icon"
import { useWikiText } from "../../../context/wiki-context"
import { writeBuildSlots, type BuildQuery } from "../../../lib/build-address"
import type { HeroListItem } from "../../../lib/hero-api"
import { useMediaQuery } from "../../../lib/use-media-query"
import { BuildActives } from "./build-actives"
import { BuildArcana } from "./build-arcana"
import { BUILD_PANEL_ID, BuildBoard, PART_NAMES, revealBuildPanel } from "./build-board"
import { BuildEnchantments } from "./build-enchantments"
import { BuildFit } from "./build-fit"
import { BuildHeld } from "./build-held"
import { BuildItems } from "./build-items"
import { nextSlot, placeItem, readBuildSet, type BuildPart } from "./build-model"
import { BuildOverview } from "./build-overview"
import { carryBuildPath } from "./build-path"
import { BuildPathList } from "./build-path-list"
import { BuildPutNote } from "./build-put-note"
import { BuildSpell } from "./build-spell"
import { BuildStats, type BuildStatsReading } from "./build-stats"
import { BuildStatsBar } from "./build-stats-bar"
import type { BuildCatalog } from "./use-build-catalog"
import { useLoadout } from "./use-loadout"
import "./build-bench.css"

export type BuildChange = Partial<Record<keyof BuildQuery | "part", string | null>>

/** Room for a column of stats beside the board; with less, a bar at the foot of the screen holds them. */
export const STATS_BESIDE = "(min-width: 1180px)"

/**
 * Where a build is made: the board of its parts, the editor of the open one under it, and what comes of it, the hero's
 * stats with the build on and its active items, beside the board or behind the bar at the foot of the screen.
 */
export function BuildBench({
  hero,
  query,
  items,
  part,
  catalog,
  onChange,
  top,
}: {
  hero: HeroListItem | undefined
  query: BuildQuery
  items: (string | null)[]
  part: BuildPart
  catalog: BuildCatalog
  onChange: (values: BuildChange) => void
  /** The board's head: the hero, what is done with the whole build and the builds to start from. */
  top: ReactNode
}) {
  const text = useWikiText()
  const wide = usePageLayout() === "wide"
  const beside = useMediaQuery(STATS_BESIDE)
  // The item slot the shop fills; a build opened from a link starts at its first free one.
  const [slot, setSlot] = useState(() => Math.max(0, items.indexOf(null)))
  // The items panel shows the order they are bought in, in place of the shop.
  const [ordering, setOrdering] = useState(false)
  // The item of the shop the reader points at.
  const [tried, setTried] = useState<string | null>(null)
  // The item just put in from the shop, and the build before it, while a phone tells of it.
  const [put, setPut] = useState<{ code: string; slot: number; before: (string | null)[] } | null>(null)
  const loadout = useLoadout({ hero, set: query.set, slots: query.slots, catalog })
  const { read, readMoments } = loadout
  const stats = useMemo(() => read(items), [read, items])
  const after = useMemo(() => (tried ? read(placeItem(items, tried, slot).items) : null), [read, items, tried, slot])
  const reading: BuildStatsReading = {
    stats,
    after,
    moments: useMemo(() => readMoments(items), [readMoments, items]),
    hero,
    own: loadout.own,
    slots: query.slots,
    counted: loadout.counted,
    pending: loadout.pending,
    hasSet: readBuildSet(query.set, (code) => catalog.enchantment.has(code)).some(Boolean),
  }

  function openPart(next: BuildPart) {
    setTried(null)
    setPut(null)
    onChange({ part: next === "items" ? null : next })
    if (!wide) revealBuildPanel()
  }

  function pickSlot(at: number) {
    setSlot(at)
    setOrdering(false)
    openPart("items")
  }

  /** The items with one slot changed, and the reader's own buying path brought along. */
  const changed = (next: (string | null)[]) => ({
    items: writeBuildSlots(next),
    path: carryBuildPath(query.path, items, next, catalog.pathItem),
  })

  function putIn(code: string) {
    const placed = placeItem(items, code, slot)
    setTried(null)
    setPut({ code, slot, before: items })
    setSlot(nextSlot(placed.items, slot))
    onChange(changed(placed.items))
  }

  /** Takes the item just put in back out: the slot holds what it held before and is open again. */
  function undo() {
    if (!put) return
    setSlot(put.slot)
    setPut(null)
    onChange(changed(put.before))
  }

  /** Empties a slot and leaves the shop open on it, so its next item is one press away. */
  function remove(at: number) {
    setTried(null)
    setPut(null)
    setSlot(at)
    onChange({ ...changed(items.map((code, other) => (other === at ? null : code))), part: null })
  }

  return (
    <div className="wiki-build-bench">
      <div className="wiki-build-bench-main">
        <BuildBoard
          top={top}
          query={query}
          items={items}
          part={part}
          slot={slot}
          onPart={openPart}
          onSlot={pickSlot}
          onRemove={remove}
          catalog={catalog}
        />
        <BuildFit hero={hero} query={query} items={items} catalog={catalog} />
        <section
          id={BUILD_PANEL_ID}
          className="wiki-build-panel"
          data-part={part}
          data-peek-group={part === "spell" ? "" : undefined}
          aria-label={text(...PART_NAMES[part])}
        >
          {part === "items" ? (
            <>
              <div className="wiki-build-items-tabs plate-tabs">
                <button type="button" aria-pressed={!ordering} onClick={() => setOrdering(false)}>
                  {text("Chọn đồ", "Items")}
                </button>
                <button type="button" aria-pressed={ordering} onClick={() => setOrdering(true)}>
                  {text("Lộ trình", "Build path")}
                </button>
                {!ordering && <BuildHeld code={items[slot] ?? null} catalog={catalog} />}
                {ordering && query.path !== null && (
                  <button type="button" data-reset="" onClick={() => onChange({ path: null })}>
                    <WikiIcon name="reset" size={14} />
                    {text("Mặc định", "Usual")}
                  </button>
                )}
              </div>
              {ordering ? (
                <BuildPathList
                  items={items}
                  value={query.path}
                  catalog={catalog}
                  onChange={({ items: next, path }) => onChange({ items: writeBuildSlots(next), path })}
                />
              ) : (
                <BuildItems hero={hero} items={items} slot={slot} catalog={catalog} onPut={putIn} onTry={setTried} />
              )}
            </>
          ) : part === "enchantments" ? (
            <BuildEnchantments catalog={catalog} value={query.set} onChange={(set) => onChange({ set })} />
          ) : part === "arcana" ? (
            <BuildArcana catalog={catalog} value={query.slots} onChange={(slots) => onChange({ slots })} />
          ) : part === "spell" ? (
            <BuildSpell value={query.spell} catalog={catalog} onChange={(spell) => onChange({ spell })} />
          ) : (
            <>
              {!beside && (
                <>
                  <BuildStats {...reading} catalog={catalog} />
                  <BuildActives items={items} catalog={catalog} />
                </>
              )}
              <BuildOverview
                query={query}
                hero={hero && { name: hero.name, head: (hero.head ?? hero.portrait)?.currentVersion?.url }}
                own={loadout.own}
                stats={stats}
                items={items}
                catalog={catalog}
                onEdit={openPart}
              />
            </>
          )}
        </section>
      </div>
      {beside ? (
        <aside className="wiki-build-bench-stats" data-under-header>
          <div>
            <BuildStats
              {...reading}
              catalog={catalog}
              whole={{
                open: part === "overview",
                onToggle: () => openPart(part === "overview" ? "items" : "overview"),
              }}
            />
          </div>
          <BuildActives items={items} catalog={catalog} />
        </aside>
      ) : (
        part !== "overview" &&
        (put && !wide ? (
          <BuildPutNote
            key={`${put.slot} ${put.code}`}
            entry={catalog.item.get(put.code)}
            onUndo={undo}
            onDone={() => setPut(null)}
          />
        ) : (
          <BuildStatsBar {...reading} items={items} catalog={catalog} />
        ))
      )}
    </div>
  )
}
