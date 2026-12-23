import { ArrowRight, X } from "lucide-react"
import { Button } from "@aov/ui/components/button"
import { Input } from "@aov/ui/components/input"
import { Textarea } from "@aov/ui/components/textarea"
import { NativeSelect } from "@/components/native-select"
import { ROLES, type Content } from "@/lib/hero-types"
import {
  aimLine,
  lineKind,
  lineSkillKey,
  lineTarget,
  nameLineField,
  type LineTarget,
} from "../../model/patch-changes/change-line-model"
import {
  KIND_LABELS,
  STAT_LABELS,
  UNIT_LABELS,
  statOptions,
  type ChangeKind,
  type ChangeRow,
} from "../../model/patch-changes/patch-change-model"
import { SKILL_FIELD_LABELS } from "../../model/skills/skill-field-labels"
import { skillTitle } from "../../model/skills/hero-skills"
import { SkillArtwork } from "../skills/skill-artwork"
import { changeTextTone, useChangeColors } from "./change-color-preferences"
import { ChangeKindHint } from "./change-kind-hint"
import "./change-line-row.css"

/** A skill by its slot, as a patch note names it, with its variant when the slot has more than one. */
export function lineSkillName(skillKey: string, skills: NonNullable<Content["SKILLS"]>["skills"]) {
  const { slot, form } = skillTitle(skillKey, skills)
  return form ? `${slot} (${form})` : slot
}

const TARGET_LABELS = { STAT: "Chỉ số", ROLE: "Vai trò", VISUAL: "Ảnh", MECHANIC: "Cơ chế", OTHER: "Khác" } as const
const MEDIA_ROLES = { HEAD: "Ảnh đầu", PORTRAIT: "Ảnh chân dung", SPLASH: "Ảnh nền" } as const

/** One change of a hero: its label, what it is about, then the value before and after or one description. */
export function ChangeLineRow({
  label,
  row,
  heroKind,
  heroId,
  reference,
  fieldsId,
  visuals,
  problem,
  autoFocus,
  onChange,
  onRemove,
}: {
  label: string
  row: ChangeRow
  /** The label picked for the whole hero, which a line without numbers takes over. */
  heroKind: string
  heroId: string
  reference: Content | null
  /** The list of names a number of a skill can have. */
  fieldsId: string
  /** Only a change read from two snapshots can say that a picture changed. */
  visuals: boolean
  problem?: string
  autoFocus: boolean
  onChange: (row: ChangeRow) => void
  onRemove: () => void
}) {
  const { colors } = useChangeColors()
  const skills = [...(reference?.SKILLS?.skills ?? [])].sort((a, b) => a.displayOrder - b.displayOrder)
  const target = lineTarget(row, skills)
  const skillKey = lineSkillKey(row, skills)
  const skill = skills.find((item) => item.skillKey === skillKey)
  const known = skill || skillKey === undefined
  const kind = lineKind(row, heroKind)
  const put = (patch: Partial<ChangeRow>) => onChange({ ...row, ...patch })
  const part = (name: string) => `${label}: ${name}`

  return (
    <li className="chl-line" aria-label={label} data-invalid={!!problem || undefined}>
      <div className="chl-about">
        <NativeSelect
          aria-label={part("tính chất")}
          className={changeTextTone(kind, colors)}
          value={kind}
          aria-invalid={!!problem && !kind}
          onChange={(event) => put({ kind: event.target.value as ChangeKind })}
        >
          {!kind && <option value="">Tính chất</option>}
          {Object.entries(KIND_LABELS).map(([value, name]) => (
            <option key={value} value={value}>
              {name}
            </option>
          ))}
        </NativeSelect>
        {skill && <SkillArtwork skill={skill} heroId={heroId} className="chl-art" />}
        <NativeSelect
          aria-label={part("phần thay đổi")}
          value={target}
          onChange={(event) => onChange(aimLine(row, event.target.value as LineTarget, skills))}
        >
          {!known && <option value={target}>{lineSkillName(skillKey, skills)}</option>}
          {skills.map((item) => (
            <option key={item.skillKey} value={`skill:${item.skillKey}`}>
              {lineSkillName(item.skillKey, skills)}
            </option>
          ))}
          {Object.entries(TARGET_LABELS)
            .filter(([value]) => value !== "VISUAL" || visuals || target === "VISUAL")
            .map(([value, name]) => (
              <option key={value} value={value}>
                {name}
              </option>
            ))}
        </NativeSelect>
        <LineSubject
          part={part}
          row={row}
          onSkill={skillKey !== undefined}
          reference={reference}
          fieldsId={fieldsId}
          autoFocus={autoFocus}
          onChange={put}
          onName={(field) => onChange(nameLineField(row, field, skills))}
        />
      </div>
      <LineValues part={part} row={row} autoFocus={autoFocus} onChange={put} />
      <div className="chl-notes">
        <ChangeKindHint row={row} onPick={(next) => put({ kind: next })} />
        {problem && (
          <p role="alert" className="type-meta text-destructive">
            {problem}
          </p>
        )}
      </div>
      {/* Drawn on the first row; here so that the keyboard goes from the name straight to the values. */}
      <Button
        type="button"
        size="icon-sm"
        variant="ghost"
        className="chl-remove"
        aria-label={`Bỏ ${label}`}
        title="Bỏ dòng"
        onClick={onRemove}
      >
        <X aria-hidden />
      </Button>
    </li>
  )
}

