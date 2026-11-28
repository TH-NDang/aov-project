import { useQuery } from "@tanstack/react-query"
import { Link, useSearchParams } from "react-router"
import { LocalTime } from "@aov/ui/components/local-time"
import { useWikiContext, useWikiText } from "../../../context/wiki-context"
import { WikiImage } from "../../../components/wiki-image"
import { heroRankingQuery, type HeroDetail, type HeroRankingReading } from "../../../lib/hero-api"
import { marketName } from "@aov/ui/lib/locale-text"
import { HeroTraitBoard } from "./hero-trait-board"
import { useHeroLinks, type HeroLink } from "./hero-trait-ranking"
import { useTraitStandings } from "./use-trait-standings"
import "./hero-evaluation.css"

/** The parts of a published hero this section reads: the profile's notes and the skills' traits (ADR-029). */
type EvaluatedContent = HeroDetail["content"] & {
  profile?: { strengths?: string | null; weaknesses?: string | null; counterTips?: string | null }
}

/** The capture day reads like the one under the recommended builds. */
const CAPTURE_DAY: Intl.DateTimeFormatOptions = { day: "2-digit", month: "2-digit", year: "numeric" }

const FIGURES: Record<string, [string, string]> = {
  DAMAGE_DEALT: ["Sát thương mỗi trận", "Damage per match"],
  DAMAGE_TAKEN: ["Sát thương phải chịu", "Damage taken"],
  KILLS: ["Hạ gục", "Kills"],
  ASSISTS: ["Hỗ trợ", "Assists"],
  // The game gives this one per minute (570–740), unlike the per-match figures above it.
  GOLD: ["Vàng mỗi phút", "Gold per minute"],
}
const NOTES = [
  ["strengths", "Điểm mạnh", "Strengths"],
  ["weaknesses", "Điểm yếu", "Weaknesses"],
  ["counterTips", "Cách khắc chế", "How to play against"],
] as const

function HeroChip({ id, code, links }: { id: string | null; code: string; links: Map<string, HeroLink> }) {
  const { href } = useWikiContext()
  const link = id ? links.get(id) : undefined
  if (!link) return <span className="wiki-evaluation-hero">{code}</span>
  const image = link.head?.currentVersion?.url
  return (
    <Link className="wiki-evaluation-hero" to={href(link.path)}>
      {image ? (
        <WikiImage frameWidth={96} src={image} alt="" width="28" height="28" loading="lazy" decoding="async" />
      ) : (
        <span className="wiki-evaluation-hero-initial" aria-hidden="true">
          {link.name.charAt(0)}
        </span>
      )}
      {link.name}
    </Link>
  )
}

