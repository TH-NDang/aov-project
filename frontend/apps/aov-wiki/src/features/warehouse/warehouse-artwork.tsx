import { useState, type ReactNode } from "react"
import { GearFrame, type GearKind } from "@aov/ui/components/gear-frame"
import { WikiImage } from "../../components/wiki-image"
import { WarehouseIcon } from "./warehouse-icon"
import { warehouseImage, type WarehouseEntry, type WarehouseKind } from "../../lib/warehouse-types"
import { useBranchTone } from "../../lib/use-branch-tone"

const GEAR: Record<WarehouseKind, GearKind> = {
  items: "item",
  enchantments: "enchantment",
  arcana: "arcana",
  spells: "spell",
}

/**
 * The picture of an entry, or of one of its states, in the socket of its kind (`GearFrame`), as everywhere else on the
 * site, an enchantment's rimmed in its branch's colour; the mark of its catalog stands in where it has none. The place it stands in sizes it with
 * --wiki-warehouse-art-size; `lit` marks the chosen one among others.
 */
export function WarehouseArtwork({
  entry,
  kind,
  assetId,
  lit,
  className = "",
}: {
  entry: WarehouseEntry
  kind: WarehouseKind
  assetId?: string | null
  lit?: boolean
  className?: string
}) {
  const source = warehouseImage(entry, assetId === undefined ? entry.content.iconAssetId : assetId)
  const [failedSource, setFailedSource] = useState<string>()
  const shown = source && source !== failedSource ? source : undefined
  const tone = useBranchTone(kind === "enchantments")(kind === "enchantments" ? entry.content.branchCode : undefined)

  return (
    <GearFrame kind={GEAR[kind]} className={`wiki-warehouse-art ${className}`} empty={!shown} lit={lit} tone={tone}>
      {shown ? (
        <WikiImage src={shown} alt="" width="80" height="80" onError={() => setFailedSource(shown)} />
      ) : (
        <WarehouseIcon name={kind} size={28} />
      )}
    </GearFrame>
  )
}

/** An empty place for an entry of a kind: its socket with nothing in it, or with `mark` (such as a "+"). */
export function EmptyArtwork({
  kind,
  lit,
  mark,
  className = "",
}: {
  kind: WarehouseKind
  lit?: boolean
  mark?: ReactNode
  className?: string
}) {
  return (
    <GearFrame kind={GEAR[kind]} className={`wiki-warehouse-art ${className}`} empty lit={lit}>
      {mark}
    </GearFrame>
  )
}
