import { useState, type CSSProperties, type ReactNode } from "react"
import { useQuery } from "@tanstack/react-query"
import { entityKindIcons } from "@aov/ui/components/entity-kind-icons"
import { referenceTranslation, safeEntityIconUrl, type EntityReference } from "@aov/ui/lib/entity-rich-text"
import { playerName } from "@aov/ui/lib/player-name"
import { previewKind } from "@aov/ui/lib/running-text-names"
import { PlayerMark } from "../../../components/player-mark"
import { StreamIcon } from "../../../components/stream-icon"
import { StreamImage } from "../../../components/stream-image"
import { useStreamLocale } from "../../../components/stream-locale"
import { referencePreviewQuery } from "../../../lib/reference-api"
import "./subject-chip.css"

/** The name a subject goes by in the reader's language; a player's in capitals, as everywhere on Stream. */
export function subjectName(entity: EntityReference, languageTag: string) {
  const name = referenceTranslation(entity, languageTag)?.name ?? entity.id
  return entity.kind === "player" ? playerName(name) : name
}

/**
 * The small picture of a subject: a game entry's icon, the logo of a team, competition, circuit or organization once
 * `logos` lets it be read, a person's initials. Anything else shows the mark of its kind.
 */
export function SubjectMark({
  entity,
  logos = false,
  size = 20,
}: {
  entity: EntityReference
  logos?: boolean
  /** Its width; a picture larger than a chip's is a tile rather than a circle. */
  size?: number
}) {
  const { languageTag } = useStreamLocale()
  const [failed, setFailed] = useState(false)
  const kind = previewKind(entity.kind)
  const person = entity.kind === "player" || entity.kind === "person"
  const preview = useQuery({ ...referencePreviewQuery(kind ?? "TEAM", entity.id), enabled: logos && !!kind && !person })
  const name = subjectName(entity, languageTag)
  const icon = safeEntityIconUrl(entity.icon)
  const Fallback = entityKindIcons[entity.kind]
  const plate = {
    "data-tile": size > 20 || undefined,
    style: { "--ps-subject-size": `${size}px` } as CSSProperties,
  }
  if (person)
    return (
      <span className="ps-subject-mark" data-person="" {...plate}>
        <PlayerMark name={name} size={size} round={entity.kind === "person"} />
      </span>
    )
  if (kind && preview.data?.logoUrl)
    return (
      <span className="ps-subject-mark" data-logo="" {...plate}>
        <StreamImage src={preview.data.logoUrl} darkSrc={preview.data.logoDarkUrl} name={name} logo />
      </span>
    )
  return (
    <span className="ps-subject-mark" data-kind={entity.kind} {...plate}>
      {icon && !failed ? (
        <img src={icon} alt="" onError={() => setFailed(true)} />
      ) : (
        <Fallback size={Math.round(size * 0.7)} />
      )}
    </span>
  )
}

/** A subject as a chip: its picture and name, and, while a post is written, the button that takes it off. */
export function SubjectChip({
  entity,
  logos,
  onRemove,
  children,
}: {
  entity: EntityReference
  logos?: boolean
  onRemove?: () => void
  children?: ReactNode
}) {
  const { text, languageTag } = useStreamLocale()
  const name = subjectName(entity, languageTag)
  return (
    <span className="ps-subject">
      <SubjectMark entity={entity} logos={logos} />
      {children ?? <span className="ps-subject-name">{name}</span>}
      {onRemove && (
        <button
          type="button"
          className="ps-subject-off"
          aria-label={text(`Bỏ gắn ${name}`, `Untag ${name}`)}
          onClick={onRemove}
        >
          <StreamIcon name="close" size={12} />
        </button>
      )}
    </span>
  )
}
