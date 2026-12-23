import { useState, type ReactNode } from "react"
import { Link } from "react-router"
import { useQuery } from "@tanstack/react-query"
import { LaneMark } from "@aov/ui/components/battle-map-glyph"
import {
  CATEGORY_NAMES,
  familyOf,
  heads,
  objectsIn,
  refOf,
  SIDE_NAMES,
  spawnClock,
  timingText,
  type MapArea,
  type MapContent,
  type MapLane,
  type MapObject,
  type MapSpot,
  type Resolved,
} from "@aov/ui/lib/battle-map"
import { WikiImage } from "../../../components/wiki-image"
import { WikiImageCredit } from "../../../components/wiki-image-credit"
import { WikiTip } from "../../../components/wiki-tip"
import { useWikiContext, useWikiText } from "../../../context/wiki-context"
import { heroCatalogQuery } from "../../../lib/hero-api"
import { libraryHeroes } from "../../../lib/hero-forms"
import { ruleBlocks, type ModeImage } from "../auto-chess-model"
import { ObjectIcon } from "./map-board"
import { LaneRow } from "./map-parts"
import "./map-details.css"

type Images = Record<string, ModeImage>
type Pick = (ref: string) => void

/** The id of the name at the head of a text, for the card or the dialog around it. */
export const DETAILS_NAME = "wiki-map-details-name"

/** The game's picture of what a reference leads to; areas and lanes have none. */
export const pictureOf = (chosen: Resolved, images: Images) =>
  chosen.kind === "object" && chosen.object.pictureAssetId ? images[chosen.object.pictureAssetId] : undefined

/**
 * Everything about a place, for the card over the board and for the reader opened from the list: the game's picture
 * with nothing over it, the name under it, a row of facts, the forms of its family and the game's texts.
 */
export function MapDetails({
  content,
  images,
  chosen,
  onPick,
  onClose,
  aside,
  others = false,
}: {
  content: MapContent
  images: Images
  chosen: Resolved
  onPick: Pick
  /** Set where the frame around the text has no way of its own to close it. */
  onClose?: () => void
  /** Stands beside the texts on wide screens and beside the picture on phones, such as the small map. */
  aside?: ReactNode
  /** Ends with the other places of the same kind. */
  others?: boolean
}) {
  const reference =
    chosen.kind === "object"
      ? refOf(chosen.object.code, chosen.spot?.key)
      : chosen.kind === "area"
        ? chosen.area.code
        : chosen.lane.code
  const tools = (
    <>
      <CopyLink reference={reference} />
      {onClose && <CloseButton onClose={onClose} />}
    </>
  )
  const shared = { content, images, onPick, tools }
  return (
    <article
      className="wiki-map-details"
      data-aside={aside ? (pictureOf(chosen, images) ? "picture" : "texts") : undefined}
      aria-labelledby={DETAILS_NAME}
    >
      {aside && <div className="wiki-map-details-aside">{aside}</div>}
      <div className="wiki-map-details-main">
        {chosen.kind === "area" ? (
          <AreaDetails {...shared} area={chosen.area} />
        ) : chosen.kind === "lane" ? (
          <LaneDetails {...shared} lane={chosen.lane} />
        ) : (
          <ObjectDetails {...shared} object={chosen.object} spot={chosen.spot} others={others} />
        )}
      </div>
    </article>
  )
}

/** What the head of every text needs. */
interface TextProps {
  content: MapContent
  images: Images
  onPick: Pick
  tools: ReactNode
}

/** The name of a place with what can be done with the text at its end. */
function Head({
  mark,
  name,
  line,
  tools,
  credit,
}: {
  mark?: ReactNode
  name: string
  line?: string | null
  tools: ReactNode
  /** Where the picture comes from; beside the name, so nothing lies on the picture. */
  credit?: ReactNode
}) {
  return (
    <header className="wiki-map-details-head">
      {mark}
      <div>
        <h2 id={DETAILS_NAME}>{name}</h2>
        {line && <p>{line}</p>}
      </div>
      <span className="wiki-map-details-tools">
        {credit}
        {tools}
      </span>
    </header>
  )
}

