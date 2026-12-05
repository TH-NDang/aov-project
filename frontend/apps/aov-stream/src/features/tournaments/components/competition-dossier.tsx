import type { CompetitionView } from "@aov/community-contracts"
import { useStreamLocale } from "../../../components/stream-locale"
import { CompetitionAbout } from "./competition-about"
import { CompetitionFacts } from "./competition-facts"
import { CompetitionFormat } from "./competition-format"
import { CompetitionCrew } from "./competition-people"
import { PrizeBoard } from "./prize-board"
import { Section } from "./section"
import "./competition-dossier.css"

/** The wide half of what a competition is: its prize money as the organizer announced it, and how it is played. */
export function DossierMain({ view }: { view: CompetitionView }) {
  const { text } = useStreamLocale()
  return (
    <>
      {(view.content.plan.prizes ?? []).length > 0 && (
        <Section title={text("Tiền thưởng", "Prize money")}>
          <PrizeBoard view={view} />
        </Section>
      )}
      <CompetitionFormat view={view} />
    </>
  )
}

/** The narrow half: the circuit it is a season of, who runs it and where, and who brings it to the screen. */
export function DossierSide({ view }: { view: CompetitionView }) {
  return (
    <div className="tn-dossier-side">
      <CompetitionAbout view={view} />
      <CompetitionFacts view={view} />
      <CompetitionCrew view={view} />
    </div>
  )
}

/**
 * What a competition is, under what is on in it: the prize money and how it is played beside the circuit it is a
 * season of, who runs it and where, and who brings it to the screen. These had a tab of their own once. Where the
 * overview has two columns already, its halves join them instead.
 */
export function CompetitionDossier({ view }: { view: CompetitionView }) {
  return (
    <div className="tn-dossier">
      <div className="tn-dossier-main">
        <DossierMain view={view} />
      </div>
      <DossierSide view={view} />
    </div>
  )
}
