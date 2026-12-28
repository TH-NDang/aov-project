import { Link } from "react-router"
import { useQuery } from "@tanstack/react-query"
import {
  isIndividualProfile,
  regionOfCountry,
  type CareerStatus,
  type CompetitiveRegion,
  type Lane,
  type PlayerDirectoryEntry,
  type TeamDirectoryEntry,
  type TeamDivision,
} from "@aov/community-contracts"
import { LocalMoney } from "@aov/ui/components/local-money"
import { MetaFacts } from "@aov/ui/components/meta-facts"
import { playerName } from "@aov/ui/lib/player-name"
import { Fact, FactSelect, FactText } from "@/components/fact-fields"
import { Monogram } from "@/features/esports/components/primitives"
import { initials } from "@/features/esports/model/game-view"
import { tournamentPath, type Access } from "@/features/esports/pages/esports-shell"
import { CAREER_STATUSES, TEAM_DIVISIONS } from "@/features/tournaments/components/tournament-metadata"
import { COMPETITIVE_REGION_OPTIONS, competitiveRegionName } from "@/features/tournaments/model/competitive-regions"
import { parseTeamAliases } from "@/features/tournaments/model/registry-form-model"
import { LANE_LABELS, LANE_ORDER } from "@/lib/lanes"
import { pageKeys } from "../api/page-api"
import { ProfileCountry } from "../components/profile-country"
import { ProfileCountryPicker } from "../components/profile-country-picker"
import { ProfilePersonRoles } from "../components/profile-person-roles"
import { directoryApi, useHeroPortraits, yearRange } from "../directory/directory-api"
import { findProfileCountry } from "../model/profile-country-options"
import { PART_PATHS } from "../model/profile-lists"
import { FactPage } from "./fact-page"
import type { OpenedProfile, ProfileDraft } from "./use-profile-draft"

/** What a profile is in a few words, each changed by clicking it. What the tournaments work out is only read. */
export function ProfileFacts({
  opened: { page, record },
  draft,
  standing,
  access: { actorKey },
  canEdit,
}: {
  opened: OpenedProfile
  draft: ProfileDraft
  standing?: TeamDirectoryEntry | PlayerDirectoryEntry | null
  access: Access
  canEdit: boolean
}) {
  const { kind } = page
  const { content, set } = draft
  const person = isIndividualProfile(kind)
  return (
    <dl className="fct-list">
      <FactText
        label={kind === "PLAYER" ? "Tên thi đấu" : "Tên"}
        spot="name"
        value={content.name}
        onChange={canEdit ? (name) => set({ name }) : undefined}
      >
        {kind === "PLAYER" ? playerName(content.name) : content.name}
      </FactText>
      {!person && (
        <FactText
          label="Tên viết tắt"
          value={content.shortName ?? ""}
          onChange={canEdit ? (shortName) => set({ shortName: shortName || null }) : undefined}
        />
      )}
      {person && (
        <Fact label={kind === "PLAYER" ? "Kiêm nhiệm" : "Vai trò"} spot="roles">
          <ProfilePersonRoles
            bare
            required={kind === "PERSON"}
            value={content.personRoles}
            disabled={!canEdit}
            onChange={(personRoles) => set({ personRoles })}
          />
        </Fact>
      )}
      {record && <RecordNames draft={draft} kind={kind} canEdit={canEdit} />}
      <Fact label="Quốc gia" spot="country">
        {canEdit ? (
          <ProfileCountryPicker
            bare
            value={content.country}
            onChange={(country) => set({ country: country || null })}
          />
        ) : (
          <>
            <ProfileCountry country={content.country} />
            {findProfileCountry(content.country)?.name ?? content.country}
          </>
        )}
      </Fact>
      {record && kind === "TEAM" && <TeamFacts draft={draft} canEdit={canEdit} />}
      {record && kind === "PLAYER" && <PlayerFacts draft={draft} canEdit={canEdit} />}
      {kind === "TEAM" && (
        <FactPage
          label="Tổ chức chủ quản"
          kind="ORGANIZATION"
          value={content.organizationId}
          actorKey={actorKey}
          onChange={canEdit ? (organizationId) => set({ organizationId }) : undefined}
        />
      )}
      {kind === "CIRCUIT" && (
        <FactPage
          label="Dùng kênh của"
          kind="ORGANIZATION"
          canCreate={false}
          value={content.channelOrganizationId}
          actorKey={actorKey}
          onChange={canEdit ? (channelOrganizationId) => set({ channelOrganizationId }) : undefined}
        />
      )}
      {(kind === "ORGANIZATION" || kind === "CIRCUIT") && (
        <UnitStanding pageId={page.id} actorKey={actorKey} noun={kind === "CIRCUIT" ? "mùa" : "giải"} />
      )}
      {standing && ("wins" in standing ? <TeamStanding team={standing} /> : <PlayerStanding player={standing} />)}
    </dl>
  )
}

type Part = { draft: ProfileDraft; canEdit: boolean }

const names = (list?: string[]) => (list ?? []).join(", ")

function RecordNames({ draft: { fields, setFields }, kind, canEdit }: Part & { kind: string }) {
  return (
    <>
      {kind === "PLAYER" && (
        <FactText
          label="Tên thật"
          value={fields?.fullName ?? ""}
          onChange={canEdit ? (fullName) => setFields({ fullName }) : undefined}
        />
      )}
      <FactText
        label="Tên khác"
        spot="aliases"
        maxLength={2000}
        placeholder="Cách nhau bằng dấu phẩy"
        value={names(fields?.aliases)}
        onChange={canEdit ? (value) => setFields({ aliases: parseTeamAliases(value) }) : undefined}
      />
    </>
  )
}

