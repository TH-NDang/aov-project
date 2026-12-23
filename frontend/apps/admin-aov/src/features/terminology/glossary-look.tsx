import type { ReactNode } from "react"
import { Checkbox } from "@aov/ui/components/checkbox"
import { Input } from "@aov/ui/components/input"
import { referenceInputPlainText } from "@aov/ui/lib/reference-input-dom"
import type { EntityReference } from "@aov/ui/lib/entity-rich-text"
import { EntryPart } from "@/components/entry-part"
import { AdminEntityText } from "./catalog"
import { entryKey, isTerm } from "./glossary-model"
import { TermIconPicker } from "./term-icon-picker"

/** The names of terms and heroes are found in a text by themselves; an item's is too easily a common word. */
const foundByName = (entity: EntityReference) => entity.autoMatch ?? ["hero", "term"].includes(entity.kind)

/** How an entry looks where a description names it, and whether it is found there by its name. */
export function GlossaryLook({
  entity,
  name,
  editing,
  onEdit,
  onDone,
  onChange,
}: {
  entity: EntityReference
  name: string
  editing: boolean
  onEdit?: () => void
  onDone: () => void
  onChange: (patch: Partial<EntityReference>) => void
}) {
  const { display = {} } = entity
  const look = (patch: NonNullable<EntityReference["display"]>) => onChange({ display: { ...display, ...patch } })
  const hex = /^#[0-9a-f]{6}$/i.test(display.color ?? "") ? display.color! : "#2563eb"
  return (
    <EntryPart
      title="Trong mô tả"
      editing={editing}
      onEdit={onEdit}
      onDone={onDone}
      // The icons come before any field, and a field would raise the keyboard of a phone.
      first="[aria-pressed=true], [role=checkbox]"
      form={() => (
        <>
          {isTerm(entity) && <TermIconPicker entity={entity} onChange={(icon) => onChange({ icon })} />}
          <div className="grid gap-1.5">
            <span className="flex min-h-6 items-center justify-between gap-2">
              <span className="type-label">Màu chữ</span>
              {display.color && (
                <button
                  type="button"
                  className="type-meta underline underline-offset-2 hover:text-foreground"
                  onClick={() => look({ color: undefined })}
                >
                  Dùng mặc định
                </button>
              )}
            </span>
            <span className="flex items-center gap-2">
              <input
                type="color"
                aria-label="Chọn màu chữ"
                className="size-9 shrink-0 cursor-pointer rounded-md border bg-transparent p-1"
                value={hex}
                onChange={(event) => look({ color: event.target.value })}
              />
              <Input
                aria-label="Mã màu chữ"
                placeholder="Mặc định"
                value={display.color ?? ""}
                onChange={(event) => look({ color: event.target.value || undefined })}
              />
            </span>
          </div>
          <div className="grid gap-1">
            <Choice checked={foundByName(entity)} onChange={(autoMatch) => onChange({ autoMatch })}>
              Tự nhận ra tên trong mô tả
            </Choice>
            {isTerm(entity) && (
              <Choice
                checked={entity.inGlossary !== false}
                onChange={(shown) => onChange({ inGlossary: shown ? undefined : false })}
              >
                Hiện ở trang Thuật ngữ của Wiki
              </Choice>
            )}
            <Choice checked={display.showIcon !== false} onChange={(showIcon) => look({ showIcon })}>
              Hiện biểu tượng
            </Choice>
            <Choice checked={display.underline === true} onChange={(underline) => look({ underline })}>
              Gạch dưới
            </Choice>
          </div>
          {(["wiki", "admin"] as const).map((app) => (
            <label key={app} className="grid gap-1.5">
              <span className="type-label">Trang mở khi bấm, trên {app === "wiki" ? "Wiki" : "Admin"}</span>
              <Input
                placeholder="Tự chọn"
                value={entity.destinations?.[app] ?? ""}
                onChange={(event) =>
                  onChange({ destinations: { ...entity.destinations, [app]: event.target.value || undefined } })
                }
              />
            </label>
          ))}
        </>
      )}
    >
      <div className="gle-text">
        <p className="type-body">
          <AdminEntityText text={`<ref=${entryKey(entity)}>${referenceInputPlainText(name) || "…"}</ref>`} />
        </p>
        <p className="type-meta">{foundByName(entity) ? "Tự nhận ra khi gặp tên" : "Chỉ hiện khi chọn bằng @"}</p>
        {isTerm(entity) && (
          <p className="type-meta">
            {entity.inGlossary === false ? "Không có ở trang Thuật ngữ của Wiki" : "Có ở trang Thuật ngữ của Wiki"}
          </p>
        )}
      </div>
    </EntryPart>
  )
}

function Choice({
  checked,
  onChange,
  children,
}: {
  checked: boolean
  onChange: (checked: boolean) => void
  children: ReactNode
}) {
  return (
    <label className="flex min-h-9 cursor-pointer items-center gap-2.5 type-body">
      <Checkbox checked={checked} onCheckedChange={(next) => onChange(next === true)} />
      {children}
    </label>
  )
}
