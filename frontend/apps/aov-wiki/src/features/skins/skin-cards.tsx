import { useState, type CSSProperties } from "react"
import { Link } from "react-router"
import {
  SKIN_RANK_LETTERS,
  SkinRankPlate,
  SkinThemeMedal,
  skinRankTone,
  type SkinRankKey,
} from "@aov/ui/components/skin-tier-marks"
import type { PageLayout } from "@aov/ui/hooks/use-page-layout"
import { useWikiContext, wikiText, useWikiText } from "../../context/wiki-context"
import { useDragScroll } from "@aov/ui/hooks/use-drag-scroll"
import type { SkinEntry, SkinGroup } from "../../lib/skin-api"
import { skinPlace } from "../../lib/skin-groups"
import { SkinIcon } from "../../components/skin-icon"
import { foundElsewhere, marketMarkName, SkinMarketFlags } from "../../components/skin-markets"
import { translatedNameLine } from "../../components/skin-name-mark"
import { WikiIcon } from "../../components/wiki-icon"
import { WikiTip } from "../../components/wiki-tip"
import { marketMark } from "../../lib/skin-markets"
import { ArtStates, useArtStates } from "../../components/art-states"
import { HeroHead, SkinArtwork, SkinBadgeImage, skinId } from "../../components/skin-artwork"
import { passRewardWords, useSkinPassReward } from "../../components/skin-pass-level"

type Text = ReturnType<typeof useWikiText>

/**
 * For a skin placed at its theme's estimated rank, the theme's medal and the line it says on hover; nothing for a
 * skin whose label names its rank.
 */
export function skinEstimate(skin: SkinEntry, themes: readonly SkinGroup[], text: Text) {
  const { rank, guessed } = skinPlace(skin)
  if (!guessed || !rank) return undefined
  const theme = skin.badge?.group ?? ""
  const name = themes.find((group) => group.code === theme)?.name ?? skin.badge?.name ?? ""
  const letters = SKIN_RANK_LETTERS[rank]
  return { theme, line: text(`${name} · ước lượng ngang ${letters}`, `${name} · about ${letters}`) }
}

/**
 * The rail over one card of a hero's row: a line in the colour of the card's rank, broken between ranks, and the
 * rank's plate where its run (or a line of the grid) begins, so the finest skins read first and each rank apart.
 */
function RankRail({
  rank,
  head,
  tail,
  count,
}: {
  rank: SkinRankKey | null
  head: boolean
  tail: boolean
  count: number
}) {
  const text = useWikiText()
  const name = rank
    ? text(`Bậc ${SKIN_RANK_LETTERS[rank]}`, `${SKIN_RANK_LETTERS[rank]} tier`)
    : text("Chưa rõ bậc", "No rank")
  const rail = (
    <span
      className="wiki-skin-rail"
      data-head={head || undefined}
      data-tail={tail || undefined}
      style={rank ? ({ "--skin-rank-tone": skinRankTone(rank) } as CSSProperties) : undefined}
      aria-hidden="true"
    >
      {head && (rank ? <SkinRankPlate rank={rank} size={22} /> : <span className="wiki-skin-rail-none">{name}</span>)}
    </span>
  )
  return (
    <WikiTip
      disabled={!head}
      title={name}
      line={text(`${count} trang phục`, `${count} ${count === 1 ? "skin" : "skins"}`)}
    >
      {rail}
    </WikiTip>
  )
}

