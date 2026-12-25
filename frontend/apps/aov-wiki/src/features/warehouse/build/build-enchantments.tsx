import { Fragment, useMemo, useRef, useState, type CSSProperties } from "react"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { enchantmentBranchColor } from "@aov/ui/lib/enchantment-colors"
import {
  chooseEnchantment,
  choosePrimaryBranch,
  chooseSecondaryBranch,
  PRIMARY_SLOTS,
  SECONDARY_SLOTS,
  secondaryBranches,
  slotChoices,
  startSet,
  type EnchantmentSet,
} from "@aov/ui/lib/enchantment-set"
import { WikiImage } from "../../../components/wiki-image"
import { useWikiContext, useWikiText } from "../../../context/wiki-context"
import { warehouseName, warehouseText } from "../../../lib/warehouse-types"
import { EmptyArtwork, WarehouseArtwork } from "../warehouse-artwork"
import { setIdsOf } from "./build-model"
import { BuildPeek, type PeekProps } from "./build-peek"
import { BranchCard, EnchantmentCard, EnchantmentReading } from "./build-readings"
import type { BuildCatalog } from "./use-build-catalog"
import "./build-enchantments.css"

const TIERS = ["", "I", "II", "III"]

type Slot = (typeof PRIMARY_SLOTS)[number] | (typeof SECONDARY_SLOTS)[number]

const isPrimary = (slot: Slot) => slot <= PRIMARY_SLOTS.length

