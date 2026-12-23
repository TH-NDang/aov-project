import { useState } from "react"
import { Input } from "@aov/ui/components/input"
import { EntryPart } from "@/components/entry-part"
import { headsByCode, usePublicHeroes } from "@/lib/public-heroes"
import { HeroCodePicker } from "./entry-controls"
import type { ModeContent } from "./game-mode-api"
import { RowsEditor } from "./rows-editor"

/** Heroes that exist only in the mode, or change in it. */
export function ModeHeroes({
  heroes,
  onChange,
}: {
  heroes: ModeContent["heroes"]
  onChange?: (heroes: ModeContent["heroes"]) => void
}) {
  const [editing, setEditing] = useState(false)
  return (
    <EntryPart
      title="Tướng riêng"
      empty={!heroes.length}
      editing={editing && !!onChange}
      onEdit={onChange && (() => setEditing(true))}
      onDone={() => setEditing(false)}
      form={() => <HeroRows heroes={heroes} onChange={(next) => onChange?.(next)} />}
    >
      <Heroes heroes={heroes} />
    </EntryPart>
  )
}

/** Each with the face the Wiki lists; a hero not linked to the library keeps its initial. */
function Heroes({ heroes }: { heroes: ModeContent["heroes"] }) {
  const heads = usePublicHeroes(headsByCode).data
  return (
    <ul className="gmp-cells">
      {heroes.map((hero, at) => {
        const head = hero.heroCode ? heads?.get(hero.heroCode) : undefined
        return (
          <li key={at} className="gmp-cell">
            {head ? <img src={head} alt="" loading="lazy" /> : <span aria-hidden>{hero.name.slice(0, 1)}</span>}
            <span className="min-w-0">
              <span className="type-label block truncate">{hero.name}</span>
              {hero.note && <span className="type-meta block break-words">{hero.note}</span>}
            </span>
          </li>
        )
      })}
    </ul>
  )
}

function HeroRows({
  heroes,
  onChange,
}: {
  heroes: ModeContent["heroes"]
  onChange: (heroes: ModeContent["heroes"]) => void
}) {
  return (
    <RowsEditor
      rows={heroes}
      empty={{ heroCode: null, name: "", note: null }}
      onChange={onChange}
      render={(hero, update) => (
        <div className="rwe-fields">
          <Input
            value={hero.name}
            aria-label="Tên tướng"
            placeholder="Tên"
            onChange={(event) => update({ ...hero, name: event.target.value })}
          />
          <HeroCodePicker
            value={hero.heroCode ?? null}
            unitName={hero.name}
            onChange={(heroCode) => update({ ...hero, heroCode })}
          />
          <Input
            value={hero.note ?? ""}
            aria-label="Ghi chú về tướng"
            placeholder="Ghi chú"
            onChange={(event) => update({ ...hero, note: event.target.value || null })}
          />
        </div>
      )}
    />
  )
}
