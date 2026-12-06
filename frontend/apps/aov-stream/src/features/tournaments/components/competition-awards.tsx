import type { CompetitionView, TournamentAward } from "@aov/community-contracts"
import { LocalMoney } from "@aov/ui/components/local-money"
import { FoldButton } from "../../../components/fold-button"
import { EntityPageLink } from "../../../components/go-link"
import { TeamName } from "../../../components/team-name"
import { StreamImage } from "../../../components/stream-image"
import { useStreamLocale } from "../../../components/stream-locale"
import { awardTeam } from "../../../lib/crew-model"
import { competitionAwards } from "../../../lib/peek-honours"
import { awardShare } from "../../../lib/prize-model"
import { useEntryState } from "../../../lib/use-entry-state"
import { Section } from "./section"
import "./competition-awards.css"

function Award({ view, award }: { view: CompetitionView; award: TournamentAward }) {
  const { languageTag } = useStreamLocale()
  const { tournament, teams, players } = view.content
  const team = awardTeam(award, teams)
  const logo = team?.id ? teams[team.id] : Object.values(teams).find((item) => item.name === team?.name)
  const photo = award.playerId ? players[award.playerId]?.photoUrl : undefined
  // Recorded without money, an award takes what the announced lines pay it.
  const recorded = award.prizeUsd != null || award.prizeLocal != null
  const share = recorded ? null : awardShare(view, award.title)
  return (
    <li className="tn-award">
      {photo ? (
        <StreamImage src={photo} name={award.recipientName} />
      ) : (
        <StreamImage
          src={logo?.logoUrl}
          darkSrc={logo?.logoDarkUrl}
          logo={!!(logo?.logoUrl || logo?.logoDarkUrl)}
          name={award.recipientName}
        />
      )}
      <span>
        <strong>
          {award.playerId ? (
            <EntityPageLink kind="PLAYER" id={award.playerId} name={award.recipientName} />
          ) : (
            award.recipientName
          )}
        </strong>
        {team && (
          <span title={team.name}>
            {team.id ? (
              <EntityPageLink kind="TEAM" id={team.id} name={team.name}>
                <TeamName wide={team.name} compact={logo?.shortName || team.name} />
              </EntityPageLink>
            ) : (
              team.name
            )}
          </span>
        )}
      </span>
      {(recorded || share != null) && (
        <LocalMoney
          amounts={
            recorded
              ? [
                  { amount: award.prizeUsd, currency: "USD" },
                  { amount: award.prizeLocal, currency: tournament.localCurrency },
                ]
              : [{ amount: share, currency: view.content.plan.currency }]
          }
          on={tournament.endsOn ?? tournament.startsOn}
          locale={languageTag}
          compact
        />
      )}
    </li>
  )
}

/**
 * Awards grouped by title, since a weekly award names several players, the Finals MVP of the final first where no award
 * names one; each with its money as recorded, else as the announced lines pay it. The first `preview` titles show; the rest
 * unfold. `wide` sets the titles side by side under a section's heading, where they have a page's full width; else
 * they make a card of a side column.
 */
export function CompetitionAwards({
  view,
  preview,
  wide = false,
}: {
  view: CompetitionView
  preview: number
  wide?: boolean
}) {
  const { text } = useStreamLocale()
  const [open, setOpen] = useEntryState<boolean>("awards", false)
  const groups = new Map<string, TournamentAward[]>()
  for (const award of competitionAwards(view, text("MVP chung kết", "Finals MVP")))
    groups.set(award.title, [...(groups.get(award.title) ?? []), award])
  if (!groups.size) return null
  const all = [...groups]
  const shown = open ? all : all.slice(0, preview)
  const hidden = all.length - shown.length
  const title = text("Giải thưởng cá nhân", "Individual awards")
  const list = (
    <>
      <dl className="tn-awards" data-wide={wide || undefined}>
        {shown.map(([name, awards]) => (
          <div key={name}>
            <dt>{name}</dt>
            <dd>
              <ul>
                {awards.map((award, index) => (
                  <Award key={index} view={view} award={award} />
                ))}
              </ul>
            </dd>
          </div>
        ))}
      </dl>
      <FoldButton
        fold={{ folds: all.length > preview, open, toggle: () => setOpen(!open) }}
        more={text(`Xem thêm ${hidden} giải thưởng`, `Show ${hidden} more ${hidden === 1 ? "award" : "awards"}`)}
      />
    </>
  )
  if (wide) return <Section title={title}>{list}</Section>
  return (
    <section className="tn-side-card" data-toc={title}>
      <h2>{title}</h2>
      {list}
    </section>
  )
}
