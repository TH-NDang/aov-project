import { useState } from "react"
import { ArrowDown, ArrowUp, Check, Copy, FolderInput, PencilLine, Plus, Trash2 } from "lucide-react"
import { Button } from "@aov/ui/components/button"
import { Input } from "@aov/ui/components/input"
import { Textarea } from "@aov/ui/components/textarea"
import { ruleBlocks } from "@aov/ui/lib/game-mode"
import { confirmAction } from "@/components/confirm-dialog"
import { EditOnClick } from "@/components/edit-on-click"
import { IconUpload } from "./auto-chess/guide-fields"
import { RowMenu } from "./entry-controls"
import type { RuleSection } from "./game-mode-api"
import "./rules-editor.css"

const NEW_GROUP = "Nhóm mới"
const UNGROUPED = "Chưa xếp nhóm"
const groupOf = (rule: RuleSection) => rule.group ?? ""
const blank = (rule: RuleSection) => !rule.title.trim() && !rule.body?.trim() && !rule.imageAssetId

/** The pictures beside the rules: how one is shown, and how a new one is kept. */
export interface RulePictures {
  of: (assetId?: string | null) => string | undefined
  upload: (file: File) => Promise<string>
}

/** Moves one rule past its neighbour in the same group; rules of other groups keep their places. */
function moveWithin(rules: RuleSection[], at: number, delta: -1 | 1) {
  const same = rules.flatMap((rule, index) => (groupOf(rule) === groupOf(rules[at]) ? [index] : []))
  const target = same[same.indexOf(at) + delta]
  if (target === undefined) return rules
  const next = [...rules]
  ;[next[at], next[target]] = [next[target], next[at]]
  return next
}

/**
 * Rules grouped and worded the way readers see them. A click on one opens it where it stands; its menu moves, copies,
 * regroups or removes it.
 */
export function RulesEditor({
  rules,
  pictures,
  onChange,
}: {
  rules: RuleSection[]
  pictures: RulePictures
  /** None for someone who may only read. */
  onChange?: (rules: RuleSection[]) => void
}) {
  // A rule just added stands open, also the first one of a mode.
  const [editing, setEditing] = useState<number | null>(() => {
    const at = rules.findIndex(blank)
    return at < 0 ? null : at
  })
  const groups = [...new Set(rules.map(groupOf))]
  const add = (at: number, rule: RuleSection) => {
    onChange?.([...rules.slice(0, at), rule, ...rules.slice(at)])
    setEditing(at)
  }
  const close = () => {
    // One that was never filled in goes as it came.
    if (editing !== null && rules[editing] && blank(rules[editing]))
      onChange?.(rules.filter((_, index) => index !== editing))
    setEditing(null)
  }
  const remove = async (at: number) => {
    const sure = await confirmAction({
      title: `Xóa luật “${rules[at].title}”?`,
      description: "Bản đã lưu chỉ đổi khi bạn lưu.",
      confirmLabel: "Xóa",
    })
    if (!sure) return
    onChange?.(rules.filter((_, index) => index !== at))
    setEditing(null)
  }
  return (
    <div className="rls">
      {groups.map((group) => {
        const entries = rules.flatMap((rule, at) => (groupOf(rule) === group ? [{ rule, at }] : []))
        return (
          <section key={group} className="rls-group" aria-label={group || "Luật chưa xếp nhóm"}>
            {(group || groups.length > 1) && (
              <GroupName
                name={group}
                onRename={
                  onChange &&
                  ((name) =>
                    onChange(rules.map((rule) => (groupOf(rule) === group ? { ...rule, group: name || null } : rule))))
                }
              />
            )}
            <ul className="rls-rules">
              {entries.map(({ rule, at }, position) =>
                editing === at && onChange ? (
                  <li key={at}>
                    <RuleForm
                      rule={rule}
                      pictures={pictures}
                      onChange={(next) => onChange(rules.map((other, index) => (index === at ? next : other)))}
                      onDone={close}
                    />
                  </li>
                ) : (
                  <li key={at} className="rls-rule">
                    {rule.imageAssetId && (
                      <img className="rls-picture" src={pictures.of(rule.imageAssetId)} alt="" loading="lazy" />
                    )}
                    <EditOnClick className="min-w-0 flex-1" onEdit={onChange && (() => setEditing(at))}>
                      <h4 className="rls-title type-body">{rule.title || "Chưa có tiêu đề"}</h4>
                      <RuleBody body={rule.body} />
                    </EditOnClick>
                    {onChange && (
                      <RowMenu
                        label={`Tùy chọn cho luật ${rule.title}`}
                        actions={[
                          { label: "Sửa", icon: <PencilLine />, onSelect: () => setEditing(at) },
                          {
                            label: "Lên trên",
                            icon: <ArrowUp />,
                            disabled: position === 0,
                            onSelect: () => onChange(moveWithin(rules, at, -1)),
                          },
                          {
                            label: "Xuống dưới",
                            icon: <ArrowDown />,
                            disabled: position === entries.length - 1,
                            onSelect: () => onChange(moveWithin(rules, at, 1)),
                          },
                          {
                            label: "Chuyển nhóm",
                            icon: <FolderInput />,
                            choices: groups.filter(Boolean).map((name) => ({
                              label: name,
                              current: name === group,
                              onSelect: () =>
                                onChange(
                                  rules.map((other, index) => (index === at ? { ...rule, group: name } : other)),
                                ),
                            })),
                          },
                          {
                            label: "Nhân bản",
                            icon: <Copy />,
                            onSelect: () => add(at + 1, { ...rule, title: `${rule.title} (bản sao)` }),
                          },
                          {
                            label: "Xóa",
                            icon: <Trash2 />,
                            destructive: true,
                            apart: true,
                            onSelect: () => remove(at),
                          },
                        ]}
                      />
                    )}
                  </li>
                ),
              )}
            </ul>
            {onChange && (
              <Button
                type="button"
                size="sm"
                variant="ghost"
                className="rls-add"
                aria-label={group ? `Thêm luật vào ${group}` : "Thêm luật"}
                onClick={() => add(entries.at(-1)!.at + 1, { group: group || null, title: "", body: "" })}
              >
                <Plus /> Thêm luật
              </Button>
            )}
          </section>
        )
      })}
      {onChange && (
        <Button
          type="button"
          size="sm"
          variant="outline"
          className="justify-self-start"
          onClick={() => add(rules.length, { group: rules.length ? NEW_GROUP : null, title: "", body: "" })}
        >
          <Plus /> {rules.length ? "Thêm nhóm luật" : "Thêm luật"}
        </Button>
      )}
    </div>
  )
}

