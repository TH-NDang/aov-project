import type { Catalog, EnchantmentAllocation, Participant, Selection } from "@aov/community-contracts"
import {
  arcanaStones,
  emblemSet,
  goneSteps,
  seatBuild,
  type BuildView,
  type BuiltItem,
  type EmblemSet,
  type PathStep,
  type Phase,
} from "./build-view.ts"
import { clock, findReference, present, referenceName, UNKNOWN_REFERENCE } from "./tournament-model.ts"

type Say = (vi: string, en: string) => string

/** The highest tier of an item; one below it that was given up was held on the way to another. */
const TOP_TIER = 3

/** A player's emblems in words: the main branch from its highest tier down, then the secondary places. */
function emblemWords(set: EmblemSet | null, name: (selection: Selection) => string, text: Say) {
  if (!set) return null
  const list = (entries: EnchantmentAllocation[]) => entries.map((entry) => name(entry.selection)).join(", ")
  const secondary = set.secondary.length > 0 ? list(set.secondary) : null
  if (!set.main.length) return secondary && `${text("Phù hiệu nhánh phụ", "Secondary enchantments")}: ${secondary}`
  const main = `${text("Phù hiệu", set.whole ? "Enchantments" : "Enchantment")}: ${list(set.main)}`
  return secondary ? `${main}; ${text("nhánh phụ", "secondary branch")}: ${secondary}` : main
}

/**
 * What a reader who cannot see the pictures of a seat hears: the spell, the emblems, the stones of the arcana page with
 * how many of each, the items the player ended with and those given up on the way.
 */
export function loadoutWords(seat: Participant, catalog: Catalog, build: BuildView | null, text: Say): string {
  const name = (kind: "spells" | "enchantments" | "arcana" | "items", selection: Selection) =>
    referenceName(catalog, kind, selection, text(...UNKNOWN_REFERENCE))
  const stones = arcanaStones(seat, catalog)
  const items = (label: string, list: BuiltItem[]) =>
    list.length > 0 && `${label}: ${list.map((built) => name("items", built.item)).join(", ")}`
  const end = build?.end ?? []
  const gone = goneSteps(build)
  const said = [
    present(seat.spell) && `${text("Phụ trợ", "Spell")}: ${name("spells", seat.spell)}`,
    emblemWords(emblemSet(seat), (selection) => name("enchantments", selection), text),
    stones.length > 0 &&
      `${text("Bảng ngọc", "Arcana")}: ${stones.map((stone) => `${stone.count} ${name("arcana", stone.selection)}`).join(", ")}`,
    items(
      text("Trang bị", "Items"),
      end.filter((built) => !built.protective),
    ),
    items(
      text("Bảo hộ", "Protective"),
      end.filter((built) => built.protective),
    ),
    items(
      text("Đã lên món khác", "Built into others"),
      gone.filter((step) => step.fate === "UPGRADED"),
    ),
    items(
      text("Đã bán", "Sold"),
      gone.filter((step) => step.fate === "SOLD"),
    ),
  ].filter(Boolean)
  return said.length ? `${said.join(". ")}.` : ""
}

/**
 * A build in few words, for the preview of a link to it: the items the player ended with first, as a preview may cut the
 * rest, then the spell and the main emblem. Its picture shows the arcana page and the rest of the emblems.
 */
export function buildLine(seat: Participant, catalog: Catalog, build: BuildView | null, text: Say): string | null {
  const name = (kind: "spells" | "enchantments" | "items", selection: Selection) =>
    referenceName(catalog, kind, selection, text(...UNKNOWN_REFERENCE))
  const { held } = seatBuild(build)
  const main = emblemSet(seat)?.main[0]
  const said = [
    held.length > 0 && `${text("Trang bị", "Items")}: ${held.map((built) => name("items", built.item)).join(", ")}`,
    present(seat.spell) && `${text("Phụ trợ", "Spell")}: ${name("spells", seat.spell)}`,
    main && `${text("Phù hiệu", "Enchantment")}: ${name("enchantments", main.selection)}`,
  ].filter(Boolean)
  return said.length ? said.join(". ") : null
}

/** The parts of a game and the minutes each spans. */
export const PHASE_WORDS: Record<Phase, { name: readonly [string, string]; span: readonly [string, string] }> = {
  EARLY: { name: ["Đầu trận", "Early game"], span: ["đến 8 phút", "to 8 min"] },
  MIDDLE: { name: ["Giữa trận", "Mid game"], span: ["8 đến 16 phút", "8 to 16 min"] },
  LATE: { name: ["Cuối trận", "Late game"], span: ["sau 16 phút", "after 16 min"] },
}

/** The items sold for one, in words; null where it took no other's place. */
export function replacedWords({ replaces }: BuiltItem, catalog: Catalog, text: Say): string | null {
  if (!replaces.length) return null
  const names = replaces.map(({ item }) => referenceName(catalog, "items", item, text(...UNKNOWN_REFERENCE)))
  const sold = names.join(text(" và ", " and "))
  return text(`thay ${sold}`, `replaced ${sold}`)
}

/** What a line of the path says beside an item: its tier, what became of it, and what it came from. */
export type PathNotes = { tier: string | null; fate: string | null; lineage: string | null }

export function pathNotes(step: PathStep, catalog: Catalog, text: Say): PathNotes {
  const name = (item: Selection) => referenceName(catalog, "items", item, text(...UNKNOWN_REFERENCE))
  const and = (names: string[]) => names.join(text(" và ", " and "))
  const tier = findReference(catalog, "items", step.item)?.tier
  const { next, atSeconds } = step
  const minutes = next?.atSeconds != null && atSeconds != null ? Math.round((next.atSeconds - atSeconds) / 60) : 0
  let fate: string | null = null
  if (step.fate === "UPGRADED" && next)
    fate =
      minutes > 0
        ? text(`giữ ${minutes} phút, lên ${name(next.item)}`, `held ${minutes} min, then built into ${name(next.item)}`)
        : text(`lên ${name(next.item)}`, `built into ${name(next.item)}`)
  else if (step.fate === "SOLD" && next)
    fate =
      next.atSeconds != null
        ? text(
            `bán lúc ${clock(next.atSeconds)} lấy ${name(next.item)}`,
            `sold at ${clock(next.atSeconds)} for ${name(next.item)}`,
          )
        : text(`bán để lấy ${name(next.item)}`, `sold for ${name(next.item)}`)
  else if (step.fate === "SOLD") fate = text("bán trước khi hết ván", "sold before the end")
  const parts = step.from.map(({ item, atSeconds: bought }) =>
    bought == null
      ? name(item)
      : text(`${name(item)} mua lúc ${clock(bought)}`, `${name(item)} bought at ${clock(bought)}`),
  )
  const lineage = [
    parts.length > 0 && text(`từ ${and(parts)}`, `from ${and(parts)}`),
    replacedWords(step, catalog, text),
  ]
    .filter(Boolean)
    .join(", ")
  return {
    tier: step.fate !== "HELD" && tier != null && tier < TOP_TIER ? text(`Cấp ${tier}`, `Tier ${tier}`) : null,
    fate,
    lineage: lineage || null,
  }
}