function CloseButton({ onClose }: { onClose: () => void }) {
  const text = useWikiText()
  return (
    <button type="button" aria-label={text("Đóng", "Close")} onClick={onClose}>
      <svg
        viewBox="0 0 24 24"
        width="16"
        height="16"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        aria-hidden="true"
      >
        <path d="m6 6 12 12M18 6 6 18" />
      </svg>
    </button>
  )
}

function Blocks({ body }: { body: string | null | undefined }) {
  return ruleBlocks(body).map((block, index) =>
    block.kind === "text" ? (
      <p key={index}>{block.text}</p>
    ) : (
      <ul key={index}>
        {block.items.map((item, itemIndex) => (
          <li key={itemIndex}>{item}</li>
        ))}
      </ul>
    ),
  )
}

/** Places as chips with their icon. */
function PlaceChips({ objects, images, onPick }: { objects: MapObject[]; images: Images; onPick: Pick }) {
  return (
    <ul className="wiki-map-chips">
      {objects.map((object) => (
        <li key={object.code}>
          <button type="button" onClick={() => onPick(object.code)}>
            <ObjectIcon object={object} images={images} size={20} />
            {object.name}
          </button>
        </li>
      ))}
    </ul>
  )
}

/** The longest wording that still reads as a value in the row of facts. */
const FACT_LENGTH = 34

/**
 * The game's wording of a time as a value for the row of facts and the condition it adds, which reads as a line of its
 * own: "3 minutes · Random in either cave" splits at the dot, a whole sentence is all condition.
 */
function timeParts(value: string | null) {
  if (!value) return { fact: null, note: null }
  const [first, ...rest] = value.split(" · ")
  if (first!.length > FACT_LENGTH) return { fact: null, note: value }
  return { fact: first!, note: rest.join(", ") || null }
}

function ObjectDetails({
  content,
  images,
  object,
  spot,
  onPick,
  tools,
  others: showOthers,
}: TextProps & {
  object: MapObject
  spot: MapSpot | null
  others: boolean
}) {
  const text = useWikiText()
  const picture = object.pictureAssetId ? images[object.pictureAssetId] : undefined
  const first = timeParts(timingText(object.firstSpawn))
  const again = timeParts(timingText(object.respawn))
  const away = timeParts(timingText(object.leaves))
  const kind = text(...CATEGORY_NAMES[object.category])
  const tags = object.tags.filter((tag) => tag !== kind)
  const family = familyOf(content, object)
  const others = heads(content).filter(
    (other) => other.category === object.category && other.code !== object.code && other.code !== object.family,
  )
  const facts: { key: string; name: string; value: string | null | undefined; side?: string }[] = [
    { key: "first", name: text("Xuất hiện", "Spawns"), value: first.fact },
    { key: "again", name: text("Làm mới", "Respawns"), value: again.fact },
    { key: "away", name: text("Tự rời đi", "Leaves"), value: away.fact },
    {
      key: "side",
      name: text("Phe", "Side"),
      value: spot?.side && text(...SIDE_NAMES[spot.side]),
      side: spot?.side ?? undefined,
    },
    { key: "spot", name: text("Vị trí", "Place"), value: spot?.label },
    { key: "tags", name: text("Loại", "Kind"), value: tags.join(", ") },
  ]
  const shown = facts.filter((fact) => fact.value)
  const sections = [...object.sections, ...(object.change ? [object.change] : [])]

  return (
    <>
      {picture && (
        <figure className="wiki-map-picture">
          <WikiImage src={picture.url} alt="" frameWidth={480} />
        </figure>
      )}
      <Head
        mark={
          <span className="wiki-map-details-icon">
            <ObjectIcon object={object} images={images} size={30} />
          </span>
        }
        name={object.name}
        line={object.summary}
        tools={tools}
        credit={picture && <WikiImageCredit sources={picture.credits} />}
      />

      {shown.length > 0 && (
        <dl className="wiki-map-facts">
          {shown.map((fact) => (
            <div key={fact.key} data-side={fact.side}>
              <dt>{fact.name}</dt>
              <dd>{fact.value}</dd>
            </div>
          ))}
        </dl>
      )}
      {[first.note, again.note, away.note, family[0]?.patrol?.note].map(
        (note, index) =>
          note && (
            <p key={index} className="wiki-map-note">
              {note}
            </p>
          ),
      )}

      {family.length > 1 && (
        <div
          className="wiki-map-forms"
          data-many={family.length > 3 || undefined}
          role="group"
          aria-label={text("Các dạng", "Forms")}
        >
          {family.map((member) => (
            <button
              type="button"
              key={member.code}
              aria-pressed={member.code === object.code}
              onClick={() => onPick(member.family ? member.code : refOf(member.code, spot?.key))}
            >
              <ObjectIcon object={member} images={images} size={24} />
              <span>
                {member.name}
                {spawnClock(member.firstSpawn) && <em>{spawnClock(member.firstSpawn)}</em>}
              </span>
            </button>
          ))}
        </div>
      )}

      {sections.map((section, index) => (
        <section key={index} className="wiki-map-section">
          <h3>{section.title}</h3>
          <Blocks body={section.body} />
        </section>
      ))}

      {showOthers && others.length > 0 && (
        <section className="wiki-map-others">
          <h3>{text(`${kind} khác`, `Other ${kind.toLowerCase()}`)}</h3>
          <PlaceChips objects={others} images={images} onPick={onPick} />
        </section>
      )}
    </>
  )
}

