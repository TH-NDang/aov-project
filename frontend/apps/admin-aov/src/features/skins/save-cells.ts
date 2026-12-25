import { ENGLISH_LOCALE } from "@aov/ui/lib/translation-fallback"
import type { createPublishingApi, MarketReleases } from "@/lib/api/publishing-api"
import type { Content } from "@/lib/hero-types"
import type { PublicationOverview } from "@/features/publishing/api/publication-overview"
import { writeHero, type HeroWrites } from "@/features/publishing/api/write-hero"
import { RELEASE_REGION } from "@/features/publishing/model/release-dates"
import { withLocale } from "@/features/translations/written-content"
import { rowKey, type SkinSheet } from "./skins-model"
import { releaseToSave, type SkinEdit, type TypedRow } from "./typed-cells"

type SkinStores = HeroWrites & Pick<ReturnType<typeof createPublishingApi>, "saveRelease">

const NO_TEXT = { name: "", description: null, acquisitionNote: null }

/** The skins of a hero with the names and badges in them. */
export function withSkinEdits(content: Content, edits: readonly SkinEdit[]) {
  const skins = [...(content.SKINS?.skins ?? [])]
  for (const { row, cells } of edits) {
    const index = skins.findIndex(({ skinKey }) => skinKey === row.skinKey)
    if (index < 0) throw new Error(`${row.title} không còn trong bản mới nhất của tướng. Tải lại trang.`)
    const skin = { ...skins[index]! }
    if (cells.english)
      skin.translations = withLocale(skin.translations, ENGLISH_LOCALE, { name: cells.english }, NO_TEXT)
    if (cells.badge !== undefined) skin.rarityCode = cells.badge?.code ?? null
    skins[index] = skin
  }
  return { sections: [{ section: "SKINS" as const, content: { ...content.SKINS!, skins } }] }
}

/** The names and badges of one hero's skins, as a version that says whether more than words changed. */
export function saveSkins(api: HeroWrites, heroId: string, edits: readonly SkinEdit[], patches: PublicationOverview) {
  const badges = edits.some(({ cells }) => cells.badge !== undefined)
  const names = edits.some(({ cells }) => cells.english !== undefined)
  const note = badges ? (names ? "Sửa bậc và tên tiếng Anh" : "Sửa bậc trang phục") : "Thêm tên tiếng Anh"
  return writeHero(api, heroId, { cause: badges ? "CONTENT_CORRECTION" : "TRANSLATION", note, patches }, (content) =>
    withSkinEdits(content, edits),
  )
}

/** A first release date. It follows the game rather than a version, so readers see it at once. */
export const saveDate = (api: SkinStores, { row, cells }: TypedRow) =>
  api.saveRelease(row.heroId, row.skinKey, RELEASE_REGION, releaseToSave(cells))

/** The sheet once these edits are saved, so its lists move on without being read again. */
export function sheetWithEdits(sheet: SkinSheet, edits: readonly SkinEdit[]): SkinSheet {
  const byRow = new Map(edits.map(({ row, cells }) => [row.key, cells]))
  const picked = edits.flatMap(({ cells }) => (cells.badge ? [cells.badge] : []))
  const known = new Set(sheet.badges.map(({ code }) => code))
  return {
    skins: sheet.skins.map((skin) => {
      const cells = byRow.get(rowKey(skin.heroId, skin.skinKey))
      if (!cells) return skin
      return {
        ...skin,
        ...(cells.badge !== undefined && { rarityCode: cells.badge?.code }),
        ...(cells.english && {
          names: [
            ...skin.names.filter(({ locale }) => locale !== ENGLISH_LOCALE),
            { locale: ENGLISH_LOCALE, name: cells.english },
          ],
        }),
      }
    }),
    badges: [
      ...sheet.badges,
      ...picked
        .filter(({ code }, index) => !known.has(code) && picked.findIndex((badge) => badge.code === code) === index)
        .map(({ code, name, icon }) => ({ code, name, iconUrl: icon })),
    ],
  }
}

/** The releases of the market with one of them replaced or added. */
export const withRelease = (releases: MarketReleases, saved: MarketReleases["items"][number]): MarketReleases => ({
  ...releases,
  items: [
    ...releases.items.filter((item) => rowKey(item.heroId, item.skinKey) !== rowKey(saved.heroId, saved.skinKey)),
    saved,
  ],
})
