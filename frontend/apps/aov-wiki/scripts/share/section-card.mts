/**
 * What the card of a section's page shows (ADR-067): the section's name, a line that says why to open it, and a scene
 * of its own, so each section looks like itself: the shop's wall of items, the enchantment branches as banners, the
 * three arcana colors, the talents players reach for most, the newest skins fanned out with their heroes' faces,
 * the newest heroes as slanted slices as on a pick screen and the pieces of a build coming together.
 * A section the catalog has no pictures of shows its mark from the Wiki's menu. Entries are chosen the same way on every reading, so a card stays the same between changes to the catalog.
 */
import { enchantmentBranchColor } from "@aov/ui/lib/enchantment-colors"
import type { GameIconName } from "@aov/ui/lib/game-icon-paths"
import { localeText } from "@aov/ui/lib/locale-text"
import { warehouseName, warehouseText } from "@aov/ui/lib/warehouse-content"
import type { SharedSkin } from "../../src/components/shared-skin.ts"
import { SECTIONS, type CardSectionKey } from "../../src/lib/seo/page-meta.ts"
import { newerRelease, type Release } from "../../src/lib/skin-release.ts"
import type { ShareCatalog } from "./catalog.mts"

export type ArcanaColor = "RED" | "PURPLE" | "GREEN"

export type SectionScene =
  | { kind: "wall"; icons: string[] }
  | { kind: "banners"; branches: { name: string; tone: string; emblem?: string }[] }
  | { kind: "discs"; colors: ArcanaColor[] }
  | { kind: "trio"; spells: { name: string; tag: string; icon: string }[] }
  | { kind: "fan"; skins: { name: string; portrait: string; face?: string }[] }
  | { kind: "slices"; portraits: string[] }
  | {
      kind: "board"
      items: string[]
      /** The other pieces of a build, on their way to the board. */
      loose: { enchantments: string[]; spell?: string; arcana: string[] }
    }
  | { kind: "mark"; mark: GameIconName }

export interface SectionCard {
  key: CardSectionKey
  name: string
  /** The game, which the section's name alone does not say. */
  game: string
  line: string
  scene: SectionScene
}

/** The marks of the Wiki's menu (`wiki-icon.tsx`), by section. */
const SECTION_MARKS: Record<CardSectionKey, GameIconName> = {
  map: "compass",
  modes: "gamepad",
  heroes: "samurai-helmet",
  skins: "robe",
  items: "battle-gear",
  enchantments: "winged-emblem",
  arcana: "gem-pendant",
  spells: "magic-swirl",
  builds: "anvil-impact",
  terms: "spell-book",
  videos: "clapperboard",
  officialLinks: "wax-seal",
  ranked: "podium-winner",
  matchups: "shield-breaker",
  battlePass: "book-cover",
  statLimits: "speedometer",
  settings: "cog",
}

/** What each card says, short and in the players' words rather than as the page describes itself. */
const SECTION_LINES: Record<CardSectionKey, [string, string]> = {
  map: [
    "Trụ nào giữ, quái nào săn, lúc nào Rồng ra.",
    "Which tower to hold, which camp to take, when the dragon wakes.",
  ],
  modes: [
    "Leo hạng, đánh Cờ hay vào chơi cho vui: chọn kiểu của bạn.",
    "Climb the ranks, play auto chess or just have fun.",
  ],
  heroes: ["Tìm vị tướng hợp tay bạn nhất.", "Find the hero that fits your hands."],
  skins: ["Bộ mới vừa về. Ngắm kỹ trước khi mua.", "New skins just landed. Take a good look before you buy."],
  items: ["Từ đôi giày đầu tiên đến món chốt hạ.", "From the first boots to the finishing piece."],
  enchantments: ["Bốn hệ, bốn lối chơi. Bạn theo hệ nào?", "Four branches, four ways to play. Which one is yours?"],
  arcana: [
    "Ba màu ngọc, 30 viên. Ghép đúng là mạnh từ phút đầu.",
    "Three colours, thirty stones. Set them right and start stronger.",
  ],
  spells: ["Một phép bổ trợ đúng lúc đổi cả pha giao tranh.", "The right talent at the right time turns a fight."],
  builds: [
    "Tự lên đồ cho tướng, gửi bạn bè bằng một đường link.",
    "Build your hero, then send it to friends in one link.",
  ],
  terms: [
    "Choáng, hất tung, xuyên giáp… hiểu đúng từng chữ trong game.",
    "Stun, knock-up, pierce… every word of the game, explained.",
  ],
  videos: [
    "Trailer mới, pha hay và mẹo chơi từ kênh chính thức.",
    "New trailers, big plays and tips from the official channels.",
  ],
  officialLinks: [
    "Trang chủ, fanpage, hỗ trợ: chỉ link chính chủ.",
    "Home pages, fan pages, support: official links only.",
  ],
  ranked: [
    "Tướng nào đang mạnh ở rank? Số liệu mới mỗi tuần.",
    "Who is strong in ranked right now? Fresh numbers every week.",
  ],
  matchups: [
    "Gặp tướng khó chịu? Xem ai khắc chế và lên đồ gì.",
    "Facing a hard hero? See who counters it and what to build.",
  ],
  battlePass: [
    "Mùa nào thưởng gì? Xem hết phần thưởng Sổ sứ mệnh.",
    "What does each season give? Every battle pass reward.",
  ],
  statLimits: [
    "Tốc đánh tối đa bao nhiêu? Vượt mức thì mất gì?",
    "How far does attack speed go, and what is lost past it?",
  ],
  settings: ["Chỉnh vài nút là chơi mượt hơn.", "A few settings and the game feels smoother."],
}

