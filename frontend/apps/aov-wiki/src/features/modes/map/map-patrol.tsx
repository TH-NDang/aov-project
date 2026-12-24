import { PatrolMark } from "@aov/ui/components/battle-map-glyph"
import { clock, patrolForms, timingText, type MapObject, type MapPatrol } from "@aov/ui/lib/battle-map"
import { useWikiText } from "../../../context/wiki-context"
import { Body, Facts, FormTabs, Head, Notes, timeParts, type TextProps } from "./map-details-parts"
import { PATROL_BOSS } from "./map-layer-model"

/**
 * The text about the monster that walks up and down the map: when it sets out, the way it goes, and the ones the game
 * picks it from, each leading to a text of its own.
 */
export function PatrolDetails({
  content,
  images,
  object,
  patrol,
  onPick,
  tools,
}: TextProps & {
  /** The head of the family that goes on patrol. */
  object: MapObject
  patrol: MapPatrol
}) {
  const text = useWikiText()
  const forms = patrolForms(content, object)
  return (
    <>
      <Head
        mark={
          <span className="wiki-map-details-icon">
            <PatrolMark size={26} />
          </span>
        }
        name={text(...PATROL_BOSS)}
        line={text(`Ngẫu nhiên 1 trong ${forms.length} boss`, `One of ${forms.length} bosses, at random`)}
        tools={tools}
      />
      <FormTabs forms={forms} images={images} label={text("Các boss", "Bosses")} onPick={(form) => onPick(form.code)} />
      <Body>
        <Facts
          facts={[
            { key: "first", name: text("Xuất hiện", "Spawns"), value: clock(patrol.seconds), at: patrol.seconds },
            { key: "again", name: text("Làm mới", "Respawns"), value: timeParts(timingText(object.respawn)).fact },
          ]}
        />
        <Notes notes={[patrol.note]} />
      </Body>
    </>
  )
}
