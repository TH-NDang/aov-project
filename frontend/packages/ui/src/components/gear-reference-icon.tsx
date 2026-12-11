import { EntityReferenceIcon, type EntityIconResolver } from "./entity-rich-text"
import { GearFrame, type GearKind } from "./gear-frame"
import type { EntityReference } from "@aov/ui/lib/entity-rich-text"

/**
 * The icon of a referenced item, enchantment, arcana or spell in its socket (`GearFrame`). Without `entity` the socket
 * stays empty, with `mark` in it (such as "?" for a slot nothing is known of).
 */
export function GearReferenceIcon({
  kind,
  entity,
  resolveIcon,
  defer,
  lit,
  mark,
  size,
  className,
}: {
  kind: GearKind
  entity: EntityReference | null | undefined
  resolveIcon?: EntityIconResolver
  /** Loads the icon only once it scrolls into view, for long lists. */
  defer?: boolean
  lit?: boolean
  mark?: string
  size?: number
  className?: string
}) {
  return (
    <GearFrame kind={kind} size={size} className={className} empty={!entity} lit={lit}>
      {entity ? (
        <EntityReferenceIcon entity={entity} resolveIcon={resolveIcon} defer={defer} className="size-full" />
      ) : (
        mark
      )}
    </GearFrame>
  )
}