/** The talents most games are won with, and what each is taken for. */
const FEATURED_SPELLS: readonly { code: string; tag: [string, string] }[] = [
  { code: "trung-tri", tag: ["Giành Rồng", "Take the dragon"] },
  { code: "toc-bien", tag: ["Thoát hiểm", "Get away"] },
  { code: "gam-thet", tag: ["Lật kèo", "Turn the fight"] },
]

/** The most a scene shows of each kind. */
const MOST = { wall: 48, skins: 4, heroes: 4, board: 5 } as const

type Entry = { content: { iconAssetId: string | null }; media?: ShareCatalog["items"][number]["media"] }

const iconOf = (entry: Entry) =>
  (entry.content.iconAssetId && entry.media?.[entry.content.iconAssetId]?.currentVersion?.url) || undefined

/**
 * Takes one of each group in turn, the groups in their first entry's order, until `count` are taken, so a scene shows
 * every kind before a second of any.
 */
export function inTurn<T>(rows: readonly T[], groupOf: (row: T) => string, count: number): T[] {
  const groups = new Map<string, T[]>()
  for (const row of rows) groups.set(groupOf(row), [...(groups.get(groupOf(row)) ?? []), row])
  const lists = [...groups.values()]
  const taken: T[] = []
  for (let round = 0; taken.length < count && lists.some((list) => list.length > round); round++)
    for (const list of lists) if (list[round] && taken.length < count) taken.push(list[round]!)
  return taken
}

/** The items of the shop, the finished ones first and the dearest of each group before the next group's. */
function shopItems(catalog: ShareCatalog, count: number) {
  const ordered = catalog.items
    .filter((row) => iconOf(row))
    .sort((a, b) => (b.content.tier ?? 0) - (a.content.tier ?? 0) || (b.content.price ?? 0) - (a.content.price ?? 0))
  return inTurn(ordered, (row) => `${row.content.tier ?? 0}:${row.content.categoryCode ?? ""}`, count).map((row) =>
    iconOf(row)!,
  )
}

function branches(catalog: ShareCatalog, locale: string) {
  return [...(catalog.branches ?? [])]
    .sort((a, b) => a.displayOrder - b.displayOrder)
    .map((branch) => ({
      name: warehouseText(branch.translations, locale)?.name || branch.code,
      tone: enchantmentBranchColor(branch),
      emblem: branch.icon?.currentVersion?.url,
    }))
}

function featuredSpells(catalog: ShareCatalog, locale: string) {
  const text = localeText(locale)
  return FEATURED_SPELLS.flatMap(({ code, tag }) => {
    const spell = catalog.spells.find((row) => row.code === code && row.content.availability !== "REMOVED")
    const icon = spell && iconOf(spell)
    return spell && icon ? [{ name: warehouseName(spell, locale), tag: text(...tag), icon }] : []
  })
}

/** What a build has beside its items: strong enchantments of two branches, the talent most take and an arcana of each color. */
function loosePieces(catalog: ShareCatalog) {
  const strongest = <T extends Entry & { content: { tier?: number | null } }>(rows: readonly T[]) =>
    rows.filter((row) => row.content.tier === 3 && iconOf(row))
  const spell = catalog.spells.find((row) => row.code === "toc-bien")
  return {
    enchantments: inTurn(strongest(catalog.enchantments), (row) => row.content.branchCode ?? "", 2).map((row) =>
      iconOf(row)!,
    ),
    spell: spell && iconOf(spell),
    arcana: inTurn(strongest(catalog.arcana), (row) => row.content.color ?? "", 3).map((row) => iconOf(row)!),
  }
}

