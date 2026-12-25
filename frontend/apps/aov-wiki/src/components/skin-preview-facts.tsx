import type { HeroMedia } from "../lib/hero-api"
import type { SkinEntry } from "../lib/skin-api"
import { useWikiContext, useWikiText } from "../context/wiki-context"
import { SkinAcquisitionText } from "./hero-shop"
import { releaseDateName } from "./release-names"
import { SkinTierLabel } from "./skin-artwork"
import { SkinFeatureLines } from "./skin-features"
import { SkinMarketFacts } from "./skin-markets"
import { SkinPassReward, useSkinPassReward } from "./skin-pass-level"
import { WikiIcon } from "./wiki-icon"
import { WikiImageCredit } from "./wiki-image-credit"
import "./skin-preview-facts.css"

/** What is known about the skin: its tier, how and when it came out, its effects, and where its picture is from. */
export function SkinPreviewFacts({
  skin,
  media,
  replace,
}: {
  skin: SkinEntry
  /** The picture on show, whose source is named. */
  media?: HeroMedia
  /** A link out of the viewer takes the viewer's place in the history. */
  replace: boolean
}) {
  const { locale } = useWikiContext()
  const text = useWikiText()
  const passReward = useSkinPassReward(skin)
  const sources = media?.currentVersion?.sources ?? []
  const owner = sources
    .filter((source) => !source.unverified)
    .map((source) => source.ownerName?.trim() || source.label.trim())
    .find(Boolean)

  return (
    <>
      <dl className="wiki-skin-preview-facts">
        {skin.badge && (
          <div>
            <dt>{text("Bậc", "Tier")}</dt>
            <dd>
              <SkinTierLabel className="wiki-skin-preview-tier" badge={skin.badge} replace={replace} inline />
            </dd>
          </div>
        )}
        {passReward && (
          <div>
            <dt>{text("Phần thưởng", "Reward")}</dt>
            <dd>
              <SkinPassReward reward={passReward} replace={replace} />
            </dd>
          </div>
        )}
        {skin.release && (
          <div>
            <dt>{text("Ra mắt", "Released")}</dt>
            {/* An element, not bare text: rows whose value holds no element are hidden (see the stylesheet). */}
            <dd>
              <time dateTime={skin.release.releasedOn}>{releaseDateName(skin.release, text, locale)}</time>
              {/* The official page or video the date rests on, so a reader can check it. */}
              {skin.release.sourceUrl && (
                <a
                  className="wiki-skin-preview-source"
                  href={skin.release.sourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {text("Nguồn", "Source")}
                  <WikiIcon name="external" size={12} />
                </a>
              )}
            </dd>
          </div>
        )}
        {/* The row hides itself while no way to obtain the skin is recorded. */}
        <div>
          <dt>{text("Cách sở hữu", "How to get it")}</dt>
          <dd>
            <SkinAcquisitionText
              heroId={skin.heroId}
              skinKey={skin.skinKey}
              className="wiki-skin-preview-acquisition"
            />
          </dd>
        </div>
        <SkinMarketFacts markets={skin.markets} />
      </dl>
      <SkinFeatureLines heroId={skin.heroId} skinKey={skin.skinKey} label={text("Hiệu ứng", "Effects")} />
      {media?.currentVersion && (
        <p className="wiki-skin-preview-credit">
          <span>
            {text("Nguồn ảnh", "Picture source")}: {owner ?? text("chưa xác minh", "not verified yet")}
          </span>
          <WikiImageCredit
            sources={sources}
            contactHref={`/contact?assetId=${encodeURIComponent(media.assetId)}&versionId=${encodeURIComponent(media.currentVersion.versionId)}`}
          />
        </p>
      )}
    </>
  )
}
