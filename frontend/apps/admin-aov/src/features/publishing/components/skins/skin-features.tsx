import { useState, type FormEvent } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { ArrowDown, ArrowUp, Pencil, Plus, X } from "lucide-react"
import { Button } from "@aov/ui/components/button"
import { Checkbox } from "@aov/ui/components/checkbox"
import { Input } from "@aov/ui/components/input"
import { SkinFeatureIcon } from "@aov/ui/components/skin-feature-icon"
import type { SkinFeatureKind } from "@aov/ui/lib/skin-features"
import { cn } from "@aov/ui/lib/utils"
import { backendRequest } from "@/app/auth/session"
import { confirmAction } from "@/components/confirm-dialog"
import { NativeSelect } from "@/components/native-select"
import { errorMessage } from "@/lib/api/errors"
import {
  createPublishingApi,
  publishingKeys,
  type SkinFeatureKindCode,
  type SkinFeatureLine,
} from "@/lib/api/publishing-api"
import { RELEASE_REGION } from "../../model/release-dates"
import "./skin-features.css"

const api = createPublishingApi(backendRequest)

/** The most lines one skin lists, as the backend allows. */
const MAX_LINES = 16

/** What each glyph stands for in the game, in the order a panel usually lists them; a heading has none. */
const kindLabels: Record<SkinFeatureKindCode, string> = {
  LOOK: "Tạo hình",
  SKILL: "Hiệu ứng chiêu",
  SOUND: "Âm hiệu",
  VOICE: "Lồng tiếng",
  SCENE: "Bối cảnh",
  SPARKLE: "Động tác sảnh",
  DANCER: "Hoạt ảnh sảnh",
  MASKS: "Hình ảnh trận chiến",
  RECALL: "Biến về",
  FRAME: "Khung viền",
  STAR: "Đặc biệt: sao",
  SHADES: "Đặc biệt: kính",
  BURST: "Đặc biệt: bùng nổ",
  POSE: "Đặc biệt: tư thế",
  ACE: "Đặc biệt: ACE",
  WINGS: "Độc tôn: rồng",
  MONSTER: "Độc tôn: quái rừng",
}

const HEADING = ""

const glyph = (kind: SkinFeatureKindCode) => kind.toLowerCase() as SkinFeatureKind

/** The lines of the hero's skin panels, read once for the hero. */
function useSkinFeatures(heroId: string) {
  return useQuery({
    queryKey: publishingKeys.skinFeatures(heroId, RELEASE_REGION),
    queryFn: () => api.skinFeatures(heroId, RELEASE_REGION),
    staleTime: 60000,
    retry: false,
  })
}

/**
 * A skin's lines as the game lists them: the glyph, or nothing for a heading, then the words, and after a line the Wiki
 * translated itself the game's own.
 */
function FeatureLines({ lines }: { lines: readonly SkinFeatureLine[] }) {
  return (
    <ul className="sf-lines">
      {lines.map((line, index) => (
        <li key={index} className={cn("sf-line", !line.kind && "sf-line-heading")}>
          {line.kind ? (
            <SkinFeatureIcon kind={glyph(line.kind)} size="1.15rem" title={kindLabels[line.kind]} />
          ) : (
            <span className="sf-line-gap" aria-hidden="true" />
          )}
          <span>
            {line.text}
            {line.translatedFrom && <span className="type-meta ml-2">{line.translatedFrom}</span>}
          </span>
        </li>
      ))}
    </ul>
  )
}

/**
 * The lines the skin's panel lists in the Vietnamese game, each with its glyph, or the form to change them. They
 * follow the game rather than a patch, so saving needs no draft and the Wiki's skin card shows them at once. A skin the
 * game shows without a panel reads apart from one nobody has recorded, and one with almost no effects says so above its
 * lines, as on the Wiki. Lines the Wiki translated itself, for a skin Vietnam never had, say so and keep the game's words.
 */
