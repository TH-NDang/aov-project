import { useState } from "react"
import { CalendarDays, Link2, Pencil, Plus, Shuffle, Trash2 } from "lucide-react"
import type { CompetitionDraw, CompetitionPlan } from "@aov/community-contracts"
import { Button } from "@aov/ui/components/button"
import { NativeSelect } from "@/components/native-select"
import { Field, Section } from "@/features/community/components/profile-form-primitives"
import { CompetitionEditSheet } from "./competition-edit-sheet"
import { MetaFacts } from "@aov/ui/components/meta-facts"

const MAX_DRAWS = 20
const shortDay = (day?: string | null) => (day ? day.split("-").reverse().join("/") : "")

function hostOf(url: string) {
  try {
    return new URL(url).hostname.replace(/^www\./, "")
  } catch {
    return url
  }
}

/**
 * The draws the organizer held, such as the live show that drew the first round of the Swiss stage. Stream links the
 * video from the competition's page; an optional part of the plan.
 */
export function CompetitionDrawsFields({
  plan,
  disabled,
  onChange,
}: {
  plan: CompetitionPlan
  disabled: boolean
  onChange: (draws: CompetitionDraw[]) => void
}) {
  const draws = plan.draws ?? []
  const [editing, setEditing] = useState<number | null>(null)
  const stageName = (code?: string | null) => plan.stages.find((stage) => stage.code === code)?.name ?? code
  return (
    <Section
      title="Bốc thăm"
      icon={Shuffle}
      description="Video hoặc trang lễ bốc thăm, nếu giải có. Stream hiện link này trên trang giải."
      action={
        <Button
          type="button"
          variant="ghost"
          size="icon"
          disabled={disabled || draws.length >= MAX_DRAWS}
          aria-label="Thêm lễ bốc thăm"
          title="Thêm lễ bốc thăm"
          onClick={() => setEditing(draws.length)}
        >
          <Plus size={16} />
        </Button>
      }
    >
      {!draws.length && (
        <button
          type="button"
          disabled={disabled}
          onClick={() => setEditing(0)}
          className="flex w-full items-center justify-center gap-2 rounded-lg border border-dashed p-6 text-sm text-muted-foreground hover:bg-muted"
        >
          <Plus size={16} /> Thêm link video bốc thăm
        </button>
      )}
      <div className="divide-y">
        {draws.map((draw, index) => (
          <div key={index} className="flex items-start gap-3 py-3 first:pt-0 last:pb-0">
            <div className="min-w-0 flex-1">
              <p className="type-body break-words">
                {[draw.label || "Bốc thăm", stageName(draw.stageCode)].filter(Boolean).join(", ")}
              </p>
              <p className="type-meta mt-1">
                <MetaFacts
                  facts={[
                    { key: "day", icon: <CalendarDays aria-hidden />, value: shortDay(draw.heldOn) },
                    { key: "host", icon: <Link2 aria-hidden />, value: hostOf(draw.url) },
                  ]}
                />
              </p>
            </div>
            <Button
              type="button"
              size="icon"
              variant="ghost"
              disabled={disabled}
              aria-label={`Sửa lễ bốc thăm ${index + 1}`}
              title="Sửa"
              onClick={() => setEditing(index)}
            >
              <Pencil size={16} />
            </Button>
            <Button
              type="button"
              size="icon"
              variant="ghost"
              disabled={disabled}
              aria-label={`Bỏ lễ bốc thăm ${index + 1}`}
              title="Bỏ"
              onClick={() => onChange(draws.filter((_, i) => i !== index))}
            >
              <Trash2 size={16} />
            </Button>
          </div>
        ))}
      </div>
      {editing !== null && (
        <DrawSheet
          initial={draws[editing]}
          stages={plan.stages}
          disabled={disabled}
          onClose={() => setEditing(null)}
          onApply={(draw) => {
            onChange(editing < draws.length ? draws.map((row, i) => (i === editing ? draw : row)) : [...draws, draw])
            setEditing(null)
          }}
        />
      )}
    </Section>
  )
}

function DrawSheet({
  initial,
  stages,
  disabled,
  onApply,
  onClose,
}: {
  initial?: CompetitionDraw
  stages: CompetitionPlan["stages"]
  disabled: boolean
  onApply: (draw: CompetitionDraw) => void
  onClose: () => void
}) {
  const [draft, setDraft] = useState<CompetitionDraw>(
    initial ?? { url: "", stageCode: null, label: null, heldOn: null },
  )
  const valid = draft.url.trim().startsWith("https://")
  return (
    <CompetitionEditSheet
      title={initial ? "Sửa lễ bốc thăm" : "Thêm lễ bốc thăm"}
      disabled={disabled || !valid}
      onClose={onClose}
      onApply={() => onApply({ ...draft, url: draft.url.trim(), label: draft.label?.trim() || null })}
    >
      <Field
        label="Link video hoặc trang"
        type="url"
        placeholder="https://www.youtube.com/watch?v=…"
        maxLength={2000}
        value={draft.url}
        onChange={(event) => setDraft((current) => ({ ...current, url: event.target.value }))}
      />
      {!valid && draft.url && <p className="type-meta text-destructive">Link cần bắt đầu bằng https://</p>}
      <label className="grid min-w-0 gap-2">
        <span className="type-label">Giai đoạn được bốc</span>
        <NativeSelect
          className="w-full"
          value={draft.stageCode ?? ""}
          onChange={(event) => setDraft((current) => ({ ...current, stageCode: event.target.value || null }))}
        >
          <option value="">Cả giải</option>
          {stages.map((stage) => (
            <option key={stage.code} value={stage.code}>
              {stage.name}
            </option>
          ))}
        </NativeSelect>
      </label>
      <Field
        label="Tên ngắn"
        placeholder="Như: Lượt 1"
        maxLength={200}
        value={draft.label ?? ""}
        onChange={(event) => setDraft((current) => ({ ...current, label: event.target.value }))}
      />
      <Field
        label="Ngày bốc thăm"
        type="date"
        value={draft.heldOn ?? ""}
        onChange={(event) => setDraft((current) => ({ ...current, heldOn: event.target.value || null }))}
      />
    </CompetitionEditSheet>
  )
}
