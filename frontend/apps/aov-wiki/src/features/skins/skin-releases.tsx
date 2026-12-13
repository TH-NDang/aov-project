import { useMemo } from "react"
import { useWikiContext, useWikiText } from "../../context/wiki-context"
import { WikiImage } from "../../components/wiki-image"
import { WikiTip } from "../../components/wiki-tip"
import { SlideRow } from "../../components/slide-row"
import { SkinIcon } from "../../components/skin-icon"
import { skinId } from "../../components/skin-preview"
import { releaseShortName } from "../../components/release-names"
import type { SkinEntry } from "../../lib/skin-api"
import { recentSkins } from "../../lib/skin-release"
import "./skin-releases.css"

/**
 * The skins of the latest months, newest first, as a row above the collection: each its picture with its month, name
 * and hero, opening the viewer on a tap, and a way to read the whole collection month by month. The row slides without
 * a scrollbar: on a phone it runs to the screen's edges so the next portrait peeks in, and a mouse gets the row's
 * arrows. The row stays away while no release date is recorded.
 */
export function SkinReleases({
  skins,
  onOpen,
  onShowMonths,
}: {
  skins: readonly SkinEntry[]
  onOpen: (skin: SkinEntry) => void
  /** Lays the collection out by month; absent where it already is. */
  onShowMonths?: () => void
}) {
  const text = useWikiText()
  const { locale } = useWikiContext()
  const recent = useMemo(() => recentSkins(skins, locale), [skins, locale])
  if (!recent.length) return null

  return (
    <section className="wiki-skin-releases" aria-labelledby="wiki-skin-releases-title">
      <div className="wiki-skin-releases-head">
        <h2 id="wiki-skin-releases-title">
          {text("Mới ra mắt", "New releases")}
          <small>{recent.length}</small>
        </h2>
        {onShowMonths && (
          <button type="button" className="wiki-skin-releases-more" onClick={onShowMonths}>
            {text("Xem theo tháng", "Browse by month")}
            <SkinIcon name="arrow" size={14} />
          </button>
        )}
      </div>
      <SlideRow
        className="wiki-skin-releases-slide"
        as="ul"
        row={{ className: "wiki-skin-releases-row", "aria-labelledby": "wiki-skin-releases-title" }}
      >
        {recent.map((skin) => {
          const picture = skin.portrait?.currentVersion?.url ?? skin.head?.currentVersion?.url
          return (
            <li key={skinId(skin)}>
              {/* A long name cut short to fit is given whole on the Wiki's card while the pointer rests on it. */}
              <WikiTip cut title={skin.name} line={skin.heroName}>
                <button type="button" onClick={() => onOpen(skin)}>
                  <span className="wiki-skin-release-art">
                    {picture && <WikiImage frameWidth={128} src={picture} alt="" loading="lazy" decoding="async" />}
                    {skin.release && <span className="wiki-skin-release-month">{releaseShortName(skin.release)}</span>}
                  </span>
                  <strong data-cut="">{skin.name}</strong>
                  <small>{skin.heroName}</small>
                </button>
              </WikiTip>
            </li>
          )
        })}
      </SlideRow>
    </section>
  )
}
