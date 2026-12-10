import { useMemo, useState, type FormEvent, type ReactNode } from "react"
import { Link } from "react-router"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import {
  CalendarDays,
  ChartNoAxesColumn,
  Clock3,
  Globe,
  ListChecks,
  ListOrdered,
  MessageSquareText,
  Pencil,
  Sparkles,
} from "lucide-react"
import { Button } from "@aov/ui/components/button"
import { Input } from "@aov/ui/components/input"
import { LocalTime } from "@aov/ui/components/local-time"
import { Textarea } from "@aov/ui/components/textarea"
import { cn } from "@aov/ui/lib/utils"
import { backendRequest } from "@/app/auth/session"
import { confirmAction, confirmDiscard } from "@/components/confirm-dialog"
import { SectionHeading, sectionFrame } from "@/components/section-contents"
import { errorMessage, isApiError } from "@/lib/api/errors"
import { createPublishingApi, publishingKeys } from "@/lib/api/publishing-api"
import { heroRatingScale } from "@aov/ui/lib/hero-rating-scale"
import {
  HERO_NOTES,
  RANKING_CAPTURE_DAY,
  RANKING_FIGURES,
  heroNotePoints,
  rankingAmount,
  rankingFigures,
  rankingPercent,
  type HeroRankingReading,
} from "@aov/ui/lib/hero-ranking"
import { marketName } from "@aov/ui/lib/locale-text"
import { usePublicHeroes, type PublicHero } from "@/lib/public-heroes"
import { HeroFace } from "@/features/ranking/ranking-table"
import { selectSkillTranslation, skillLabel } from "../../model/skills/hero-skills"
import { draftHeroNotes } from "../../model/assessment/hero-notes-draft"
import { HeroTraitsView } from "./hero-traits-view"
import {
  TRAITS,
  TRAIT_DETAIL_MAX,
  TRAIT_GROUPS,
  cleanTraits,
  suggestTraits,
  traitDetail,
  withTraitDetail,
  type TraitSuggestion,
} from "../../model/assessment/hero-traits"
import type { Content, HeroNotes, Revision, Skill, Trait, TraitCode } from "@/lib/hero-types"
import { MetaFacts } from "@aov/ui/components/meta-facts"

const api = createPublishingApi(backendRequest)
const NOTE_MAX = 4000
/** Skills of a hero that has none yet; one array, so the suggestions are not worked out again on every render. */
const NO_SKILLS: Skill[] = []
const NOTE_FIELDS = HERO_NOTES.map(([key, label]) => [key, label] as const)
type NoteField = (typeof HERO_NOTES)[number][0]

const skillName = (skill: Skill, locale: string) =>
  `${skillLabel(skill)}: ${selectSkillTranslation(skill, locale)?.name || skill.skillKey}`

/** Saves through the evaluation's own endpoints, then reads the draft again so every part of the page agrees. */
function useEvaluationSave(heroId: string | undefined, revision: Revision | undefined) {
  const client = useQueryClient()
  return async (write: (revision: Revision) => Promise<unknown>) => {
    if (!heroId || !revision) throw new Error("Chưa có bản nháp để lưu.")
    await write(revision)
    client.setQueryData(publishingKeys.preview(heroId, revision.id), await api.read(heroId, revision.id))
    await Promise.all([
      client.invalidateQueries({ queryKey: publishingKeys.revisions(heroId) }),
      client.invalidateQueries({ queryKey: publishingKeys.draftChanges(heroId) }),
      client.invalidateQueries({ queryKey: publishingKeys.heroes }),
    ])
  }
}

function saveError(error: unknown) {
  if (isApiError(error, "HERO_REVISION_VERSION_CONFLICT"))
    return "Bản nháp vừa được lưu ở nơi khác. Tải lại trang để xem bản mới rồi sửa lại."
  return errorMessage(error)
}

export interface HeroEvaluationProps {
  heroId?: string
  revision?: Revision
  content: Content
  locale: string
  editable: boolean
  busy: boolean
  /** Another part of the page is open in its editor. */
  locked: boolean
  onNeedsDraft?: () => void
  /** Shows a skill in the skills section, from the skills a trait lists. */
  onOpenSkill?: (skillKey: string) => void
}

