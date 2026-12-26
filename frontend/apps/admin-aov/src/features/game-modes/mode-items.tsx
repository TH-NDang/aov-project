import { useState } from "react"
import { Input } from "@aov/ui/components/input"
import { Textarea } from "@aov/ui/components/textarea"
import { MODE_ITEM_TIER_NAMES, MODE_ITEM_TIERS, namedGroups, type ModeItemTier } from "@aov/ui/lib/game-mode"
import { EntryPart } from "@/components/entry-part"
import { NativeSelect } from "@/components/native-select"
import { IconUpload } from "./auto-chess/guide-fields"
import { SuggestInput } from "./entry-controls"
import type { ModeItem } from "./game-mode-api"
import type { ModePictures } from "./mode-pictures"
import { RowsEditor } from "./rows-editor"

/** What exists only in the mode: its items, or a whole list such as its enchantments. */
export function ModeItems({
  items,
  pictures,
  onChange,
}: {
  items: ModeItem[]
  pictures: ModePictures
  onChange?: (items: ModeItem[]) => void
}) {
  const [editing, setEditing] = useState(false)
  return (
    <EntryPart
      title="Vật phẩm riêng"
      empty={!items.length}
      editing={editing && !!onChange}
      onEdit={onChange && (() => setEditing(true))}
      onDone={() => setEditing(false)}
      form={() => <ItemRows items={items} pictures={pictures} onChange={(next) => onChange?.(next)} />}
    >
      {namedGroups(items, (item) => item.section).map(({ name: section, entries }) =>
        namedGroups(entries, (item) => item.group).map(({ name: group, entries }) => (
          <section key={`${section}/${group}`} className="gmp-list">
            {(section || group) && (
              <h3 className="type-label">
                {[section, group].filter(Boolean).join(": ")} <span className="type-meta">{entries.length}</span>
              </h3>
            )}
            <Items items={entries} pictureOf={pictures.of} />
          </section>
        )),
      )}
    </EntryPart>
  )
}

function Items({ items, pictureOf }: { items: ModeItem[]; pictureOf: ModePictures["of"] }) {
  return (
    <ul className="gmp-cells">
      {items.map((item, at) => {
        const icon = pictureOf(item.iconAssetId)
        return (
          <li key={at} className="gmp-cell">
            {icon && <img src={icon} alt="" loading="lazy" />}
            <span className="min-w-0">
              <span className="type-label block">
                {item.name}
                {item.tier && <span className="type-meta"> {MODE_ITEM_TIER_NAMES[item.tier][0]}</span>}
              </span>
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
  pictures,
  onChange,
}: {
  items: ModeItem[]
  pictures: ModePictures
  onChange: (items: ModeItem[]) => void
}) {
  const written = (key: "section" | "group") => items.map((item) => item[key] ?? "")
  return (
    <RowsEditor
      rows={items}
      empty={{ name: "", description: null, iconAssetId: null, section: null, group: null, tier: null }}
      onChange={onChange}
      render={(item, update) => (
        <div className="flex items-start gap-2">
          <IconUpload
            size="sm"
            src={pictures.of(item.iconAssetId)}
            label="Tải biểu tượng"
            onFile={async (file) => update({ ...item, iconAssetId: await pictures.uploadIcon(file) })}
          />
          <div className="rwe-fields min-w-0 flex-1">
            <Input
              value={item.name}
              aria-label="Tên vật phẩm"
              placeholder="Tên"
              onChange={(event) => update({ ...item, name: event.target.value })}
            />
            <SuggestInput
              label="Danh sách của vật phẩm"
              placeholder="Danh sách, vd. Phù hiệu"
              value={item.section ?? ""}
              suggestions={written("section")}
              onChange={(section) => update({ ...item, section: section || null })}
            />
            <SuggestInput
              label="Nhóm vật phẩm"
              placeholder="Nhóm"
              value={item.group ?? ""}
              suggestions={written("group")}
              onChange={(group) => update({ ...item, group: group || null })}
            />
            <NativeSelect
              aria-label="Cấp vật phẩm"
              value={item.tier ?? ""}
              onChange={(event) => update({ ...item, tier: (event.target.value || null) as ModeItemTier | null })}
            >
              <option value="">Không có cấp</option>
              {MODE_ITEM_TIERS.map((tier) => (
                <option key={tier} value={tier}>
                  {MODE_ITEM_TIER_NAMES[tier][0]}
                </option>
              ))}
            </NativeSelect>
            <Textarea
              className="col-span-full min-h-9"
              rows={1}
              maxLength={1000}
              value={item.description ?? ""}
              aria-label="Mô tả vật phẩm"
              placeholder="Mô tả"
              onChange={(event) => update({ ...item, description: event.target.value || null })}
            />
          </div>
        </div>
      )}
    />
  )
}
