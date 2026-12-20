import type { CompetitionSlot } from "@aov/community-contracts"
import { MatchCard } from "../../../components/match-card"
import { MaybeLogos } from "../../../components/maybe-logos"
import { useStreamLocale } from "../../../components/stream-locale"
import type { CompetitionMatch } from "../../../lib/match-model"
import { matchSides, type MaybeTeam } from "../../../lib/match-schedule"
import "./match-way.css"

/** The match an open slot waits for, as an entry of the same competition. */
function sourceOf(entry: CompetitionMatch, slot: CompetitionSlot): CompetitionMatch | null {
  if (slot.type !== "WINNER" && slot.type !== "LOSER") return null
  const { plan, resolved } = entry.competition.content
  const match = plan.matches.find((item) => item.key === slot.matchKey)
  if (!match) return null
  return { competition: entry.competition, match, result: resolved.find((item) => item.key === match.key) }
}

/** The teams that may come, as a choice in words: "FPL, ONE, BRU or FS". */
function choice(teams: MaybeTeam[], or: string) {
  const names = teams.map((team) => team.name)
  return names.length < 2 ? (names[0] ?? "") : `${names.slice(0, -1).join(", ")} ${or} ${names.at(-1)}`
}

/**
 * Before a match whose teams are not all known, where each open side comes from: the match whose winner or loser it
 * takes, and before it the matches that still decide that one's own open sides. Nothing shows once both are known.
 */
export function MatchWay({ entry }: { entry: CompetitionMatch }) {
  const { text, languageTag } = useStreamLocale()
  const open = matchSides(entry, languageTag).flatMap((side) => {
    const slot = entry.match[side.side]
    const source = side.known ? null : sourceOf(entry, slot)
    if (!source) return []
    const feeds = matchSides(source, languageTag).flatMap((inner) => {
      const feed = inner.known ? null : sourceOf(source, source.match[inner.side])
      return feed ? [feed] : []
    })
    return [{ side, winner: slot.type === "WINNER", source, feeds }]
  })
  if (!open.length) return null
  return (
    <section className="tn-block tn-way" aria-labelledby="match-way">
      <div className="tn-heading">
        <h2 id="match-way">{text("Hai đội sẽ đến từ", "Where the teams come from")}</h2>
      </div>
      <div className="tn-way-sides">
        {open.map(({ side, winner, source, feeds }) => (
          <div key={side.side} className="tn-way-side" data-side={side.side}>
            <p className="tn-way-head">
              <MaybeLogos teams={side.maybe} className="tn-way-maybe" />
              <span>
                <b>
                  {side.maybe.length ? choice(side.maybe, text("hoặc", "or")) : text("Chưa rõ đội", "Not known yet")}
                </b>
                <small>
                  {winner
                    ? text("Đội thắng trận bên dưới", "The winner of the match below")
                    : text("Đội thua trận bên dưới", "The loser of the match below")}
                </small>
              </span>
            </p>
            <MatchCard entry={source} />
            {feeds.length > 0 && (
              <div className="tn-way-feeds">
                <small>{text("Hai đội của trận đó đến từ", "That match's teams come from")}</small>
                <div>
                  {feeds.map((feed) => (
                    <MatchCard key={feed.match.key} entry={feed} />
                  ))}
                </div>
              </div>
            )}
          </div>
        ))}
      </div>
    </section>
  )
}