/**
 * The editor's evaluation of a hero (ADR-029), in the Wiki's order: the yes/no traits confirmed from the skill kit,
 * the game's ranked figures readers see beside them, then the strengths, weaknesses and counter tips. The traits and
 * the notes are saved straight into the draft through their own endpoints.
 */
export function HeroEvaluation(props: HeroEvaluationProps) {
  return (
    <div className="min-w-0 space-y-6">
      <HeroTraitsSection {...props} />
      {props.heroId && <HeroRankingSection heroId={props.heroId} />}
      <HeroNotesSection {...props} />
    </div>
  )
}

/** The ranked figures of the hero, read from the in-game boards for the Wiki's default market. */
function useHeroRanking(heroId: string | undefined, enabled = true) {
  return useQuery({
    queryKey: publishingKeys.rankingReading(heroId),
    queryFn: () => api.ranking(heroId!),
    enabled: !!heroId && enabled,
    staleTime: 60000,
    retry: false,
  })
}

/** Another hero named by the figures, as a chip with its face that opens its page here. */
function CounterChip({ heroId, code, hero }: { heroId: string | null; code: string; hero?: PublicHero }) {
  const name = hero?.name ?? code
  const body = (
    <>
      <HeroFace
        code={code}
        name={name}
        heads={hero?.head ? new Map([[code, hero.head]]) : undefined}
        className="size-7 rounded-full"
      />
      {name}
    </>
  )
  const chip = "inline-flex min-h-9 items-center gap-1.5 rounded-full border py-0.5 pr-2.5 pl-0.5 text-sm"
  if (!heroId) return <span className={chip}>{body}</span>
  return (
    <Link
      to={`/hero/${heroId}`}
      className={cn(
        chip,
        "transition-colors hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring outline-none",
      )}
    >
      {body}
    </Link>
  )
}

