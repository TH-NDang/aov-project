import { type CSSProperties, type ReactNode } from "react"
import { enchantmentBranchColor } from "@aov/ui/lib/enchantment-colors"
import {
  chooseEnchantment,
  choosePrimaryBranch,
  placeSecondary,
  PRIMARY_SLOTS,
  primaryBranch,
  startSet,
  tierOf,
  type EnchantmentSet,
} from "@aov/ui/lib/enchantment-set"
import { WikiImage } from "../../../components/wiki-image"
import { useWikiContext, useWikiText } from "../../../context/wiki-context"
import { warehouseName, warehouseText, type WarehouseGroup } from "../../../lib/warehouse-types"
import type { WarehouseEnchantment } from "../use-item-catalog"
import { WarehouseArtwork } from "../warehouse-artwork"
import { setIdsOf } from "./build-model"
import { BuildPeek, type PeekProps } from "./build-peek"
import { EnchantmentCard } from "./build-readings"
import type { BuildCatalog } from "./use-build-catalog"
import "./build-enchantments.css"

const ROMAN = ["", "I", "II", "III"]
/** The tiers the secondary places take. */
const SECONDARY_TIERS = [1, 2]

/** One enchantment to pick: its picture in its branch's rim, its name and, where there is room, what it is for. */
function Choice({ entry, chosen, peek }: { entry: WarehouseEnchantment; chosen: boolean; peek: PeekProps }) {
  const { locale } = useWikiContext()
  const copy = warehouseText(entry.content.translations, locale)
  return (
    <button type="button" className="wiki-build-enchant" aria-pressed={chosen} {...peek}>
      <WarehouseArtwork entry={entry} kind="enchantments" lit={chosen} />
      <strong>{warehouseName(entry, locale)}</strong>
      {copy?.summary && <span>{copy.summary}</span>}
    </button>
  )
}

/** The enchantments of one tier of a branch, side by side in the game's order, behind the tier's numeral. */
function Tier({ tier, children }: { tier: number; children: ReactNode }) {
  const text = useWikiText()
  return (
    <div className="wiki-build-tier" role="group" aria-label={text(`Bậc ${ROMAN[tier]}`, `Tier ${ROMAN[tier]}`)}>
      <span aria-hidden="true">{ROMAN[tier]}</span>
      {children}
    </div>
  )
}

/**
 * The enchantments of a build, all of them in sight and picked by one press each, as the game's rules allow: the three
 * tiers of the primary branch, then tiers I and II of the other branches, two of which join the set. What an enchantment
 * does opens beside it. `value` is the set as the address writes it (`set=`, five codes). A build without a set starts
 * one with the first press, its other places filled with the first enchantment that fits, to be changed on the spot.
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
  const records = [...catalog.enchantment.values()]
  // What the shared set rules read of an enchantment.
  const pieces = records.map(({ id, content }) => ({
    id,
    branchCode: content.branchCode,
    tier: content.tier,
    position: content.position,
  }))
  const branches = [...catalog.branches].sort((a, b) => a.displayOrder - b.displayOrder)
  const codes = branches.map((branch) => branch.code)
  if (!codes.length || !records.length) return null

  const set: EnchantmentSet | null = setIdsOf(value, records)
  const main = (set && primaryBranch(set, pieces)) ?? codes[0]!
  const started = set ?? startSet(main, pieces, codes)
  const write = (next: EnchantmentSet) =>
    onChange(next.map((id) => records.find((entry) => entry.id === id)?.code ?? "").join(",") || null)

  const tier = (branch: string, at: number) =>
    tierOf(pieces, branch, at).flatMap(({ id }) => records.find((entry) => entry.id === id) ?? [])
  const branchName = (branch: WarehouseGroup) => warehouseText(branch.translations, locale)?.name || branch.code
  const branchArt = (branch: WarehouseGroup) => {
    const icon = branch.icon?.currentVersion?.url
    return (
      <span className="wiki-build-branch-art">{icon && <WikiImage src={icon} alt="" width="84" height="84" />}</span>
    )
  }
  const tone = (branch: WarehouseGroup) => ({ "--branch": enchantmentBranchColor(branch) }) as CSSProperties

  return (
    <BuildPeek
      card={(id) => {
        const entry = records.find((candidate) => candidate.id === id)
        return entry && <EnchantmentCard entry={entry} branches={catalog.branches} />
      }}
    >
      {(peek) => (
        <div className="wiki-build-set" data-peek-group>
          <section data-side="primary" aria-label={text("Nhánh chính", "Primary branch")}>
            <h3>{text("Nhánh chính", "Primary branch")}</h3>
            <div className="wiki-build-branches" role="group" aria-label={text("Chọn nhánh chính", "Pick the branch")}>
              {branches.map((branch) => (
                <button
                  key={branch.code}
                  type="button"
                  style={tone(branch)}
                  aria-pressed={branch.code === main}
                  onClick={() => {
                    if (!set) write(startSet(branch.code, pieces, codes))
                    else if (branch.code !== main) write(choosePrimaryBranch(set, branch.code, pieces, codes))
                  }}
                >
                  {branchArt(branch)}
                  {branchName(branch)}
                </button>
              ))}
            </div>
            {PRIMARY_SLOTS.map((slot) => (
              <Tier key={slot} tier={slot}>
                {tier(main, slot).map((entry) => (
                  <Choice
                    key={entry.id}
                    entry={entry}
                    chosen={set?.[slot - 1] === entry.id}
                    peek={peek(entry.id, () => write(chooseEnchantment(started, slot, entry.id, pieces)))}
                  />
                ))}
              </Tier>
            ))}
          </section>
          <section data-side="secondary" aria-label={text("Nhánh phụ", "Secondary branches")}>
            <h3>
              {text("Nhánh phụ", "Secondary branches")}
              <small>{text("chọn 2", "pick 2")}</small>
            </h3>
            <div className="wiki-build-side-branches">
              {branches
                .filter((branch) => branch.code !== main)
                .map((branch) => (
                  <section key={branch.code} style={tone(branch)} aria-label={branchName(branch)}>
                    <h4>
                      {branchArt(branch)}
                      {branchName(branch)}
                    </h4>
                    {SECONDARY_TIERS.map((at) => (
                      <Tier key={at} tier={at}>
                        {tier(branch.code, at).map((entry) => (
                          <Choice
                            key={entry.id}
                            entry={entry}
                            chosen={!!set?.slice(PRIMARY_SLOTS.length).includes(entry.id)}
                            peek={peek(entry.id, () => write(placeSecondary(started, entry.id, pieces)))}
                          />
                        ))}
                      </Tier>
                    ))}
                  </section>
                ))}
            </div>
          </section>
        </div>
      )}
    </BuildPeek>
  )
}
