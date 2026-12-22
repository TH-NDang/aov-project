import { useQuery } from "@tanstack/react-query"
import { Link } from "react-router"
import { LocalTime } from "@aov/ui/components/local-time"
import { useWikiContext, useWikiText } from "../../../context/wiki-context"
import { WikiImage } from "../../../components/wiki-image"
import { WikiIcon } from "../../../components/wiki-icon"
import { heroRankingQuery, type HeroDetail, type HeroRankingReading } from "../../../lib/hero-api"
import { marketName } from "@aov/ui/lib/locale-text"
import {
  HERO_NOTES,
  RANKING_CAPTURE_DAY,
  RANKING_FIGURES,
  heroNotePoints,
  rankingAmount,
  rankingFigures,
  rankingPercent,
} from "@aov/ui/lib/hero-ranking"
import { useHeroLinks, type HeroLink } from "../../../components/use-hero-links"
import "./hero-evaluation.css"
import { MetaFacts } from "@aov/ui/components/meta-facts"

/** The parts of a published hero this section reads: the profile's notes (ADR-029). */
type EvaluatedContent = HeroDetail["content"] & {
  profile?: { strengths?: string | null; weaknesses?: string | null; counterTips?: string | null }
}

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
  const percent = (value: number | null) => rankingPercent(value, locale)
  const amount = (value: number | null) => rankingAmount(value, locale)
  const market = [marketName(snapshot.regionCode, "vi-VN"), marketName(snapshot.regionCode, "en-US")]
  const figures = rankingFigures(entry)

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
              <dt>{text(...RANKING_FIGURES[figure.metric]!)}</dt>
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
        <MetaFacts
          label={text("Nguồn số liệu", "Where the figures come from")}
          facts={[
            {
              key: "board",
              icon: <WikiIcon name="stats" size={14} />,
              value: text(`Bảng xếp hạng ${snapshot.modeLabel}`, `${snapshot.modeLabel} ranking boards`),
            },
            {
              key: "server",
              icon: <WikiIcon name="globe" size={14} />,
              value: text(`Máy chủ ${market[0]}`, `${market[1]} server`),
            },
            {
              key: "captured",
              icon: <WikiIcon name="season" size={14} />,
              label: text("Chụp ngày", "Captured"),
              value: (
                <LocalTime
                  value={snapshot.capturedAt}
                  sourceTimeZone={snapshot.sourceTimeZone}
                  format={RANKING_CAPTURE_DAY}
                  locale={locale}
                />
              ),
            },
            snapshot.periodLabel && { key: "period", value: snapshot.periodLabel },
          ]}
        />
      </p>
    </article>
  )
}

/**
 * How the hero fares (ADR-029): the game's ranked figures with their source and day, and the editor's own strengths,
 * weaknesses and counter tips. Each part shows only when it has something to say, and the whole section stays away
 * when none does. The kit traits have a section of their own beside the abilities.
 */
export function HeroEvaluation({ hero }: { hero: HeroDetail }) {
  const { region } = useWikiContext()
  const text = useWikiText()
  const ranking = useQuery(heroRankingQuery(hero.id, region))
  const links = useHeroLinks()
  const content = hero.content as EvaluatedContent
  const profile = content.profile
  const notes = HERO_NOTES.map(([key, vi, en]) => ({
    key,
    label: text(vi, en),
    points: heroNotePoints(profile?.[key]),
  })).filter((note) => note.points.length)
  const rankingShown = !!ranking.data?.snapshot && !!ranking.data.entry
  if (!rankingShown && !notes.length) return null

  return (
    <section className="wiki-evaluation" aria-labelledby="wiki-hero-evaluation">
      <header className="wiki-hero-section-head">
        <h2 id="wiki-hero-evaluation" tabIndex={-1}>
          {text("Đánh giá", "Assessment")}
        </h2>
      </header>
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
