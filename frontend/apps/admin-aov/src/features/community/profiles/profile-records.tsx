import type { ReactNode } from "react"
import { BookOpenText, History, Plus, Trophy } from "lucide-react"
import type {
  ProfileAchievement,
  ProfileContent,
  ProfileHistory,
  ProfileKind,
  ProfileSource,
} from "@aov/community-contracts"
import { Button } from "@aov/ui/components/button"
import { useActorKey } from "@/features/esports/data/use-esports-data"
import { PageReferencePicker } from "../components/page-reference-picker"
import { ProfileAchievementRank } from "../components/profile-achievement-rank"
import { CompactEntry, Field } from "../components/profile-form-primitives"
import { TournamentPicker } from "../components/tournament-picker"

type List<T> = { value: T[]; onChange: (value: T[]) => void }

/** A list whose entries each open their own form. One just added stands open, and an empty list starts with one. */
function Entries<T extends object>({
  value,
  onChange,
  blank,
  add,
  children,
}: List<T> & {
  blank: T
  add: string
  children: (entry: T, change: (patch: Partial<T>) => void, remove: () => void) => ReactNode
}) {
  const rows = value.length ? value : [blank]
  return (
    <>
      {rows.map((entry, at) => (
        <div key={at}>
          {children(
            entry,
            (patch) => onChange(rows.map((own, index) => (index === at ? { ...own, ...patch } : own))),
            () => onChange(value.filter((_, index) => index !== at)),
          )}
        </div>
      ))}
      {value.length > 0 && (
        <Button type="button" variant="outline" size="sm" onClick={() => onChange([...value, blank])}>
          <Plus /> {add}
        </Button>
      )}
    </>
  )
}

const written = (value: string) => value || null

/** What happened to a profile over the years, or what a person has done. */
export function HistoryForm({
  kind,
  context,
  ...list
}: List<ProfileHistory> & { kind: ProfileKind; context?: { teamId?: string; playerId?: string } }) {
  const actorKey = useActorKey()
  const person = kind === "PLAYER" || kind === "PERSON"
  return (
    <Entries {...list} blank={{ title: "" }} add="Thêm mốc">
      {(entry, change, remove) => (
        <CompactEntry title={entry.title} meta={historyMeta(entry)} icon={History} onRemove={remove}>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field
              label={person ? "Sự kiện hoặc đội *" : "Sự kiện *"}
              value={entry.title}
              onChange={(event) => change({ title: event.target.value })}
            />
            <Field
              label={person ? "Vai trò" : "Mô tả ngắn"}
              value={entry.role ?? ""}
              onChange={(event) => change({ role: written(event.target.value) })}
            />
            <PageReferencePicker
              label={person ? "Đội hoặc tổ chức" : "Hồ sơ liên quan"}
              value={entry.relatedPageId}
              actorKey={actorKey}
              canWrite
              onSelect={(page) => change({ relatedPageId: page?.id ?? null })}
            />
            <TournamentPicker
              label="Giải đấu"
              value={entry.tournamentId}
              context={context}
              onChange={(tournamentId) => change({ tournamentId: written(tournamentId) })}
            />
            <Field
              label="Từ ngày"
              type="date"
              value={entry.startsOn ?? ""}
              onChange={(event) => change({ startsOn: written(event.target.value) })}
            />
            <Field
              label="Đến ngày"
              type="date"
              value={entry.endsOn ?? ""}
              onChange={(event) => change({ endsOn: written(event.target.value) })}
            />
            <Field
              label="Nguồn"
              type="url"
              value={entry.sourceUrl ?? ""}
              onChange={(event) => change({ sourceUrl: written(event.target.value) })}
            />
          </div>
        </CompactEntry>
      )}
    </Entries>
  )
}

export function AchievementsForm({
  context,
  ...list
}: List<ProfileAchievement> & { context?: { teamId?: string; playerId?: string } }) {
  return (
    <Entries {...list} blank={{ title: "", placement: "" }} add="Thêm thành tích">
      {(entry, change, remove) => (
        <CompactEntry title={entry.title} meta={achievementMeta(entry)} icon={Trophy} onRemove={remove}>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field
              label="Giải hoặc danh hiệu *"
              value={entry.title}
              onChange={(event) => change({ title: event.target.value })}
            />
            <Field
              label="Thứ hạng hoặc giải thưởng *"
              value={entry.placement}
              onChange={(event) => change({ placement: event.target.value })}
            />
            <ProfileAchievementRank value={entry} onChange={change} />
            <TournamentPicker
              value={entry.tournamentId}
              context={context}
              onChange={(tournamentId) => change({ tournamentId: written(tournamentId) })}
            />
            <Field
              label="Ngày"
              type="date"
              value={entry.date ?? ""}
              onChange={(event) => change({ date: written(event.target.value) })}
            />
            <Field
              label="Nguồn"
              type="url"
              value={entry.sourceUrl ?? ""}
              onChange={(event) => change({ sourceUrl: written(event.target.value) })}
            />
          </div>
        </CompactEntry>
      )}
    </Entries>
  )
}

export function SourcesForm(list: List<ProfileSource>) {
  return (
    <Entries {...list} blank={{ label: "", url: "" }} add="Thêm nguồn">
      {(entry, change, remove) => (
        <CompactEntry title={entry.label} meta={entry.url} icon={BookOpenText} onRemove={remove}>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field
              label="Tên nguồn *"
              value={entry.label}
              onChange={(event) => change({ label: event.target.value })}
            />
            <Field
              label="Đường dẫn *"
              type="url"
              value={entry.url}
              onChange={(event) => change({ url: event.target.value })}
            />
            <Field
              label="Ngày đối chiếu"
              type="date"
              value={entry.checkedOn ?? ""}
              onChange={(event) => change({ checkedOn: written(event.target.value) })}
            />
          </div>
        </CompactEntry>
      )}
    </Entries>
  )
}

const day = (value?: string | null) => value?.split("-").reverse().join("/")
const historyMeta = ({ role, startsOn, endsOn }: ProfileHistory) =>
  [role, [day(startsOn), day(endsOn)].filter(Boolean).join(" – ")].filter(Boolean).join(", ")
const achievementMeta = ({ placement, date }: ProfileAchievement) => [placement, day(date)].filter(Boolean).join(", ")

/** The entries of a list as they read, a line each. */
export function Lines({ content, list }: { content: ProfileContent; list: "history" | "achievements" | "sources" }) {
  const lines =
    list === "history"
      ? content.history.map((entry) => ({ title: entry.title, meta: historyMeta(entry), url: entry.sourceUrl }))
      : list === "achievements"
        ? content.achievements.map((entry) => ({
            title: entry.title,
            meta: achievementMeta(entry),
            url: entry.sourceUrl,
          }))
        : content.sources.map((entry) => ({
            title: entry.label,
            meta: entry.checkedOn ? `Đối chiếu ${day(entry.checkedOn)}` : "",
            url: entry.url,
          }))
  return (
    <ul className="pfe-lines">
      {lines.map((line, at) => (
        <li key={at} className="type-body">
          {line.url ? (
            <a
              href={line.url}
              target="_blank"
              rel="noreferrer"
              title="Mở nguồn"
              className="underline-offset-4 hover:underline"
            >
              {line.title}
            </a>
          ) : (
            line.title
          )}
          {line.meta && <span className="type-meta">{line.meta}</span>}
        </li>
      ))}
    </ul>
  )
}