export function SkinFeatureEditor({
  heroId,
  skinKey,
  canWrite,
  className,
}: {
  heroId: string
  skinKey: string
  canWrite: boolean
  className?: string
}) {
  const features = useSkinFeatures(heroId)
  const value = features.data?.skins.find((row) => row.skinKey === skinKey)
  const [editing, setEditing] = useState(false)

  if (editing)
    return (
      <SkinFeatureForm
        className={className}
        heroId={heroId}
        skinKey={skinKey}
        lines={value?.lines ?? []}
        almostNone={value?.almostNone ?? false}
        version={value?.version ?? null}
        onClose={() => setEditing(false)}
      />
    )

  return (
    <div className={cn("sf-block", className)}>
      <div className="sf-head">
        <span className="type-label">Hiệu ứng trong game</span>
        {!value && !features.isPending && (
          <span className="type-meta">{features.isError ? "Chưa tải được." : "Chưa ghi."}</span>
        )}
        {value && !value.lines.length && <span className="type-meta">Không có hiệu ứng.</span>}
        {value?.almostNone && <span className="type-meta">Gần như không có hiệu ứng.</span>}
        {value?.lines.some((line) => line.translatedFrom) && <span className="type-meta">Tự dịch, có thể sai.</span>}
        {canWrite && (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="ml-auto size-7 shrink-0"
            aria-label="Chỉnh sửa hiệu ứng trong game"
            title="Chỉnh sửa hiệu ứng trong game"
            data-direct-edit
            disabled={features.isPending}
            onClick={() => setEditing(true)}
          >
            <Pencil className="size-3.5" />
          </Button>
        )}
      </div>
      {!!value?.lines.length && <FeatureLines lines={value.lines} />}
    </div>
  )
}

interface LineDraft {
  kind: SkinFeatureKindCode | typeof HEADING
  text: string
  /** The game's words the line was translated from; empty for the game's own words. */
  translatedFrom: string
}

const emptyLine = (kind: SkinFeatureKindCode): LineDraft => ({ kind, text: "", translatedFrom: "" })

