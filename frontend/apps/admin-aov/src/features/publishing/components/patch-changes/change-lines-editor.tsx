import { useId, useRef } from "react"
import { Plus } from "lucide-react"
import { Button } from "@aov/ui/components/button"
import type { ChangeSource, Content } from "@/lib/hero-types"
import { lineTarget, newLine, type LineTarget } from "../../model/patch-changes/change-line-model"
import type { ChangeRow } from "../../model/patch-changes/patch-change-model"
import { SKILL_FIELD_LABELS } from "../../model/skills/skill-field-labels"
import { selectSkillTranslation } from "../../model/skills/hero-skills"
import { SkillArtwork } from "../skills/skill-artwork"
import { ChangeLineRow, lineSkillName } from "./change-line-row"
import "./change-lines-editor.css"

const FIELD_NAMES = [...new Set(Object.values(SKILL_FIELD_LABELS))]

/** A line for the target, after the other lines about it. */
function withLine(rows: ChangeRow[], line: ChangeRow, target: LineTarget, targetOf: (row: ChangeRow) => LineTarget) {
  const at = rows.map(targetOf).lastIndexOf(target) + 1 || rows.length
  return [...rows.slice(0, at), line, ...rows.slice(at)]
}

/** The changes of one hero, edited where they are listed. A press on a skill starts a line about it. */
export function ChangeLinesEditor({
  rows,
  heroKind,
  heroId,
  locale,
  reference,
  source,
  problems,
  onChange,
}: {
  rows: ChangeRow[]
  heroKind: string
  heroId: string
  locale: string
  /** The hero content whose skills and stats the lines are about; null for a hero without published data. */
  reference: Content | null
  source: ChangeSource
  problems?: Map<string, string>
  onChange: (rows: ChangeRow[]) => void
}) {
  const fieldsId = useId()
  const added = useRef<string | null>(null)
  const skills = [...(reference?.SKILLS?.skills ?? [])].sort((a, b) => a.displayOrder - b.displayOrder)
  const add = (target: LineTarget) => {
    const line = newLine(target, skills)
    added.current = line.id
    onChange(withLine(rows, line, target, (row) => lineTarget(row, skills)))
  }
  return (
    <div className="chg-lines">
      <ol className="chg-list" aria-label="Các dòng thay đổi">
        {rows.map((row, index) => (
          <ChangeLineRow
            key={row.id}
            label={`Dòng ${index + 1}`}
            row={row}
            heroKind={heroKind}
            heroId={heroId}
            reference={reference}
            fieldsId={fieldsId}
            visuals={source === "SNAPSHOT"}
            problem={problems?.get(row.id)}
            autoFocus={added.current === row.id}
            onChange={(next) => onChange(rows.map((item) => (item.id === row.id ? next : item)))}
            onRemove={() => onChange(rows.filter((item) => item.id !== row.id))}
          />
        ))}
      </ol>
      <div className="chg-add" role="group" aria-label="Thêm dòng">
        {skills.map((skill) => {
          const name = lineSkillName(skill.skillKey, skills)
          return (
            <Button
              key={skill.skillKey}
              type="button"
              size="sm"
              variant="ghost"
              aria-label={`Thêm dòng ${name}`}
              title={selectSkillTranslation(skill, locale)?.name ?? undefined}
              onClick={() => add(`skill:${skill.skillKey}`)}
            >
              <SkillArtwork skill={skill} heroId={heroId} className="chg-art" />
              {name}
            </Button>
          )
        })}
        {!skills.length && <AddButton name="Cơ chế" onClick={() => add("MECHANIC")} />}
        <AddButton name="Chỉ số" onClick={() => add("STAT")} />
        <AddButton name="Khác" onClick={() => add("OTHER")} />
      </div>
      <datalist id={fieldsId}>
        {FIELD_NAMES.map((name) => (
          <option key={name} value={name} />
        ))}
      </datalist>
    </div>
  )
}

function AddButton({ name, onClick }: { name: string; onClick: () => void }) {
  return (
    <Button type="button" size="sm" variant="ghost" aria-label={`Thêm dòng ${name}`} onClick={onClick}>
      <Plus aria-hidden /> {name}
    </Button>
  )
}
