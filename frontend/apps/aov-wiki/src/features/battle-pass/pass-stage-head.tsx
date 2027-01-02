import type { ReactNode } from "react"
import { Link } from "react-router"
import { MetaFacts } from "@aov/ui/components/meta-facts"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { marketName } from "@aov/ui/lib/locale-text"
import { WikiIcon } from "../../components/wiki-icon"
import { WikiImage } from "../../components/wiki-image"
import { WikiShareButton } from "../../components/wiki-share-button"
import { WikiTip } from "../../components/wiki-tip"
import { useWikiContext, useWikiText } from "../../context/wiki-context"
import { passMonth, passShowcase, seasonDays, shownSkins, type BattlePass } from "../../lib/battle-pass"
import { passTitle } from "../../lib/battle-pass-meta"
import { PASS_NOTES } from "../../lib/battle-pass-seasons"
import type { HeroListItem } from "../../lib/hero-api"
import type { SkinEntry } from "../../lib/skin-api"
import { PassPeek, type PeekHero } from "./prize-peek"
import type { LeadHero } from "./use-lead-hero"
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

/** A hero's face, then a name over a quieter line: what the head's picture shows. */
function SceneWords({ face, name, under }: { face?: string; name: string; under: string }) {
  return (
    <>
      {face && (
        <WikiImage className="wiki-pass-scene-prize-face" frameWidth={32} src={face} alt="" placeholder={false} />
      )}
      <span>
        <strong>{name}</strong>
        <small>{under}</small>
      </span>
    </>
  )
}

/** Whose skin the head's picture shows, at the picture's corner; it opens the skin large. */
function SceneSkin({ skin, onOpen }: { skin: SkinEntry; onOpen: () => void }) {
  const text = useWikiText()
  return (
    <button
      type="button"
      className="wiki-pass-scene-prize"
      aria-label={`${text("Xem", "View")} ${skin.name} — ${skin.heroName}`}
      onClick={onOpen}
    >
      <SceneWords face={skin.heroHead?.currentVersion?.url} name={skin.name} under={skin.heroName} />
    </button>
  )
}

/** The hero the head's picture shows, for a pass led by a hero; it leads to the hero's page. */
function SceneHero({ hero }: { hero: HeroListItem }) {
  const { href } = useWikiContext()
  const text = useWikiText()
  return (
    <Link className="wiki-pass-scene-prize" to={href(`/hero/${hero.code}`)}>
      <SceneWords face={hero.head?.currentVersion?.url} name={hero.name} under={text("Tướng", "Hero")} />
    </Link>
  )
}

/** A word on the pass: that another market opens it first, else what set it apart; null when there is nothing to say. */
function passNote(pass: BattlePass<SkinEntry>, locale: string, text: ReturnType<typeof useWikiText>) {
  const market = pass.season?.market
  if (market) {
    const name = marketName(market.code, locale)
    return text(
      `${name} mở trước, máy chủ Việt Nam chưa công bố ngày.`,
      `${name} opens it first; the Vietnam server has not named its days yet.`,
    )
  }
  const note = PASS_NOTES[pass.number]
  return note ? text(note[0], note[1]) : null
}

/** The days of a pass, or the month of its first video for one the season lists do not have yet. */
function passTime(
  pass: BattlePass<SkinEntry>,
  locale: string,
  text: ReturnType<typeof useWikiText>,
): { key: string; label: string; value: ReactNode } | null {
  const { season, firstAt } = pass
  if (season) return { key: "days", label: text("Thời gian", "Dates"), value: seasonDays(season, locale) }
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
 * The head of the pass being read, over the artwork of its most valuable prize, a skin or the hero that leads it: the
 * steps to the passes before and after, its number on a plate, its theme with the share button beside it, its days, a
 * word on what set it apart, and whose artwork it is.
 */
export function PassStageHead({
  pass,
  older,
  newer,
  peeks,
  lead,
  onOpenSkin,
}: {
  pass: BattlePass<SkinEntry>
  older?: BattlePass<SkinEntry>
  newer?: BattlePass<SkinEntry>
  peeks: Map<string, PeekHero>
  lead: LeadHero
  onOpenSkin: (skin: SkinEntry, row: readonly SkinEntry[]) => void
}) {
  const { locale } = useWikiContext()
  const text = useWikiText()
  const wide = usePageLayout() === "wide"
  const link = usePassLink(pass, lead)
  const showcase = passShowcase(pass)
  const skins = shownSkins(showcase)
  // A hero without wide artwork leaves the picture to the finest skin; until that is known the picture's place is kept.
  const leadHero = lead.art?.currentVersion ? lead.hero : undefined
  const pictured = leadHero || lead.pending ? undefined : skins.find((skin) => skin.art?.currentVersion)
  const scene = (leadHero ? lead.art : pictured?.art)?.currentVersion?.url
  const note = passNote(pass, locale, text)
  const name = text("Sổ sứ mệnh", "Battle Pass")
  return (
    <header className="wiki-pass-stage-head" data-scene={scene || lead.pending ? "" : undefined}>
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
            <span className="sr-only">{text(`Sổ sứ mệnh ${pass.number}: `, `Battle Pass ${pass.number}: `)}</span>
            {passTitle(pass, locale)}
          </h2>
          <WikiShareButton link={link} worded={wide} />
        </div>
        <MetaFacts className="wiki-pass-facts" look="pairs" facts={[passTime(pass, locale, text)]} />
        {note && <p className="wiki-pass-note">{note}</p>}
        {!showcase.length && !pass.season?.rewards.length && (
          <p className="wiki-pass-none">
            {text("Trang phục của mùa này chưa có trên Wiki.", "This pass's skins are not on the Wiki yet.")}
          </p>
        )}
      </div>
      {leadHero && <SceneHero hero={leadHero} />}
      {pictured && <SceneSkin skin={pictured} onOpen={() => onOpenSkin(pictured, skins)} />}
    </header>
  )
}