function SkinFeatureForm({
  heroId,
  skinKey,
  lines,
  almostNone,
  version,
  onClose,
  className,
}: {
  heroId: string
  skinKey: string
  lines: readonly SkinFeatureLine[]
  almostNone: boolean
  /** The version recorded now; none for a first list. */
  version: number | null
  onClose: () => void
  className?: string
}) {
  const client = useQueryClient()
  const [rows, setRows] = useState<LineDraft[]>(() =>
    lines.length
      ? lines.map((line) => ({
          kind: line.kind ?? HEADING,
          text: line.text,
          translatedFrom: line.translatedFrom ?? "",
        }))
      : [emptyLine("LOOK")],
  )
  /** The game shows no panel for the skin: the rows stay as typed, but an empty list is what gets saved. */
  const [none, setNone] = useState(version !== null && !lines.length)
  /** The Wiki says above the lines that the skin has almost no effects. */
  const [almost, setAlmost] = useState(almostNone)
  /** The Wiki translated the lines itself: each row also takes the game's words, and the Wiki says it may be wrong. */
  const [translated, setTranslated] = useState(() => lines.some((line) => line.translatedFrom))
  const [problem, setProblem] = useState<string | null>(null)
  const refresh = () => client.invalidateQueries({ queryKey: publishingKeys.skinFeatures(heroId, RELEASE_REGION) })
  const save = useMutation({
    mutationFn: (body: SkinFeatureLine[]) =>
      api.saveSkinFeatures(heroId, skinKey, RELEASE_REGION, body, almost && body.length > 0, version),
    meta: { silent: true, successMessage: "Đã lưu hiệu ứng trong game." },
    onSuccess: async () => {
      await refresh()
      onClose()
    },
  })
  const remove = useMutation({
    mutationFn: (expected: number) => api.deleteSkinFeatures(heroId, skinKey, RELEASE_REGION, expected),
    meta: { successMessage: "Đã xóa hiệu ứng trong game." },
    onSuccess: async () => {
      await refresh()
      onClose()
    },
  })
  const busy = save.isPending || remove.isPending

  const change = (index: number, patch: Partial<LineDraft>) =>
    setRows((current) => current.map((row, at) => (at === index ? { ...row, ...patch } : row)))
  const move = (index: number, step: -1 | 1) =>
    setRows((current) => {
      const next = [...current]
      const [row] = next.splice(index, 1)
      next.splice(index + step, 0, row!)
      return next
    })
  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (none) return save.mutate([])
    const kept = rows.map((row) => ({ ...row, text: row.text.trim() })).filter((row) => row.text)
    if (!kept.length) return setProblem("Cần ít nhất một dòng, hoặc chọn không có mục hiệu ứng.")
    setProblem(null)
    save.mutate(
      kept.map(({ kind, text, translatedFrom }) => ({
        kind: kind || null,
        text,
        ...(translated && translatedFrom.trim() && { translatedFrom: translatedFrom.trim() }),
      })),
    )
  }

  return (
    <form className={cn("sf-form", className)} aria-label="Hiệu ứng trong game" onSubmit={submit}>
      <p className="type-label">Hiệu ứng trong game</p>
      <label className="type-body flex w-fit items-center gap-2">
        <Checkbox
          checked={none}
          onCheckedChange={(checked) => {
            setNone(checked === true)
            setProblem(null)
          }}
        />
        Trong game không có mục hiệu ứng
      </label>
      {!none && (
        <label className="type-body flex w-fit items-center gap-2">
          <Checkbox checked={almost} onCheckedChange={(checked) => setAlmost(checked === true)} />
          Gần như không có hiệu ứng (Wiki ghi câu này trên các dòng)
        </label>
      )}
      {!none && (
        <label className="type-body flex w-fit items-center gap-2">
          <Checkbox checked={translated} onCheckedChange={(checked) => setTranslated(checked === true)} />
          Tự dịch từ game nước khác (Wiki nhắc là có thể sai)
        </label>
      )}
      <ol className="sf-rows" hidden={none}>
        {rows.map((row, index) => (
          <li key={index} className="sf-row">
            <span className="sf-row-glyph" aria-hidden="true">
              {row.kind && <SkinFeatureIcon kind={glyph(row.kind)} size="1.15rem" />}
            </span>
            <NativeSelect
              aria-label={`Biểu tượng dòng ${index + 1}`}
              value={row.kind}
              onChange={(event) => change(index, { kind: event.target.value as LineDraft["kind"] })}
            >
              {Object.entries(kindLabels).map(([code, label]) => (
                <option key={code} value={code}>
                  {label}
                </option>
              ))}
              <option value={HEADING}>Tiêu đề</option>
            </NativeSelect>
            <Input
              aria-label={`Chữ dòng ${index + 1}`}
              value={row.text}
              maxLength={200}
              onChange={(event) => change(index, { text: event.target.value })}
            />
            <span className="sf-row-actions">
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="size-8"
                aria-label="Lên"
                disabled={index === 0}
                onClick={() => move(index, -1)}
              >
                <ArrowUp className="size-3.5" />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="size-8"
                aria-label="Xuống"
                disabled={index === rows.length - 1}
                onClick={() => move(index, 1)}
              >
                <ArrowDown className="size-3.5" />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="size-8"
                aria-label="Bỏ dòng"
                onClick={() => setRows((current) => current.filter((_, at) => at !== index))}
              >
                <X className="size-3.5" />
              </Button>
            </span>
            {translated && (
              <Input
                className="sf-row-original"
                aria-label={`Chữ gốc dòng ${index + 1}`}
                placeholder="Chữ gốc trong game"
                value={row.translatedFrom}
                maxLength={200}
                onChange={(event) => change(index, { translatedFrom: event.target.value })}
              />
            )}
          </li>
        ))}
      </ol>
      {!none && rows.length < MAX_LINES && (
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="justify-self-start"
          onClick={() => setRows((current) => [...current, emptyLine("SKILL")])}
        >
          <Plus className="size-3.5" />
          Thêm dòng
        </Button>
      )}
      {(problem || save.isError) && (
        <p role="alert" className="type-meta text-destructive">
          {problem ?? errorMessage(save.error)}
        </p>
      )}
      <div className="flex items-center gap-2">
        {version !== null && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="text-destructive"
            disabled={busy}
            onClick={async () => {
              const accepted = await confirmAction({
                title: "Xóa hiệu ứng trong game?",
                description: "Trang phục sẽ trở lại là chưa ghi trên Wiki.",
                confirmLabel: "Xóa",
              })
              if (accepted) remove.mutate(version)
            }}
          >
            Xóa
          </Button>
        )}
        <span className="flex-1" />
        <Button type="button" variant="ghost" size="sm" onClick={onClose} disabled={busy}>
          Hủy
        </Button>
        <Button type="submit" size="sm" disabled={busy}>
          Lưu
        </Button>
      </div>
    </form>
  )
}
