import { ChangeList } from "../../components/change-list"
import { WikiIcon } from "../../components/wiki-icon"
import { WikiImage } from "../../components/wiki-image"
import { useWikiText } from "../../context/wiki-context"
import type { EntryContents } from "../../lib/entry-contents"
import type { HeroDetail } from "../../lib/hero-api"
import type { PatchPlace } from "../../lib/patch-address"
import { FIX_KIND } from "../../lib/patch-fixes"
import type { PatchChangeRow } from "../../lib/updates-api"
import { parseChangeSummary } from "../../lib/wiki-change-format"
import { EntryLink, EntryName } from "./entry-look"
import { PlaceShareLink } from "./patch-place-link"
import { PatchPanel } from "./patch-panel"
import { usePatchPlaces } from "./use-patch-place"
import "./patch-fixes.css"

/** Something an update fixed: a hero or an armory entry, its place on the page and the page of its own. */
export interface FixEntry {
  id: string
  spot: PatchPlace
  name: string
  kind: typeof FIX_KIND
  image?: string
  /** The splash art of a hero. */
  splash?: string
  page?: string | null
  /** The place of an ability on a hero's page. */
  abilityPath?: (skillKey: string) => string
  /** The group and the tier of an armory entry, and what it gives. */
  group?: string
  tier?: number | null
  read?: () => EntryContents | undefined
  /** Said for armory entries, which share the list with heroes. */
  domainLabel?: string
  row: PatchChangeRow
  hero?: HeroDetail
}

function FixRow({ entry }: { entry: FixEntry }) {
  const { named } = usePatchPlaces()
  const { name, image, page, row, hero } = entry
  const lines = row.changes ?? []
  const summary = parseChangeSummary(row.summary).text
  const art = image ? <WikiImage frameWidth={64} src={image} alt="" /> : name.charAt(0)
  return (
    <li
      id={entry.id}
      tabIndex={-1}
      className="wiki-patch-fix"
      data-place-host=""
      data-named={named?.id === entry.id || undefined}
    >
      <span className="wiki-patch-fix-spot" aria-hidden="true">
        {page ? (
          // The name is the link readers and screen readers use; the picture is a second way to press it.
          <EntryLink entry={entry} className="wiki-patch-fix-art" tabIndex={-1}>
            {art}
          </EntryLink>
        ) : (
          <span className="wiki-patch-fix-art">{art}</span>
        )}
        <span className="wiki-patch-fix-tick">
          <WikiIcon name="check" size={14} weight="bold" />
        </span>
      </span>
      <div className="wiki-patch-fix-body">
        <div className="wiki-patch-fix-name">
          <h3>
            {page ? <EntryName entry={entry} /> : name}
            {entry.domainLabel && <span>{entry.domainLabel}</span>}
          </h3>
          <PlaceShareLink place={entry.spot} name={name} />
        </div>
        {lines.length ? (
          <ChangeList changes={lines} hero={hero} overallKind={FIX_KIND} />
        ) : (
          summary && <p lang={row.actualLocale ?? undefined}>{summary}</p>
        )}
      </div>
    </li>
  )
}

/** The bug fixes and optimisations of an update: a short card for each thing fixed. */
export function PatchFixes({ entries }: { entries: FixEntry[] }) {
  const text = useWikiText()
  return (
    <PatchPanel part="fixes" title={text("Sửa lỗi và tối ưu", "Fixes and optimisations")}>
      <ul className="wiki-patch-fix-list">
        {entries.map((entry) => (
          <FixRow key={entry.id} entry={entry} />
        ))}
      </ul>
    </PatchPanel>
  )
}
