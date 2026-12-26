import { useRef, useState, type CSSProperties, type ReactNode } from "react"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { formatGameNumber } from "@aov/ui/lib/game-number"
import { Link } from "react-router"
import { SwipePanes } from "../../../components/swipe-panes"
import { useWikiContext, useWikiText } from "../../../context/wiki-context"
import { warehouseName } from "../../../lib/warehouse-types"
import { warehousePath } from "../../../lib/wiki-catalog"
import type { WarehouseEnchantment, WarehouseItem } from "../use-item-catalog"
import { WarehouseArtwork } from "../warehouse-artwork"
import { enchantmentEffect, idleEffects, itemEffects, type BuildEffect, type EffectUse } from "./build-effect-lines"
import { ItemStats } from "./build-item-facts"
import { BuildRichText } from "./build-rich-text"
import "./build-pieces.css"

const USES: readonly { use: EffectUse; name: readonly [string, string] }[] = [
  { use: "ACTIVE", name: ["Kích hoạt", "Active effects"] },
  { use: "TALENT_UPGRADE", name: ["Đổi phụ trợ", "Talent upgrade"] },
  { use: "PASSIVE", name: ["Bị động", "Passives"] },
]
const nameOfUse = (of: EffectUse) => USES.find(({ use }) => use === of)!.name

type Entry = WarehouseItem | WarehouseEnchantment

/** What an effect does, then its cooldown. */
function EffectText({ effect }: { effect: BuildEffect }) {
  const text = useWikiText()
  const seconds = effect.seconds.map((value) => formatGameNumber(value)).join("–")
  return (
    <>
      <BuildRichText text={effect.text} />
      {seconds && (
        <>
          {" "}
          <small>{text(`Hồi chiêu ${seconds} giây`, `Cooldown ${seconds} s`)}</small>
        </>
      )}
    </>
  )
}

/** What an item does: the effects the player presses, then the ones that work by themselves, a line each. */
function ItemEffects({
  effects,
  idle,
}: {
  effects: readonly BuildEffect[]
  /** The effects that add nothing, with the item whose same effect works in their place. */
  idle: ReadonlyMap<BuildEffect, WarehouseItem>
}) {
  const { locale } = useWikiContext()
  const text = useWikiText()
  return USES.map(({ use, name }) => {
    const own = effects.filter((effect) => effect.use === use)
    return (
      own.length > 0 && (
        <section key={use} className="wiki-build-piece-effects" data-use={use}>
          <h5>{text(...name)}</h5>
          {own.map((effect) => {
            const working = idle.get(effect)
            return (
              <p key={`${effect.name}|${effect.text}`} data-idle={working ? "" : undefined}>
                {effect.name && <b>{effect.name}: </b>}
                <EffectText effect={effect} />
                {working && (
                  <strong>
                    {text(
                      `Không cộng dồn với ${warehouseName(working, locale)}`,
                      `Does not stack with ${warehouseName(working, locale)}`,
                    )}
                  </strong>
                )}
              </p>
            )
          })}
        </section>
      )
    )
  })
}

/** The name of a piece, which leads to its page. */
function PieceName({ entry, children }: { entry: Entry; children?: ReactNode }) {
  const { locale, link } = useWikiContext()
  return (
    <h4>
      <Link to={link(warehousePath(entry.kind, entry.code))}>{warehouseName(entry, locale)}</Link>
      {children}
    </h4>
  )
}

interface Piece {
  entry: Entry
  /** Its name, its stats and its effects. */
  reading: ReactNode
  /** Starts another group, such as the secondary branches after the primary one. */
  apart?: boolean
}

/**
 * The pieces of a part on a phone, one at a time as a hero's abilities are read: their pictures in a row with a line
 * under the one being read, and a swipe or a press for the next. The pictures and the line follow the finger, and a
 * finger along the pictures runs through them all. However much they say, the next part stays near.
 */
function SwipedPieces({ name, pieces }: { name: string; pieces: readonly Piece[] }) {
  const { locale } = useWikiContext()
  const tabs = useRef<HTMLDivElement>(null)
  const [at, setAt] = useState(0)
  const chosen = Math.min(at, pieces.length - 1)
  return (
    <div className="wiki-build-swiped">
      <div ref={tabs} role="group" aria-label={name} style={{ "--wiki-build-pieces": pieces.length } as CSSProperties}>
        {pieces.map(({ entry, apart }, index) => (
          <button
            key={entry.id}
            type="button"
            aria-label={warehouseName(entry, locale)}
            aria-pressed={index === chosen}
            data-apart={apart || undefined}
            style={{ "--wiki-swipe-pane": index } as CSSProperties}
            onClick={() => setAt(index)}
          >
            <WarehouseArtwork entry={entry} kind={entry.kind} />
          </button>
        ))}
        <i aria-hidden="true" />
      </div>
      <SwipePanes
        chosen={chosen}
        marker={tabs}
        tabs={tabs}
        onChoose={setAt}
        panes={pieces.map(({ entry, reading }) => (
          <article key={entry.id} className="wiki-build-piece">
            {reading}
          </article>
        ))}
      />
    </div>
  )
}

function PieceList({ pieces }: { pieces: readonly Piece[] }) {
  return (
    <ul>
      {pieces.map(({ entry, reading }) => (
        <li key={entry.id} className="wiki-build-piece">
          <WarehouseArtwork entry={entry} kind={entry.kind} />
          {reading}
        </li>
      ))}
    </ul>
  )
}

/** The items of the build, each once, with its stats and everything it does. */
export function ItemPieces({ held }: { held: readonly { entry: WarehouseItem; count: number }[] }) {
  const { locale } = useWikiContext()
  const text = useWikiText()
  const compact = usePageLayout() === "compact"
  const told = held.map(({ entry }) => ({ piece: entry, effects: itemEffects(entry, locale) }))
  const idle = idleEffects(told)
  const pieces = held.map(({ entry, count }, at) => ({
    entry,
    reading: (
      <div>
        <PieceName entry={entry}>{count > 1 && <small>×{count}</small>}</PieceName>
        <ItemStats entry={entry} />
        <ItemEffects effects={told[at]!.effects} idle={idle} />
      </div>
    ),
  }))
  if (compact) return <SwipedPieces name={text("Trang bị", "Items")} pieces={pieces} />
  return (
    <div className="wiki-build-pieces" data-flow="">
      <PieceList pieces={pieces} />
    </div>
  )
}

/** The enchantments of the build with what each does: the primary branch's, then the secondary ones. */
export function SetPieces({
  sides,
}: {
  sides: readonly { key: string; name: string; entries: readonly WarehouseEnchantment[] }[]
}) {
  const { locale } = useWikiContext()
  const text = useWikiText()
  const compact = usePageLayout() === "compact"
  const groups = sides.map((side, group) => ({
    ...side,
    pieces: side.entries.map((entry, at) => {
      const effect = enchantmentEffect(entry, locale)
      return {
        entry,
        apart: group > 0 && at === 0,
        reading: (
          <div>
            <PieceName entry={entry}>
              <small data-use={effect.use}>{text(...nameOfUse(effect.use))}</small>
            </PieceName>
            <p>
              <EffectText effect={effect} />
            </p>
          </div>
        ),
      }
    }),
  }))
  if (compact)
    return <SwipedPieces name={text("Phù hiệu", "Enchantments")} pieces={groups.flatMap(({ pieces }) => pieces)} />
  return (
    <div className="wiki-build-pieces">
      {groups.map(({ key, name, pieces }) => (
        <section key={key} aria-label={name}>
          <PieceList pieces={pieces} />
        </section>
      ))}
    </div>
  )
}
