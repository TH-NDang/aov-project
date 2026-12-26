import { useState, type ReactNode } from "react"
import { SIDE_NAMES } from "@aov/ui/lib/battle-map"
import { SIDES } from "@aov/ui/lib/map-sight"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { useMediaQuery } from "../../../lib/use-media-query"
import { useWikiText } from "../../../context/wiki-context"
import type { ModeImage } from "../auto-chess-model"
import { SignIcon } from "./map-marker"
import { keysOf, lanesOf, SOLDIERS, type Layer, type LayerGroup } from "./map-layer-model"
import { MatchTime } from "./map-time"
import "./map-layers.css"

/** The groups that wait closed where the list would be taller than the board: the longest, then the ground as well. */
const LONGEST = "monsters"
const GROUND = "ground"

const EYE =
  "M2.5 12s3.5-6.5 9.5-6.5 9.5 6.5 9.5 6.5-3.5 6.5-9.5 6.5S2.5 12 2.5 12ZM12 9.3a2.7 2.7 0 1 0 0 5.4 2.7 2.7 0 0 0 0-5.4"
const SHUT_EYE = "M3 9.5c2 2.8 5 4.7 9 4.7s7-1.9 9-4.7M12 14.2v3.3M6.3 12.7 4.5 15.5M17.7 12.7l1.8 2.8"

/** What stays hidden once these show. */
const without = (hidden: ReadonlySet<string>, ...keys: string[]) =>
  new Set([...hidden].filter((key) => !keys.includes(key)))

/** The panel's own id, for the button that opens it. */
export const LAYERS_ID = "wiki-map-layers"

/**
 * What the board shows, as a list to turn on and off: every kind of place in its group, with the icon it wears on the
 * map and how many of it stand there now. Over them is the switch that lets monsters and soldiers wait for their time. A
 * group is shown or hidden whole by its eye, and folds away by its name. The
 * button for all of them stays under the list, so nothing slides past it.
 */
