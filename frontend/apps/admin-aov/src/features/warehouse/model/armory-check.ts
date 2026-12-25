import type { SpellContent, WarehouseContent, WarehouseKind } from "@aov/ui/lib/warehouse-content"
import { recipeConnectionError } from "@aov/ui/lib/item-graph"
import type { ArmoryEntry } from "./armory-list"
import type { SecondaryContent } from "./secondary-content"
import { warehouseMissingFieldLabel } from "./warehouse-labels"
import { warehouseBaselineMode } from "./warehouse-types"

/** What a new version of a published entry may be for besides a patch, the usual reason first. */
export const DRAFT_CAUSES = ["CONTENT_CORRECTION", "TRANSLATION_UPDATE"] as const

export const PATCH_FIELD = "effectiveFromPatchVariantId"

/** The parts of an entry that open for editing on their own. */
export type ArmoryPart = "icon" | "details" | "stats" | "translations" | "recipe" | "positions" | "states" | "images"

/** What keeps an entry from being published, and the part where it is put right; the patch is picked beside the button. */
export interface ArmoryBlocker {
  key: ArmoryPart | "PATCH"
  message: string
}

/** An old spell that was taken out of the game may be kept on record without the patch it came from. */
export const isArchivedSpell = (kind: WarehouseKind, { content, revision }: ArmoryEntry) =>
  kind === "spells" &&
  revision.cause !== "GAME_PATCH" &&
  !!(content as SpellContent).legacy &&
  (content as SpellContent).availability === "REMOVED"

/** Whether a version may be published without naming the patch its data comes from. */
export const mayLackPatch = (kind: WarehouseKind, entry: ArmoryEntry) =>
  isArchivedSpell(kind, entry) ||
  ((kind === "items" || kind === "spells") && !!warehouseBaselineMode(entry.revision, entry.missingFields))

/** The fields a draft still needs before it can be published, as the server last saw them. */
export function armoryMissing(kind: WarehouseKind, entry: ArmoryEntry) {
  const missing = (entry.missingFields ?? []).filter((field) => field !== PATCH_FIELD)
  return entry.revision[PATCH_FIELD] || mayLackPatch(kind, entry) ? missing : [PATCH_FIELD, ...missing]
}

/** The part of the page where a field is filled in. */
const PARTS: Record<string, ArmoryPart> = {
  iconAssetId: "icon",
  translations: "translations",
  name: "translations",
  summary: "translations",
  description: "translations",
  stats: "stats",
  recipeStatus: "recipe",
  components: "recipe",
}

export function missingBlocker(field: string): ArmoryBlocker {
  if (field === PATCH_FIELD) return { key: "PATCH", message: "Chọn patch áp dụng." }
  const part = PARTS[field] ?? (field.startsWith("translations.") ? "translations" : undefined)
  return { key: part ?? "details", message: `${warehouseMissingFieldLabel(field)}: chưa có` }
}

const nameless = (translations: readonly { name: string }[]) =>
  !translations.length || translations.some((text) => !text.name.trim())

/** What is wrong with an edit, which the server would turn down. */
export function editProblems(
  kind: WarehouseKind,
  id: string,
  content: WarehouseContent,
  items: readonly ArmoryEntry<"items">[],
): ArmoryBlocker[] {
  const found: ArmoryBlocker[] = []
  const { branchCode, states } = content as SecondaryContent
  if (nameless(content.translations))
    found.push({ key: "translations", message: "Mỗi bản dịch đã thêm cần có tên hiển thị." })
  if (kind === "enchantments" && !branchCode) found.push({ key: "details", message: "Chọn hệ phù hiệu." })
  if (kind === "spells" && states?.some((state) => !state.key.trim() || nameless(state.translations)))
    found.push({ key: "states", message: "Mỗi trạng thái cần mã và tên." })
  if (kind === "items") {
    const { components } = content as ArmoryEntry<"items">["content"]
    const problem = components.map((part) => recipeConnectionError([...items], part.itemId, id)).find(Boolean)
    if (problem) found.push({ key: "recipe", message: problem })
  }
  return found
}
