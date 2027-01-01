import { Fragment, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { enchantmentBranchColor } from "@aov/ui/lib/enchantment-colors"
import { PRIMARY_SLOTS, SECONDARY_SLOTS } from "@aov/ui/lib/enchantment-set"
import { WikiIcon } from "../../../components/wiki-icon"
import { WikiImage } from "../../../components/wiki-image"
import { useWikiContext, useWikiText } from "../../../context/wiki-context"
import { warehouseName, warehouseText } from "../../../lib/warehouse-types"
import { EmptyArtwork, WarehouseArtwork } from "../warehouse-artwork"
import { PiecePeek, type PeekProps } from "../../../components/piece-peek"
import { BranchCard, branchSuitability, EnchantmentCard, EnchantmentText } from "./build-readings"
import { BuildRemove } from "./build-remove"
import {
  clearPiece,
  clearPlace,
  heldIn,
  isBranch,
  nextEmptyPlace,
  nextEmptySlot,
  offeredBranch,
  placeInSet,
  placePiece,
  readStageSet,
  rowBranches,
  rowOf,
  SET_PLACES,
  slotEntries,
  slotOf,
  tierAt,
  writeStageSet,
  type SetPlace,
  type SetSlot,
  type StageSet,
} from "./build-set"
import { SetPicker, type SetChoice } from "./build-set-picker"
import { SetStrip, useSetBars } from "./build-set-strip"
import type { BuildCatalog } from "./use-build-catalog"
import "./build-enchantments.css"

const TIERS = ["", "I", "II", "III"]

type Branch = BuildCatalog["branches"][number]
type Hover = (piece: string) => Partial<PeekProps>

/** A place's button with the cross that empties it on the corner of its picture. */
function Spot({
  place,
  name,
  label,
  open,
  style,
  hover,
  onOpen,
  onClear,
  children,
}: {
  place: SetPlace
  /** What stands in it. */
  name: string | undefined
  label: string
  open: boolean
  style: CSSProperties
  hover?: Partial<PeekProps>
  onOpen: () => void
  /** Empties it; without it the place has no cross. */
  onClear?: () => void
  children: ReactNode
}) {
  const button = useRef<HTMLButtonElement>(null)
  return (
    <div
      className="wiki-build-set-spot"
      data-kind={isBranch(place) ? "branch" : "slot"}
      data-top={place === "slot-3" || undefined}
      data-set-place={place}
      style={style}
    >
      <button
        ref={button}
        type="button"
        data-peek-side="top"
        aria-label={name ? `${label}: ${name}` : label}
        aria-haspopup="dialog"
        aria-expanded={open}
        onKeyDown={(event) => {
          if ((event.key === "Delete" || event.key === "Backspace") && name) onClear?.()
        }}
        {...hover}
        onClick={onOpen}
      >
        {children}
      </button>
      {name && onClear && <BuildRemove name={name} held={open} piece={button} onRemove={onClear} />}
    </div>
  )
}

/**
 * The enchantments of a build on the stage of the game's set screen: the primary branch with its three tiers, then the
 * two secondary ones under a dashed rule. The set is put together one place at a time: a press on a place opens what it
 * can take (`SetPicker`), and filling an empty one goes on to the next empty one. Nothing is placed but what the reader
 * takes, and the cross on a piece takes it off again. A mouse resting on a piece reads it.
 *
 * A phone shows two bars of pieces without the branches: a piece is taken from any branch and brings it along.
 *
 * `value` is the set as the address writes it (`set=`, build-set.ts).
 */
export function BuildEnchantments({
  catalog,
  value,
  onChange,
}: {
  catalog: BuildCatalog
  value: string | null
  onChange: (set: string | null) => void
}) {
  const { locale } = useWikiContext()
  const text = useWikiText()
  const wide = usePageLayout() === "wide"
  const bars = useSetBars()
  const stage = useRef<HTMLDivElement>(null)
  // The place the picker stands at. It keeps it while it closes, so that its content stays to the end.
  const [picking, setPicking] = useState<{ place: SetPlace; at: HTMLElement } | null>(null)
  const [open, setOpen] = useState(false)
  // The branch a phone's drawer shows the pieces of, once the reader looked at another than the slot's own.
  const [seen, setSeen] = useState<string | null>(null)
  // What was just written, until the address has it: the picker goes on at once and must not show the set before it.
  const [written, setWritten] = useState<{ value: string | null } | null>(null)
  useEffect(() => setWritten(null), [value])
  // A set goes by the codes of its enchantments.
  const entries = useMemo(
    () => [...catalog.enchantment.values()].map(({ code, content }) => ({ ...content, id: code })),
    [catalog.enchantment],
  )
  const branches = useMemo(
    () => [...catalog.branches].sort((a, b) => a.displayOrder - b.displayOrder),
    [catalog.branches],
  )
  const codes = useMemo(() => branches.map((branch) => branch.code), [branches])
  if (!branches.length || !entries.length) return null

  const set = readStageSet(written ? written.value : value, entries, codes)
  const branchNamed = (code: string | null) => branches.find((branch) => branch.code === code)
  const branchName = (branch: Branch) => warehouseText(branch.translations, locale)?.name || branch.code
  const tone = (place: SetPlace) => {
    const branch = branchNamed(set.branches[rowOf(slotOf(place))])
    return (branch ? { "--set-tone": enchantmentBranchColor(branch) } : {}) as CSSProperties
  }
  const emblem = (branch: Branch) => {
    const icon = branch.icon?.currentVersion?.url
    return icon && <WikiImage src={icon} alt="" width={84} height={84} />
  }
  const nameIn = (place: SetPlace) => {
    const code = heldIn(set, place)
    const branch = isBranch(place) ? branchNamed(code) : undefined
    const entry = !isBranch(place) && code ? catalog.enchantment.get(code) : undefined
    return branch ? branchName(branch) : entry && warehouseName(entry, locale)
  }

  function write(next: StageSet) {
    const written = writeStageSet(next)
    setWritten({ value: written })
    onChange(written)
  }
  /** The branch whose pieces a phone shows for a slot. */
  const branchShown = (slot: SetSlot) =>
    (picking?.place === `slot-${slot}` ? seen : null) ?? offeredBranch(set, slot, codes)
  function clear(place: SetPlace) {
    if (wide) return write(clearPlace(set, place, entries))
    setSeen(branchShown(slotOf(place)))
    write(clearPiece(set, slotOf(place), entries))
  }
  function show(place: SetPlace) {
    const at = stage.current?.querySelector<HTMLElement>(`[data-set-place="${place}"] > button`)
    if (!at) return
    setPicking({ place, at })
    setSeen(null)
    setOpen(true)
  }

  /** The place whose choices a press on `place` opens: its own, or first the branch of its row when that has none. */
  const askedAt = (place: SetPlace): SetPlace => {
    const row = rowOf(slotOf(place))
    return set.branches[row] || !wide ? place : `branch-${row}`
  }
  function takePiece(slot: SetSlot, code: string) {
    const held = set.slots[slot - 1]
    const branch = branchShown(slot)
    if (code === held || !branch) return setOpen(false)
    const next = placePiece(set, slot, branch, code, entries)
    write(next)
    const on = held && branch === set.branches[rowOf(slot)] ? null : nextEmptySlot(next, set, slot)
    if (on) show(`slot-${on}`)
    else setOpen(false)
  }
  function take(place: SetPlace, code: string) {
    if (!wide) return takePiece(slotOf(place), code)
    const asked = askedAt(place)
    const held = heldIn(set, asked)
    const next = placeInSet(set, asked, code, entries)
    if (code !== held) write(next)
    // A slot that had to ask for its branch goes on to what the branch has for it.
    if (asked !== place) return
    const on = code !== held && (!held || isBranch(place)) ? nextEmptyPlace(next, place) : null
    if (on) show(on)
    else setOpen(false)
  }

  const labelOf = (place: SetPlace) => {
    const slot = slotOf(place)
    const second = slot - PRIMARY_SLOTS.length
    if (isBranch(place))
      return slot === 1
        ? text("Nhánh chính", "Primary branch")
        : text(`Nhánh phụ ${second}`, `Secondary branch ${second}`)
    return second > 0
      ? text(`Phù hiệu phụ ${second}`, `Secondary ${second}`)
      : text(`Phù hiệu chính bậc ${TIERS[slot]}`, `Primary tier ${TIERS[slot]}`)
  }
  const choicesOf = (place: SetPlace): SetChoice[] => {
    const held = heldIn(set, place)
    const slot = slotOf(place)
    if (isBranch(place))
      return rowBranches(set, rowOf(slot), codes).flatMap((code) => {
        const branch = branchNamed(code)
        if (!branch) return []
        return {
          id: code,
          art: <span className="wiki-build-set-mark">{emblem(branch)}</span>,
          name: branchName(branch),
          line: branchSuitability(branch, locale),
          chosen: code === held,
        }
      })
    const offered = wide ? slotEntries(set, slot, entries) : slotEntries(set, slot, entries, branchShown(slot))
    return offered.flatMap(({ id }) => {
      const entry = catalog.enchantment.get(id)
      if (!entry) return []
      return {
        id,
        art: <WarehouseArtwork entry={entry} kind="enchantments" />,
        name: warehouseName(entry, locale),
        line: warehouseText(entry.content.translations, locale)?.summary,
        text: <EnchantmentText entry={entry} />,
        chosen: id === held,
      }
    })
  }

  /** The picture of what stands in a place, or its empty frame. */
  const face = (place: SetPlace) => {
    const code = heldIn(set, place)
    const plus = <WikiIcon name="plus" size={16} />
    if (isBranch(place)) {
      const branch = branchNamed(code)
      return (
        <span className="wiki-build-set-emblem" data-empty={!branch || undefined}>
          {branch ? emblem(branch) : plus}
        </span>
      )
    }
    const entry = code ? catalog.enchantment.get(code) : undefined
    const slot = slotOf(place)
    return (
      <span className="wiki-build-set-art">
        {entry ? (
          <WarehouseArtwork entry={entry} kind="enchantments" />
        ) : (
          <EmptyArtwork kind="enchantments" mark={plus} />
        )}
        <span className="wiki-build-set-tier">
          {TIERS[entry?.content.tier ?? tierAt(set, slot, wide ? undefined : branchShown(slot))]}
        </span>
      </span>
    )
  }
  const spot = (place: SetPlace, hover: Hover) => {
    const code = heldIn(set, place)
    const name = nameIn(place)
    const isOpen = open && picking?.place === place
    return (
      <Spot
        place={place}
        name={name}
        label={labelOf(place)}
        open={isOpen}
        style={tone(place)}
        hover={code ? hover(code) : undefined}
        onOpen={() => (isOpen ? setOpen(false) : show(place))}
        onClear={() => clear(place)}
      >
        {face(place)}
        <span className="wiki-build-set-name">{name}</span>
      </Spot>
    )
  }
  const line = (place: SetPlace, apart = false) => (
    <span
      className="wiki-build-set-line"
      data-top={place === "slot-3" || undefined}
      data-apart={apart || undefined}
      style={tone(place)}
      aria-hidden
    />
  )
  /** The names of the branches a bar has pieces of. */
  const branchesIn = (slots: readonly SetSlot[]) =>
    [...new Set(slots.map((slot) => set.branches[rowOf(slot)]))].flatMap((code) => branchNamed(code) ?? [])
  const sideApart = !!set.branches[4] && !!set.branches[5] && set.branches[4] !== set.branches[5]
  const asked = picking && askedAt(picking.place)

  return (
    <>
      <PiecePeek
        card={(piece) => {
          // Nor does it read a piece that was just taken off under it.
          if (open || !SET_PLACES.some((place) => heldIn(set, place) === piece)) return undefined
          const entry = catalog.enchantment.get(piece)
          if (entry) return <EnchantmentCard entry={entry} branches={branches} />
          const branch = branchNamed(piece)
          return branch && <BranchCard branch={branch} />
        }}
      >
        {(peek) => {
          // A press belongs to the picker; the card only reads what the mouse rests on.
          const hover: Hover = (piece) => (wide ? peek(piece) : {})
          if (!wide)
            return (
              <div ref={stage} className="wiki-build-set">
                {bars.map(({ name, slots }) => (
                  <section key={name} className="wiki-build-set-bar">
                    <h3>
                      {name}
                      <small>{branchesIn(slots).map(branchName).join(", ")}</small>
                    </h3>
                    <div className="wiki-build-set-row">
                      {slots.map((slot, at) => (
                        <Fragment key={slot}>
                          {at > 0 && line(`slot-${slot}`, slot === 5 && sideApart)}
                          {spot(`slot-${slot}`, hover)}
                        </Fragment>
                      ))}
                    </div>
                  </section>
                ))}
              </div>
            )
          return (
            <div ref={stage} className="wiki-build-set">
              <div className="wiki-build-set-row">
                {spot("branch-1", hover)}
                {PRIMARY_SLOTS.map((slot) => (
                  <Fragment key={slot}>
                    {line(`slot-${slot}`)}
                    {spot(`slot-${slot}`, hover)}
                  </Fragment>
                ))}
              </div>
              <div className="wiki-build-set-row" data-side="">
                {SECONDARY_SLOTS.map((slot) => (
                  <div key={slot} className="wiki-build-set-pair">
                    {spot(`branch-${slot}`, hover)}
                    {line(`slot-${slot}`)}
                    {spot(`slot-${slot}`, hover)}
                  </div>
                ))}
              </div>
            </div>
          )
        }}
      </PiecePeek>
      {picking && asked && (
        <SetPicker
          place={`${picking.place} ${wide ? asked : branchShown(slotOf(asked))}`}
          at={picking.at}
          room={stage.current}
          title={labelOf(asked)}
          choices={choicesOf(asked)}
          open={open}
          onOpenChange={setOpen}
          onPick={(code) => take(picking.place, code)}
          onClear={heldIn(set, asked) ? () => clear(asked) : undefined}
          strip={
            !wide && (
              <SetStrip
                slot={slotOf(asked)}
                branches={rowBranches(set, rowOf(slotOf(asked)), codes).flatMap((code) => {
                  const branch = branchNamed(code)
                  return branch ? { code, name: branchName(branch) } : []
                })}
                branch={branchShown(slotOf(asked))}
                onBranch={setSeen}
                spot={(slot) => {
                  const place: SetPlace = `slot-${slot}`
                  return (
                    <Spot
                      place={place}
                      name={nameIn(place)}
                      label={labelOf(place)}
                      open={place === asked}
                      style={tone(place)}
                      onOpen={() => show(place)}
                    >
                      {face(place)}
                    </Spot>
                  )
                }}
              />
            )
          }
        />
      )}
    </>
  )
}