/** The newest skins that have a portrait, newest first. */
function newestSkins(all: Iterable<SharedSkin>) {
  return [...all]
    .filter((skin) => skin.portrait?.currentVersion?.url && skin.release?.releasedOn)
    .sort((a, b) => b.release!.releasedOn.localeCompare(a.release!.releasedOn) || a.skinKey.localeCompare(b.skinKey))
    .slice(0, MOST.skins)
    .map((skin) => ({
      name: skin.name,
      portrait: skin.portrait!.currentVersion!.url,
      // The hero's own face, so a skin whose art hides its hero still says whose it is.
      face: skin.heroHead?.currentVersion?.url,
    }))
}

/**
 * The heroes that came out last, newest first; a hero with forms comes out with its first form. Heroes with no recorded
 * release follow, every role in turn.
 */
function heroPortraits(catalog: ShareCatalog) {
  const releases = new Map((catalog.heroReleases ?? []).map((row) => [row.heroId, row]))
  const releaseOf = (hero: ShareCatalog["heroes"][number]) =>
    [hero.id, ...(hero.forms ?? []).map((form) => form.id)]
      .map((id) => releases.get(id))
      .filter((row): row is Release & { heroId: string } => Boolean(row))
      .sort(newerRelease)
      .at(-1)
  const shown = catalog.heroes.filter((hero) => hero.portrait?.currentVersion?.url)
  const dated = shown.filter(releaseOf).sort((a, b) => newerRelease(releaseOf(a)!, releaseOf(b)!))
  const undated = inTurn(
    shown.filter((hero) => !releaseOf(hero)),
    (hero) => hero.roles?.[0] ?? "",
    MOST.heroes,
  )
  return [...dated, ...undated].slice(0, MOST.heroes).map((hero) => hero.portrait!.currentVersion!.url)
}

function sceneOf(key: CardSectionKey, catalog: ShareCatalog, skinsOf: () => Iterable<SharedSkin>, locale: string) {
  switch (key) {
    case "items":
      return { kind: "wall", icons: shopItems(catalog, MOST.wall) } as const
    case "enchantments":
      return { kind: "banners", branches: branches(catalog, locale) } as const
    case "arcana":
      // Red above, green on the left and purple on the right.
      return { kind: "discs", colors: ["RED", "GREEN", "PURPLE"] } satisfies SectionScene
    case "spells":
      return { kind: "trio", spells: featuredSpells(catalog, locale) } as const
    case "skins":
      return { kind: "fan", skins: newestSkins(skinsOf()) } as const
    case "heroes":
      return { kind: "slices", portraits: heroPortraits(catalog) } as const
    case "builds":
      return { kind: "board", items: shopItems(catalog, MOST.board), loose: loosePieces(catalog) } as const
    default:
      return null
  }
}

/** The scene of a section, from the catalog of a language; the skins are read only for their own section. */
export function sectionScene(
  key: CardSectionKey,
  catalog: ShareCatalog,
  skinsOf: () => Iterable<SharedSkin>,
  locale: string,
): SectionScene {
  const scene = sceneOf(key, catalog, skinsOf, locale)
  // A scene the catalog left empty would be a bare card: the section's mark stands instead.
  const shown =
    scene && (scene.kind === "banners" ? scene.branches : scene.kind === "discs" ? scene.colors : scenePictures(scene))
  return scene && shown && shown.length > 0 ? scene : { kind: "mark", mark: SECTION_MARKS[key] }
}

/** Every picture a scene reads. */
export function scenePictures(scene: SectionScene): string[] {
  switch (scene.kind) {
    case "wall":
      return scene.icons
    case "banners":
      return scene.branches.flatMap((branch) => branch.emblem ?? [])
    case "trio":
      return scene.spells.map((spell) => spell.icon)
    case "fan":
      return scene.skins.flatMap((skin) => [skin.portrait, ...(skin.face ? [skin.face] : [])])
    case "slices":
      return scene.portraits
    case "board":
      return [
        ...scene.items,
        ...scene.loose.enchantments,
        ...(scene.loose.spell ? [scene.loose.spell] : []),
        ...scene.loose.arcana,
      ]
    default:
      return []
  }
}

/** A section's card in a language its pictures are drawn in (`cardLocale`). */
export function sectionCardOf(key: CardSectionKey, locale: string, scene: SectionScene): SectionCard {
  const text = localeText(locale)
  return {
    key,
    name: text(...SECTIONS[key].name),
    game: text("Liên Quân Mobile", "Arena of Valor"),
    line: text(...SECTION_LINES[key]),
    scene,
  }
}