function RankingCard({ reading, links }: { reading: HeroRankingReading; links: Map<string, HeroLink> }) {
  const { locale } = useWikiContext()
  const text = useWikiText()
  const snapshot = reading.snapshot!
  const entry = reading.entry!
  const percent = (value: number | null) =>
    value == null ? "—" : `${value.toLocaleString(locale, { maximumFractionDigits: 2 })}%`
  const amount = (value: number | null) =>
    value == null ? "—" : value.toLocaleString(locale, { maximumFractionDigits: value >= 1000 ? 0 : 2 })
  const market = [marketName(snapshot.regionCode, "vi-VN"), marketName(snapshot.regionCode, "en-US")]
  const figures = entry.figures.filter((figure) => figure.value != null && FIGURES[figure.metric])

  return (
    <article className="wiki-evaluation-card" aria-label={text("Số liệu đấu hạng", "Ranked figures")}>
      <dl className="wiki-evaluation-rates">
        {entry.tier && (
          <div>
            <dt>{text("Hạng sức mạnh", "Tier")}</dt>
            <dd className="wiki-evaluation-tier">{entry.tier}</dd>
          </div>
        )}
        <div>
          <dt>{text("Tỷ lệ thắng", "Win rate")}</dt>
          <dd>{percent(entry.winRate)}</dd>
        </div>
        <div>
          <dt>{text("Tỷ lệ chọn", "Pick rate")}</dt>
          <dd>{percent(entry.pickRate)}</dd>
        </div>
        <div>
          <dt>{text("Tỷ lệ cấm", "Ban rate")}</dt>
          <dd>{percent(entry.banRate)}</dd>
        </div>
      </dl>
      {!!figures.length && (
        <dl className="wiki-evaluation-figures">
          {figures.map((figure) => (
            <div key={figure.metric}>
              <dt>{text(...FIGURES[figure.metric]!)}</dt>
              <dd>
                <span>{amount(figure.value)}</span>
                {figure.rank != null && (
                  <span className="wiki-evaluation-rank">
                    {text(`hạng ${figure.rank}/${figure.of}`, `#${figure.rank} of ${figure.of}`)}
                  </span>
                )}
              </dd>
            </div>
          ))}
        </dl>
      )}
      {!!entry.counters.length && (
        <div className="wiki-evaluation-counters">
          <p>{text("Thắng nhiều hơn khi gặp", "Wins more often against")}</p>
          <div>
            {entry.counters.map((counter) => (
              <HeroChip key={counter.heroCode} id={counter.heroId} code={counter.heroCode} links={links} />
            ))}
          </div>
        </div>
      )}
      <p className="wiki-evaluation-origin">
        {text(
          `Bảng xếp hạng trong game · ${snapshot.modeLabel} · máy chủ ${market[0]} · chụp ngày `,
          `In-game ranking boards · ${snapshot.modeLabel} · ${market[1]} server · captured `,
        )}
        <LocalTime
          value={snapshot.capturedAt}
          sourceTimeZone={snapshot.sourceTimeZone}
          format={CAPTURE_DAY}
          locale={locale}
        />
        {snapshot.periodLabel && ` · ${snapshot.periodLabel}`}
      </p>
    </article>
  )
}

/** One point per line, as editors write them; a leading dash is dropped since the list draws its own marks. */
const points = (value: string) =>
  value
    .split("\n")
    .map((line) => line.replace(/^\s*[-•]\s*/, "").trim())
    .filter(Boolean)

/**
 * How the hero fares (ADR-029): the game's ranked figures with their source and day, the traits an editor confirmed
 * from the skill kit, and the editor's own strengths, weaknesses and counter tips. Each part shows only when it has
 * something to say, and the whole section stays away when none does.
 */
export function HeroEvaluation({
  hero,
  onOpenSkill,
}: {
  hero: HeroDetail
  /** Shows a skill in the abilities above and scrolls to it. */
  onOpenSkill: (skillKey: string) => void
}) {
  const { region } = useWikiContext()
  const text = useWikiText()
  const ranking = useQuery(heroRankingQuery(hero.id, region))
  const links = useHeroLinks()
  const content = hero.content as EvaluatedContent
  const standings = useTraitStandings(hero)
  const [params] = useSearchParams()
  const look = params.get("traits") === "ladder" ? "ladder" : "medal"
  const profile = content.profile
  const notes = NOTES.map(([key, vi, en]) => ({
    key,
    label: text(vi, en),
    points: points(profile?.[key] ?? ""),
  })).filter((note) => note.points.length)
  const rankingShown = !!ranking.data?.snapshot && !!ranking.data.entry
  if (!rankingShown && !standings.length && !notes.length) return null

  return (
    <section className="wiki-evaluation" aria-labelledby="wiki-hero-evaluation">
      <header className="wiki-hero-section-head">
        <h2 id="wiki-hero-evaluation" tabIndex={-1}>
          {text("Đánh giá", "Assessment")}
        </h2>
      </header>
      <HeroTraitBoard look={look} hero={hero} standings={standings} onOpenSkill={onOpenSkill} />
      {rankingShown && <RankingCard reading={ranking.data!} links={links} />}
      {!!notes.length && (
        <div className="wiki-evaluation-notes">
          {notes.map((note) => (
            <article key={note.key} className="wiki-evaluation-card" data-note={note.key}>
              <h3>{note.label}</h3>
              <ul>
                {note.points.map((point, position) => (
                  <li key={position}>{point}</li>
                ))}
              </ul>
            </article>
          ))}
        </div>
      )}
    </section>
  )
}
