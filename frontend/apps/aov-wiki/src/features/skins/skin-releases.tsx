import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { useWikiText } from "../../context/wiki-context"
import { WikiImage } from "../../components/wiki-image"
import { WikiTip } from "../../components/wiki-tip"
import { SlideRow } from "../../components/slide-row"
import { SkinIcon } from "../../components/skin-icon"
import { skinId } from "../../components/skin-artwork"
import { releaseShortName } from "../../components/release-names"
import type { SkinEntry } from "../../lib/skin-api"
import "./skin-releases.css"

/** How wide the leading card and the portraits after it are drawn, for the size of picture to fetch. */
const LEAD_FRAME = { wide: 380, compact: 236 }
const CARD_FRAME = 128

/** The way to the whole collection laid out month by month. */
export function SkinMonthsLink({ onClick }: { onClick: () => void }) {
  const text = useWikiText()
  return (
    <button type="button" className="wiki-skin-releases-more" onClick={onClick}>
      {text("Xem theo tháng", "Browse by month")}
      <SkinIcon name="arrow" size={14} />
    </button>
  )
}

/**
 * The skins of the latest months, newest first, as a row above the collection: each its picture with its month, name
 * and hero, opening the viewer on a tap. The newest one stands wide, with its splash art, so the page opens on its
 * picture. The row slides without a scrollbar: on a phone it runs to the screen's edges so the next portrait peeks in,
 * and a mouse gets the row's arrows. A phone names the row and offers the month view there; on wide screens the page's
 * title does, and the leading card says what the row holds.
 */
export function SkinReleases({
  skins,
  onOpen,
  onShowMonths,
}: {
  /** The skins of the latest months, newest first. */
  skins: readonly SkinEntry[]
  onOpen: (skin: SkinEntry) => void
  /** Lays the collection out by month. */
  onShowMonths: () => void
}) {
  const text = useWikiText()
  const layout = usePageLayout()
  const compact = layout === "compact"
  if (!skins.length) return null

  return (
    <section className="wiki-skin-releases" aria-labelledby="wiki-skin-releases-title">
      <div className={compact ? "wiki-skin-releases-head" : "sr-only"}>
        <h2 id="wiki-skin-releases-title">
          {text("Mới ra mắt", "New releases")}
          <small>{skins.length}</small>
        </h2>
        {compact && <SkinMonthsLink onClick={onShowMonths} />}
      </div>
      <SlideRow
        className="wiki-skin-releases-slide"
        as="ul"
        row={{ className: "wiki-skin-releases-row", "aria-labelledby": "wiki-skin-releases-title" }}
      >
        {skins.map((skin, index) => {
          const art = index === 0 ? skin.art?.currentVersion?.url : undefined
          const picture = art ?? skin.portrait?.currentVersion?.url ?? skin.head?.currentVersion?.url
          const month = skin.release && releaseShortName(skin.release)
          return (
            <li key={skinId(skin)} data-lead={art ? "" : undefined}>
              {/* A long name cut short to fit is given whole on the Wiki's card while the pointer rests on it. */}
              <WikiTip cut title={skin.name} line={skin.heroName}>
                <button type="button" className="wiki-skin-release" onClick={() => onOpen(skin)}>
                  <span className="wiki-skin-release-art">
                    {picture && (
                      <WikiImage
                        frameWidth={art ? LEAD_FRAME[layout] : CARD_FRAME}
                        src={picture}
                        alt=""
                        loading={art ? "eager" : "lazy"}
                        decoding="async"
                      />
                    )}
                    {month && (
                      <span className="wiki-skin-release-month">
                        {index === 0 && !compact ? text(`Mới ra mắt ${month}`, `Released ${month}`) : month}
                      </span>
                    )}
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

/** The row while the collection loads: the boxes of its cards, the first one wide, so nothing below moves later. */
export function SkinReleasesLoading() {
  const text = useWikiText()
  const compact = usePageLayout() === "compact"
  return (
    <div className="wiki-skin-releases" aria-hidden="true">
      {compact && (
        <div className="wiki-skin-releases-head">
          <span className="wiki-skin-releases-name">{text("Mới ra mắt", "New releases")}</span>
        </div>
      )}
      <ul className="wiki-skin-releases-row" data-loading="">
        {Array.from({ length: 10 }, (_, index) => (
          <li key={index} data-lead={index === 0 ? "" : undefined}>
            <span className="wiki-skin-release">
              <span className="wiki-skin-release-art wiki-skeleton" />
              <strong>&nbsp;</strong>
              <small>&nbsp;</small>
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}
