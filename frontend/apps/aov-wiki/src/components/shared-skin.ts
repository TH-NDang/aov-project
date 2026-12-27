import type { SharedLink } from "@aov/ui/components/share-link"
import { localeText } from "@aov/ui/lib/locale-text"
import { pageImage, sectionMeta, SITE_NAME, type PageMeta } from "../lib/seo/page-meta.ts"
import type { SkinEntry } from "../lib/skin-api"
import { sharedReleaseName } from "../lib/skin-release.ts"

/** What the link of a skin says of it; the public list of skins answers all of this. */
export type SharedSkin = Pick<
  SkinEntry,
  "skinKey" | "name" | "heroCode" | "heroName" | "heroHead" | "badge" | "release" | "art" | "portrait"
>

/**
 * A skin as the preview of its link tells it: its name with its hero, its tier and release, and its own picture. The
 * library writes it into the page's head while the skin is open, and the share service into the page an app reads for
 * the link (scripts/share). The page itself stays the library's.
 */
export function skinMeta(skin: SharedSkin, locale: string): PageMeta {
  const text = localeText(locale)
  const page = sectionMeta("skins", locale)
  const heading = `${skin.name} — ${skin.heroName}`
  // Some labels already open with the word for tier, which would be said twice after it.
  const tier = skin.badge?.name.replace(/^bậc\s+/i, "")
  // Facebook shows one line of it, so what the title does not say comes first.
  const facts = [
    tier && `${text("Bậc", "Tier")}: ${tier}`,
    skin.release && `${text("Ra mắt", "Released")}: ${sharedReleaseName(skin.release, text, locale)}`,
    text(`Trang phục của ${skin.heroName} trong Liên Quân Mobile`, `A skin of ${skin.heroName} in Arena of Valor`),
  ].filter(Boolean)
  return {
    ...page,
    title: `${heading} | ${SITE_NAME}`,
    heading,
    description: `${facts.join(". ")}.`,
    image: pageImage(skin.art, heading) ?? pageImage(skin.portrait, heading) ?? page.image,
    // The skin's own artwork, not the card of the skin library.
    card: undefined,
  }
}

/** The link of a skin for the share panel, which shows it as `skinMeta` describes it. */
export function sharedSkin(skin: SharedSkin, url: string, locale: string): SharedLink {
  const { heading, description, image } = skinMeta(skin, locale)
  return { url, title: heading, description, image: image?.url, site: SITE_NAME }
}