/** The hero's row on the in-game ranking board, laid out as the Wiki's card: rates, figures, matchups and source. */
function RankingCard({ reading }: { reading: HeroRankingReading }) {
  const snapshot = reading.snapshot!
  const entry = reading.entry!
  const heroes = usePublicHeroes((list) => new Map(list.map((hero) => [hero.code, hero])), !!entry.counters.length)
  const figures = rankingFigures(entry)
  const rates: [string, ReactNode][] = [
    ["Tỷ lệ thắng", rankingPercent(entry.winRate, "vi-VN")],
    ["Tỷ lệ chọn", rankingPercent(entry.pickRate, "vi-VN")],
    ["Tỷ lệ cấm", rankingPercent(entry.banRate, "vi-VN")],
  ]
  // The tier leads, in the accent colour, when the board gives one.
  if (entry.tier) rates.unshift(["Hạng sức mạnh", <span className="text-primary">{entry.tier}</span>])
  // Two figures a row on a phone, as many as fit from there.
  const list = "grid grid-cols-2 gap-x-4 gap-y-2.5 @min-[560px]:grid-cols-[repeat(auto-fill,minmax(140px,1fr))]"
  return (
    <article aria-label="Số liệu đấu hạng" className="grid gap-3 rounded-xl bg-muted/50 px-4 py-3.5">
      <dl className={list}>
        {rates.map(([label, value]) => (
          <div key={label}>
            <dt className="type-meta">{label}</dt>
            <dd className="text-sm font-semibold tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
      {figures.length > 0 && (
        <dl className={cn(list, "border-t pt-3")}>
          {figures.map((figure) => (
            <div key={figure.metric}>
              <dt className="type-meta">{RANKING_FIGURES[figure.metric]![0]}</dt>
              <dd className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                <span className="text-sm font-semibold tabular-nums">{rankingAmount(figure.value, "vi-VN")}</span>
                {figure.rank != null && (
                  <span className="type-meta tabular-nums">
                    hạng {figure.rank}/{figure.of}
                  </span>
                )}
              </dd>
            </div>
          ))}
        </dl>
      )}
      {entry.counters.length > 0 && (
        <div className="grid gap-2">
          <p className="type-meta">Thắng nhiều hơn khi gặp</p>
          <div className="flex flex-wrap gap-1.5">
            {entry.counters.map((counter) => (
              <CounterChip
                key={counter.heroCode}
                heroId={counter.heroId}
                code={counter.heroCode}
                hero={heroes.data?.get(counter.heroCode)}
              />
            ))}
          </div>
        </div>
      )}
      <p className="type-meta">
        <MetaFacts
          facts={[
            {
              key: "mode",
              icon: <ListOrdered aria-hidden />,
              value: `Bảng xếp hạng trong game: ${snapshot.modeLabel}`,
            },
            {
              key: "server",
              icon: <Globe aria-hidden />,
              value: `Máy chủ ${marketName(snapshot.regionCode, "vi-VN")}`,
            },
            {
              key: "day",
              icon: <CalendarDays aria-hidden />,
              value: (
                <>
                  Chụp ngày{" "}
                  <LocalTime
                    value={snapshot.capturedAt}
                    sourceTimeZone={snapshot.sourceTimeZone}
                    format={RANKING_CAPTURE_DAY}
                  />
                </>
              ),
            },
            snapshot.periodLabel && { key: "period", icon: <Clock3 aria-hidden />, value: snapshot.periodLabel },
          ]}
        />
      </p>
    </article>
  )
}

/** The figures readers see under the traits on the Wiki; they come from the ranking page, so there is no pencil here. */
function HeroRankingSection({ heroId }: { heroId: string }) {
  const ranking = useHeroRanking(heroId)
  const snapshot = ranking.data?.snapshot
  return (
    <Frame
      title="Số liệu đấu hạng"
      icon={ChartNoAxesColumn}
      editing={false}
      actions={
        <Button asChild variant="ghost" size="sm" className="h-8">
          <Link to="/ranking">Mở thống kê</Link>
        </Button>
      }
    >
      {ranking.isPending ? (
        <p className="type-body text-muted-foreground">Đang đọc số liệu đấu hạng…</p>
      ) : ranking.isError ? (
        <p role="alert" className="type-body text-destructive">
          {errorMessage(ranking.error)}
        </p>
      ) : snapshot && ranking.data.entry ? (
        <RankingCard reading={ranking.data} />
      ) : (
        <p className="type-body text-muted-foreground">
          {snapshot ? (
            <>
              Bảng {snapshot.modeLabel} chụp ngày{" "}
              <LocalTime
                value={snapshot.capturedAt}
                sourceTimeZone={snapshot.sourceTimeZone}
                format={RANKING_CAPTURE_DAY}
              />{" "}
              chưa có tướng này. Wiki không hiện phần này.
            </>
          ) : (
            "Chưa có bảng đấu hạng đã xác nhận. Wiki không hiện phần này."
          )}
        </p>
      )}
    </Frame>
  )
}

/** The pencil of a part: it asks for a draft first on a published version, and waits while another part is open. */
function EditButton({
  label,
  editable,
  busy,
  locked,
  onNeedsDraft,
  onEdit,
}: {
  label: string
  editable: boolean
  busy: boolean
  locked: boolean
  onNeedsDraft?: () => void
  onEdit: () => void
}) {
  if (!editable && !onNeedsDraft) return null
  const title = locked
    ? `${label} · lưu hoặc hủy phần đang sửa trước`
    : editable
      ? label
      : `${label} · tạo bản nháp trước`
  const disabled = busy || locked
  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      aria-label={title}
      title={title}
      aria-disabled={disabled}
      className="size-8 shrink-0 aria-disabled:cursor-not-allowed aria-disabled:opacity-50"
      onClick={() => {
        if (disabled) return
        if (editable) onEdit()
        else onNeedsDraft?.()
      }}
    >
      <Pencil className="size-4" />
    </Button>
  )
}

function Frame({
  title,
  icon,
  count,
  editing,
  actions,
  children,
}: {
  title: string
  icon: typeof ListChecks
  count?: number
  editing: boolean
  actions?: ReactNode
  children: ReactNode
}) {
  return (
    <section aria-label={title} className={cn("min-w-0", sectionFrame)}>
      <SectionHeading
        title={title}
        icon={icon}
        count={count}
        status={
          editing ? (
            <span className="type-meta inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-2.5 py-0.5 text-primary">
              <Pencil className="size-3" />
              Đang sửa
            </span>
          ) : undefined
        }
        actions={editing ? undefined : actions}
      />
      {children}
    </section>
  )
}

function HeroTraitsSection({
  heroId,
  revision,
  content,
  locale,
  editable,
  busy,
  locked,
  onNeedsDraft,
  onOpenSkill,
}: HeroEvaluationProps) {
  const [editing, setEditing] = useState(false)
  const skills = content.SKILLS?.skills ?? NO_SKILLS
  const saved = cleanTraits(content.SKILLS?.traits ?? [], skills)
  const suggestions = useMemo(() => suggestTraits(skills), [skills])
  const waiting = suggestions.filter((suggestion) => !saved.some((trait) => trait.code === suggestion.code)).length

  return (
    <Frame
      title="Đặc điểm"
      icon={ListChecks}
      count={saved.length}
      editing={editing}
      actions={
        <EditButton
          label="Chỉnh sửa đặc điểm"
          editable={editable && !!skills.length}
          busy={busy}
          locked={locked}
          onNeedsDraft={skills.length ? onNeedsDraft : undefined}
          onEdit={() => setEditing(true)}
        />
      }
    >
      {editing ? (
        <TraitsEditor
          heroId={heroId}
          revision={revision}
          skills={skills}
          saved={saved}
          suggestions={suggestions}
          locale={locale}
          onClose={() => setEditing(false)}
        />
      ) : (
        <HeroTraitsView
          traits={saved}
          skills={skills}
          locale={locale}
          heroId={heroId}
          waiting={waiting}
          onOpenSkill={onOpenSkill}
        />
      )}
    </Frame>
  )
}

function TraitsEditor({
  heroId,
  revision,
  skills,
  saved,
  suggestions,
  locale,
  onClose,
}: {
  heroId?: string
  revision?: Revision
  skills: Skill[]
  saved: Trait[]
  suggestions: TraitSuggestion[]
  locale: string
  onClose: () => void
}) {
  const [traits, setTraits] = useState<Trait[]>(saved)
  const [note, setNote] = useState("")
  const persist = useEvaluationSave(heroId, revision)
  const save = useMutation({
    mutationFn: () => persist((current) => api.saveTraits(current, cleanTraits(traits, skills), note.trim())),
    meta: { silent: true, successMessage: "Đã lưu đặc điểm vào bản nháp." },
    onSuccess: onClose,
  })
  const changed = JSON.stringify(cleanTraits(traits, skills)) !== JSON.stringify(saved) || !!note.trim()
  const suggestionOf = (code: TraitCode) => suggestions.find((suggestion) => suggestion.code === code)
  // A suggested detail is Vietnamese, so another language starts with an empty line to write.
  const fromSuggestion = (suggestion: TraitSuggestion): Trait => ({
    code: suggestion.code,
    skillKeys: suggestion.skillKeys,
    translations: locale === "vi-VN" && suggestion.detail ? [{ locale, detail: suggestion.detail }] : [],
  })
  const missing = suggestions.filter((suggestion) => !traits.some((trait) => trait.code === suggestion.code))
  const toggle = (code: TraitCode, checked: boolean) => {
    if (!checked) return setTraits(traits.filter((trait) => trait.code !== code))
    const suggestion = suggestionOf(code)
    const restored = saved.find((trait) => trait.code === code)
    setTraits([
      ...traits,
      restored ?? (suggestion ? fromSuggestion(suggestion) : { code, skillKeys: [], translations: [] }),
    ])
  }
  const update = (code: TraitCode, change: (trait: Trait) => Trait) =>
    setTraits(traits.map((trait) => (trait.code === code ? change(trait) : trait)))
  const cancel = async () => {
    if (
      changed &&
      !(await confirmDiscard({
        title: "Bỏ các thay đổi đặc điểm?",
        description: "Những đặc điểm vừa đánh dấu hoặc sửa sẽ không được lưu.",
      }))
    )
      return
    onClose()
  }
  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (changed) save.mutate()
  }

  return (
    <form className="space-y-5" onSubmit={submit} aria-label="Sửa đặc điểm">
      <div className="flex flex-wrap items-center gap-2">
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={!missing.length || save.isPending}
          onClick={() => setTraits([...traits, ...missing.map(fromSuggestion)])}
        >
          <Sparkles className="size-4" />
          {missing.length ? `Đánh dấu ${missing.length} gợi ý` : "Đã đánh dấu mọi gợi ý"}
        </Button>
        <span className="type-meta">
          Gợi ý đọc từ mô tả và nhãn kỹ năng tiếng Việt; kiểm tra từng dòng trước khi lưu.
        </span>
      </div>
      <fieldset disabled={save.isPending} className="grid min-w-0 gap-5 @min-[720px]:grid-cols-2">
        {TRAIT_GROUPS.map((group) => (
          <fieldset key={group} className="min-w-0 space-y-2">
            <legend className="type-label mb-2 text-muted-foreground">{group}</legend>
            {TRAITS.filter((info) => info.group === group).map((info) => {
              const trait = traits.find((entry) => entry.code === info.code)
              const suggestion = suggestionOf(info.code)
              const evidenceSkill = suggestion?.evidence
                ? skills.find((skill) => skill.skillKey === suggestion.evidence!.skillKey)
                : undefined
              return (
                <div
                  key={info.code}
                  className={cn(
                    "min-w-0 space-y-2 rounded-lg border px-3 py-2",
                    trait && "border-primary/40 bg-primary/5",
                  )}
                >
                  <label className="type-body flex items-center gap-2">
                    <input
                      type="checkbox"
                      className="size-4 shrink-0 accent-primary"
                      checked={!!trait}
                      onChange={(event) => toggle(info.code, event.target.checked)}
                    />
                    <span className="min-w-0 flex-1 font-semibold">{info.label}</span>
                    {suggestion && <span className="type-meta shrink-0 text-primary">Gợi ý</span>}
                  </label>
                  {suggestion?.evidence && (
                    <p className="type-meta break-words">
                      {evidenceSkill ? `${skillName(evidenceSkill, locale)} ` : ""}“{suggestion.evidence.text}”
                    </p>
                  )}
                  {info.manual && !suggestion && (
                    <p className="type-meta">Mô tả kỹ năng hiếm khi ghi; đánh dấu khi đã thử trong trận.</p>
                  )}
                  {trait && (
                    <div className="space-y-2 pl-6">
                      <div className="flex flex-wrap gap-1.5" role="group" aria-label={`Kỹ năng cho ${info.label}`}>
                        {skills.map((skill) => {
                          const on = trait.skillKeys.includes(skill.skillKey)
                          return (
                            <Button
                              key={skill.skillKey}
                              type="button"
                              size="sm"
                              variant={on ? "secondary" : "outline"}
                              aria-pressed={on}
                              className={cn("h-8", on && "border border-primary/40 text-primary")}
                              onClick={() =>
                                update(info.code, (current) => ({
                                  ...current,
                                  skillKeys: on
                                    ? current.skillKeys.filter((key) => key !== skill.skillKey)
                                    : [...current.skillKeys, skill.skillKey],
                                }))
                              }
                            >
                              {skillName(skill, locale)}
                            </Button>
                          )
                        })}
                      </div>
                      <label className="grid gap-1">
                        <span className="type-label">Chi tiết</span>
                        <Input
                          value={traitDetail(trait, locale)}
                          maxLength={TRAIT_DETAIL_MAX}
                          onChange={(event) =>
                            update(info.code, (current) => withTraitDetail(current, locale, event.target.value))
                          }
                        />
                      </label>
                    </div>
                  )}
                </div>
              )
            })}
          </fieldset>
        ))}
      </fieldset>
      <EditorFooter
        note={note}
        onNote={setNote}
        pending={save.isPending}
        error={save.isError ? saveError(save.error) : null}
        canSave={changed}
        saveLabel="Lưu đặc điểm"
        onCancel={() => void cancel()}
      />
    </form>
  )
}

function EditorFooter({
  note,
  onNote,
  pending,
  error,
  canSave,
  saveLabel,
  onCancel,
}: {
  note: string
  onNote: (value: string) => void
  pending: boolean
  error: string | null
  canSave: boolean
  saveLabel: string
  onCancel: () => void
}) {
  return (
    <div className="space-y-3 border-t pt-4">
      <label className="grid gap-1">
        <span className="type-label">Ghi chú thay đổi</span>
        <Input value={note} maxLength={NOTE_MAX} onChange={(event) => onNote(event.target.value)} disabled={pending} />
      </label>
      {error && (
        <p role="alert" className="type-meta text-destructive">
          {error}
        </p>
      )}
      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" size="sm" onClick={onCancel} disabled={pending}>
          Hủy
        </Button>
        <Button type="submit" size="sm" disabled={pending || !canSave}>
          {saveLabel}
        </Button>
      </div>
    </div>
  )
}

const notesOf = (content: Content, locale: string): Record<NoteField, string> => {
  const text = content.PROFILE?.translations.find((translation) => translation.locale === locale)
  return { strengths: text?.strengths ?? "", weaknesses: text?.weaknesses ?? "", counterTips: text?.counterTips ?? "" }
}

function HeroNotesSection({
  heroId,
  revision,
  content,
  locale,
  editable,
  busy,
  locked,
  onNeedsDraft,
}: HeroEvaluationProps) {
  const [editing, setEditing] = useState(false)
  const hasProfile = !!content.PROFILE?.translations.some((translation) => translation.locale === locale)
  const notes = notesOf(content, locale)
  const written = NOTE_FIELDS.filter(([key]) => notes[key])

  return (
    <Frame
      title="Mạnh, yếu và khắc chế"
      icon={MessageSquareText}
      editing={editing}
      actions={
        <EditButton
          label="Chỉnh sửa nhận định"
          editable={editable && hasProfile}
          busy={busy}
          locked={locked}
          onNeedsDraft={hasProfile ? onNeedsDraft : undefined}
          onEdit={() => setEditing(true)}
        />
      }
    >
      {editing ? (
        <NotesEditor
          heroId={heroId}
          revision={revision}
          content={content}
          locale={locale}
          saved={notes}
          onClose={() => setEditing(false)}
        />
      ) : !hasProfile ? (
        <p className="type-body text-muted-foreground">
          Hồ sơ chưa có bản ngôn ngữ này. Thêm tên tướng ở ngôn ngữ này trước khi viết nhận định.
        </p>
      ) : !written.length ? (
        <p className="type-body text-muted-foreground">Chưa viết nhận định. Wiki chỉ hiện phần đã viết.</p>
      ) : (
        <div className="space-y-3">
          {/* As on the Wiki: a card for each note written, one point a line, the cards sharing the row where they fit. */}
          <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,260px),1fr))] gap-3">
            {written.map(([key, label]) => (
              <article
                key={key}
                data-note={key}
                className="grid min-w-0 content-start gap-2.5 rounded-xl bg-muted/50 px-4 py-3.5"
              >
                <h3 className="text-sm font-semibold">{label}</h3>
                <ul className="type-body list-disc space-y-1.5 pl-[18px] marker:text-primary">
                  {heroNotePoints(notes[key]).map((point, index) => (
                    <li key={index} className="break-words">
                      {point}
                    </li>
                  ))}
                </ul>
              </article>
            ))}
          </div>
          {written.length < NOTE_FIELDS.length && (
            <p className="type-meta">
              Chưa viết:{" "}
              {NOTE_FIELDS.filter(([key]) => !notes[key])
                .map(([, label]) => label)
                .join(", ")}
              .
            </p>
          )}
        </div>
      )}
    </Frame>
  )
}