/** A group's name; a click turns it into a box that renames every rule of the group. */
function GroupName({ name, onRename }: { name: string; onRename?: (name: string) => void }) {
  const [typed, setTyped] = useState<string | null>(null)
  const shown = name || UNGROUPED
  if (typed === null || !onRename)
    return (
      <h3 className="rls-name type-label">
        {onRename ? (
          <button type="button" title="Bấm để đổi tên nhóm" onClick={() => setTyped(name)}>
            {shown}
          </button>
        ) : (
          shown
        )}
      </h3>
    )
  const commit = () => {
    if (typed.trim() !== name) onRename(typed.trim())
    setTyped(null)
  }
  return (
    <Input
      autoFocus
      aria-label="Tên nhóm"
      className="max-w-80"
      maxLength={120}
      value={typed}
      onChange={(event) => setTyped(event.target.value)}
      onBlur={commit}
      onKeyDown={(event) => {
        if (event.nativeEvent.isComposing) return
        if (event.key === "Enter") commit()
        if (event.key !== "Escape") return
        event.stopPropagation()
        setTyped(null)
      }}
    />
  )
}

function RuleForm({
  rule,
  pictures,
  onChange,
  onDone,
}: {
  rule: RuleSection
  pictures: RulePictures
  onChange: (rule: RuleSection) => void
  onDone: () => void
}) {
  return (
    <div className="rls-form">
      <Input
        autoFocus
        aria-label="Tiêu đề"
        placeholder="Tiêu đề"
        maxLength={160}
        value={rule.title}
        onChange={(event) => onChange({ ...rule, title: event.target.value })}
      />
      <Textarea
        aria-label="Nội dung"
        placeholder="Nội dung. Dòng bắt đầu bằng “- ” thành gạch đầu dòng."
        rows={5}
        maxLength={4000}
        value={rule.body ?? ""}
        onChange={(event) => onChange({ ...rule, body: event.target.value })}
      />
      <div className="flex items-center gap-2">
        <IconUpload
          src={pictures.of(rule.imageAssetId)}
          label={rule.imageAssetId ? "Đổi ảnh minh họa" : "Tải ảnh minh họa"}
          onFile={async (file) => onChange({ ...rule, imageAssetId: await pictures.upload(file) })}
        />
        {rule.imageAssetId && (
          <Button type="button" variant="ghost" size="sm" onClick={() => onChange({ ...rule, imageAssetId: null })}>
            Bỏ ảnh
          </Button>
        )}
      </div>
      <Button type="button" variant="outline" size="sm" className="justify-self-start" onClick={onDone}>
        <Check /> Xong
      </Button>
    </div>
  )
}

/** Paragraphs and lists as the Wiki lays them out. */
function RuleBody({ body }: { body?: string | null }) {
  return ruleBlocks(body).map((block, at) =>
    block.kind === "text" ? (
      <p key={at} className="type-body">
        {block.text}
      </p>
    ) : (
      <ul key={at} className="type-body ml-4 list-disc">
        {block.items.map((item, index) => (
          <li key={index}>{item}</li>
        ))}
      </ul>
    ),
  )
}