/**
 * The enchantments of a build on the stage of the game's set screen: the primary branch with its three tiers, then the
 * two secondary ones under a dashed rule. One place is always open, and the tray under the stage offers what it takes:
 * the branches it may be of, then that branch's enchantments, so that a choice never covers the set. A new set starts
 * with any choice and goes on to its next place after each pick; in a set that is there the place stays, for a reader
 * who compares. A phone has no room for a card by the pointer, so there the tray reads the chosen enchantment under the
 * choices and a pick always stays. `value` is the set as the address writes it (`set=`, five codes).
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
  const compact = usePageLayout() === "compact"
  const tray = useRef<HTMLDivElement>(null)
  const [slot, setSlot] = useState<Slot>(1)
  const [starting, setStarting] = useState(false)
  const records = useMemo(() => [...catalog.enchantment.values()], [catalog.enchantment])
  const entries = useMemo(() => records.map(({ id, content }) => ({ id, ...content })), [records])
  const branches = useMemo(
    () => [...catalog.branches].sort((a, b) => a.displayOrder - b.displayOrder),
    [catalog.branches],
  )
  if (!branches.length || !records.length) return null

  const codes = branches.map((branch) => branch.code)
  const held = setIdsOf(value, records)
  // Without a set the tray offers what the first branch would start one with.
  const set = held ?? startSet(codes[0]!, entries, codes)
  const recordAt = (at: Slot) => records.find((entry) => entry.id === set[at - 1])
  const branchAt = (at: Slot) => {
    const code = recordAt(isPrimary(at) ? 1 : at)?.content.branchCode
    return branches.find((branch) => branch.code === code)
  }
  const branchName = (branch: (typeof branches)[number]) =>
    warehouseText(branch.translations, locale)?.name || branch.code
  const tone = (branch: (typeof branches)[number] | undefined) =>
    (held && branch ? { "--set-tone": enchantmentBranchColor(branch) } : {}) as CSSProperties
  const slotName = (at: Slot) =>
    isPrimary(at)
      ? text(`Phù hiệu chính bậc ${TIERS[at]}`, `Primary tier ${TIERS[at]}`)
      : text(`Phù hiệu phụ ${at - 3}`, `Secondary ${at - 3}`)

  const write = (next: EnchantmentSet) =>
    onChange(next.map((id) => records.find((entry) => entry.id === id)?.code ?? "").join(",") || null)

  function open(at: Slot) {
    setSlot(at)
    setStarting(false)
    // On a phone the choices may lie under the bars at the foot of the screen.
    if (compact) requestAnimationFrame(() => tray.current?.scrollIntoView({ block: "nearest", behavior: "smooth" }))
  }
  function pickBranch(code: string) {
    if (!held) {
      setStarting(true)
      if (isPrimary(slot)) return write(startSet(code, entries, codes))
    } else if (code === branchAt(slot)?.code) return
    write(
      isPrimary(slot)
        ? choosePrimaryBranch(set, code, entries, codes)
        : chooseSecondaryBranch(set, slot as 4 | 5, code, entries),
    )
  }
  function pick(id: string) {
    write(chooseEnchantment(set, slot, id, entries))
    if (compact || (held && !starting)) return
    setStarting(slot < 5)
    if (slot < 5) setSlot((slot + 1) as Slot)
  }

  type Peek = (piece: string, press?: () => void) => Partial<PeekProps>

  const emblem = (branch: (typeof branches)[number] | undefined, size: number) => {
    const icon = branch?.icon?.currentVersion?.url
    return icon && <WikiImage src={icon} alt="" width={size} height={size} />
  }

  const branchSpot = (at: 1 | 4 | 5, peek: Peek) => {
    const branch = branchAt(at)
    const shown = held ? branch : undefined
    const label =
      at === 1 ? text("Nhánh chính", "Primary branch") : text(`Nhánh phụ ${at - 3}`, `Secondary branch ${at - 3}`)
    const here = isPrimary(slot) ? at === 1 : at === slot
    const press = () => open(at === 1 && isPrimary(slot) ? slot : at)
    return (
      <button
        type="button"
        className="wiki-build-set-spot"
        data-emblem=""
        data-peek-side="top"
        aria-label={shown ? `${label}: ${branchName(shown)}` : label}
        aria-pressed={here}
        style={tone(branch)}
        {...(shown ? peek(shown.code, press) : { onClick: press })}
      >
        <span className="wiki-build-set-emblem" data-empty={shown ? undefined : ""}>
          {emblem(shown, 84)}
        </span>
        <span className="wiki-build-set-name">{shown && branchName(shown)}</span>
      </button>
    )
  }

  const spot = (at: Slot, peek: Peek) => {
    const entry = recordAt(at)
    const shown = held ? entry : undefined
    const press = () => open(at)
    return (
      <button
        type="button"
        className="wiki-build-set-spot"
        data-slot={at}
        data-top={at === 3 ? "" : undefined}
        data-peek-side="top"
        aria-label={shown ? `${slotName(at)}: ${warehouseName(shown, locale)}` : slotName(at)}
        aria-pressed={at === slot}
        style={tone(branchAt(at))}
        {...(shown ? peek(shown.id, press) : { onClick: press })}
      >
        <span className="wiki-build-set-art">
          {shown ? (
            <WarehouseArtwork entry={shown} kind="enchantments" />
          ) : (
            <EmptyArtwork kind="enchantments" mark={<span className="wiki-build-set-plus" />} />
          )}
          <span className="wiki-build-set-tier">{TIERS[entry?.content.tier ?? 1]}</span>
        </span>
        <span className="wiki-build-set-name">{shown && warehouseName(shown, locale)}</span>
      </button>
    )
  }

  const line = (at: Slot) => <span className="wiki-build-set-line" style={tone(branchAt(at))} aria-hidden />
  const offered = isPrimary(slot) ? codes : secondaryBranches(set, entries, codes)
  const choices = slotChoices(set, slot, entries).flatMap(({ id }) => records.find((entry) => entry.id === id) ?? [])

  const chosen = held ? choices.findIndex((entry) => entry.id === set[slot - 1]) : -1
  const read = compact ? choices[chosen] : undefined

  const board = (peek: Peek) => (
    <div className="wiki-build-set" style={tone(branchAt(1))}>
      <div className="wiki-build-set-stage">
        <div className="wiki-build-set-row">
          {branchSpot(1, peek)}
          {PRIMARY_SLOTS.map((at) => (
            <Fragment key={at}>
              {line(at)}
              {spot(at, peek)}
            </Fragment>
          ))}
        </div>
        <div className="wiki-build-set-row" data-side="">
          {SECONDARY_SLOTS.map((at) => (
            <div key={at} className="wiki-build-set-pair">
              {branchSpot(at, peek)}
              {line(at)}
              {spot(at, peek)}
            </div>
          ))}
        </div>
      </div>
      <div
        ref={tray}
        className="wiki-build-set-tray"
        role="group"
        aria-label={slotName(slot)}
        style={{ "--set-choices": choices.length } as CSSProperties}
      >
        <div className="wiki-build-set-branches">
          {branches
            .filter((branch) => offered.includes(branch.code))
            .map((branch) => (
              <button
                key={branch.code}
                type="button"
                data-peek-side="top"
                aria-pressed={!!held && branch.code === branchAt(slot)?.code}
                {...peek(branch.code, () => pickBranch(branch.code))}
              >
                {emblem(branch, 28)}
                {branchName(branch)}
              </button>
            ))}
        </div>
        <ul className="wiki-build-set-choices">
          {choices.map((entry, at) => (
            <li key={entry.id}>
              <button
                type="button"
                data-peek-side="bottom"
                aria-pressed={at === chosen}
                {...peek(entry.id, () => pick(entry.id))}
              >
                <WarehouseArtwork entry={entry} kind="enchantments" />
                <strong>{warehouseName(entry, locale)}</strong>
                <small>{warehouseText(entry.content.translations, locale)?.summary}</small>
              </button>
            </li>
          ))}
        </ul>
        {read && (
          <div
            className="wiki-build-set-reading wiki-build-peek-body"
            style={{ "--set-at": chosen } as CSSProperties}
            aria-live="polite"
          >
            <EnchantmentReading entry={read} />
          </div>
        )}
      </div>
    </div>
  )
  if (compact) return board((_, press) => ({ onClick: press }))
  return (
    <BuildPeek
      card={(piece) => {
        const entry = records.find((candidate) => candidate.id === piece)
        if (entry) return <EnchantmentCard entry={entry} branches={branches} />
        const branch = branches.find((candidate) => candidate.code === piece)
        return branch && <BranchCard branch={branch} />
      }}
    >
      {board}
    </BuildPeek>
  )
}