function NotesEditor({
  heroId,
  revision,
  content,
  locale,
  saved,
  onClose,
}: {
  heroId?: string
  revision?: Revision
  content: Content
  locale: string
  saved: Record<NoteField, string>
  onClose: () => void
}) {
  const [notes, setNotes] = useState(saved)
  const [note, setNote] = useState("")
  const persist = useEvaluationSave(heroId, revision)
  // The machine draft reads Vietnamese rules, so only the Vietnamese notes offer it.
  const drafting = locale === "vi-VN"
  const ranking = useHeroRanking(heroId, drafting)
  const save = useMutation({
    mutationFn: () => {
      const value: HeroNotes = {
        strengths: notes.strengths.trim() || null,
        weaknesses: notes.weaknesses.trim() || null,
        counterTips: notes.counterTips.trim() || null,
      }
      return persist((current) => api.saveNotes(current, locale, value, note.trim()))
    },
    meta: { silent: true, successMessage: "Đã lưu nhận định vào bản nháp." },
    onSuccess: onClose,
  })
  const changed = NOTE_FIELDS.some(([key]) => notes[key].trim() !== saved[key].trim()) || !!note.trim()
  const snapshot = ranking.data?.snapshot

  const fillDraft = async () => {
    const ratings = content.OVERVIEW_RATINGS
    const scale = ratings ? heroRatingScale(ratings.scaleCode) : null
    const draft = draftHeroNotes({
      traits: content.SKILLS?.traits ?? [],
      skills: content.SKILLS?.skills ?? [],
      roles: content.PROFILE?.roles ?? [],
      ranking: ranking.data,
      survivability:
        ratings && scale && Number.isFinite(ratings.survivability)
          ? { value: ratings.survivability / scale.factor, maximum: scale.maximum }
          : null,
    })
    if (
      NOTE_FIELDS.some(([key]) => notes[key].trim()) &&
      !(await confirmAction({
        title: "Thay bằng bản nháp?",
        description:
          "Nội dung đang có ở ba ô sẽ được thay bằng bản nháp soạn từ số liệu đấu hạng và các đặc điểm đã lưu.",
        confirmLabel: "Thay bằng bản nháp",
      }))
    )
      return
    setNotes({
      strengths: draft.strengths ?? "",
      weaknesses: draft.weaknesses ?? "",
      counterTips: draft.counterTips ?? "",
    })
  }
  const cancel = async () => {
    if (
      changed &&
      !(await confirmDiscard({
        title: "Bỏ các thay đổi nhận định?",
        description: "Nội dung vừa viết ở ba ô sẽ không được lưu.",
      }))
    )
      return
    onClose()
  }
  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (changed) save.mutate()
  }

  return (
    <form className="space-y-5" onSubmit={submit} aria-label="Sửa nhận định">
      {drafting && (
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={save.isPending || ranking.isPending}
            onClick={() => void fillDraft()}
          >
            <Sparkles className="size-4" />
            Soạn nháp từ dữ liệu
          </Button>
          <span className="type-meta">
            {ranking.isPending ? (
              "Đang đọc số liệu đấu hạng…"
            ) : snapshot ? (
              <>
                Số liệu: {snapshot.modeLabel},{" "}
                <LocalTime
                  value={snapshot.capturedAt}
                  sourceTimeZone={snapshot.sourceTimeZone}
                  format={{ dateStyle: "short" }}
                />
                {ranking.data?.entry ? "" : " (bảng chưa có tướng này)"}. Đặc điểm:{" "}
                {content.SKILLS?.traits?.length ?? 0} đã lưu.
              </>
            ) : (
              `Chưa có bảng đấu hạng đã xác nhận; bản nháp chỉ dùng ${content.SKILLS?.traits?.length ?? 0} đặc điểm đã lưu.`
            )}
          </span>
        </div>
      )}
      <fieldset disabled={save.isPending} className="grid min-w-0 gap-4 @min-[720px]:grid-cols-3">
        {NOTE_FIELDS.map(([key, label]) => (
          <label key={key} className="grid min-w-0 content-start gap-1">
            <span className="type-label">{label}</span>
            <Textarea
              className="min-h-40"
              value={notes[key]}
              maxLength={NOTE_MAX}
              onChange={(event) => setNotes({ ...notes, [key]: event.target.value })}
            />
            <span className="type-meta">Mỗi ý một dòng.</span>
          </label>
        ))}
      </fieldset>
      <EditorFooter
        note={note}
        onNote={setNote}
        pending={save.isPending}
        error={save.isError ? saveError(save.error) : null}
        canSave={changed}
        saveLabel="Lưu nhận định"
        onCancel={() => void cancel()}
      />
    </form>
  )
}
