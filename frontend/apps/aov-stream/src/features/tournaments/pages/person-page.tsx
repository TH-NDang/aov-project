import { useState } from "react"
import { Navigate, useParams } from "react-router"
import { useQuery } from "@tanstack/react-query"
import { useArrived } from "@aov/ui/hooks/use-arrived"
import { personRoleLabels, type PersonRole } from "@aov/community-contracts"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { personRoleEnglish } from "../../../components/community-ui"
import { FoldButton } from "../../../components/fold-button"
import { PostSpotlight } from "../../../components/post-spotlight"
import { GoLink } from "../../../components/go-link"
import { PageHead } from "../../../components/page-head"
import { PlayerMark } from "../../../components/player-mark"
import { StreamImage } from "../../../components/stream-image"
import { StreamShell } from "../../../components/stream-shell"
import { PageBar } from "../../../components/page-bar"
import { PageSkeleton } from "../../../components/page-skeleton"
import { EntityFollowButton, useEntityFollow } from "../../../components/entity-follow"
import { StreamShareButton } from "../../../components/stream-share-button"
import { useStreamLocale } from "../../../components/stream-locale"
import { pageByIdQuery } from "../../../lib/community-queries"
import { eventFamilies } from "../../../lib/event-families"
import { personProfile, type PersonProfile } from "../../../lib/participant-model"
import { TEAMS_PATH } from "../../../lib/people-lists"
import { personCompetitionsQuery } from "../../../lib/tournament-api"
import { ParticipantMissing, Part, SeasonLine } from "../components/participant-parts"
import { StreamHead } from "../../../components/stream-head"
import { TeamName } from "../../../components/team-name"
import { STREAM_SITE_NAME } from "../../../lib/stream-head"

/** Competitions shown before the rest unfold. */
const SEASONS = 12

/**
 * A caster, a host, a coach or an analyst as the published competitions show them. `id` is the one of their profile
 * page, which opens instead once it is published.
 */
export function PersonPage() {
  const { id = "" } = useParams()
  const { text } = useStreamLocale()
  const page = useQuery(pageByIdQuery(id))
  const competitions = useQuery(personCompetitionsQuery(id))
  const waiting = competitions.isPending || page.isPending
  // What replaces the skeleton fades in rather than jumping into place.
  const arrived = useArrived(waiting)
  if (page.data) return <Navigate to={`/pages/${page.data.code}`} replace />
  const profile = competitions.data ? personProfile(competitions.data, id) : null
  return (
    <StreamShell bar={<PageBar title={text("Nhân sự", "Staff")} name={profile?.name} up={TEAMS_PATH} />}>
      <StreamHead
        title={
          profile
            ? text(`${profile.name} — Nhân sự · ${STREAM_SITE_NAME}`, `${profile.name} — Staff · ${STREAM_SITE_NAME}`)
            : text(`Nhân sự — ${STREAM_SITE_NAME}`, `Staff — ${STREAM_SITE_NAME}`)
        }
        description={
          profile
            ? text(
                `${profile.name}, nhân sự các giải Liên Quân Mobile: vai trò và các mùa giải đã tham gia.`,
                `${profile.name}, Arena of Valor tournament staff: roles and seasons worked.`,
              )
            : undefined
        }
        noindex={!profile && competitions.isSuccess && !page.isPending}
      />
      <div className="cp-container pt-page" data-arrived={arrived || undefined}>
        {waiting ? (
          <PageSkeleton shape="profile" label={text("Đang tải nhân sự", "Loading the person")} />
        ) : competitions.isError ? (
          <div className="hub-state" role="alert">
            <h1>{text("Chưa tải được nhân sự", "The person could not be loaded")}</h1>
            <p>{competitions.error.message}</p>
            <button type="button" className="cp-button" onClick={() => void competitions.refetch()}>
              {text("Thử lại", "Retry")}
            </button>
          </div>
        ) : profile ? (
          <PersonBody profile={profile} />
        ) : (
          <ParticipantMissing
            title={text("Nhân sự chưa có giải được công bố", "The person has no published tournament yet")}
            back={text("Xem nhân sự", "See staff")}
            to="/people"
          />
        )}
      </div>
    </StreamShell>
  )
}

