import { useMemo, useRef, useState } from "react"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { WikiIcon } from "../../../components/wiki-icon"
import { useWikiText } from "../../../context/wiki-context"
import { writeBuildSlots, type BuildQuery } from "../../../lib/build-address"
import type { HeroListItem } from "../../../lib/hero-api"
import { useMediaQuery } from "../../../lib/use-media-query"
import { BuildActives } from "./build-actives"
import { BuildArcana } from "./build-arcana"
import { BUILD_PANEL_ID, BuildBoard, PART_NAMES } from "./build-board"
import { BuildEnchantments } from "./build-enchantments"
import { BuildFit } from "./build-fit"
import { BuildItems } from "./build-items"
import { nextSlot, placeItem, readBuildSet, type BuildPart } from "./build-model"
import { BuildOverview } from "./build-overview"
import { carryBuildPath } from "./build-path"
import { BuildPathList } from "./build-path-list"
import { BuildSpell } from "./build-spell"
import { BuildStats, type BuildStatsReading } from "./build-stats"
import { BuildStatsBar } from "./build-stats-bar"
import type { BuildCatalog } from "./use-build-catalog"
import { useLoadout } from "./use-loadout"
import "./build-bench.css"

export type BuildChange = Partial<Record<keyof BuildQuery | "part", string | null>>

/** Room for a column of stats beside the board; with less, a bar at the foot of the screen holds them. */
const STATS_BESIDE = "(min-width: 1180px)"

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
}: {
  hero: HeroListItem | undefined
  query: BuildQuery
  items: (string | null)[]
  part: BuildPart
  catalog: BuildCatalog
  onChange: (values: BuildChange) => void
}) {
  const text = useWikiText()
  const wide = usePageLayout() === "wide"
  const beside = useMediaQuery(STATS_BESIDE)
  const panel = useRef<HTMLElement>(null)
  // The item slot the shop fills; a build opened from a link starts at its first free one.
  const [slot, setSlot] = useState(() => Math.max(0, items.indexOf(null)))
  // The items panel shows the order they are bought in, in place of the shop.
  const [ordering, setOrdering] = useState(false)
  // The item of the shop the reader points at.
  const [tried, setTried] = useState<string | null>(null)
  const loadout = useLoadout({ hero, slots: query.slots, catalog })
  const { read, readMoments } = loadout
  const stats = useMemo(() => read(items), [read, items])
  const after = useMemo(() => (tried ? read(placeItem(items, tried, slot).items) : null), [read, items, tried, slot])
  const reading: BuildStatsReading = {
    stats,
    after,
    moments: useMemo(() => readMoments(items), [readMoments, items]),
    heroName: hero?.name,
    counted: loadout.counted,
    pending: loadout.pending,
    hasSet: readBuildSet(query.set, (code) => catalog.enchantment.has(code)).some(Boolean),
  }

  /** On a phone the editor sits under the board; it comes into view unless the reader is about there already. */
  function reveal() {
    if (wide) return
    requestAnimationFrame(() => {
      const editor = panel.current
      if (!editor || editor.getBoundingClientRect().top < 240) return
      editor.scrollIntoView({ block: "start", behavior: "smooth" })
    })
  }

  function openPart(next: BuildPart) {
    setTried(null)
    onChange({ part: next === "items" ? null : next })
    reveal()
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

  function put(code: string) {
    const placed = placeItem(items, code, slot)
    setTried(null)
    setSlot(nextSlot(placed.items, slot))
    onChange(changed(placed.items))
  }

  /** Empties a slot and leaves the shop open on it, so its next item is one press away. */
  function remove(at: number) {
    setTried(null)
    setSlot(at)
    onChange({ ...changed(items.map((code, other) => (other === at ? null : code))), part: null })
  }

  return (
    <div className="wiki-build-bench">
      <div className="wiki-build-bench-main">
        <BuildBoard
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
          ref={panel}
          id={BUILD_PANEL_ID}
          className="wiki-build-panel"
          data-part={part}
          data-peek-group={part === "spell" ? "" : undefined}
          aria-label={text(...PART_NAMES[part])}
        >
          {part === "items" ? (
            <>
              <div className="wiki-build-items-tabs">
                <button type="button" aria-pressed={!ordering} onClick={() => setOrdering(false)}>
                  {text("Chọn đồ", "Items")}
                </button>
                <button type="button" aria-pressed={ordering} onClick={() => setOrdering(true)}>
                  {text("Lộ trình", "Build path")}
                </button>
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
                <BuildItems items={items} slot={slot} catalog={catalog} onPut={put} onTry={setTried} />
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
              <BuildOverview query={query} items={items} catalog={catalog} onEdit={openPart} />
            </>
          )}
        </section>
      </div>
      {beside ? (
        <aside className="wiki-build-bench-stats" data-under-header>
          <div>
            <BuildStats {...reading} catalog={catalog} />
          </div>
          <BuildActives items={items} catalog={catalog} />
        </aside>
      ) : (
        part !== "overview" && <BuildStatsBar {...reading} items={items} catalog={catalog} />
      )}
    </div>
  )
}
