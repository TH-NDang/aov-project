import { localeText } from "@aov/ui/lib/locale-text"
import { passDays, passMonth, passShowcase, shownSkins, type BattlePass, type PassSkin } from "./battle-pass.ts"
import { PASS_NAMES } from "./battle-pass-seasons.ts"
import type { BattlePassMetaSource, MediaLike } from "./seo/page-meta.ts"

/** How many skins a link's words name: the most valuable ones. */
const NAMED_SKINS = 4

/** A pass's skin with what a link to the pass shows of it. */
export interface PassMetaSkin extends PassSkin {
  heroName: string
  /** The language the name came in: the one asked for, or the one it fell back to. */
  actualLocale?: string
  art?: MediaLike | null
}

/** The hero that leads a pass (`passLeadHero`) with what a link to the pass shows of it. */
export interface PassMetaHero {
  name: string
  art?: MediaLike | null
}

/** The theme a pass goes by: the one its video titles name, else a name the season lists give; null without one. */
export function passTheme(pass: Pick<BattlePass, "number" | "name">, locale: string): string | null {
  const listed = PASS_NAMES[pass.number]
  return pass.name ?? (listed ? localeText(locale)(...listed) : null)
}

/** The name a pass goes by on the page: its theme, else its number. */
export const passTitle = (pass: Pick<BattlePass, "number" | "name">, locale: string) =>
  passTheme(pass, locale) ?? localeText(locale)(`Sổ sứ mệnh ${pass.number}`, `Battle Pass ${pass.number}`)

/** What a link to a pass says of it, for the page's head and its static page; `lead` is the hero that leads it, if any. */
export function passMetaSource(
  pass: BattlePass<PassMetaSkin>,
  locale: string,
  lead?: PassMetaHero | null,
): BattlePassMetaSource {
  const { season, firstAt } = pass
  const skins = shownSkins(passShowcase(pass))
  const pictured = skins.find((skin) => skin.art?.currentVersion)
  return {
    number: pass.number,
    theme: passTheme(pass, locale),
    when: season ? passDays(season.from, season.to, locale) : firstAt ? passMonth(firstAt, locale) : null,
    hero: lead?.name ?? null,
    skins: skins.slice(0, NAMED_SKINS).map(({ name, heroName }) => ({ name, heroName })),
    again: season?.again && !pass.skins.length ? { from: season.again.from, to: season.again.to } : null,
    art: lead?.art?.currentVersion
      ? { media: lead.art, alt: lead.name }
      : pictured
        ? { media: pictured.art, alt: `${pictured.name} — ${pictured.heroName}` }
        : null,
    opened: season?.from ?? firstAt,
    contentLocale: skins[0]?.actualLocale,
  }
}
