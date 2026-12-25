import { useState } from "react"
import { Link } from "react-router"
import { useQuery } from "@tanstack/react-query"
import { ChevronDown } from "lucide-react"
import { isIndividualProfile, type ProfileMember, type TeamDirectoryEntry } from "@aov/community-contracts"
import { Button } from "@aov/ui/components/button"
import { Textarea } from "@aov/ui/components/textarea"
import { playerName } from "@aov/ui/lib/player-name"
import { EntryPart } from "@/components/entry-part"
import { LaneIcon } from "@/features/esports/components/primitives"
import type { Access } from "@/features/esports/pages/esports-shell"
import { LANE_LABELS } from "@/lib/lanes"
import { pageKeys } from "../api/page-api"
import { OrganizationCompetitions } from "../components/organization-competitions"
import { OwnedTeams } from "../components/owned-teams"
import { ProfileRoster } from "../components/profile-roster"
import { ProfileTeams } from "../components/profile-teams"
import { RecordTournaments } from "../components/record-tournaments"
import { directoryApi } from "../directory/directory-api"
import { PART_PATHS } from "../model/profile-lists"
import { rosterOfLineup } from "../model/profile-roster-model"
import { ProfileLinks } from "./profile-links"
import { AchievementsForm, HistoryForm, Lines, SourcesForm } from "./profile-records"
import type { OpenedProfile, ProfileDraft } from "./use-profile-draft"

/** The parts that hold more than a line. */
export type LongPart = "biography" | "roster" | "history" | "achievements" | "sources"

/** The parts of a profile under its facts. One that says nothing yet waits as a button at the end. */
export function ProfileParts({
  opened: { page, record },
  draft: { content, set },
  lineup,
  access: { actorKey },
  canEdit,
  editing,
  onEdit,
  showTournaments,
}: {
  opened: OpenedProfile
  draft: ProfileDraft
  /** The team's line-up in its latest tournament, shown while its page names no one. */
  lineup?: TeamDirectoryEntry | null
  access: Access
  canEdit: boolean
  editing: LongPart | null
  onEdit: (part: LongPart | null) => void
  /** Asked for by the link that opened the profile. */
  showTournaments: boolean
}) {
  const { kind, entityId } = page
  const plays = !!record && !!entityId && (kind === "TEAM" || kind === "PLAYER")
  const context = !entityId ? undefined : kind === "TEAM" ? { teamId: entityId } : { playerId: entityId }
  // The place of a part comes from what is saved: one being filled in for the first time stays where it was started.
  const stored = page.content!
  const part = (key: LongPart) => ({
    editing: editing === key,
    onEdit: canEdit ? () => onEdit(key) : undefined,
    onDone: () => onEdit(null),
  })
  const parts = [
    kind === "TEAM" && {
      filled: content.roster.length > 0 || editing === "roster",
      node: (
        <div key="roster" data-spot="roster" className="pfe-block">
          {content.roster.length > 0 || editing === "roster" ? (
            <div className="@container/profile-fields">
              <ProfileRoster
                value={content.roster}
                pageId={page.id}
                disabled={!canEdit}
                adding={!content.roster.length}
                onCancel={() => onEdit(null)}
                onChange={(roster) => set({ roster })}
              />
            </div>
          ) : (
            canEdit && <EntryPart title="Đội hình" empty {...part("roster")} form={() => null} children={null} />
          )}
        </div>
      ),
    },
    {
      filled: !!stored.biography,
      node: (
        <div key="biography" data-spot="biography" className="pfe-block">
          <EntryPart
            title="Giới thiệu"
            empty={!content.biography}
            {...part("biography")}
            form={() => (
              <Textarea
                aria-label="Giới thiệu"
                rows={6}
                maxLength={10000}
                value={content.biography ?? ""}
                onChange={(event) => set({ biography: event.target.value })}
              />
            )}
          >
            <p className="type-body max-w-prose whitespace-pre-wrap">{content.biography}</p>
          </EntryPart>
        </div>
      ),
    },
    (kind === "TEAM" || kind === "PLAYER") && {
      filled: stored.achievements.length > 0,
      node: (
        <div key="achievements" data-spot="achievements" className="pfe-block">
          <EntryPart
            title="Thành tích ghi tay"
            empty={!content.achievements.length}
            {...part("achievements")}
            form={() => (
              <AchievementsForm
                context={context}
                value={content.achievements}
                onChange={(achievements) => set({ achievements })}
              />
            )}
          >
            <Lines content={content} list="achievements" />
          </EntryPart>
        </div>
      ),
    },
    {
      filled: stored.history.length > 0,
      node: (
        <div key="history" data-spot="history" className="pfe-block">
          <EntryPart
            title={isIndividualProfile(kind) ? "Sự nghiệp" : "Lịch sử"}
            empty={!content.history.length}
            {...part("history")}
            form={() => (
              <HistoryForm
                kind={kind}
                context={context}
                value={content.history}
                onChange={(history) => set({ history })}
              />
            )}
          >
            <Lines content={content} list="history" />
          </EntryPart>
        </div>
      ),
    },
    plays && {
      filled: true,
      node: (
        <TournamentsPart
          key="tournaments"
          kind={kind as "TEAM" | "PLAYER"}
          entityId={entityId}
          actorKey={actorKey}
          name={content.name}
          open={showTournaments}
        />
      ),
    },
    (kind === "ORGANIZATION" || kind === "CIRCUIT") && {
      filled: true,
      node: <OrganizationCompetitions key="competitions" organizationId={page.id} actorKey={actorKey} kind={kind} />,
    },
    kind === "ORGANIZATION" && {
      filled: true,
      node: <OwnedTeams key="teams" organizationId={page.id} actorKey={actorKey} />,
    },
    {
      filled: stored.sources.length > 0,
      node: (
        <div key="sources" data-spot="sources" className="pfe-block">
          <EntryPart
            title="Nguồn"
            empty={!content.sources.length}
            {...part("sources")}
            form={() => <SourcesForm value={content.sources} onChange={(sources) => set({ sources })} />}
          >
            <Lines content={content} list="sources" />
          </EntryPart>
        </div>
      ),
    },
  ].filter((entry) => !!entry)
  return (
    <>
      <section className="pfe-block space-y-3" aria-label="Kênh">
        <h2 className="type-section-title">Kênh</h2>
        <ProfileLinks
          links={content.links}
          name={content.name}
          onChange={canEdit ? (links) => set({ links }) : undefined}
        />
      </section>
      {kind === "TEAM" && !content.roster.length && !!lineup?.lineup.length && (
        <LatestLineup team={lineup} actorKey={actorKey} onKeep={canEdit ? (roster) => set({ roster }) : undefined} />
      )}
      {isIndividualProfile(kind) && <ProfileTeams pageId={page.id} actorKey={actorKey} />}
      {parts.filter((entry) => entry.filled).map((entry) => entry.node)}
      <div className="ent-starters">{parts.filter((entry) => !entry.filled).map((entry) => entry.node)}</div>
    </>
  )
}

