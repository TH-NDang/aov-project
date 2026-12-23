import { useQuery } from "@tanstack/react-query"
import { useWikiContext, useWikiText } from "../../../context/wiki-context"
import { heroRankingQuery, type HeroDetail } from "../../../lib/hero-api"
import { HERO_NOTES, heroNotePoints } from "@aov/ui/lib/hero-ranking"
import { HeroRankingCard } from "./hero-ranking-card"
import "./hero-evaluation.css"

/** The parts of a published hero this section reads: the profile's notes (ADR-029). */
type EvaluatedContent = HeroDetail["content"] & {
  profile?: { strengths?: string | null; weaknesses?: string | null; counterTips?: string | null }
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
      {rankingShown && <HeroRankingCard heroId={hero.id} reading={ranking.data!} />}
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
