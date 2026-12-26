import { ArcanaMark } from "@aov/ui/components/arcana-mark"
import { ItemCategoryArtwork } from "@aov/ui/components/item-category-icons"
import type { ARCANA_PAGE_COLORS } from "@aov/ui/lib/arcana-page"
import type { CSSProperties } from "react"
import { WikiImage } from "../../components/wiki-image"
import type { PatchPart } from "../../lib/patch-address"
import type { ArmoryGroup } from "./use-armory-groups"
import "./armory-group-mark.css"

/** The mark of a group of the armory: a shop group's sign, a branch's own picture or an arcana colour's disc. */
export function ArmoryGroupMark({ part, group, size = 16 }: { part: PatchPart; group: ArmoryGroup; size?: number }) {
  if (part === "item") return <ItemCategoryArtwork code={group.code} size={size} plain />
  if (part === "arcana") return <ArcanaMark color={group.code as (typeof ARCANA_PAGE_COLORS)[number]} size={size} />
  // A branch's picture is a crystal with room around it, so it needs a little more than a drawn sign to read as large.
  const side = Math.round(size * 1.4)
  return group.icon ? (
    <WikiImage
      className="wiki-armory-group-picture"
      style={{ "--side": `${side}px` } as CSSProperties}
      src={group.icon}
      frameWidth={side}
      alt=""
    />
  ) : null
}