export function SkinCard({
  skin,
  showHero = false,
  estimate,
  onOpen,
}: {
  skin: SkinEntry
  /** In a list that mixes heroes, each card names its own. */
  showHero?: boolean
  /**
   * Set where the card stands at its theme's estimated rank: it wears the theme's medal in a corner and says so on
   * hover, as the hero page does.
   */
  estimate?: { theme: string; line: string }
  onOpen: (skin: SkinEntry) => void
}) {
  const { locale, region } = useWikiContext()
  const text = useWikiText()
  const reward = useSkinPassReward(skin)
  const market = marketMark(skin.markets, region)
  // What the card does not write over its picture: that the Wiki translated its name itself, the battle pass level that
  // gave the skin, its estimated rank, the names of the markets whose flags it wears.
  const more = [
    translatedNameLine(skin, text),
    reward && passRewardWords(reward, text),
    estimate?.line,
    foundElsewhere(skin, region, locale, text),
  ].filter((line) => !!line)
  const card = (
    <button
      type="button"
      className="wiki-skin-card"
      data-skin-card={skinId(skin)}
      aria-label={[
        `${wikiText(locale, "Xem", "View")} ${skin.name}`,
        skin.heroName,
        skin.badge?.name,
        market && marketMarkName(market, region, text),
        ...more,
      ]
        .filter(Boolean)
        .join(" — ")}
      onClick={() => onOpen(skin)}
    >
      <SkinCardArt skin={skin} />
      <SkinBadgeImage key={skin.badge?.icon?.currentVersion?.url} badge={skin.badge} />
      <span className="wiki-skin-card-caption">
        {showHero && <span className="wiki-skin-card-hero">{skin.heroName}</span>}
        <span className="wiki-skin-card-name" data-cut="">
          {/* Ahead of the name, which may be cut short at its end. */}
          {skin.translatedFrom && <WikiIcon className="wiki-skin-card-translated" name="translated" size={14} />}
          {skin.name}
        </span>
        {market && <span className="wiki-skin-card-market">{marketMarkName(market, region, text, true)}</span>}
        {skin.unscopedBaseline && <small>{wikiText(locale, "Chưa rõ mốc", "Undated baseline")}</small>}
      </span>
      {estimate && (
        <span className="wiki-skin-card-estimate" aria-hidden="true">
          <SkinThemeMedal theme={estimate.theme} size={20} />
        </span>
      )}
      {market && (
        <span className="wiki-skin-card-flags" data-below={!!estimate || undefined} aria-hidden="true">
          <SkinMarketFlags skin={skin} />
        </span>
      )}
    </button>
  )
  // A card with more to say (the pass level that gave it, its estimated rank, where else it came out) says it on the tip card; any other card
  // gives its name there only when the name is cut short to fit.
  return (
    <WikiTip
      cut={!more.length}
      title={skin.name}
      line={
        more.length
          ? more.map((line) => (
              <span key={line} className="wiki-skin-card-tip-line">
                {line}
              </span>
            ))
          : undefined
      }
    >
      {card}
    </WikiTip>
  )
}

/**
 * The card's picture: a skin that goes through states shows them in turn (ADR-056), with the ticks under the badge;
 * any other skin, or one whose state pictures cannot load, shows its usual picture.
 */
function SkinCardArt({ skin }: { skin: SkinEntry }) {
  const states = useArtStates(skin.heroId, skin.skinKey)
  const [failed, setFailed] = useState(false)
  if (!states || failed) return <SkinArtwork skin={skin} card />
  return (
    <ArtStates
      look={states.look}
      offset={states.offset}
      frameWidth={128}
      width="278"
      height="436"
      marksTop={skin.badge ? 38 : undefined}
      onFail={() => setFailed(true)}
    />
  )
}

