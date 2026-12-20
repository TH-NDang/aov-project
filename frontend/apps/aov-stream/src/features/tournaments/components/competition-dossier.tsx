import { broadcastRoles, type CompetitionView } from "@aov/community-contracts"
import { useStreamLocale } from "../../../components/stream-locale"
import { crewGroups } from "../../../lib/crew-model"
import { CompetitionFacts } from "./competition-facts"
import { CompetitionFormat } from "./competition-format"
import { CompetitionCrew } from "./competition-people"
import { PrizeTable } from "./prize-table"
import { Section } from "./section"
import "./competition-dossier.css"

/** The wide half of what a competition is: its prize money team by team, and how it is played. */
export function DossierMain({ view }: { view: CompetitionView }) {
  const { text } = useStreamLocale()
  return (
    <>
      {(view.content.plan.prizes ?? []).length > 0 && (
        <Section title={text("Tiền thưởng", "Prize money")}>
          <PrizeTable view={view} />
        </Section>
      )}
      <CompetitionFormat view={view} />
    </>
  )
}

/** The narrow half: who runs it, how and where, and who brings it to the screen. */
export function DossierSide({ view }: { view: CompetitionView }) {
  return (
    <div className="tn-dossier-side">
      <CompetitionFacts view={view} />
      <CompetitionCrew view={view} />
    </div>
  )
}

/**
 * What a competition is, under what is on in it: the prize money and how it is played, each across the page, then who
 * runs it and where beside who brings it to the screen. These had a tab of their own once. Where the overview has two
 * columns already, its halves join them instead. Without a crew the facts take the row and set the links beside them.
 */
export function CompetitionDossier({ view }: { view: CompetitionView }) {
  const crew = crewGroups(view.content.tournament.broadcast, view.content.people, broadcastRoles).length > 0
  return (
    <div className="tn-dossier">
      <div className="tn-dossier-main">
        <DossierMain view={view} />
      </div>
      {crew ? (
        <div className="tn-dossier-row">
          <div>
            <CompetitionFacts view={view} />
          </div>
          <div>
            <CompetitionCrew view={view} />
          </div>
        </div>
      ) : (
        <CompetitionFacts view={view} wide />
      )}
    </div>
  )
}
