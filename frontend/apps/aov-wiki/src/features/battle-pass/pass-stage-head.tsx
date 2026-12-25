import type { ReactNode } from "react"
import { Link } from "react-router"
import { MetaFacts } from "@aov/ui/components/meta-facts"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { WikiIcon } from "../../components/wiki-icon"
import { WikiImage } from "../../components/wiki-image"
import { WikiShareButton } from "../../components/wiki-share-button"
import { WikiTip } from "../../components/wiki-tip"
import { useWikiContext, useWikiText } from "../../context/wiki-context"
import { passDays, passMonth, passShowcase, type BattlePass } from "../../lib/battle-pass"
import { passTitle } from "../../lib/battle-pass-meta"
import { PASS_NOTES } from "../../lib/battle-pass-seasons"
import type { SkinEntry } from "../../lib/skin-api"
import { PassPeek, type PeekHero } from "./prize-peek"
import { usePassLink } from "./use-pass-link"
import "./pass-stage-head.css"

/** One step to the pass before or after, with a look at it on hover; an empty place where there is none. */
function PassStep({
  to,
  label,
  icon,
  peeks,
}: {
  to?: BattlePass<SkinEntry>
  label: string
  icon: "chevronLeft" | "chevronRight"
  peeks: Map<string, PeekHero>
}) {
  const { locale, href } = useWikiContext()
  if (!to)
    return (
      <span className="wiki-pass-step" aria-hidden="true">
        <WikiIcon name={icon} size={18} />
      </span>
    )
  return (
    <PassPeek pass={to} title={passTitle(to, locale)} heroes={peeks}>
      <Link
        className="wiki-pass-step"
        to={href(`/battle-pass/${to.number}`)}
        preventScrollReset
        aria-label={`${label} ${to.number}`}
      >
        <WikiIcon name={icon} size={18} />
        <span>{to.number}</span>
      </Link>
    </PassPeek>
  )
}

/** Whose skin the head's picture shows, at the picture's corner; it opens the skin large. */
function SceneSkin({ skin, onOpen }: { skin: SkinEntry; onOpen: () => void }) {
  const text = useWikiText()
  const face = skin.heroHead?.currentVersion?.url
  return (
    <button
      type="button"
      className="wiki-pass-scene-skin"
      aria-label={`${text("Xem", "View")} ${skin.name} — ${skin.heroName}`}
      onClick={onOpen}
    >
      {face && (
        <WikiImage className="wiki-pass-scene-skin-face" frameWidth={32} src={face} alt="" placeholder={false} />
      )}
      <span>
        <strong>{skin.name}</strong>
        <small>{skin.heroName}</small>
      </span>
    </button>
  )
}

/** The days of a pass, or the month of its first video for one the season lists do not have yet. */
function passTime(
  pass: BattlePass<SkinEntry>,
  locale: string,
  text: ReturnType<typeof useWikiText>,
): { key: string; label: string; value: ReactNode } | null {
  const { season, firstAt } = pass
  if (season) return { key: "days", label: text("Thời gian", "Dates"), value: passDays(season.from, season.to, locale) }
  if (!firstAt) return null
  const month = passMonth(firstAt, locale)
  return {
    key: "month",
    label: text("Tháng", "Month"),
    value: (
      <WikiTip
        title={month}
        line={text("Tháng có video đầu tiên trên kênh chính thức", "Month of the first official video")}
      >
        <span className="wiki-pass-month" tabIndex={0}>
          {month}
        </span>
      </WikiTip>
    ),
  }
}

/**
 * The head of the pass being read, over the artwork of its most valuable skin: the steps to the passes before and
 * after, its number on a plate, its theme with the share button beside it, its days, a word on what set it apart, and
 * whose skin the artwork shows.
 */
export function PassStageHead({
  pass,
  older,
  newer,
  peeks,
  onOpenSkin,
}: {
  pass: BattlePass<SkinEntry>
  older?: BattlePass<SkinEntry>
  newer?: BattlePass<SkinEntry>
  peeks: Map<string, PeekHero>
  onOpenSkin: (skin: SkinEntry, row: readonly SkinEntry[]) => void
}) {
  const { locale } = useWikiContext()
  const text = useWikiText()
  const wide = usePageLayout() === "wide"
  const link = usePassLink(pass)
  const showcase = passShowcase(pass)
  const pictured = showcase.find((skin) => skin.art?.currentVersion)
  const scene = pictured?.art?.currentVersion?.url
  const note = PASS_NOTES[pass.number]
  const name = text("Sổ sứ mệnh", "Battle Pass")
  return (
    <header className="wiki-pass-stage-head" data-scene={scene ? "" : undefined}>
      {scene && (
        <div className="wiki-pass-scene" aria-hidden="true">
          <WikiImage key={scene} frameWidth={768} src={scene} alt="" placeholder={false} />
        </div>
      )}
      {/* Which pass is read comes before the pass itself: over it on a phone, at the end of its line on a wide page. */}
      <nav className="wiki-pass-steps" aria-label={text("Mùa trước và sau", "Previous and next pass")}>
        <PassStep to={older} label={name} icon="chevronLeft" peeks={peeks} />
        <PassStep to={newer} label={name} icon="chevronRight" peeks={peeks} />
      </nav>
      <span className="wiki-pass-plate" aria-hidden="true">
        <small>{name}</small>
        <strong>{pass.number}</strong>
      </span>
      <div className="wiki-pass-stage-title">
        <div className="wiki-pass-stage-name">
          <h2 id="wiki-pass-stage-title">
            <span className="sr-only">{`${name} ${pass.number}: `}</span>
            {passTitle(pass, locale)}
          </h2>
          <WikiShareButton link={link} worded={wide} />
        </div>
        <MetaFacts className="wiki-pass-facts" look="pairs" facts={[passTime(pass, locale, text)]} />
        {note && <p className="wiki-pass-note">{text(note[0], note[1])}</p>}
        {!showcase.length && !pass.season?.rewards.length && (
          <p className="wiki-pass-none">
            {text("Trang phục của mùa này chưa có trên Wiki.", "This pass's skins are not on the Wiki yet.")}
          </p>
        )}
      </div>
      {pictured && <SceneSkin skin={pictured} onOpen={() => onOpenSkin(pictured, showcase)} />}
    </header>
  )
}
