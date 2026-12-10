import type { CSSProperties, ReactNode } from "react"
import { WikiImage } from "../../../components/wiki-image"
import { useWikiText } from "../../../context/wiki-context"
import type { ModeImage } from "../auto-chess-model"
import { ObjectIcon } from "./map-board"
import {
  CATEGORY_NAMES,
  familyOf,
  spawnClock,
  timingText,
  type Category,
  type MapContent,
  type MapObject,
} from "@aov/ui/lib/battle-map"
import "./map-codex.css"

/** The kinds in the order the codex shows them: the big monsters first, the small print last. */
const CODEX_ORDER: readonly Category[] = ["EPIC", "MINION", "STRUCTURE", "MONSTER", "MECHANIC"]

interface EntryProps {
  images: Record<string, ModeImage>
  onPick: (ref: string) => void
  /** The object under the pointer, so the board can light its places; null when the pointer leaves. */
  onHover: (code: string | null) => void
}

/**
 * Every object of the map by kind, each kind in a look of its own: the big monsters as picture cards with their later
 * forms, the minions as the waves of the match, the structures as the chain from the base out, the jungle as picture
 * tiles and the mechanics as small plates. Wide screens show it in the panel beside the board, phones under it.
 */
export function MapCodex({
  content,
  shown,
  ...entry
}: EntryProps & { content: MapContent; shown: ReadonlySet<Category> }) {
  const text = useWikiText()
  const sections = CODEX_ORDER.filter((category) => shown.has(category))
    .map((category) => ({ category, objects: content.objects.filter((object) => object.category === category) }))
    .filter((section) => section.objects.length > 0)
  return (
    <nav className="wiki-map-codex" aria-label={text("Danh sách", "All places")}>
      {sections.map(({ category, objects }) => (
        <section key={category} aria-labelledby={`wiki-map-codex-${category}`}>
          <h2 id={`wiki-map-codex-${category}`} className="wiki-map-codex-title">
            {text(...CATEGORY_NAMES[category])}
          </h2>
          {category === "EPIC" ? (
            <EpicCards content={content} objects={objects} {...entry} />
          ) : category === "MINION" ? (
            <Waves objects={objects} {...entry} />
          ) : category === "STRUCTURE" ? (
            <Chain objects={objects.filter((object) => !object.family)} {...entry} />
          ) : category === "MONSTER" ? (
            <Tiles objects={objects} {...entry} />
          ) : (
            <Plates objects={objects} {...entry} />
          )}
        </section>
      ))}
    </nav>
  )
}

/** A button for one object that names it to the board while the pointer or the focus is on it. */
function Entry({
  object,
  className,
  onPick,
  onHover,
  children,
}: Omit<EntryProps, "images"> & { object: MapObject; className: string; children: ReactNode }) {
  return (
    <button
      type="button"
      className={className}
      title={object.name}
      onClick={() => onPick(object.code)}
      onPointerEnter={(event) => event.pointerType === "mouse" && onHover(object.family ?? object.code)}
      onPointerLeave={() => onHover(null)}
      onFocus={() => onHover(object.family ?? object.code)}
      onBlur={() => onHover(null)}
    >
      {children}
    </button>
  )
}

function Socket({
  object,
  images,
  size = 24,
}: {
  object: MapObject
  images: Record<string, ModeImage>
  size?: number
}) {
  return (
    <span className="wiki-frame-socket wiki-map-codex-socket" data-category={object.category}>
      <ObjectIcon object={object} images={images} size={size} />
    </span>
  )
}

/** The game's picture of an object filling its card, or its icon on the dark panel when it has none. */
function Art({ object, images, width }: { object: MapObject; images: Record<string, ModeImage>; width: number }) {
  const picture = object.pictureAssetId ? images[object.pictureAssetId] : undefined
  return picture ? (
    <WikiImage className="wiki-map-codex-art" src={picture.url} alt="" frameWidth={width} />
  ) : (
    <span className="wiki-map-codex-art" data-empty="">
      <Socket object={object} images={images} size={30} />
    </span>
  )
}

const bySpawn = (a: MapObject, b: MapObject) =>
  (a.firstSpawn?.seconds ?? Number.POSITIVE_INFINITY) - (b.firstSpawn?.seconds ?? Number.POSITIVE_INFINITY)

