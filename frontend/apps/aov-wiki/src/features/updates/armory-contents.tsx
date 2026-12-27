import { WikiImage } from "../../components/wiki-image"
import { useWikiText } from "../../context/wiki-context"
import type { EntryContents } from "../../lib/entry-contents"
import "./armory-contents.css"

/** What an entry gives: its stats, amounts first, then what it does, each effect led by its name. */
export function Contents({ gives }: { gives: EntryContents }) {
  return (
    <>
      {gives.stats.length > 0 && (
        <p className="wiki-armory-stats">
          {gives.stats.map(({ label, amount }) => (
            <span key={label}>
              <b>{amount}</b> {label}
            </span>
          ))}
        </p>
      )}
      {gives.effects.map(({ lead, text }, index) => (
        <p key={index} className="wiki-armory-effect">
          {lead && <b>{lead}: </b>}
          {text}
        </p>
      ))}
    </>
  )
}

/** What a new item is built from, each part with its picture; `foot` keeps it on the bottom edge of its card. */
export function Parts({ gives, foot = false }: { gives: EntryContents; foot?: boolean }) {
  const text = useWikiText()
  if (!gives.parts.length) return null
  return (
    <p className="wiki-armory-parts" data-foot={foot || undefined}>
      {text("Ghép từ", "Built from")}
      {gives.parts.map(({ id, name, image, quantity }) => (
        <span key={id}>
          {image && <WikiImage className="wiki-armory-part-art" frameWidth={32} src={image} alt="" />}
          {name}
          {quantity > 1 && ` ×${quantity}`}
        </span>
      ))}
    </p>
  )
}