function PersonBody({ profile }: { profile: PersonProfile }) {
  const { text, languageTag } = useStreamLocale()
  const layout = usePageLayout()
  const [open, setOpen] = useState(false)
  const { name, roles, seasons } = profile
  const { id = "" } = useParams()
  const followers = useEntityFollow("people", id)
  const roleName = (role: PersonRole) => text(personRoleLabels[role], personRoleEnglish[role])
  const team = seasons.find((season) => season.team)
  // A wildcard or a show match counts and stands with its main event.
  const events = eventFamilies(seasons, (season) => season.view)
  const shown = open ? events : events.slice(0, SEASONS)
  return (
    <>
      <PageHead
        tint={name}
        lights={team?.team ? [{ src: team.team.logoUrl, darkSrc: team.team.logoDarkUrl, at: "left" }] : []}
        up={{ to: TEAMS_PATH, name: text("Đội và tuyển thủ", "Teams and players") }}
        mark={<PlayerMark name={name} size={layout === "compact" ? 76 : 104} round />}
        kicker={roles.map(roleName).join(", ")}
        title={name}
        smallMark={<PlayerMark name={name} size={28} round />}
        lines={
          team?.team && (
            <p className="ph-line">
              <GoLink className="hub-go-pill pt-head-team" to={`/teams/${team.teamId}`}>
                <StreamImage
                  src={team.team.logoUrl}
                  darkSrc={team.team.logoDarkUrl}
                  logo
                  name={team.team.shortName || team.team.name}
                />
                <TeamName team={team.team} />
              </GoLink>
            </p>
          )
        }
        figures={[
          {
            value: events.length.toLocaleString(languageTag),
            label: text("giải đã tham gia", events.length === 1 ? "tournament" : "tournaments"),
          },
          ...(followers.data?.followers
            ? [
                {
                  value: followers.data.followers.toLocaleString(languageTag),
                  label: text("người theo dõi", followers.data.followers === 1 ? "follower" : "followers"),
                },
              ]
            : []),
        ]}
        actions={
          <>
            <StreamShareButton />
            <EntityFollowButton kind="people" id={id} name={name} />
          </>
        }
      />
      <PostSpotlight about={`person:${id}`} name={name} />
      <Part title={text("Giải đã tham gia", "Tournaments")} note={events.length.toLocaleString(languageTag)}>
        <ul className="pt-seasons">
          {shown.flatMap(({ head, parts }) =>
            [head, ...parts].map((season) => (
              <SeasonLine key={season.view.id} view={season.view} main={season === head ? undefined : head.view}>
                {season.roles.map(({ role, title }) => (
                  <span key={role}>{title || roleName(role)}</span>
                ))}
                {season.matches > 0 && (
                  <span>
                    {text(`${season.matches} trận`, `${season.matches} ${season.matches === 1 ? "match" : "matches"}`)}
                  </span>
                )}
                {season.team && season.teamId && (
                  <GoLink plain to={`/teams/${season.teamId}`}>
                    <StreamImage
                      src={season.team.logoUrl}
                      darkSrc={season.team.logoDarkUrl}
                      logo
                      name={season.team.shortName || season.team.name}
                    />
                    {season.team.shortName || season.team.name}
                  </GoLink>
                )}
              </SeasonLine>
            )),
          )}
        </ul>
        <FoldButton
          fold={{ folds: events.length > SEASONS, open, toggle: () => setOpen(!open) }}
          more={text(`Xem thêm ${events.length - SEASONS} giải`, `Show ${events.length - SEASONS} more`)}
        />
      </Part>
    </>
  )
}
