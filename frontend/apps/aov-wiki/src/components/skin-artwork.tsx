import { useEffect, useState, type ReactNode } from "react"
import { Link } from "react-router"
import { useWikiContext, useWikiText, wikiText } from "../context/wiki-context"
import { badgePass } from "../lib/battle-pass"
import type { HeroMedia } from "../lib/hero-api"
import type { SkinBadge, SkinEntry } from "../lib/skin-api"
import { WikiImage } from "./wiki-image"
import "./skin-artwork.css"

export const skinId = (skin: SkinEntry) => `${skin.heroId}:${skin.skinKey}`

export function SkinBadgeImage({ badge, inline }: { badge?: SkinBadge; inline?: boolean }) {
  const [failed, setFailed] = useState(false)
  const image = badge?.icon?.currentVersion?.url
  if (!badge || !image || failed) return null

  return (
    <WikiImage
      className={inline ? "wiki-skin-badge wiki-skin-badge-inline" : "wiki-skin-badge"}
      placeholder={false}
      src={image}
      alt={badge.name}
      title={badge.name}
      width="72"
      height="36"
      onError={() => setFailed(true)}
    />
  )
}

/**
 * A skin's tier as the game labels it: the label's picture and name. A battle pass label (badge so-su-menh-95) is a link
 * to that pass on the Wiki's battle pass page.
 */
export function SkinTierLabel({
  badge,
  className,
  replace,
  inline,
  children,
}: {
  badge: SkinBadge
  className?: string
  /** For a link from a viewer that holds its own history entry: the page takes the entry's place. */
  replace?: boolean
  /** The label's picture sits in the line beside its name rather than over a picture's corner. */
  inline?: boolean
  /** Shown after the name, inside the label, such as an estimated rank. */
  children?: ReactNode
}) {
  const { href } = useWikiContext()
  const text = useWikiText()
  const pass = badgePass(badge.code)
  const body = (
    <>
      <SkinBadgeImage key={badge.icon?.currentVersion?.url} badge={badge} inline={inline} />
      <span>{badge.name}</span>
    </>
  )
  if (pass === null) {
    return (
      <span className={className}>
        {body}
        {children}
      </span>
    )
  }
  return (
    <span className={className}>
      <Link
        className="wiki-skin-tier-link"
        to={href(`/battle-pass/${pass}`)}
        replace={replace}
        title={text(`Xem Sổ sứ mệnh ${pass}`, `See Battle Pass ${pass}`)}
      >
        {body}
      </Link>
      {children}
    </span>
  )
}

export function HeroHead({ skin }: { skin: SkinEntry }) {
  const [failedSource, setFailedSource] = useState<string>()
  const source = skin.heroHead?.currentVersion?.url
  if (!source || source === failedSource) return null

  return (
    <WikiImage
      className="wiki-skin-hero-head"
      src={source}
      alt=""
      width="20"
      height="20"
      onError={() => setFailedSource(source)}
    />
  )
}

export function SkinArtwork({
  skin,
  preview = false,
  card = false,
  eager = preview,
  credit = preview,
  onShown,
}: {
  skin: SkinEntry
  preview?: boolean
  /** A card is too large for the small head picture, so a skin without a portrait shows a part of its artwork. */
  card?: boolean
  eager?: boolean
  /** Whether the picture carries its own source button; off where the source is written out beside it. */
  credit?: boolean
  /** Reports which picture is on screen, as a later one takes over when the first cannot load. */
  onShown?: (media: HeroMedia | undefined) => void
}) {
  const { locale } = useWikiContext()
  const [failed, setFailed] = useState<string[]>([])
  const portrait = { kind: "portrait", media: skin.portrait }
  const head = { kind: "head", media: skin.head }
  const art = { kind: "art", media: skin.art }
  const candidates = preview ? [art, portrait, head] : card ? [portrait, art, head] : [portrait, head, art]
  const artwork = candidates.find(({ media }) => {
    const url = media?.currentVersion?.url
    return url && !failed.includes(url)
  })
  const shown = artwork?.media
  const source = shown?.currentVersion?.url
  useEffect(() => onShown?.(shown), [onShown, shown])

  if (artwork && source)
    return (
      <WikiImage
        className={
          preview
            ? `wiki-skin-preview-art wiki-skin-preview-art-${artwork.kind}`
            : `wiki-skin-art wiki-skin-art-${artwork.kind}`
        }
        src={source}
        frameWidth={preview ? 768 : card ? 128 : 96}
        focus={shown?.currentVersion?.focalPoint}
        media={credit ? shown : undefined}
        alt={preview ? `${skin.name} — ${skin.heroName}` : ""}
        width="278"
        height="436"
        loading={eager ? "eager" : "lazy"}
        onError={() => setFailed((current) => [...current, source])}
      />
    )

  // No picture is recorded: the hero's own face, dimmed, keeps the tile from reading as broken.
  return (
    <span className="wiki-skin-missing" data-preview={preview || undefined} aria-hidden={!preview || undefined}>
      {skin.heroHead?.currentVersion?.url ? (
        <HeroHead skin={skin} />
      ) : (
        <span className="wiki-skin-missing-initial" aria-hidden="true">
          {skin.name.charAt(0)}
        </span>
      )}
      {preview && <span>{wikiText(locale, "Chưa có ảnh của trang phục này", "No picture of this skin yet")}</span>}
    </span>
  )
}

/** The picture the viewer opens on. */
export function previewMedia(skin: SkinEntry) {
  return [skin.art, skin.portrait, skin.head].find((media) => media?.currentVersion?.url)
}

/** The image the viewer opens first; fetched ahead of time so stepping through skins does not flash. */
export function previewSource(skin: SkinEntry) {
  return previewMedia(skin)?.currentVersion?.url
}
