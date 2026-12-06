import type { MatchHonour } from "@aov/community-contracts/match-honours"
import {
  broadcastRoles,
  personRoleLabels,
  staffRoles,
  type BroadcastRole,
  type CompetitionView,
  type CrewMember,
  type StaffMember,
} from "@aov/community-contracts"
import { HonourBadge, MvpBadge } from "../../../components/mvp-badge"
import { useStreamLocale } from "../../../components/stream-locale"
import { personRoleEnglish } from "../../../components/community-ui"
import { EntityPageLink, GoLink } from "../../../components/go-link"
import { PlayerMark } from "../../../components/player-mark"
import {
  crewGroups,
  teamStaff,
  type CrewGroup,
  type NamedPlayer,
  type People,
  type PersonEntry,
} from "../../../lib/crew-model"
import "./competition-people.css"

/** A broadcast role as the heading of its group, in English for one person and for several. */
const CREW_GROUP_ENGLISH: Record<BroadcastRole, readonly [one: string, many: string]> = {
  HOST: ["Host", "Hosts"],
  CASTER: ["Caster", "Casters"],
  INTERVIEWER: ["Interviewer", "Interviewers"],
  GUEST_ANALYST: ["Guest analyst", "Guest analysts"],
}

/** A person's mark; the name beside it says who it is. */
function PersonFace({ person, size = 28 }: { person: PersonEntry; size?: number }) {
  return <PlayerMark name={person.name} size={size} round />
}

/** A person's name, which opens their page. */
function PersonName({ person }: { person: PersonEntry }) {
  return <GoLink to={person.href}>{person.name}</GoLink>
}

/** A crew by role: each role once, then its people with their picture. */
function CrewGroups({ groups }: { groups: CrewGroup[] }) {
  const { text } = useStreamLocale()
  return (
    <dl className="tn-crew">
      {groups.map(({ role, people }) => (
        <div key={role}>
          <dt>
            {CREW_GROUP_ENGLISH[role]
              ? text(personRoleLabels[role], CREW_GROUP_ENGLISH[role][people.length > 1 ? 1 : 0])
              : role}
          </dt>
          <dd>
            <ul>
              {people.map((person) => (
                <li key={person.pageId}>
                  <PersonFace person={person} />
                  <PersonName person={person} />
                </li>
              ))}
            </ul>
          </dd>
        </div>
      ))}
    </dl>
  )
}

/** The broadcast crew of a whole competition, as a card beside its overview. Nothing shows while it has none. */
export function CompetitionCrew({ view }: { view: CompetitionView }) {
  const { text } = useStreamLocale()
  const groups = crewGroups(view.content.tournament.broadcast, view.content.people, broadcastRoles)
  if (!groups.length) return null
  return (
    <section className="tn-side-card" data-toc={text("Ê-kíp", "Crew")}>
      <h2>{text("Ê-kíp phát sóng", "Broadcast crew")}</h2>
      <CrewGroups groups={groups} />
    </section>
  )
}

/** The people who worked one match's broadcast besides the competition's crew. Nothing shows while it has none. */
export function MatchCrew({ crew, people }: { crew?: CrewMember[] | null; people: People }) {
  const { text } = useStreamLocale()
  const groups = crewGroups(crew, people, broadcastRoles)
  if (!groups.length) return null
  return (
    <section className="tn-match-crew" aria-labelledby="match-crew">
      <div className="tn-heading" data-flush="">
        <h2 id="match-crew">
          {text("Ê-kíp phát sóng", "Broadcast crew")} <small>{text("của trận này", "for this match")}</small>
        </h2>
      </div>
      <div className="tn-crew-panel">
        <CrewGroups groups={groups} />
      </div>
    </section>
  )
}

/**
 * A team's staff at a competition, under its roster in the team's card: each person with the title the record
 * gives, or the name of their role when it gives none. Nothing shows while the team has no staff recorded.
 */
export function TeamStaff({ staff, teamId, people }: { staff?: StaffMember[] | null; teamId: string; people: People }) {
  const { text } = useStreamLocale()
  const rows = teamStaff(staff, teamId, people, staffRoles)
  if (!rows.length) return null
  return (
    <div className="tn-staff">
      <h3>{text("Ban huấn luyện", "Coaching staff")}</h3>
      <ul>
        {rows.map((row) => (
          <li key={`${row.pageId}:${row.role}`}>
            <PersonFace person={row} size={24} />
            <PersonName person={row} />
            <small>{row.title || text(personRoleLabels[row.role], personRoleEnglish[row.role])}</small>
          </li>
        ))}
      </ul>
    </div>
  )
}

/**
 * The best player of a match or a game among the facts of its head, linked to the player's page once it is published:
 * a whole match's by its `honour`, a game's MVP by the `label` of its plate. `lead` sets it in the page's own words
 * where it opens a quieter note.
 */
export function MvpFact({
  player,
  lead = false,
  ...mark
}: { player: NamedPlayer; lead?: boolean } & ({ honour: MatchHonour } | { label: string })) {
  return (
    <span className="tn-mvp" data-lead={lead || undefined}>
      {"honour" in mark ? <HonourBadge honour={mark.honour} /> : <MvpBadge label={mark.label} />}
      <b>
        <EntityPageLink kind="PLAYER" id={player.id} name={player.name} />
      </b>
    </span>
  )
}
