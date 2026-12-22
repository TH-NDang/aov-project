import * as React from "react"
import { entityKindIcons } from "./entity-kind-icons"
import { termIcon } from "./gameplay-icons"
import { safeEntityIconUrl, validSkillReference, type EntityReference } from "../lib/entity-rich-text"
import { countryReferenceFlag } from "../lib/country-references"
import { observeReferenceIcon } from "../lib/observe-reference-icon"

/** A picture that fills its square, or a logo shown whole, on the plate it was drawn for when the theme is not it. */
export type EntityIcon = string | { url: string; plate?: "light" | "dark" }

export type EntityIconResolver = ((entity: EntityReference) => Promise<EntityIcon | null | undefined>) & {
  subscribe?: (entity: EntityReference, update: (icon: EntityIcon | null | undefined) => void) => () => void
}

type ReferenceIconProps = {
  entity: EntityReference
  resolveIcon?: EntityIconResolver
  className?: string
  defer?: boolean
}

let sizeIcon: (url: string) => string = (url) => url

/**
 * Lets an app fetch reference icons through its image service at the size they are drawn, instead of the stored
 * picture. An icon whose resized copy fails falls back to the stored one.
 */
export function sizeReferenceIcons(sizer: (url: string) => string) {
  sizeIcon = sizer
}

export function EntityReferenceIcon(props: ReferenceIconProps) {
  return props.defer ? <DeferredReferenceIcon {...props} /> : <ResolvedReferenceIcon {...props} />
}

function DeferredReferenceIcon(props: ReferenceIconProps) {
  const element = React.useRef<HTMLSpanElement>(null)
  const [visible, setVisible] = React.useState(false)
  React.useEffect(() => {
    if (visible || !element.current) return
    return observeReferenceIcon(element.current, () => setVisible(true))
  }, [visible])
  return (
    <span ref={element} aria-hidden="true" className={`inline-flex shrink-0 ${props.className ?? "size-4"}`}>
      <ResolvedReferenceIcon {...props} resolveIcon={visible ? props.resolveIcon : undefined} className="size-full" />
    </span>
  )
}

function ResolvedReferenceIcon({ entity, resolveIcon, className = "size-4" }: ReferenceIconProps) {
  const [resolved, setResolved] = React.useState<EntityIcon | null | undefined>(undefined)
  const [failed, setFailed] = React.useState<readonly string[]>([])
  // The entity object can be rebuilt on every render; its id, kind and icon decide when the icon is looked up again.
  const currentEntity = React.useEffectEvent(() => entity)
  React.useEffect(() => {
    setResolved(undefined)
    const target = currentEntity()
    if (!resolveIcon || !target.iconAssetId) return
    if (resolveIcon.subscribe) return resolveIcon.subscribe(target, setResolved)
    let active = true
    void resolveIcon(target).then(
      (value) => {
        if (active) setResolved(value)
      },
      () => {},
    )
    return () => {
      active = false
    }
  }, [entity.id, entity.kind, entity.iconAssetId, resolveIcon])
  const own = safeEntityIconUrl(entity.icon)
  const logo = !own && typeof resolved === "object" ? resolved : undefined
  const stored = own ?? safeEntityIconUrl(logo ? logo.url : resolved)
  const icon = stored && [sizeIcon(stored), stored].find((url) => !failed.includes(url))
  const Fallback = entityKindIcons[entity.kind]
  if (entity.kind === "country") {
    const flag = countryReferenceFlag(entity.id)
    if (flag)
      return (
        <img
          src={flag}
          alt=""
          aria-hidden="true"
          className={`inline shrink-0 rounded-sm object-contain align-text-bottom ${className}`}
        />
      )
    if (entity.id !== "GLOBAL")
      return (
        <span
          aria-hidden="true"
          className={`inline-flex shrink-0 items-center justify-center rounded-sm bg-muted text-xs leading-none font-semibold text-muted-foreground ${className}`}
        >
          {entity.id}
        </span>
      )
  }
  return icon ? (
    <img
      src={icon}
      alt=""
      aria-hidden="true"
      loading="lazy"
      decoding="async"
      data-logo-plate={logo?.plate}
      className={`inline shrink-0 rounded-sm align-text-bottom ${logo ? "object-contain" : "bg-muted object-cover"} ${className}`}
      onError={() => setFailed((current) => [...current, icon])}
    />
  ) : (
    <span
      aria-hidden="true"
      className={`inline-flex shrink-0 items-center justify-center rounded-sm bg-muted text-muted-foreground align-text-bottom ${className}`}
      data-slot="entity-icon-placeholder"
    >
      <Fallback className="size-[70%]" />
    </span>
  )
}

export function EntityReferenceArtwork(props: ReferenceIconProps) {
  const TermArt = props.entity.kind === "term" ? termIcon(props.entity) : undefined
  if (TermArt)
    return <TermArt aria-hidden="true" className={`inline shrink-0 align-text-bottom ${props.className ?? "size-5"}`} />
  if (props.entity.kind !== "skill" || !validSkillReference(props.entity)) return <EntityReferenceIcon {...props} />
  return (
    <span
      aria-hidden="true"
      className={`relative inline-flex shrink-0 align-text-bottom ${props.className ?? "size-5"}`}
    >
      <EntityReferenceIcon {...props} className="size-full overflow-hidden rounded-full" />
      <EntityReferenceIcon
        entity={props.entity.owner!}
        resolveIcon={props.resolveIcon}
        defer={props.defer}
        className="absolute -bottom-[12%] -right-[15%] size-[55%] overflow-hidden rounded-full border-2 border-background bg-background"
      />
    </span>
  )
}
