import type { Catalog } from "@aov/community-contracts"
import { useStreamLocale } from "../../../components/stream-locale"
import type { ArcanaColor, ArcanaGroup } from "../../../lib/build-view"
import { referenceName, UNKNOWN_REFERENCE } from "../../../lib/tournament-model"
import { ReferenceArt } from "./reference-art"
import "./arcana-page.css"

/** The places a colour of an arcana page has. */
const PLACES = 10

const COLOR_WORDS: Record<ArcanaColor, [string, string]> = {
  RED: ["Đỏ", "Red"],
  PURPLE: ["Tím", "Purple"],
  GREEN: ["Xanh", "Green"],
}

/**
 * An arcana page as the game draws it: for each colour its ten places, filled with the stones put there, and the
 * stones by name with how many of each. A place nobody saw stays empty.
 */
export function ArcanaPage({ catalog, groups }: { catalog: Catalog; groups: ArcanaGroup[] }) {
  const { text } = useStreamLocale()
  return (
    <ul className="tn-arcana-page">
      {groups.map((group) => {
        const places = Math.max(PLACES, group.count)
        return (
          <li key={group.color ?? "other"}>
            <span className="tn-arcana-color">
              {group.color ? text(...COLOR_WORDS[group.color]) : text("Khác", "Other")}
            </span>
            <span className="tn-arcana-places" aria-hidden="true">
              {group.stones.flatMap((stone, at) =>
                Array.from({ length: stone.count }, (_, k) => (
                  <ReferenceArt
                    key={`${at}-${k}`}
                    catalog={catalog}
                    kind="arcana"
                    selection={stone.selection}
                    peek={false}
                  />
                )),
              )}
              {Array.from({ length: places - group.count }, (_, k) => (
                <span key={`empty-${k}`} className="tn-arcana-empty" />
              ))}
            </span>
            <span className="tn-arcana-names">
              {group.stones.map((stone, at) => (
                <span key={at}>
                  {referenceName(catalog, "arcana", stone.selection, text(...UNKNOWN_REFERENCE))} <b>×{stone.count}</b>
                </span>
              ))}
            </span>
          </li>
        )
      })}
    </ul>
  )
}
