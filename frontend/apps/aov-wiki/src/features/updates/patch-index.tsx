import { useEffect, useRef, useState, type MouseEvent } from "react"
import { useNavigate } from "react-router"
import { foldSearchText } from "@aov/ui/lib/search-text"
import { afterSheetStep } from "@aov/ui/lib/sheet-history"
import { ChangeKindMark } from "../../components/change-tag"
import { WikiIcon } from "../../components/wiki-icon"
import { WikiImage } from "../../components/wiki-image"
import { useWikiText } from "../../context/wiki-context"
import { PATCH_PART_NAMES, type PatchPlace } from "../../lib/patch-address"
import { PlaceLink } from "./patch-place-link"
import type { BarSection } from "./patch-section-bar"
import { usePatchPlaces } from "./use-patch-place"
import "./patch-index.css"

/** A list of this many entries or fewer is looked through; a longer one has a field to find one. */
const LOOKED_THROUGH = 12
/** The sheet of a phone starts to close, and gives its entry of the history back, before the page goes anywhere. */
const SHEET_LEAVES = 60

/**
 * Every entry of a patch by its part, each with its picture and the mark of its change, going to its notes. The one
 * being read is lit and in view when the list opens.
 */
export function PatchIndex({
  sections,
  reading,
  compact,
  onPick,
}: {
  sections: readonly BarSection[]
  /** The id of the entry being read. */
  reading?: string
  /** Whether the list is in the sheet of a phone. */
  compact: boolean
  onPick: () => void
}) {
  const text = useWikiText()
  const navigate = useNavigate()
  const { stepTo } = usePatchPlaces()
  const [wanted, setWanted] = useState("")
  const list = useRef<HTMLDivElement>(null)
  useEffect(() => {
    list.current?.querySelector("[aria-current]")?.scrollIntoView({ block: "center" })
  }, [])

  const needle = foldSearchText(wanted.trim())
  const groups = sections
    .map(({ part, entries }) => ({
      part,
      entries: entries.filter((entry) => foldSearchText(entry.name).includes(needle)),
    }))
    .filter(({ entries }) => entries.length > 0)
  const pick = (event: MouseEvent, place: PatchPlace) => {
    if (!compact || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return onPick()
    // Under an open sheet the page does not scroll, so the sheet goes first.
    event.preventDefault()
    onPick()
    const { to, ...step } = stepTo(place)
    window.setTimeout(() => afterSheetStep(() => void navigate(to, step)), SHEET_LEAVES)
  }
  return (
    <>
      {sections.reduce((sum, { entries }) => sum + entries.length, 0) > LOOKED_THROUGH && (
        <label className="wiki-patch-index-find">
          <WikiIcon name="search" size={18} />
          <span className="sr-only">{text("Tìm trong bản này", "Find in this update")}</span>
          <input
            type="search"
            maxLength={60}
            placeholder={text("Tìm tướng, trang bị…", "Find a hero, an item…")}
            value={wanted}
            onChange={(event) => setWanted(event.target.value)}
          />
        </label>
      )}
      <div ref={list} className="wiki-patch-index-list">
        {groups.map(({ part, entries }) => (
          <section key={part} aria-label={text(...PATCH_PART_NAMES[part])}>
            <h3>
              {text(...PATCH_PART_NAMES[part])} <small>{entries.length}</small>
            </h3>
            <ul>
              {entries.map(({ id, spot, name, image, kind }) => (
                <li key={id}>
                  <PlaceLink
                    place={spot}
                    aria-current={id === reading ? "location" : undefined}
                    onClick={(event) => pick(event, spot)}
                  >
                    <span className="wiki-patch-index-face" aria-hidden="true">
                      {image ? <WikiImage frameWidth={64} src={image} alt="" /> : name.charAt(0)}
                    </span>
                    <span className="wiki-patch-index-name">{name}</span>
                    {kind && <ChangeKindMark kind={kind} size={16} />}
                  </PlaceLink>
                </li>
              ))}
            </ul>
          </section>
        ))}
        {!groups.length && <p role="status">{text("Không có trong bản này.", "Not in this update.")}</p>}
      </div>
    </>
  )
}