function AreaDetails({ content, images, area, onPick, tools }: TextProps & { area: MapArea }) {
  const text = useWikiText()
  const found = objectsIn(content, area)
  return (
    <>
      <Head name={area.name} tools={tools} />
      {area.summary && <p className="wiki-map-note">{area.summary}</p>}
      {found.length > 0 && (
        <section className="wiki-map-section">
          <h3>{text("Ở đây có", "Found here")}</h3>
          <PlaceChips objects={found} images={images} onPick={onPick} />
        </section>
      )}
    </>
  )
}

function LaneDetails({ content, lane, onPick, tools }: TextProps & { lane: MapLane }) {
  const text = useWikiText()
  const scope = useWikiContext()
  const heroes = useQuery({ ...heroCatalogQuery(scope), enabled: lane.heroCodes.length > 0 })
  const byCode = new Map(libraryHeroes(heroes.data?.items ?? []).map((hero) => [hero.code, hero]))
  return (
    <>
      <Head
        mark={
          <span className="wiki-map-details-icon">
            <LaneMark lane={lane} size={24} />
          </span>
        }
        name={lane.name}
        tools={tools}
      />
      <div className="wiki-map-section">
        <Blocks body={lane.body} />
      </div>
      {lane.heroCodes.length > 0 && (
        <section className="wiki-map-section">
          <h3>{text("Tướng gợi ý", "Suggested heroes")}</h3>
          <ul className="wiki-map-chips">
            {lane.heroCodes.map((code) => {
              const hero = byCode.get(code)
              const face = hero?.head?.currentVersion?.url
              return (
                <li key={code}>
                  <Link to={scope.href(hero?.path ?? `/hero/${encodeURIComponent(code)}`)}>
                    {face && <img src={face} alt="" width={20} height={20} loading="lazy" />}
                    {hero?.name ?? code}
                  </Link>
                </li>
              )
            })}
          </ul>
        </section>
      )}
      <LaneRow lanes={content.lanes} chosen={lane.code} onPick={onPick} />
    </>
  )
}

/** Copies the address of this place, for notes and messages that point at it. */
function CopyLink({ reference }: { reference: string }) {
  const text = useWikiText()
  const [copied, setCopied] = useState<string | null>(null)
  const done = copied === reference
  const label = done ? text("Đã chép", "Copied") : text("Chép liên kết", "Copy link")
  const copy = async () => {
    const url = new URL(window.location.href)
    url.searchParams.set("at", reference)
    try {
      await navigator.clipboard.writeText(url.toString())
      setCopied(reference)
      window.setTimeout(() => setCopied(null), 1800)
    } catch {
      setCopied(null)
    }
  }
  return (
    <WikiTip title={label}>
      <button type="button" aria-label={label} onClick={() => void copy()}>
        <svg
          viewBox="0 0 24 24"
          width="16"
          height="16"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          aria-hidden="true"
        >
          {done ? (
            <path d="m5 12 5 5 9-10" />
          ) : (
            <path d="M10 14a4 4 0 0 0 5.7 0l3-3A4 4 0 0 0 13 5.3l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3A4 4 0 0 0 11 18.7l1-1" />
          )}
        </svg>
      </button>
    </WikiTip>
  )
}
