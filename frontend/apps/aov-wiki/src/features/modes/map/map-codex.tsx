import type { CSSProperties, ReactNode } from "react"
import { WikiImage } from "../../../components/wiki-image"
import { WikiTip } from "../../../components/wiki-tip"
import { useWikiText } from "../../../context/wiki-context"
import type { ModeImage } from "../auto-chess-model"
import { ObjectIcon } from "./map-board"
import { KINDS } from "./map-kinds"
import { PATROL_BOSS } from "./map-layer-model"
import { LaneRow, PartTitle } from "./map-parts"
import {
  CATEGORY_NAMES,
  familyOf,
  PATROL,
  patrolForms,
  refOf,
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
  /** What is under the pointer, so the board can light its places; null when the pointer leaves. */
  onHover: (ref: string | null) => void
  /** What is being read, marked in its kind. */
  chosen: string | null
}

/** The id of a kind's heading. */
const titleId = (kind: Category) => `wiki-map-kind-${kind.toLowerCase()}`

/**
 * Every object of the map by kind over the whole width of the page, each kind in a look of its own: the big monsters as
 * picture cards with their later forms, the jungle as picture tiles, the minions as the waves of the match, the
 * structures as the chain from the base out, the mechanics as small plates and the lanes under their marks.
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
      {content.lanes.length > 0 && (
        <section data-kind="LANES" aria-labelledby="wiki-map-kind-lanes">
          <PartTitle id="wiki-map-kind-lanes">{text("Đường và vai trò", "Lanes and roles")}</PartTitle>
          <LaneRow lanes={content.lanes} chosen={entry.chosen} onPick={entry.onPick} />
        </section>
      )}
    </div>
  )
}

/** A button for one object that names it to the board while the pointer or the focus is on it. */
function Entry({
  object,
  target = object.code,
  lights = object.family ?? object.code,
  className,
  onPick,
  onHover,
  chosen,
  tip,
  children,
}: Omit<EntryProps, "images"> & {
  object: MapObject
  /** What it opens and what the board lights, where that is not the object itself. */
  target?: string
  lights?: string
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
        aria-current={chosen === target || undefined}
        onClick={() => onPick(target)}
        onPointerEnter={(event) => event.pointerType === "mouse" && onHover(lights)}
        onPointerLeave={() => onHover(null)}
        // Only for the keyboard: a press with the mouse leaves the focus here, and the board would stay lit.
        onFocus={(event) => event.target.matches(":focus-visible") && onHover(lights)}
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

/** The game's picture of an object in a frame of its own, or its icon on the dark panel when it has none. */
function Art({ object, images, width }: { object: MapObject; images: Record<string, ModeImage>; width: number }) {
  const picture = object.pictureAssetId ? images[object.pictureAssetId] : undefined
  return (
    <span className="wiki-map-codex-art">
      {picture ? (
        <WikiImage className="wiki-map-codex-picture" src={picture.url} alt="" frameWidth={width} />
      ) : (
        <Socket object={object} images={images} size={30} />
      )}
    </span>
  )
}

/** The words of a picture card, under the picture: the name with the time it first comes. */
function Caption({ name, first, line }: { name: string; first: string | null; line?: string | null }) {
  return (
    <span className="wiki-map-codex-caption">
      <strong>{name}</strong>
      {first && <em>{first}</em>}
      {line && <small>{line}</small>}
    </span>
  )
}

/** Big monsters as picture cards in the order they come, each with the forms it grows into, and the one on patrol. */
function EpicCards({ content, objects, ...entry }: EntryProps & { content: MapContent; objects: MapObject[] }) {
  const cards = objects
    .filter((object) => !object.family)
    .flatMap((head) => [
      { head, patrol: false, at: head.firstSpawn?.seconds ?? Number.POSITIVE_INFINITY },
      ...(head.patrol ? [{ head, patrol: true, at: head.patrol.seconds }] : []),
    ])
    .sort((a, b) => a.at - b.at)
  return (
    <ul className="wiki-map-codex-epics">
      {cards.map(({ head, patrol }) => {
        if (patrol) return <PatrolCard key={PATROL} head={head} forms={patrolForms(content, head)} {...entry} />
        const forms = familyOf(content, head).slice(1)
        return (
          <li key={head.code}>
            <Entry object={head} className="wiki-map-codex-epic" {...entry}>
              <Art object={head} images={entry.images} width={320} />
              <Caption name={head.name} first={spawnClock(head.firstSpawn)} line={head.summary} />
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

/** The monster that walks the map: the pictures of those it is picked from, side by side in one frame. */
function PatrolCard({ head, forms, ...entry }: EntryProps & { head: MapObject; forms: MapObject[] }) {
  const text = useWikiText()
  const target = refOf(head.code, PATROL)
  return (
    <li>
      <Entry object={head} target={target} lights={target} className="wiki-map-codex-epic" {...entry}>
        <span className="wiki-map-codex-art" data-several="">
          {forms.map(({ code, pictureAssetId }) => {
            const picture = pictureAssetId ? entry.images[pictureAssetId] : undefined
            return (
              picture && (
                <WikiImage key={code} className="wiki-map-codex-picture" src={picture.url} alt="" frameWidth={320} />
              )
            )
          })}
        </span>
        <Caption
          name={text(...PATROL_BOSS)}
          first={spawnClock(head.patrol)}
          line={text(`Một trong ${forms.length} boss, ngẫu nhiên`, `One of ${forms.length} bosses, at random`)}
        />
      </Entry>
    </li>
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

/** Jungle monsters as picture tiles with the time they first come. */
function Tiles({ objects, ...entry }: EntryProps & { objects: MapObject[] }) {
  return (
    <ul className="wiki-map-codex-tiles">
      {objects.map((object) => (
        <li key={object.code}>
          <Entry object={object} className="wiki-map-codex-tile" {...entry}>
            <Art object={object} images={entry.images} width={200} />
            <Caption name={object.name} first={spawnClock(object.firstSpawn)} />
          </Entry>
        </li>
      ))}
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
