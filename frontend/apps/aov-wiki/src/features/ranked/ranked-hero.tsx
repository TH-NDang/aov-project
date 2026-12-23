import { HeroTierMark } from "@aov/ui/components/hero-tier-mark"
import { RANKED_TIER_WORDS, tierName } from "@aov/ui/lib/hero-tier"
import { ChangeTag } from "../../components/change-tag"
import { WikiImage } from "../../components/wiki-image"
import { WikiTip } from "../../components/wiki-tip"
import { useWikiText } from "../../context/wiki-context"
import type { RankingRow } from "../../lib/ranking-series"
import type { HeroLink } from "../../lib/use-hero-links"
import "./ranked-hero.css"

/** A hero's round face, or its first letter while there is no picture. */
export function RankedFace({ link, code, size }: { link: HeroLink | undefined; code: string; size: number }) {
  const image = link?.head?.currentVersion?.url
  return (
    <span className="wiki-ranked-face" style={{ width: size, height: size }} aria-hidden="true">
      {image ? (
        <WikiImage src={image} alt="" width={size} height={size} frameWidth={size * 2} loading="lazy" />
      ) : (
        (link?.name ?? code).charAt(0).toUpperCase()
      )}
    </span>
  )
}

/**
 * What the compared patches did to a hero: one tag for each kind of change. A bug fix says nothing about its strength,
 * so it is named only when nothing else changed.
 */
export function RankedKinds({ kinds = [] }: { kinds?: readonly string[] }) {
  const telling = kinds.filter((kind) => kind !== "FIX")
  return (telling.length ? telling : kinds).map((kind) => <ChangeTag key={kind} kind={kind} />)
}

/**
 * A hero's tier, worked out from its rates, with the tier it came from when it moved since the earlier capture. `brief`
 * keeps the arrow alone, for a line with no room to say from which one.
 */
export function RankedTier({
  row,
  size = 20,
  brief = false,
}: {
  row: Pick<RankingRow, "tier" | "tierMove">
  size?: number
  brief?: boolean
}) {
  const text = useWikiText()
  if (!row.tier) return <span className="wiki-ranked-tier">—</span>
  const move = row.tierMove
  const climbed = !!move && move.to < move.from
  return (
    <span className="wiki-ranked-tier" data-brief={brief || undefined}>
      <WikiTip title={tierName(row.tier.tier)} line={text(...RANKED_TIER_WORDS[row.tier.tier])}>
        <HeroTierMark tier={row.tier.tier} size={size} />
      </WikiTip>
      {move && (
        <small data-way={climbed ? "up" : "down"}>
          <svg viewBox="0 0 8 8" width="8" height="8" aria-hidden="true">
            <path d={climbed ? "M4 .8 7.6 7H.4Z" : "M4 7.2.4 1h7.2Z"} />
          </svg>
          <span className="sr-only">{climbed ? text("lên từ ", "up from ") : text("xuống từ ", "down from ")}</span>
          <span className={brief ? "sr-only" : undefined}>{tierName(move.from)}</span>
        </small>
      )}
    </span>
  )
}
