import { useState } from "react"
import { Input } from "@aov/ui/components/input"
import { EntryPart } from "@/components/entry-part"
import type { ModeContent } from "./game-mode-api"
import { RowsEditor } from "./rows-editor"

/** Items that exist only in the mode. */
export function ModeItems({
  items,
  pictureOf,
  onChange,
}: {
  items: ModeContent["specialItems"]
  pictureOf: (assetId?: string | null) => string | undefined
  onChange?: (items: ModeContent["specialItems"]) => void
}) {
  const [editing, setEditing] = useState(false)
  return (
    <EntryPart
      title="Vật phẩm riêng"
      empty={!items.length}
      editing={editing && !!onChange}
      onEdit={onChange && (() => setEditing(true))}
      onDone={() => setEditing(false)}
      form={() => <ItemRows items={items} onChange={(next) => onChange?.(next)} />}
    >
      <Items items={items} pictureOf={pictureOf} />
    </EntryPart>
  )
}

function Items({
  items,
  pictureOf,
}: {
  items: ModeContent["specialItems"]
  pictureOf: (assetId?: string | null) => string | undefined
}) {
  return (
    <ul className="gmp-cells">
      {items.map((item, at) => {
        const icon = pictureOf(item.iconAssetId)
        return (
          <li key={at} className="gmp-cell">
            {icon && <img src={icon} alt="" loading="lazy" />}
            <span className="min-w-0">
              <span className="type-label block">{item.name}</span>
              {item.description && (
                <span className="type-meta block break-words whitespace-pre-line">{item.description}</span>
              )}
            </span>
          </li>
        )
      })}
    </ul>
  )
}

function ItemRows({
  items,
  onChange,
}: {
  items: ModeContent["specialItems"]
  onChange: (items: ModeContent["specialItems"]) => void
}) {
  return (
    <RowsEditor
      rows={items}
      empty={{ name: "", description: null, iconAssetId: null }}
      onChange={onChange}
      render={(item, update) => (
        <div className="rwe-fields">
          <Input
            value={item.name}
            aria-label="Tên vật phẩm"
            placeholder="Tên"
            onChange={(event) => update({ ...item, name: event.target.value })}
          />
          <Input
            value={item.description ?? ""}
            aria-label="Mô tả vật phẩm"
            placeholder="Mô tả"
            onChange={(event) => update({ ...item, description: event.target.value || null })}
          />
        </div>
      )}
    />
  )
}
