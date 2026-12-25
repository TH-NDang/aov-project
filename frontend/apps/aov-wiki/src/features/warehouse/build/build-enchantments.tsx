import { Fragment, useMemo, useState, type CSSProperties } from "react"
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
import { BranchCard, branchSuitability, EnchantmentCard } from "./build-readings"
import { SetPicker } from "./build-set-picker"
import type { BuildCatalog } from "./use-build-catalog"
import "./build-enchantments.css"

const TIERS = ["", "I", "II", "III"]

type Slot = (typeof PRIMARY_SLOTS)[number] | (typeof SECONDARY_SLOTS)[number]
type Branch = BuildCatalog["branches"][number]
/** A place of the stage: the branch of a slot, or the slot itself. */
type Place = `${"branch" | "slot"}-${Slot}`
type Hover = (piece: string) => Partial<PeekProps>

const isPrimary = (slot: Slot) => slot <= PRIMARY_SLOTS.length

/**
 * The enchantments of a build on the stage of the game's set screen: the primary branch with its three tiers, then the
 * two secondary ones under a dashed rule. A press on a place opens what it can take right there (`SetPicker`); a mouse
 * resting on it reads what stands in it. A build without a set is asked for its primary branch first, which fills the
 * other places with what fits. `value` is the set as the address writes it (`set=`, five codes).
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
  const [open, setOpen] = useState<Place | null>(null)
  const records = useMemo(() => [...catalog.enchantment.values()], [catalog.enchantment])
  const entries = useMemo(() => records.map(({ id, content }) => ({ id, ...content })), [records])
  const branches = useMemo(
    () => [...catalog.branches].sort((a, b) => a.displayOrder - b.displayOrder),
    [catalog.branches],
  )
  if (!branches.length || !records.length) return null

  const codes = branches.map((branch) => branch.code)
  const set = setIdsOf(value, records)
  const recordAt = (at: Slot) => set && records.find((entry) => entry.id === set[at - 1])
  const branchAt = (at: Slot) => {
    const code = recordAt(isPrimary(at) ? 1 : at)?.content.branchCode
    return branches.find((branch) => branch.code === code)
  }
  const branchName = (branch: Branch) => warehouseText(branch.translations, locale)?.name || branch.code
  const tone = (at: Slot) => {
    const branch = branchAt(at)
    return (branch ? { "--set-tone": enchantmentBranchColor(branch) } : {}) as CSSProperties
  }
  const write = (next: EnchantmentSet) =>
    onChange(next.map((id) => records.find((entry) => entry.id === id)?.code ?? "").join(",") || null)

  const emblem = (branch: Branch) => {
    const icon = branch.icon?.currentVersion?.url
    return icon && <WikiImage src={icon} alt="" width={84} height={84} />
  }
  const branchChoices = (offered: readonly string[], chosen: Branch | undefined) =>
    branches
      .filter((branch) => offered.includes(branch.code))
      .map((branch) => ({
        id: branch.code,
        art: <span className="wiki-build-set-mark">{emblem(branch)}</span>,
        name: branchName(branch),
        line: branchSuitability(branch, locale),
        card: <BranchCard branch={branch} />,
        chosen: branch === chosen,
      }))

  /** What a place offers and what a choice there does. */
  function offerOf(place: Place, at: Slot) {
    if (!set)
      return {
        title: text("Nhánh chính", "Primary branch"),
        choices: branchChoices(codes, undefined),
        pick: (code: string) => {
          write(startSet(code, entries, codes))
          // A tier pressed first goes on to what the branch has for it.
          if (place.startsWith("branch")) setOpen(null)
        },
      }
    if (place.startsWith("branch"))
      return {
        title: isPrimary(at)
          ? text("Nhánh chính", "Primary branch")
          : text(`Nhánh phụ ${at - 3}`, `Secondary branch ${at - 3}`),
        choices: branchChoices(isPrimary(at) ? codes : secondaryBranches(set, entries, codes), branchAt(at)),
        pick: (code: string) => {
          if (code !== branchAt(at)?.code)
            write(
              isPrimary(at)
                ? choosePrimaryBranch(set, code, entries, codes)
                : chooseSecondaryBranch(set, at as 4 | 5, code, entries),
            )
          setOpen(null)
        },
      }
    return {
      title: isPrimary(at)
        ? text(`Phù hiệu chính bậc ${TIERS[at]}`, `Primary tier ${TIERS[at]}`)
        : text(`Phù hiệu phụ ${at - 3}`, `Secondary ${at - 3}`),
      choices: slotChoices(set, at, entries).flatMap(({ id }) => {
        const entry = records.find((candidate) => candidate.id === id)
        if (!entry) return []
        return {
          id,
          art: <WarehouseArtwork entry={entry} kind="enchantments" />,
          name: warehouseName(entry, locale),
          line: warehouseText(entry.content.translations, locale)?.summary,
          card: <EnchantmentCard entry={entry} branches={branches} />,
          chosen: id === set[at - 1],
        }
      }),
      pick: (id: string) => {
        write(chooseEnchantment(set, at, id, entries))
        setOpen(null)
      },
    }
  }

  const spot = (kind: "branch" | "slot", at: Slot, hover: Hover) => {
    const place: Place = `${kind}-${at}`
    const offer = offerOf(place, at)
    const branch = kind === "branch" ? branchAt(at) : undefined
    const entry = kind === "slot" ? recordAt(at) : undefined
    const name = branch ? branchName(branch) : entry && warehouseName(entry, locale)
    const piece = branch?.code ?? entry?.id
    return (
      <SetPicker
        title={offer.title}
        choices={offer.choices}
        open={open === place}
        // A press on another place opens that one first and closes this one after.
        onOpenChange={(next) => setOpen((current) => (next ? place : current === place ? null : current))}
        onPick={offer.pick}
      >
        <button
          type="button"
          className="wiki-build-set-spot"
          data-kind={kind}
          data-top={at === PRIMARY_SLOTS.length ? "" : undefined}
          data-peek-side="top"
          aria-label={name ? `${offer.title}: ${name}` : offer.title}
          style={tone(at)}
          {...(piece ? hover(piece) : {})}
        >
          {kind === "branch" ? (
            <span className="wiki-build-set-emblem">{branch && emblem(branch)}</span>
          ) : (
            <span className="wiki-build-set-art">
              {entry ? (
                <WarehouseArtwork entry={entry} kind="enchantments" />
              ) : (
                <EmptyArtwork kind="enchantments" mark={<span className="wiki-build-set-plus" />} />
              )}
              <span className="wiki-build-set-tier">{TIERS[entry?.content.tier ?? (isPrimary(at) ? at : at - 3)]}</span>
            </span>
          )}
          <span className="wiki-build-set-name">{name}</span>
        </button>
      </SetPicker>
    )
  }
  const line = (at: Slot) => (
    <span
      className="wiki-build-set-line"
      data-top={at === PRIMARY_SLOTS.length ? "" : undefined}
      style={tone(at)}
      aria-hidden
    />
  )

  return (
    <BuildPeek
      card={(piece) => {
        if (open) return undefined
        const entry = records.find((candidate) => candidate.id === piece)
        if (entry) return <EnchantmentCard entry={entry} branches={branches} />
        const branch = branches.find((candidate) => candidate.code === piece)
        return branch && <BranchCard branch={branch} />
      }}
    >
      {(peek) => {
        // A press belongs to the picker; the card only reads what the mouse rests on.
        const hover: Hover = (piece) => (wide ? { ...peek(piece), onClick: undefined } : {})
        return (
          <div className="wiki-build-set">
            <div className="wiki-build-set-row">
              {spot("branch", 1, hover)}
              {PRIMARY_SLOTS.map((at) => (
                <Fragment key={at}>
                  {line(at)}
                  {spot("slot", at, hover)}
                </Fragment>
              ))}
            </div>
            <div className="wiki-build-set-row" data-side="">
              {SECONDARY_SLOTS.map((at) => (
                <div key={at} className="wiki-build-set-pair">
                  {spot("branch", at, hover)}
                  {line(at)}
                  {spot("slot", at, hover)}
                </div>
              ))}
            </div>
          </div>
        )
      }}
    </BuildPeek>
  )
}
