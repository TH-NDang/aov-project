import { useMemo } from "react"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { CatalogShowcase } from "../../components/catalog-showcase"
import { useWikiContext, useWikiText } from "../../context/wiki-context"
import { dailySpread } from "../../lib/daily-spread"
import { sizedImageSources } from "../../lib/sized-image"
import { releaseSectionName } from "../../components/release-names"
import type { SkinEntry } from "../../lib/skin-api"
import { skinTierRank } from "../../lib/skin-groups"
import { newestSkins, releaseSection } from "../../lib/skin-release"
import "./skin-showcase.css"

/** The skins beside the cover: the next newest ones (or the next of today's pick), as small cards. */
const BESIDE = 4

/** Today's skins come from this many top ranks, so the cover always shows the collection's finest. */
const TOP_RANKS = 2

/**
 * The head of the skin collection, laid out like a magazine cover: the newest skin fills the banner with its splash
 * art, slowly drawing closer, and the title stands at its foot. On wide screens the four next newest stand as small
 * cards along the right edge, and a line at the foot names the featured skin, its month, and opens it. While no
 * release date is recorded, a pick of the finest skins that changes every day takes their place.
 */
export function SkinShowcase({
  skins,
  count,
  onOpen,
}: {
  skins?: readonly SkinEntry[]
  count?: number
  onOpen?: (skin: SkinEntry) => void
}) {
  const text = useWikiText()
  const { locale } = useWikiContext()
  const wide = usePageLayout() === "wide"
  const cover = useMemo(() => {
    const newest = newestSkins(skins ?? [], BESIDE + 1, locale)
    return newest.length ? { skins: newest, fresh: true } : { skins: todaysSkins(skins ?? []), fresh: false }
  }, [skins, locale])
  const [featured, ...beside] = cover.skins
  const art = featured?.art?.currentVersion?.url ?? featured?.portrait?.currentVersion?.url
  return (
    <CatalogShowcase
      title={text("Trang phục", "Skins")}
      count={
        count ? text(`${count.toLocaleString(locale)} trang phục`, `${count.toLocaleString(locale)} skins`) : undefined
      }
      wide={wide}
      align="bottom"
      scene={
        featured &&
        art && (
          <div className="wiki-skin-cover">
            <img
              key={art}
              className="wiki-skin-cover-art"
              {...picture(art, wide ? 1100 : 480)}
              alt=""
              decoding="async"
            />
            {wide && (
              <div className="wiki-skin-cover-beside">
                {beside.map((skin, index) => (
                  <span
                    key={skin.skinKey}
                    className="wiki-skin-cover-card"
                    style={{ animationDelay: `${index * 90}ms` }}
                  >
                    <img {...picture(skin.portrait!.currentVersion!.url, 72)} alt="" loading="lazy" decoding="async" />
                  </span>
                ))}
              </div>
            )}
          </div>
        )
      }
      note={
        featured &&
        onOpen && (
          <button type="button" className="wiki-skin-cover-note" onClick={() => onOpen(featured)}>
            <span>
              {cover.fresh && featured.release
                ? `${text("Mới ra mắt", "New release")} · ${releaseSectionName(releaseSection(featured.release), text)}`
                : text("Nổi bật hôm nay", "Today's pick")}
            </span>
            <strong>{featured.name}</strong>
            <span>{featured.heroName}</span>
          </button>
        )
      }
    />
  )
}

/** An image's sources at the width it is drawn; the full-size fallback stays off the element. */
function picture(url: string, width: number) {
  const { src, srcSet } = sizedImageSources(url, width)
  return { src, srcSet }
}

/** Days since the epoch in the reader's zone, so the pick changes at their midnight. */
function dayNumber() {
  const now = new Date()
  return Math.floor((now.getTime() - now.getTimezoneOffset() * 60_000) / 86_400_000)
}

/** Today's skins: the featured one first, then the ones beside it, all of the top ranks and with a portrait. */
function todaysSkins(skins: readonly SkinEntry[]) {
  const pictured = skins.filter((skin) => skin.portrait?.currentVersion?.url)
  const ranks = [...new Set(pictured.map((skin) => skinTierRank(skin.rarityCode ?? skin.badge?.code)))]
    .filter((rank) => rank >= 0)
    .sort((a, b) => b - a)
    .slice(0, TOP_RANKS)
  const finest = pictured.filter((skin) => ranks.includes(skinTierRank(skin.rarityCode ?? skin.badge?.code)))
  const pool = finest.length > BESIDE ? finest : pictured
  return dailySpread(pool.length, dayNumber(), BESIDE + 1).map((index) => pool[index]!)
}