/** Big monsters as picture cards in the order they come, each with the forms it grows into. */
function EpicCards({ content, objects, ...entry }: EntryProps & { content: MapContent; objects: MapObject[] }) {
  const cards = objects.filter((object) => !object.family).sort(bySpawn)
  return (
    <ul className="wiki-map-codex-epics">
      {cards.map((head) => {
        const first = spawnClock(head.firstSpawn)
        const forms = familyOf(content, head).slice(1)
        return (
          <li key={head.code}>
            <Entry object={head} className="wiki-map-codex-epic" {...entry}>
              <Art object={head} images={entry.images} width={256} />
              {first && <span className="wiki-map-codex-clock">{first}</span>}
              <span className="wiki-map-codex-epic-name">
                <strong>{head.name}</strong>
                {head.summary && <small>{head.summary}</small>}
              </span>
            </Entry>
            {forms.length > 0 && (
              <ul className="wiki-map-codex-forms">
                {forms.map((form) => (
                  <li key={form.code}>
                    <Entry object={form} className="wiki-map-codex-form" {...entry}>
                      <ObjectIcon object={form} images={entry.images} size={18} />
                      <span>{form.name}</span>
                      {spawnClock(form.firstSpawn) && <em>{spawnClock(form.firstSpawn)}</em>}
                    </Entry>
                  </li>
                ))}
              </ul>
            )}
          </li>
        )
      })}
    </ul>
  )
}

/** Minions as the waves of the match: what joins at each time, then those that come only when earned. */
function Waves({ objects, ...entry }: EntryProps & { objects: MapObject[] }) {
  const text = useWikiText()
  const times = [...new Set(objects.map((object) => object.firstSpawn?.seconds).filter((at) => at != null))].sort(
    (a, b) => a - b,
  )
  const earned = objects.filter((object) => object.firstSpawn?.seconds == null)
  return (
    <>
      <ol className="wiki-map-codex-waves" style={{ "--count": times.length } as CSSProperties}>
        {times.map((at) => {
          const joining = objects.filter((object) => object.firstSpawn?.seconds === at)
          return (
            <li key={at}>
              <span className="wiki-map-codex-wave-faces">
                {joining.map((object) => (
                  <Entry key={object.code} object={object} className="wiki-map-codex-face" {...entry}>
                    <Socket object={object} images={entry.images} />
                  </Entry>
                ))}
              </span>
              <em>{spawnClock({ seconds: at })}</em>
              <small>{joining.map((object) => object.name).join(", ")}</small>
            </li>
          )
        })}
      </ol>
      {earned.length > 0 && (
        <div className="wiki-map-codex-earned">
          <span>{text("Theo điều kiện", "When earned")}</span>
          <ul>
            {earned.map((object) => (
              <li key={object.code}>
                <Entry object={object} className="wiki-map-codex-plate" {...entry}>
                  <ObjectIcon object={object} images={entry.images} size={18} />
                  <span title={timingText(object.firstSpawn) ?? undefined}>{object.name}</span>
                </Entry>
              </li>
            ))}
          </ul>
        </div>
      )}
    </>
  )
}

/** Structures as the chain from the base out to the first tower. */
function Chain({ objects, ...entry }: EntryProps & { objects: MapObject[] }) {
  return (
    <ol className="wiki-map-codex-chain" style={{ "--count": objects.length } as CSSProperties}>
      {objects.map((object) => (
        <li key={object.code}>
          <Entry object={object} className="wiki-map-codex-link" {...entry}>
            <Socket object={object} images={entry.images} />
            <span>{object.name}</span>
          </Entry>
        </li>
      ))}
    </ol>
  )
}

/** Jungle monsters as picture tiles with the time they first come. */
function Tiles({ objects, ...entry }: EntryProps & { objects: MapObject[] }) {
  return (
    <ul className="wiki-map-codex-tiles">
      {objects.map((object) => {
        const first = spawnClock(object.firstSpawn)
        return (
          <li key={object.code}>
            <Entry object={object} className="wiki-map-codex-tile" {...entry}>
              <Art object={object} images={entry.images} width={128} />
              {first && <span className="wiki-map-codex-clock">{first}</span>}
              <span className="wiki-map-codex-tile-name">{object.name}</span>
            </Entry>
          </li>
        )
      })}
    </ul>
  )
}

/** Mechanics and any other kind as small plates with their icon. */
function Plates({ objects, ...entry }: EntryProps & { objects: MapObject[] }) {
  return (
    <ul className="wiki-map-codex-plates">
      {objects.map((object) => {
        const first = spawnClock(object.firstSpawn)
        return (
          <li key={object.code}>
            <Entry object={object} className="wiki-map-codex-plate" {...entry}>
              <ObjectIcon object={object} images={entry.images} size={20} />
              <span>{object.name}</span>
              {first && <em>{first}</em>}
            </Entry>
          </li>
        )
      })}
    </ul>
  )
}
