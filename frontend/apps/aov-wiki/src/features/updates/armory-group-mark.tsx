import { ArcanaMark } from "@aov/ui/components/arcana-mark"
import { ItemCategoryArtwork } from "@aov/ui/components/item-category-icons"
import type { ARCANA_PAGE_COLORS } from "@aov/ui/lib/arcana-page"
import { WikiImage } from "../../components/wiki-image"
import type { PatchPart } from "../../lib/patch-address"
import type { ArmoryGroup } from "./use-armory-groups"

/** The mark of a group of the armory: a shop group's sign, a branch's own picture or an arcana colour's disc. */
export function ArmoryGroupMark({ part, group, size = 16 }: { part: PatchPart; group: ArmoryGroup; size?: number }) {
  if (part === "item") return <ItemCategoryArtwork code={group.code} size={size} />
  if (part === "arcana") return <ArcanaMark color={group.code as (typeof ARCANA_PAGE_COLORS)[number]} size={size} />
  return group.icon ? <WikiImage src={group.icon} frameWidth={size} width={size} height={size} alt="" /> : null
}
