import type { ReactNode } from "react"
import { WikiIcon } from "../../components/wiki-icon"
import { WikiShareButton } from "../../components/wiki-share-button"
import { WikiImageCredit } from "../../components/wiki-image-credit"
import { useWikiContext, useWikiText } from "../../context/wiki-context"
import type { ModeImage } from "./auto-chess-model"
import type { ModeContent } from "./mode-api"
import { ModeMeta } from "./mode-cards"
import { modeMetaFacts } from "@aov/ui/lib/game-mode"
import { GROUP_NAMES } from "./mode-ui"
import "./mode-banner.css"

/**
 * The head of one mode: its art as the scene, and over it the group on a plate, the name with the share button beside
 * it, and what a reader decides by (length, players). On wide screens it is a banner under the way up to the modes; on
 * phones it runs edge to edge under the clear header, which turns solid over it as the page scrolls. Without art the scene is the
 * section's emblem on the Wiki's dark gold. `short` keeps it low over a guide's tools, so they start near the top.
 * `spotlight` is the mode's featured video, framed on the art at the right: high on a phone, clear of the name.
 */
export function ModeBanner({
  content,
  art,
  wide,
  short = false,
  spotlight,
}: {
  content: ModeContent
  art?: ModeImage | null
  wide: boolean
  short?: boolean
  spotlight?: ReactNode
}) {
  const { locale } = useWikiContext()
  const text = useWikiText()
  const meta = modeMetaFacts(content, locale).length > 0
  return (
    <section
      className="wiki-mode-banner"
      data-layout={wide ? "wide" : "compact"}
      data-art={art ? "" : undefined}
      data-short={short || undefined}
      aria-labelledby="wiki-mode-name"
    >
      <div className="wiki-mode-banner-scene" aria-hidden="true">
        {art ? (
          <img
            src={art.url}
            alt=""
            width={art.width}
            height={art.height}
            loading="eager"
            decoding="async"
            style={
              art.focalPoint ? { objectPosition: `${art.focalPoint.x * 100}% ${art.focalPoint.y * 100}%` } : undefined
            }
          />
        ) : (
          <WikiIcon name="mode" size={wide ? 132 : 104} />
        )}
      </div>
      <div className="wiki-mode-banner-text">
        <p className="wiki-mode-banner-group wiki-frame-plate">
          {text(GROUP_NAMES[content.group][0], GROUP_NAMES[content.group][1])}
        </p>
        <div className="wiki-mode-banner-title">
          <h1 id="wiki-mode-name">{content.name}</h1>
          <WikiShareButton worded />
        </div>
        {meta && (
          <p className="wiki-mode-banner-meta">
            <ModeMeta mode={content} />
          </p>
        )}
      </div>
      {spotlight && <div className="wiki-mode-banner-spotlight">{spotlight}</div>}
      {art && art.credits.length > 0 && (
        <div className="wiki-mode-banner-credit">
          <WikiImageCredit
            sources={art.credits}
            contactHref={`/contact?assetId=${encodeURIComponent(art.assetId)}&versionId=${encodeURIComponent(art.versionId)}`}
          />
        </div>
      )}
    </section>
  )
}

/** The banner while the mode loads: the same box and height, a bar where the name will stand. */
export function ModeBannerSkeleton({ wide }: { wide: boolean }) {
  return (
    <div className="wiki-mode-banner" data-layout={wide ? "wide" : "compact"} data-skeleton="">
      <div className="wiki-mode-banner-text">
        <span className="wiki-mode-banner-bar" />
      </div>
    </div>
  )
}