/** What exactly the line is about, beside its target: the number of a skill, a stat, a role, or a mechanic's name. */
function LineSubject({
  part,
  row,
  onSkill,
  reference,
  fieldsId,
  autoFocus,
  onChange,
  onName,
}: {
  part: (name: string) => string
  row: ChangeRow
  onSkill: boolean
  reference: Content | null
  fieldsId: string
  autoFocus: boolean
  onChange: (patch: Partial<ChangeRow>) => void
  onName: (field: string) => void
}) {
  if (onSkill)
    return (
      <Input
        aria-label={part("thông số")}
        list={fieldsId}
        placeholder="Thông số, ví dụ Hồi chiêu"
        value={SKILL_FIELD_LABELS[row.field] ?? row.field}
        autoFocus={autoFocus}
        onChange={(event) => {
          const typed = event.target.value
          onName(Object.entries(SKILL_FIELD_LABELS).find(([, name]) => name === typed)?.[0] ?? typed)
        }}
      />
    )
  if (row.type === "STAT") {
    const stats = statOptions(reference)
    const known = stats.length ? stats : Object.entries(STAT_LABELS).map(([key, label]) => ({ key, label, unit: "" }))
    return (
      <NativeSelect
        aria-label={part("chỉ số")}
        value={row.key}
        autoFocus={autoFocus}
        onChange={(event) =>
          onChange({ key: event.target.value, unit: known.find((stat) => stat.key === event.target.value)?.unit ?? "" })
        }
      >
        <option value="">Chọn chỉ số</option>
        {row.key && !known.some((stat) => stat.key === row.key) && (
          <option value={row.key}>{STAT_LABELS[row.key] ?? row.key}</option>
        )}
        {known.map((stat) => (
          <option key={stat.key} value={stat.key}>
            {stat.label}
          </option>
        ))}
      </NativeSelect>
    )
  }
  if (row.type === "ROLE")
    return (
      <NativeSelect
        aria-label={part("vai trò")}
        value={row.key}
        onChange={(event) => onChange({ key: event.target.value })}
      >
        <option value="">Chọn vai trò</option>
        {Object.entries(ROLES).map(([key, name]) => (
          <option key={key} value={key}>
            {name}
          </option>
        ))}
      </NativeSelect>
    )
  if (row.type === "VISUAL")
    return (
      <NativeSelect
        aria-label={part("loại ảnh")}
        value={row.key}
        onChange={(event) => onChange({ key: event.target.value })}
      >
        <option value="">Chọn loại ảnh</option>
        {Object.entries(MEDIA_ROLES).map(([key, name]) => (
          <option key={key} value={key}>
            {name}
          </option>
        ))}
      </NativeSelect>
    )
  if (row.type === "MECHANIC")
    return (
      <Input
        aria-label={part("tên cơ chế")}
        placeholder="Tên cơ chế hoặc chiêu"
        value={row.key}
        autoFocus={autoFocus}
        onChange={(event) => onChange({ key: event.target.value })}
      />
    )
  return null
}

function LineValues({
  part,
  row,
  autoFocus,
  onChange,
}: {
  part: (name: string) => string
  row: ChangeRow
  autoFocus: boolean
  onChange: (patch: Partial<ChangeRow>) => void
}) {
  if (row.type === "ROLE")
    return (
      <div className="flex gap-4 px-2">
        {(["Thêm", "Bỏ"] as const).map((name) => (
          <label key={name} className="type-body flex cursor-pointer items-center gap-2">
            <input
              type="radio"
              name={`${row.id}-added`}
              className="size-4 accent-primary"
              checked={row.added === (name === "Thêm")}
              onChange={() => onChange({ added: name === "Thêm" })}
            />
            {name}
          </label>
        ))}
      </div>
    )
  if (row.type === "MECHANIC" || row.type === "OTHER")
    return (
      <Textarea
        aria-label={part("nội dung")}
        rows={1}
        className="min-h-9 py-1.5"
        placeholder="Thay đổi gì"
        value={row.description}
        // A mechanic starts with its name.
        autoFocus={autoFocus && row.type === "OTHER"}
        onChange={(event) => onChange({ description: event.target.value })}
      />
    )
  const unit = row.type === "STAT" ? UNIT_LABELS[row.unit] : ""
  const value = (side: "oldValue" | "newValue") => {
    const before = side === "oldValue"
    const common = {
      "aria-label": part(before ? "trước" : "sau"),
      placeholder: before ? "Trước" : "Sau",
      value: row[side],
      className: unit ? "pr-8" : undefined,
      onChange: (event: { target: { value: string } }) => onChange({ [side]: event.target.value }),
    }
    if (row.type !== "STAT") return <Textarea rows={1} {...common} />
    return (
      <span className="chl-unit">
        <Input inputMode="decimal" {...common} />
        {unit && <span className="type-meta">{unit}</span>}
      </span>
    )
  }
  return (
    <div className="chl-values">
      {value("oldValue")}
      <ArrowRight aria-hidden className="chl-arrow size-4" />
      {value("newValue")}
    </div>
  )
}
