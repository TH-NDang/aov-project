import { useMemo, type ReactNode } from "react"
import { personRoleLabels, type CompetitionParticipant } from "@aov/community-contracts"
import { personRoleEnglish } from "../../../components/community-ui"
import { GoLink } from "../../../components/go-link"
import { ParticipantCard } from "../../../components/participant-list"
import { StreamImage } from "../../../components/stream-image"
import { useStreamLocale } from "../../../components/stream-locale"
import { TeamName } from "../../../components/team-name"
import { listedShortNames, participantPath } from "../../../lib/participant-model"
import { shortCompetitionName } from "../../../lib/season-name"
import type { PeopleGroup, TeamNow } from "../../../lib/teams-now"
import "./people-sections.css"

/** A part of a list of the scene's people under a head of its own. */
export type PeopleSection = { key: string; head: ReactNode; items: CompetitionParticipant[] }

/**
 * The sections of a list in their order, as far as the reader has scrolled: `shown` items in all, the sections past
 * them waiting. Cards in a section of one team leave the team out, which its head names.
 */
export function PeopleSections({
  sections,
  shown,
  inTeam = false,
}: {
  sections: readonly PeopleSection[]
  shown: number
  inTeam?: boolean
}) {
  const shorts = useMemo(() => listedShortNames(sections.flatMap((section) => section.items)), [sections])
  let left = shown
  return (
    <div className="pp-sections">
      {sections.map((section) => {
        if (left <= 0) return null
        const items = section.items.slice(0, left)
        left -= items.length
        return (
          <section key={section.key} className="pp-section">
            {section.head}
            <ul className="pt-cards" data-kind={items[0]?.kind}>
              {items.map((item) => (
                <ParticipantCard
                  key={item.id}
                  item={item}
                  inTeam={inTeam && section.key.startsWith("team:")}
                  short={shorts.get(item.id)}
                />
              ))}
            </ul>
          </section>
        )
      })}
    </div>
  )
}

/** Where a team stands in the competition under way it plays in, on a chip: still in it, or out of it. */
function NowChip({ now }: { now: TeamNow }) {
  const { text } = useStreamLocale()
  const name = shortCompetitionName(now.view)
  return (
    <span className="pp-now" data-still={now.still || undefined}>
      {now.still ? text(`Đang đấu ${name}`, `Playing ${name}`) : text(`Đã dừng ở ${name}`, `Out of ${name}`)}
    </span>
  )
}

/** The head of the members of one team, or of the staff of one role with no team, with how many there are. */
export function GroupHead({ group, kind }: { group: PeopleGroup; kind: "PLAYER" | "PERSON" }) {
  const { text, languageTag } = useStreamLocale()
  const count = group.items.length.toLocaleString(languageTag)
  const { team, role } = group
  return (
    <header className="pp-section-head">
      {team && <StreamImage src={team.logoUrl} darkSrc={team.logoDarkUrl} logo name={team.shortName || team.name} />}
      <h2>
        {team ? (
          <GoLink to={participantPath({ kind: "TEAM", id: team.id })} onward>
            <TeamName wide={team.name} compact={team.shortName || team.name} />
          </GoLink>
        ) : role ? (
          text(personRoleLabels[role], personRoleEnglish[role])
        ) : kind === "PLAYER" ? (
          text("Chưa ghi đội", "No team recorded")
        ) : (
          text("Khác", "Others")
        )}
      </h2>
      {group.now && <NowChip now={group.now} />}
      <small>{count}</small>
    </header>
  )
}

/** The head of a section of teams: those still in a competition under way, those out of it, or the others. */
export function TeamSectionHead({
  view,
  still,
  count,
}: {
  view: TeamNow["view"] | null
  still: boolean
  count: number
}) {
  const { text, languageTag } = useStreamLocale()
  const name = view ? shortCompetitionName(view) : ""
  return (
    <header className="pp-section-head">
      <h2>
        {!view
          ? text("Các đội khác", "Other teams")
          : still
            ? text(`Đang đấu ${name}`, `Playing ${name}`)
            : text(`Đã dừng ở ${name}`, `Out of ${name}`)}
      </h2>
      <small>{count.toLocaleString(languageTag)}</small>
    </header>
  )
}
