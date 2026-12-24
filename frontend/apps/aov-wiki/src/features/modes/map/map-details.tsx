import type { ReactNode } from "react"
import { Link } from "react-router"
import { useQuery } from "@tanstack/react-query"
import { GroundMark, LaneMark } from "@aov/ui/components/battle-map-glyph"
import {
  CATEGORY_NAMES,
  familyOf,
  isRandom,
  objectsIn,
  PATROL,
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
import { useWikiContext, useWikiText } from "../../../context/wiki-context"
import { heroCatalogQuery } from "../../../lib/hero-api"
import { libraryHeroes } from "../../../lib/hero-forms"
import { eitherPlace } from "./map-layer-model"
import { ObjectIcon } from "./map-marker"
import {
  Blocks,
  Body,
  CloseButton,
  CopyLink,
  DETAILS_NAME,
  Facts,
  Head,
  Notes,
  PlaceChips,
  Tabs,
  timeParts,
  type Fact,
  type Images,
  type Pick,
  type TextProps,
} from "./map-details-parts"
import { LaneRow } from "./map-parts"
import { PatrolDetails } from "./map-patrol"
import "./map-details.css"

/**
 * Everything about a place, for the card over the board: its name first, under it the tabs to its other forms, then the
 * game's picture with nothing over it, a row of facts and the game's texts.
 */
export function MapDetails({
  content,
  images,
  chosen,
  onPick,
  onClose,
  action,
}: {
  content: MapContent
  images: Images
  chosen: Resolved
  onPick: Pick
  /** Set where the frame around the text has no way of its own to close it. */
  onClose?: () => void
  /** What can be done with the place on the board, under its facts. */
  action?: ReactNode
}) {
  const reference =
    chosen.kind === "object"
      ? refOf(chosen.object.code, chosen.patrol ? PATROL : chosen.spot?.key)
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
    <article className="wiki-map-details" aria-labelledby={DETAILS_NAME}>
      {chosen.kind === "area" ? (
        <AreaDetails {...shared} area={chosen.area} />
      ) : chosen.kind === "lane" ? (
        <LaneDetails {...shared} lane={chosen.lane} action={action} />
      ) : chosen.patrol ? (
        <PatrolDetails {...shared} object={chosen.head} patrol={chosen.patrol} />
      ) : (
        <ObjectDetails {...shared} object={chosen.object} spot={chosen.spot} action={action} />
      )}
    </article>
  )
}

function ObjectDetails({
  content,
  images,
  object,
  spot,
  onPick,
  tools,
  action,
}: TextProps & {
  object: MapObject
  spot: MapSpot | null
  action: ReactNode
}) {
  const text = useWikiText()
  const picture = object.pictureAssetId ? images[object.pictureAssetId] : undefined
  const first = timeParts(timingText(object.firstSpawn))
  const again = timeParts(timingText(object.respawn))
  const away = timeParts(timingText(object.leaves))
  const kind = text(...CATEGORY_NAMES[object.category])
  const tags = object.tags.filter((tag) => tag !== kind)
  const family = familyOf(content, object)
  const random = isRandom(content, family[0]!)
  const pits = eitherPlace(family[0]!, text("hoặc", "or"))
  const facts: Fact[] = [
    { key: "first", name: text("Xuất hiện", "Spawns"), value: first.fact },
    { key: "again", name: text("Làm mới", "Respawns"), value: again.fact },
    { key: "away", name: text("Tự rời đi", "Leaves"), value: away.fact },
    {
      key: "side",
      name: text("Phe", "Side"),
      value: spot?.side && text(...SIDE_NAMES[spot.side]),
      side: spot?.side ?? undefined,
    },
    { key: "spot", name: text("Vị trí", "Place"), value: random ? pits : spot?.label },
    { key: "tags", name: text("Loại", "Kind"), value: tags.join(", ") },
  ]
  const sections = [...object.sections, ...(object.change ? [object.change] : [])]
  /** Several rows of forms would leave a card little room for its text, so they scroll with it. */
  const many = family.length > 3
  const forms = family.length > 1 && (
    <Tabs>
      <div
        className="wiki-map-forms"
        data-three={family.length === 3 || undefined}
        data-many={many || undefined}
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
    </Tabs>
  )

  return (
    <>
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
      {!many && forms}
      <Body>
        {many && forms}
        {picture && (
          <figure className="wiki-map-picture">
            <WikiImage src={picture.url} alt="" frameWidth={480} />
          </figure>
        )}

        <Facts facts={facts} />
        <Notes notes={[first.note, again.note, away.note, family[0]?.patrol?.note]} />
        {action}

        {sections.map((section, index) => (
          <section key={index} className="wiki-map-section">
            <h3>{section.title}</h3>
            <Blocks body={section.body} />
          </section>
        ))}
      </Body>
    </>
  )
}

function AreaDetails({ content, images, area, onPick, tools }: TextProps & { area: MapArea }) {
  const text = useWikiText()
  const found = objectsIn(content, area)
  return (
    <>
      <Head
        mark={
          <span className="wiki-map-details-icon">
            <GroundMark of="areas" size={24} />
          </span>
        }
        name={area.name}
        tools={tools}
      />
      <Body>
        {area.summary && <p className="wiki-map-note">{area.summary}</p>}
        {found.length > 0 && (
          <section className="wiki-map-section">
            <h3>{text("Ở đây có", "Found here")}</h3>
            <PlaceChips objects={found} images={images} onPick={onPick} />
          </section>
        )}
      </Body>
    </>
  )
}

function LaneDetails({ content, lane, onPick, tools, action }: TextProps & { lane: MapLane; action: ReactNode }) {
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
      <Tabs>
        <LaneRow lanes={content.lanes} chosen={lane.code} onPick={onPick} />
      </Tabs>
      <Body>
        {action}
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
      </Body>
    </>
  )
}