/** Who played for a team last, each a click from their own profile, and the quickest start for a roster of its own. */
function LatestLineup({
  team,
  actorKey,
  onKeep,
}: {
  team: TeamDirectoryEntry
  actorKey: string
  onKeep?: (roster: ProfileMember[]) => void
}) {
  const ids = team.lineup.map((member) => member.playerId)
  const pages = useQuery({
    queryKey: pageKeys.directory.profilesOf(actorKey, "PLAYER", ids),
    queryFn: ({ signal }) => directoryApi.profiles({ kind: "PLAYER", entityIds: ids, size: ids.length }, signal),
    enabled: !!onKeep,
    staleTime: 30_000,
  })
  const pageOf = (playerId: string) => pages.data?.items.find((page) => page.entityId === playerId)?.id
  return (
    <section className="pfe-block space-y-3" aria-label="Đội hình gần nhất">
      <div className="flex min-h-8 flex-wrap items-center gap-x-3 gap-y-2">
        <h2 className="type-section-title min-w-0 flex-1">Đội hình ở {team.lineupTournament?.name}</h2>
        {onKeep && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={!pages.data}
            onClick={() => onKeep(rosterOfLineup(team.lineup, pageOf))}
          >
            Dùng làm đội hình
          </Button>
        )}
      </div>
      <ul className="pfe-mates">
        {team.lineup.map((member) => (
          <li key={member.playerId}>
            <Link to={`${PART_PATHS.people}?record=${member.playerId}`} className="pfe-mate">
              <span className="pfe-lane">{member.lane ? <LaneIcon lane={member.lane} size={18} /> : null}</span>
              <span className="min-w-0">
                <span className="type-label block truncate">{playerName(member.name)}</span>
                <span className="type-meta block truncate">
                  {[member.lane ? LANE_LABELS[member.lane].name : "", member.status === "SUBSTITUTE" ? "dự bị" : ""]
                    .filter(Boolean)
                    .join(", ") || "Chưa rõ vị trí"}
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}

/** The tournaments of a team or a player are read one by one, so they wait until someone asks for them. */
function TournamentsPart({
  open,
  name,
  ...of
}: {
  kind: "TEAM" | "PLAYER"
  entityId: string
  actorKey: string
  name: string
  open: boolean
}) {
  const [shown, setShown] = useState(open)
  return (
    <div className="pfe-block" data-spot="tournaments">
      {shown ? (
        <RecordTournaments {...of} profileName={name} />
      ) : (
        <button
          type="button"
          aria-expanded={false}
          className="pfe-more type-section-title"
          onClick={() => setShown(true)}
        >
          Các giải đã dự <ChevronDown aria-hidden className="size-4" />
        </button>
      )}
    </div>
  )
}