/** One hero's skins under the hero's name. */
export function HeroSkinGroup({
  skins,
  layout,
  columns,
  whole,
  counted,
  nested = false,
  themes,
  expanded,
  onExpand,
  onCollapse,
  onOpen,
}: {
  skins: SkinEntry[]
  layout: PageLayout
  columns: number
  /** Under a letter's heading, the hero's name is a heading one level down. */
  nested?: boolean
  /** The theme groups, to name the theme of a skin placed at its estimated rank. */
  themes: readonly SkinGroup[]
  /** The only hero on the page shows every skin at once. */
  whole: boolean
  /** Off where the page already gives this very count. */
  counted: boolean
  expanded: boolean
  onExpand: () => void
  onCollapse: () => void
  onOpen: (skin: SkinEntry) => void
}) {
  const { href } = useWikiContext()
  const text = useWikiText()
  const scroll = useDragScroll("horizontal")
  const hero = skins[0]
  const titleId = `skins-${hero.heroId}`
  const rowId = `skin-row-${hero.heroId}`
  // A phone swipes through a hero's skins; a wide row holds whole cards and folds the rest behind its last tile.
  const strip = layout === "compact" && !whole
  const foldable = !strip && !whole && skins.length > columns
  const shown = foldable && !expanded ? skins.slice(0, columns - 1) : skins
  const hidden = skins.length - shown.length
  const Heading = nested ? "h3" : "h2"
  // The skins come finest first; each rank's run is marked over its cards and counted on the whole row.
  const ranks = shown.map((skin) => skinPlace(skin).rank)
  const counts = new Map<SkinRankKey | null, number>()
  for (const skin of skins) {
    const rank = skinPlace(skin).rank
    counts.set(rank, (counts.get(rank) ?? 0) + 1)
  }

  return (
    <section className="wiki-skin-group" aria-labelledby={titleId}>
      <div className="wiki-skin-group-heading">
        <HeroHead skin={hero} />
        <Heading id={titleId}>{hero.heroName}</Heading>
        {counted && (
          <span className="wiki-skin-group-count">
            {skins.length} {text("trang phục", skins.length === 1 ? "skin" : "skins")}
          </span>
        )}
        {whole ? (
          <Link
            className="wiki-skin-group-link"
            to={href(`/hero/${hero.heroCode}`)}
            aria-label={`${text("Xem tướng", "View hero")} ${hero.heroName}`}
          >
            {text("Xem tướng", "View hero")}
            {/* The heading beside it already names the hero where the row is short of room. */}
            {layout === "wide" && ` ${hero.heroName}`}
            <SkinIcon name="arrow" size={14} />
          </Link>
        ) : (
          foldable &&
          expanded && (
            <button
              type="button"
              className="wiki-skin-group-link"
              data-fold=""
              aria-expanded="true"
              aria-controls={rowId}
              onClick={onCollapse}
            >
              {text("Thu gọn", "Show less")}
              <SkinIcon name="chevron" size={16} />
            </button>
          )
        )}
      </div>
      <div
        id={rowId}
        className={strip ? "wiki-skin-strip" : "wiki-skin-grid"}
        ref={strip ? scroll.ref : undefined}
        {...(strip ? scroll.handlers : undefined)}
      >
        {shown.map((skin, index) => {
          const rank = ranks[index]
          const head = index === 0 || ranks[index - 1] !== rank || (!strip && index % columns === 0)
          const tail = index === shown.length - 1 || ranks[index + 1] !== rank
          return (
            <div key={skin.skinKey} className="wiki-skin-slot">
              <RankRail rank={rank} head={head} tail={tail} count={counts.get(rank) ?? 0} />
              <SkinCard skin={skin} estimate={skinEstimate(skin, themes, text)} onOpen={onOpen} />
            </div>
          )
        })}
        {hidden > 0 && (
          <button
            type="button"
            className="wiki-skin-more"
            aria-expanded="false"
            aria-controls={rowId}
            aria-label={text(
              `Hiện thêm ${hidden} trang phục của ${hero.heroName}`,
              `Show ${hidden} more ${hidden === 1 ? "skin" : "skins"} of ${hero.heroName}`,
            )}
            onClick={onExpand}
          >
            <strong>+{hidden}</strong>
            <span>{text("trang phục khác", hidden === 1 ? "more skin" : "more skins")}</span>
            <SkinIcon name="chevron" size={18} />
          </button>
        )}
      </div>
    </section>
  )
}
