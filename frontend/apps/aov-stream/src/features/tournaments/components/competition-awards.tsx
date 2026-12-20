import type { CompetitionView, Lane, TournamentAward } from "@aov/community-contracts"
import { HeroLaneIcon } from "@aov/ui/components/hero-marks"
import { LocalMoney } from "@aov/ui/components/local-money"
import { FoldButton } from "../../../components/fold-button"
import { EntityPageLink, EntityPicture } from "../../../components/go-link"
import { HonourBadge } from "../../../components/mvp-badge"
import { TeamName } from "../../../components/team-name"
import { StreamImage } from "../../../components/stream-image"
import { useStreamLocale } from "../../../components/stream-locale"
import { awardGroups } from "../../../lib/award-board"
import { awardTeam } from "../../../lib/crew-model"
import { laneName } from "../../../lib/feed-words"
import { competitionAwards } from "../../../lib/peek-honours"
import { awardShare } from "../../../lib/prize-model"
import { useEntryState } from "../../../lib/use-entry-state"
import { Section } from "./section"
import "./competition-awards.css"
import { MetaFacts } from "@aov/ui/components/meta-facts"
import { Tip } from "../../../components/stream-tip"

/**
 * One award: the player's photo or the team's logo, the name and the team, and the money. In a line-up, the lane the
 * player stood in leads the row and is named before the team.
 */
function Award({
  view,
  award,
  lane,
}: {
  view: CompetitionView
  award: TournamentAward
  /** The player's lane, where the award is one place of a line-up; null where that place is not known. */
  lane?: Lane | null
}) {
  const { text, languageTag } = useStreamLocale()
  const { tournament, teams, players } = view.content
  const team = awardTeam(award, teams)
  const logo = team?.id ? teams[team.id] : Object.values(teams).find((item) => item.name === team?.name)
  const photo = award.playerId ? players[award.playerId]?.photoUrl : undefined
  // Recorded without money, an award takes what the announced lines pay it.
  const recorded = award.prizeUsd != null || award.prizeLocal != null
  const share = recorded ? null : awardShare(view, award.title)
  return (
    <li className="tn-award">
      {lane !== undefined && (
        <span className="tn-award-lane" data-blank={!lane || undefined}>
          {lane ? (
            <HeroLaneIcon lane={lane} size={16} />
          ) : (
            <span className="sr-only">{text("Chưa rõ vị trí", "Lane not known")}</span>
          )}
        </span>
      )}
      <EntityPicture kind="PLAYER" id={award.playerId}>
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
      </EntityPicture>
      <span className="tn-award-text">
        <strong>
          {award.playerId ? (
            <EntityPageLink kind="PLAYER" id={award.playerId} name={award.recipientName} />
          ) : (
            award.recipientName
          )}
        </strong>
        {(team || lane) && (
          <Tip label={team?.name} cut>
            <span>
              <MetaFacts
                oneLine
                facts={[
                  lane && { key: "lane", value: <span className="tn-award-at">{laneName(lane, text)}</span> },
                  team && {
                    key: "team",
                    value: team.id ? (
                      <EntityPageLink kind="TEAM" id={team.id} name={team.name}>
                        {/* Beside the lane of a line-up, the team goes by its short name, as the logo beside it does. */}
                        <TeamName
                          wide={(lane && logo?.shortName) || team.name}
                          compact={logo?.shortName || team.name}
                        />
                      </EntityPageLink>
                    ) : (
                      <TeamName wide={team.name} compact={logo?.shortName || team.name} />
                    ),
                  },
                ]}
              />
            </span>
          </Tip>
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
 * names one, under its FMVP plate; each with its money as recorded, else as the announced lines pay it. A line-up shows
 * each player at their lane, in lane order. The first `preview` titles show; the rest unfold. `wide` sets the titles
 * side by side under a section's heading, where they have a page's full width; else they make a card of a side column.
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
  const all = awardGroups(view, competitionAwards(view, text("MVP chung kết", "Finals MVP")))
  if (!all.length) return null
  const shown = open ? all : all.slice(0, preview)
  const hidden = all.length - shown.length
  const title = text("Giải thưởng cá nhân", "Individual awards")
  const list = (
    <>
      <dl className="tn-awards" data-wide={wide || undefined}>
        {shown.map((group) => (
          <div key={group.title} data-lineup={group.lineup || undefined}>
            <dt>{group.finals ? <HonourBadge honour="FMVP" /> : group.title}</dt>
            <dd>
              <ul>
                {group.awards.map(({ award, lane }, index) => (
                  <Award key={index} view={view} award={award} lane={group.lineup ? lane : undefined} />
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
