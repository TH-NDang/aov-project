import { Link } from "react-router"
import { useQuery } from "@tanstack/react-query"
import type { CompetitionView } from "@aov/community-contracts"
import { referenceKey } from "@aov/ui/lib/running-text-names"
import { CompetitionLogo } from "../../../components/competition-card"
import { ReferenceText } from "../../../components/reference-text"
import { StreamIcon } from "../../../components/stream-icon"
import { useStreamLocale } from "../../../components/stream-locale"
import { seasonName } from "../../../lib/season-name"
import { circuitCompetitionsQuery } from "../../../lib/tournament-api"
import "./competition-about.css"

/**
 * The seasons of a circuit, oldest first, the one being read among them: which season of how many it is, and a way to
 * each of the others. Parts of a season, such as its qualifiers, are left out.
 */
function CircuitSeasons({ view, circuit }: { view: CompetitionView; circuit: { id: string; name: string } }) {
  const { text } = useStreamLocale()
  const seasons = useQuery(circuitCompetitionsQuery(circuit.id))
  const main = (seasons.data ?? [])
    .filter((season) => !season.content.tournament.parentTournamentId)
    .sort((a, b) => (a.content.tournament.startsOn ?? "9").localeCompare(b.content.tournament.startsOn ?? "9"))
  const at = main.findIndex((season) => season.id === view.id)
  if (main.length < 2 || at < 0) return null
  return (
    <div className="tn-circuit-seasons">
      <small>{text(`Mùa thứ ${at + 1} trong ${main.length} mùa`, `Season ${at + 1} of ${main.length}`)}</small>
      <ol>
        {main.map((season) => {
          const name = seasonName(season.content.tournament.name, circuit.name)
          return (
            <li key={season.id}>
              {season.id === view.id ? (
                <span aria-current="page">{name}</span>
              ) : (
                <Link to={`/competitions/${season.id}`}>{name}</Link>
              )}
            </li>
          )
        })}
      </ol>
    </div>
  )
}

/**
 * The circuit a competition is a season of, for a reader who meets it here first: its mark, its name and what the short
 * name stands for, the first paragraph of its page, and its seasons. Nothing shows for a competition of no circuit.
 */
export function CompetitionAbout({ view }: { view: CompetitionView }) {
  const { text } = useStreamLocale()
  const { circuit } = view.content
  if (!circuit) return null
  return (
    <section className="tn-side-card tn-circuit-card">
      <header>
        <CompetitionLogo name={circuit.name} url={circuit.logoUrl} circuit={circuit} />
        <div>
          <small>{text("Hệ thống giải", "Circuit")}</small>
          <h2>{circuit.name}</h2>
          {circuit.shortName && circuit.shortName !== circuit.name && (
            <span>{text(`Viết tắt: ${circuit.shortName}`, `Short name: ${circuit.shortName}`)}</span>
          )}
        </div>
      </header>
      {circuit.introduction && (
        <p className="tn-about">
          <ReferenceText
            text={circuit.introduction}
            about={[referenceKey("circuit", circuit.id), referenceKey("competition", view.id)]}
          />
        </p>
      )}
      <CircuitSeasons view={view} circuit={circuit} />
      {circuit.published && (
        <Link className="tn-about-more" to={`/pages/${circuit.code}`}>
          {text(`Về ${circuit.shortName || circuit.name}`, `About ${circuit.shortName || circuit.name}`)}
          <StreamIcon name="arrow" size={15} />
        </Link>
      )}
    </section>
  )
}