export function MapLayers({
  groups,
  hidden,
  onHidden,
  counts,
  images,
  onHover,
  timed,
  onTimed,
}: {
  groups: readonly LayerGroup[]
  /** The layers turned off, by key. */
  hidden: ReadonlySet<string>
  onHidden: (hidden: ReadonlySet<string>) => void
  /** How many places of each layer the board has at the time it shows; those turned off count too. */
  counts: ReadonlyMap<string, number>
  images: Record<string, ModeImage>
  /** The layer under the pointer, so the board can light its places; null when the pointer leaves. */
  onHover: (key: string | null) => void
  /** Whether monsters and soldiers wait for their time instead of showing at once. */
  timed: boolean
  onTimed: (timed: boolean) => void
}) {
  const text = useWikiText()
  const compact = usePageLayout() === "compact"
  const short = useMediaQuery("(max-height: 979.98px), (max-width: 1199.98px)")
  const shortest = useMediaQuery("(min-width: 900px) and (max-width: 1199.98px) and (max-height: 799.98px)")
  /** The groups the reader has folded or opened by hand. */
  const [folded, setFolded] = useState<ReadonlyMap<string, boolean>>(new Map())
  const every = groups.flatMap(({ layers }) => layers.flatMap(keysOf))
  const none = every.every((key) => hidden.has(key))

  const show = (keys: readonly string[], on: boolean) =>
    onHidden(on ? without(hidden, ...keys) : new Set([...hidden, ...keys]))

  return (
    <div className="wiki-map-layers">
      <div className="wiki-map-layers-list">
        <button
          type="button"
          role="switch"
          className="wiki-map-layers-timed"
          aria-checked={timed}
          onClick={() => onTimed(!timed)}
        >
          {text("Hiện theo giờ trận", "Follow the match clock")}
          <i />
        </button>
        {groups.map(({ key, name, layers }) => {
          const keys = layers.flatMap(keysOf)
          const some = keys.some((each) => !hidden.has(each))
          const shut = folded.get(key) ?? ((key === LONGEST && (short || compact)) || (key === GROUND && shortest))
          const title = text(...name)
          return (
            <section key={key} aria-label={title}>
              <header>
                <h3>
                  <button
                    type="button"
                    aria-expanded={!shut}
                    onClick={() => setFolded(new Map(folded).set(key, !shut))}
                  >
                    {title}
                    <Mark d="m6 9 6 6 6-6" />
                  </button>
                </h3>
                <button
                  type="button"
                  className="wiki-map-layers-eye"
                  aria-pressed={some}
                  aria-label={text(`Hiện ${title} trên bản đồ`, `Show ${title} on the map`)}
                  onClick={() => show(keys, !some)}
                >
                  <Mark d={some ? EYE : SHUT_EYE} />
                </button>
              </header>
              {/* It folds in place, so what is under it slides and does not jump. */}
              <div className="wiki-map-layers-fold" data-shut={shut || undefined} inert={shut}>
                <ul>
                  {layers.map((layer) => (
                    <li key={layer.key} data-sided={layer.sided || undefined}>
                      <Row
                        layer={layer}
                        images={images}
                        count={counts.get(layer.key) ?? 0}
                        on={!hidden.has(layer.key)}
                        onToggle={() => show([layer.key], hidden.has(layer.key))}
                        onHover={onHover}
                      />
                      {layer.sided && (
                        <div className="wiki-map-layers-sides" role="group" aria-label={text(...layer.name!)}>
                          {SIDES.map((side) => {
                            const [own, off] = [lanesOf(side), hidden.has(layer.key)]
                            const on = !off && !hidden.has(own)
                            return (
                              <button
                                type="button"
                                role="checkbox"
                                key={side}
                                aria-checked={on}
                                data-side={side}
                                // With the whole kind off, a press asks for this side of it alone.
                                onClick={() => {
                                  const next = new Set(off ? [...hidden, ...keysOf(layer)] : hidden)
                                  onHidden(on ? next.add(own) : without(next, layer.key, own))
                                }}
                              >
                                <TickMark />
                                <span>{text(...SIDE_NAMES[side])}</span>
                              </button>
                            )
                          })}
                        </div>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            </section>
          )
        })}
      </div>
      <button type="button" className="wiki-map-layers-every" onClick={() => show(every, none)}>
        {none ? text("Chọn hết", "Select all") : text("Bỏ chọn hết", "Clear all")}
      </button>
    </div>
  )
}

/** A thin ring, with a tick while its row is on (map-layers.css). */
function TickMark() {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true">
      <circle cx="8" cy="8" r="7" />
      <path d="m5 8.2 2.1 2.1L11.2 6" />
    </svg>
  )
}

/** One layer: a thin ring with a tick while it shows, its icon and name, and how many places it has or when the first one comes. */
function Row({
  layer,
  images,
  count,
  on,
  onToggle,
  onHover,
}: {
  layer: Layer
  images: Record<string, ModeImage>
  count: number
  on: boolean
  onToggle: () => void
  onHover: (key: string | null) => void
}) {
  const text = useWikiText()
  const { key, name, object, seconds } = layer
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={on}
      onClick={onToggle}
      onPointerEnter={(event) => event.pointerType === "mouse" && onHover(key)}
      onPointerLeave={() => onHover(null)}
      onFocus={(event) => event.target.matches(":focus-visible") && onHover(key)}
      onBlur={() => onHover(null)}
    >
      <TickMark />
      <SignIcon sign={layer} images={images} size={24} />
      <span>{name ? text(...name) : object?.name}</span>
      {/* The soldiers walk on every lane: a number of places says nothing of them. */}
      {(key !== SOLDIERS || !count) && (
        <em data-later={!count || undefined}>{count || <MatchTime seconds={seconds} />}</em>
      )}
    </button>
  )
}

/**
 * The way to the list, at the corner of the board: a button with a name, or on wide screens a tab at the edge of the
 * open list.
 */
export function LayersButton({ open, onOpen }: { open: boolean; onOpen: (open: boolean) => void }) {
  const text = useWikiText()
  const wide = usePageLayout() === "wide"
  const tab = open && wide
  return (
    <button
      type="button"
      className="wiki-map-layers-open"
      data-tab={tab || undefined}
      aria-expanded={open}
      aria-controls={tab ? LAYERS_ID : undefined}
      aria-label={tab ? text("Đóng bộ lọc", "Close the filter") : undefined}
      onClick={() => onOpen(!open)}
    >
      {tab ? (
        <Mark d="m14 6-6 6 6 6" />
      ) : (
        <>
          <Mark d="M12 4 21 8.5 12 13 3 8.5ZM4.5 12.5 12 16.3l7.5-3.8M4.5 16.2 12 20l7.5-3.8" />
          {text("Bộ lọc", "Filter")}
        </>
      )}
    </button>
  )
}

function Mark({ d }: { d: string }): ReactNode {
  return (
    <svg
      viewBox="0 0 24 24"
      width="18"
      height="18"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={d} />
    </svg>
  )
}
