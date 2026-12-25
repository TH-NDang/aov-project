import type { CSSProperties } from "react"
import { isIndividualProfile, type CommunityProfile, type ProfileKind } from "@aov/community-contracts"
import { circuitMarkOf } from "@aov/ui/lib/circuit-marks"
import { usePagePictures } from "../lib/page-pictures"
import { hueOf } from "./community-ui"
import { PlayerMark } from "./player-mark"
import { StreamCircuitMark } from "./stream-circuit-mark"
import { StoredPicture } from "./stored-picture"
import { ThemedLogo } from "./themed-logo"
import "./page-mark.css"

/**
 * A page's picture at any size: a team's logo on its plate, a circuit's mark (its logo while none is drawn), an
 * organization's picture, a person's mark. A page without a picture has its initials, and a plain tile while its
 * picture may still come (`pending`). The name beside it says whose it is.
 */
export function PageMark({
  kind,
  code,
  name,
  url,
  size,
  pending = false,
}: {
  kind: ProfileKind
  /** The page's code, which finds a circuit's mark. */
  code?: string | null
  name: string
  url?: string | null
  size: number
  pending?: boolean
}) {
  if (pending && !url)
    return <span className="pm" data-pending="" style={{ "--pm-size": `${size}px` } as CSSProperties} aria-hidden />
  if (!url && isIndividualProfile(kind)) return <PlayerMark name={name} size={size} round={kind === "PERSON"} />
  const style = { "--pm-size": `${size}px`, "--pm-hue": hueOf(name) } as CSSProperties
  const mark = kind === "CIRCUIT" ? circuitMarkOf(code) : undefined
  if (mark)
    return (
      <span className="pm" data-mark="" style={style}>
        <StreamCircuitMark mark={mark} />
      </span>
    )
  if (url && (kind === "TEAM" || kind === "CIRCUIT"))
    return (
      <span className="pm" data-logo="" style={style}>
        <ThemedLogo src={url} drawn={size} />
      </span>
    )
  return (
    <span className="pm" data-initials={!url || undefined} style={style} aria-hidden={!url || undefined}>
      {url ? (
        <StoredPicture src={url} drawn={size} alt="" loading="lazy" decoding="async" />
      ) : (
        name.slice(0, 2).toLocaleUpperCase("vi-VN")
      )}
    </span>
  )
}

/** A page's mark from its profile; a page without a picture of its own wears its YouTube channel's. */
export function ProfileMark({ profile, size }: { profile: CommunityProfile; size: number }) {
  const { avatarUrl, pending } = usePagePictures(profile)
  return (
    <PageMark
      kind={profile.kind}
      code={profile.code}
      name={profile.content?.name || profile.code}
      url={avatarUrl}
      size={size}
      pending={pending}
    />
  )
}
