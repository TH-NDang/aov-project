import type { CSSProperties, ReactNode } from "react"
import { WikiImage } from "../../../components/wiki-image"
import { WikiTip } from "../../../components/wiki-tip"
import { useWikiText } from "../../../context/wiki-context"
import type { ModeImage } from "../auto-chess-model"
import { ObjectIcon } from "./map-board"
import { KINDS } from "./map-kinds"
import { PartTitle } from "./map-parts"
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

interface EntryProps {
  images: Record<string, ModeImage>
  onPick: (ref: string) => void
  /** The object under the pointer, so the board can light its places; null when the pointer leaves. */
  onHover: (code: string | null) => void
  /** The object being read, marked in its kind. */
  chosen: string | null
}

/** The id of a kind's heading. */
const titleId = (kind: Category) => `wiki-map-kind-${kind.toLowerCase()}`

/**
 * Every object of the map by kind over the whole width of the page, each kind in a look of its own: the big monsters as
 * picture cards with their later forms, the jungle as picture tiles, the minions as the waves of the match, the
 * structures as the chain from the base out and the mechanics as small plates.
 */
export function MapCodex({ content, ...entry }: EntryProps & { content: MapContent }) {
  const text = useWikiText()
  const kinds = KINDS.map((kind) => ({
    kind,
    objects: content.objects.filter((object) => object.category === kind),
  })).filter(({ objects }) => objects.length > 0)
  return (
    <div className="wiki-map-codex">
      {kinds.map(({ kind, objects }) => (
        <section key={kind} data-kind={kind} aria-labelledby={titleId(kind)}>
          <PartTitle id={titleId(kind)}>{text(...CATEGORY_NAMES[kind])}</PartTitle>
          {kind === "EPIC" ? (
            <EpicCards content={content} objects={objects} {...entry} />
          ) : kind === "MINION" ? (
            <Waves objects={objects} {...entry} />
          ) : kind === "STRUCTURE" ? (
            <Chain objects={objects.filter((object) => !object.family)} {...entry} />
          ) : kind === "MONSTER" ? (
            <Tiles objects={objects} {...entry} />
          ) : (
            <Plates objects={objects} {...entry} />
          )}
        </section>
      ))}
    </div>
  )
}

/** A button for one object that names it to the board while the pointer or the focus is on it. */
function Entry({
  object,
  className,
  onPick,
  onHover,
  chosen,
  tip,
  children,
}: Omit<EntryProps, "images"> & {
  object: MapObject
  className: string
  /** What the entry itself does not say, on a card while the pointer rests on it. */
  tip?: { title: string; line?: string | null }
  children: ReactNode
}) {
  return (
    <WikiTip title={tip?.title} line={tip?.line} disabled={!tip}>
      <button
        type="button"
        className={className}
        aria-label={tip ? object.name : undefined}
        aria-current={chosen === object.code || undefined}
        onClick={() => onPick(object.code)}
        onPointerEnter={(event) => event.pointerType === "mouse" && onHover(object.family ?? object.code)}
        onPointerLeave={() => onHover(null)}
        // Only for the keyboard: a press with the mouse leaves the focus here, and the board would stay lit.
        onFocus={(event) => event.target.matches(":focus-visible") && onHover(object.family ?? object.code)}
        onBlur={() => onHover(null)}
      >
        {children}
      </button>
    </WikiTip>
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
                  <Entry
                    key={object.code}
                    object={object}
                    className="wiki-map-codex-face"
                    tip={{ title: object.name }}
                    {...entry}
                  >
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
                <Entry
                  object={object}
                  className="wiki-map-codex-plate"
                  tip={{ title: object.name, line: timingText(object.firstSpawn) }}
                  {...entry}
                >
                  <ObjectIcon object={object} images={entry.images} size={18} />
                  <span>{object.name}</span>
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

/** The most tiles one row still shows at a readable size. */
const TILES_A_ROW = 10

/** Jungle monsters as picture tiles with the time they first come: one row, or two even ones where the page is narrow. */
function Tiles({ objects, ...entry }: EntryProps & { objects: MapObject[] }) {
  return (
    <ul
      className="wiki-map-codex-tiles"
      style={
        {
          "--count": Math.min(objects.length, TILES_A_ROW),
          "--half": Math.ceil(Math.min(objects.length, TILES_A_ROW) / 2),
        } as CSSProperties
      }
    >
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