/** The league a team plays in now, which it represents at international events (ADR-051), and who plays in it. */
function TeamFacts({ draft: { content, fields, setFields }, canEdit }: Part) {
  const suggested = canEdit && !fields?.region ? regionOfCountry(findProfileCountry(content.country)?.code) : null
  return (
    <>
      <FactSelect
        label="Khu vực thi đấu"
        empty="Chưa chọn"
        value={fields?.region ?? ""}
        options={COMPETITIVE_REGION_OPTIONS.map(({ id, name }) => [id, name] as const)}
        onChange={canEdit ? (region) => setFields({ region: (region || null) as CompetitiveRegion | null }) : undefined}
      >
        {suggested && (
          <button
            type="button"
            className="type-meta underline underline-offset-4"
            onClick={() => setFields({ region: suggested })}
          >
            Dùng {competitiveRegionName(suggested)}
          </button>
        )}
      </FactSelect>
      <FactSelect
        label="Đội nam hay nữ"
        empty="Chưa chọn"
        value={fields?.division ?? ""}
        options={Object.entries(TEAM_DIVISIONS)}
        onChange={
          canEdit ? (division) => setFields({ division: (division || null) as TeamDivision | null }) : undefined
        }
      />
    </>
  )
}

function PlayerFacts({ draft: { fields, setFields }, canEdit }: Part) {
  const heroes = fields?.signatureHeroes ?? []
  const portrait = useHeroPortraits(heroes.length > 0)
  return (
    <>
      <FactText
        label="Ngày sinh"
        type="date"
        value={fields?.birthDate ?? ""}
        onChange={canEdit ? (birthDate) => setFields({ birthDate: birthDate || null }) : undefined}
      >
        {fields?.birthDate?.split("-").reverse().join("/")}
      </FactText>
      <FactSelect
        label="Vị trí"
        spot="lane"
        value={fields?.lane ?? ""}
        options={LANE_ORDER.map((lane) => [lane, LANE_LABELS[lane].name] as const)}
        onChange={canEdit ? (lane) => setFields({ lane: (lane || null) as Lane | null }) : undefined}
      />
      <FactSelect
        label="Trạng thái"
        spot="careerStatus"
        empty={null}
        value={fields?.careerStatus ?? "UNKNOWN"}
        options={Object.entries(CAREER_STATUSES)}
        onChange={canEdit ? (status) => setFields({ careerStatus: status as CareerStatus }) : undefined}
      />
      <FactText
        label="Tướng tủ"
        maxLength={2000}
        placeholder="Capheny, Violet, Elsu"
        value={names(heroes)}
        onChange={canEdit ? (value) => setFields({ signatureHeroes: parseTeamAliases(value) }) : undefined}
      >
        <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
          {heroes.map((hero) => (
            <span key={hero} className="inline-flex items-center gap-1.5 capitalize">
              {portrait(hero) && <img src={portrait(hero)} alt="" className="size-6 rounded-full object-cover" />}
              {hero}
            </span>
          ))}
        </span>
      </FactText>
    </>
  )
}

function TeamStanding({ team }: { team: TeamDirectoryEntry }) {
  if (!team.tournaments) return null
  return (
    <Fact label="Thành tích">
      <Figures>
        {[
          [team.tournaments, "giải"],
          [team.titles, "vô địch"],
          [`${team.wins}–${team.losses}`, "thắng thua"],
        ]}
      </Figures>
      {!!team.prizeUsd && <LocalMoney amounts={[{ amount: team.prizeUsd, currency: "USD" }]} compact />}
    </Fact>
  )
}

function PlayerStanding({ player: { latestTeam, tournaments, titles } }: { player: PlayerDirectoryEntry }) {
  return (
    <>
      {latestTeam && (
        <Fact label="Đội gần nhất">
          <Link
            to={`${PART_PATHS.teams}?record=${latestTeam.id}`}
            className="inline-flex min-w-0 items-center gap-2 underline-offset-4 hover:underline"
          >
            <span aria-hidden className="flex">
              <Monogram
                url={latestTeam.logoUrl}
                darkUrl={latestTeam.logoDarkUrl}
                label={latestTeam.name}
                text={(latestTeam.shortName || initials(latestTeam.name)).slice(0, 3)}
                size={24}
                className="rounded"
              />
            </span>
            {latestTeam.name}
          </Link>
        </Fact>
      )}
      {tournaments > 0 && (
        <Fact label="Thành tích">
          <Figures>
            {[
              [tournaments, "giải"],
              [titles, "vô địch"],
            ]}
          </Figures>
        </Fact>
      )}
    </>
  )
}

/** Counts with what they count; a count of nothing is not said. */
const Figures = ({ children }: { children: readonly (readonly [number | string, string])[] }) => (
  <MetaFacts facts={children.map(([value, noun]) => !!value && { key: noun, value: `${value} ${noun}` })} />
)

function UnitStanding({ pageId, actorKey, noun }: { pageId: string; actorKey: string; noun: string }) {
  const stats = useQuery({
    queryKey: pageKeys.directory.competitionPageStats(actorKey),
    queryFn: ({ signal }) => directoryApi.competitionPages(signal),
    staleTime: 60_000,
    select: (entries) => entries.find((entry) => entry.pageId === pageId),
  })
  const own = stats.data
  if (!own?.tournaments) return null
  return (
    <>
      <Fact label={noun === "mùa" ? "Các mùa" : "Đã tổ chức"}>
        {own.tournaments} {noun}
        {own.firstYear ? `, ${yearRange(own.firstYear, own.lastYear)}` : ""}
      </Fact>
      {own.latestTournament && (
        <Fact label="Gần nhất">
          <Link to={tournamentPath(own.latestTournament.id)} className="underline-offset-4 hover:underline">
            {own.latestTournament.name}
          </Link>
        </Fact>
      )}
    </>
  )
}
