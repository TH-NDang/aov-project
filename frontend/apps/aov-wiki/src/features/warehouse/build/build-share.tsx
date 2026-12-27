import { useEffect, useRef, useState, type ReactNode } from "react"
import { Dialog, DialogClose, DialogContent, DialogTitle } from "@aov/ui/components/public-overlay"
import { deviceShare, ShareGlyph, useCopy, useLinkCopy } from "@aov/ui/components/share-link"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { SHARE_TARGET_NAMES, SHARE_TARGETS, shareTargetUrl, type ShareTarget } from "@aov/ui/lib/share-targets"
import { wikiPrefix } from "@aov/ui/lib/wiki-routes"
import { previewSource } from "../../../components/skin-artwork"
import { WikiIcon } from "../../../components/wiki-icon"
import { WikiImage } from "../../../components/wiki-image"
import { WikiTip } from "../../../components/wiki-tip"
import { useWikiContext, useWikiText } from "../../../context/wiki-context"
import { buildHref, type BuildQuery } from "../../../lib/build-address"
import {
  BUILD_NAME_LENGTH,
  BUILD_NOTE_LENGTH,
  keptNames,
  namedParts,
  type BuildLook,
  type LookPart,
  type NamedPart,
} from "../../../lib/build-look"
import { canCopyPictures, copyPicture } from "../../../lib/copy-picture"
import type { HeroListItem } from "../../../lib/hero-api"
import { patchDay } from "../../../lib/history-days"
import { cardLocale } from "../../../lib/share-cards"
import { readPageBuild } from "./page-build"
import {
  NO_HERO,
  SHARED_BUILD_CARD,
  sharedBuildMeta,
  sharedBuildPicture,
  TALL_BUILD_CARD,
  type SharedBuild,
} from "./shared-build"
import type { BuildCatalog } from "./use-build-catalog"
import { useBuildSkins } from "./use-build-skins"
import "./build-share.css"

const PARTS: readonly { part: LookPart; name: readonly [string, string]; has: (build: SharedBuild) => boolean }[] = [
  { part: "set", name: ["Phù hiệu", "Enchantments"], has: (build) => build.enchantments.some(Boolean) },
  { part: "spell", name: ["Phụ trợ", "Talent"], has: (build) => !!build.spell },
  { part: "slots", name: ["Ngọc", "Arcana"], has: (build) => build.arcana.length > 0 },
  { part: "stats", name: ["Chỉ số", "Stats"], has: (build) => !!build.hero },
]

const ITEMS = { part: "items", name: ["Trang bị", "Items"] } as const

/** How long the words rest before the picture is drawn with them. */
const TYPED_MS = 450

export interface BuildShareSource {
  hero: HeroListItem | undefined
  heroes: readonly HeroListItem[]
  query: BuildQuery
  catalog: BuildCatalog
  /** How the build is shown to others; it stays while the reader goes on with the build. */
  look: BuildLook
  onLook: (look: BuildLook) => void
}

/**
 * What shares a build: the picture its link will show, live as the hero's skin, the build's name and note and the parts to
 * show are chosen, then the ways to pass it on. The children hold the button that opens it; on a phone it is a bottom sheet.
 */
export function BuildShare({ children, ...source }: BuildShareSource & { children: ReactNode }) {
  const [open, setOpen] = useState(false)
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      {children}
      <DialogContent className="wiki-build-share" showCloseButton={false} aria-describedby={undefined}>
        <ShareSheet {...source} />
      </DialogContent>
    </Dialog>
  )
}

function ShareSheet({ hero, heroes, query, catalog, look, onLook }: BuildShareSource) {
  const { locale, link, shownPatch } = useWikiContext()
  const text = useWikiText()
  const [tall, setTall] = useState(false)
  // The link keeps the names of the wide picture, the one it shows; those of the tall one are the sheet's own.
  const [tallNames, setTallNames] = useState<BuildLook["names"]>(null)
  const { skins, pending } = useBuildSkins(hero, heroes, true)
  const drawnName = useRested(look.name, TYPED_MS)
  const drawnNote = useRested(look.note, TYPED_MS)
  // A build passed on as it came keeps the version it was made on.
  const day = look.day ?? patchDay(shownPatch, shownPatch?.code)
  const build = readPageBuild(query, catalog, hero, locale, { look: { ...look, day }, skins })
  if (!build) return null

  const address = new URL(link(buildHref(hero?.code, build.query, build.look)), window.location.origin).href
  const names = tall ? tallNames : look.names
  const drawn = { ...build, look: { ...build.look!, names, name: drawnName, note: drawnNote } }
  const picture = sharedBuildPicture(drawn, wikiPrefix(cardLocale(locale)), tall)

  const offered = PARTS.filter(({ has }) => has(build))
  const toggle = (part: LookPart) => onLook({ ...look, parts: toggled(look.parts, part) })
  const nameable = build.items.some(Boolean) ? [ITEMS, ...offered] : offered
  const named = namedParts({ names }, tall)
  const toggleName = (part: NamedPart) => {
    const kept = keptNames(toggled(named, part), tall)
    if (tall) setTallNames(kept)
    else onLook({ ...look, names: kept })
  }

  return (
    <>
      <header className="wiki-build-share-head">
        <DialogTitle>{text("Chia sẻ build", "Share the build")}</DialogTitle>
        <div className="wiki-build-share-shapes" role="group" aria-label={text("Khổ ảnh", "Picture shape")}>
          {[false, true].map((upright) => {
            const name = upright ? text("Dọc", "Tall") : text("Ngang", "Wide")
            return (
              <button
                key={String(upright)}
                type="button"
                aria-label={name}
                aria-pressed={tall === upright}
                onClick={() => setTall(upright)}
              >
                <i data-tall={upright || undefined} />
                <span>{name}</span>
              </button>
            )
          })}
        </div>
        <DialogClose className="wiki-build-share-close" aria-label={text("Đóng", "Close")}>
          <WikiIcon name="close" size={18} />
        </DialogClose>
      </header>
      <div className="wiki-build-share-body">
        <SharePicture key={String(tall)} address={picture} tall={tall} />
        <div className="wiki-build-share-choices">
          {hero && (pending || skins.length > 0) && (
            <SkinChoice
              hero={hero}
              skins={skins}
              chosen={build.look!.skin}
              onChoose={(skin) => onLook({ ...look, skin })}
            />
          )}
          <label className="wiki-build-share-field">
            <span>{text("Tên build", "Build name")}</span>
            <input
              value={look.name ?? ""}
              maxLength={BUILD_NAME_LENGTH}
              autoComplete="off"
              enterKeyHint="done"
              placeholder={text("Ví dụ: Chí mạng cuối trận", "Such as: Late game crit")}
              onChange={(event) => onLook({ ...look, name: event.target.value || null })}
            />
          </label>
          <label className="wiki-build-share-field">
            <span>{text("Ghi chú", "Note")}</span>
            <input
              value={look.note ?? ""}
              maxLength={BUILD_NOTE_LENGTH}
              autoComplete="off"
              enterKeyHint="done"
              placeholder={text("Ví dụ: Giữ Tốc biến để thoát", "Such as: Keep Flicker to escape")}
              onChange={(event) => onLook({ ...look, note: event.target.value || null })}
            />
          </label>
          <PartChoice
            legend={text("Hiện trên ảnh", "On the picture")}
            parts={offered}
            chosen={look.parts}
            onToggle={toggle}
          />
          <PartChoice
            legend={text("Kèm tên", "With names")}
            parts={nameable}
            chosen={named}
            has={(part) => part === "items" || look.parts.includes(part)}
            onToggle={toggleName}
          />
        </div>
      </div>
      <ShareWays address={address} title={sharedBuildMeta(build, locale).heading} picture={picture} hero={hero} />
    </>
  )
}

const toggled = <P,>(parts: readonly P[], part: P) =>
  parts.includes(part) ? parts.filter((other) => other !== part) : [...parts, part]

/** Parts of the build to turn on and off; one that the picture leaves out keeps its place, out of use. */
function PartChoice<P extends string>({
  legend,
  parts,
  chosen,
  has = () => true,
  onToggle,
}: {
  legend: string
  parts: readonly { part: P; name: readonly [string, string] }[]
  chosen: readonly P[]
  has?: (part: P) => boolean
  onToggle: (part: P) => void
}) {
  const text = useWikiText()
  if (!parts.length) return null
  return (
    <fieldset className="wiki-build-share-field">
      <legend>{legend}</legend>
      <div className="wiki-build-share-parts">
        {parts.map(({ part, name }) => {
          const on = has(part) && chosen.includes(part)
          return (
            <button key={part} type="button" aria-pressed={on} disabled={!has(part)} onClick={() => onToggle(part)}>
              <WikiIcon name={on ? "check" : "plus"} size={14} />
              {text(...name)}
            </button>
          )
        })}
      </div>
    </fieldset>
  )
}

/** The hero as the hero list shows it, then every skin of theirs, in the order of the hero's page. */
function SkinChoice({
  hero,
  skins,
  chosen,
  onChoose,
}: {
  hero: HeroListItem
  skins: ReturnType<typeof useBuildSkins>["skins"]
  chosen: string | null
  onChoose: (skin: string | null) => void
}) {
  const text = useWikiText()
  const row = useRef<HTMLDivElement>(null)
  const usual = text("Mặc định", "Default")
  const choices = [
    { key: null, name: usual, src: hero.portrait?.currentVersion?.url },
    ...skins.map((skin) => ({
      key: skin.skinKey,
      name: skin.name,
      src: skin.portrait?.currentVersion?.url ?? previewSource(skin),
    })),
  ]
  const known = skins.length > 0
  // A skin chosen before is in sight when the sheet opens.
  useEffect(() => {
    const list = row.current
    const own = list?.querySelector<HTMLElement>('[aria-pressed="true"]')
    if (!list || !own) return
    list.scrollLeft = own.offsetLeft - (list.clientWidth - own.offsetWidth) / 2
    list.scrollTop = own.offsetTop - (list.clientHeight - own.offsetHeight) / 2
  }, [known])
  return (
    <fieldset className="wiki-build-share-field">
      <legend>
        {text("Trang phục", "Skin")}
        <strong aria-live="polite">{choices.find((choice) => choice.key === chosen)?.name}</strong>
      </legend>
      <div className="wiki-build-share-skins" ref={row} data-vaul-no-drag>
        {choices.map(({ key, name, src }) => (
          <button
            key={key ?? ""}
            type="button"
            aria-label={name}
            aria-pressed={key === chosen}
            onClick={() => onChoose(key)}
          >
            {src && <WikiImage src={src} frameWidth={76} alt="" />}
          </button>
        ))}
      </div>
    </fieldset>
  )
}

/** The picture as the share service draws it; the one before stays until the next is there. */
function SharePicture({ address, tall }: { address: string; tall: boolean }) {
  const text = useWikiText()
  const [shown, setShown] = useState<{ address: string; failed: boolean } | null>(null)
  const [tries, setTries] = useState(0)
  useEffect(() => {
    const image = new Image()
    image.onload = () => setShown({ address, failed: false })
    image.onerror = () => setShown({ address, failed: true })
    image.src = address
    return () => {
      image.onload = image.onerror = null
    }
  }, [address, tries])
  const { width, height } = tall ? TALL_BUILD_CARD : SHARED_BUILD_CARD
  return (
    <div className="wiki-build-share-look" data-tall={tall || undefined}>
      {shown?.failed ? (
        <div className="wiki-build-share-failed" role="status">
          <p>{text("Chưa vẽ được ảnh.", "The picture could not be drawn.")}</p>
          <button
            type="button"
            onClick={() => {
              setShown(null)
              setTries(tries + 1)
            }}
          >
            {text("Thử lại", "Retry")}
          </button>
        </div>
      ) : (
        <figure aria-busy={shown?.address !== address}>
          {shown && (
            <img src={shown.address} alt={text("Ảnh của build", "The build's picture")} {...{ width, height }} />
          )}
        </figure>
      )}
    </div>
  )
}

/** The ways to pass the build on: its link to copy, its picture to paste or to keep, then the networks and the device's own list. */
function ShareWays({
  address,
  title,
  picture,
  hero,
}: {
  address: string
  title: string
  picture: string
  hero: HeroListItem | undefined
}) {
  const text = useWikiText()
  const compact = usePageLayout() === "compact"
  const { copied, copy } = useLinkCopy(address)
  const more = deviceShare({ title, url: address })
  const copiesPicture = canCopyPictures()
  const { copied: pictureCopied, copy: onCopyPicture } = useCopy(() => copyPicture(picture))
  // A phone's own list holds every app the reader has, so it stands in for the networks.
  const targets: readonly ShareTarget[] = compact && more ? [] : SHARE_TARGETS
  const pictureLabel =
    pictureCopied === "done"
      ? text("Đã chép", "Copied")
      : pictureCopied === "failed"
        ? text("Không chép được", "Not copied")
        : text("Chép ảnh", "Copy picture")
  return (
    <footer className="wiki-build-share-ways">
      <button type="button" className="wiki-build-share-copy" onClick={copy} aria-live="polite">
        <ShareGlyph name={copied === "done" ? "check" : "copy"} />
        {copied === "done"
          ? text("Đã chép", "Copied")
          : copied === "failed"
            ? text("Không chép được", "Not copied")
            : text("Sao chép link", "Copy link")}
      </button>
      {copiesPicture && (
        <button
          type="button"
          className="wiki-build-share-picture"
          aria-label={pictureLabel}
          aria-live="polite"
          onClick={onCopyPicture}
        >
          <WikiIcon
            name={pictureCopied === "done" ? "check" : pictureCopied === "failed" ? "close" : "picture"}
            size={18}
          />
          <span>{pictureLabel}</span>
        </button>
      )}
      <a
        className="wiki-build-share-save"
        href={picture}
        download={`build-${hero?.code ?? NO_HERO}.jpg`}
        aria-label={text("Tải ảnh", "Save picture")}
      >
        <WikiIcon name="download" size={18} />
        <span>{text("Tải ảnh", "Save picture")}</span>
      </a>
      <ul aria-label={text("Chia sẻ lên", "Share to")}>
        {targets.map((target) => (
          <li key={target}>
            <WikiTip title={SHARE_TARGET_NAMES[target]}>
              <a
                href={shareTargetUrl(target, { url: address, title })}
                aria-label={SHARE_TARGET_NAMES[target]}
                {...(target === "email" ? {} : { target: "_blank", rel: "noopener noreferrer" })}
              >
                <ShareGlyph name={target} />
              </a>
            </WikiTip>
          </li>
        ))}
        {more && (
          <li>
            <WikiTip title={text("Ứng dụng khác", "Other apps")}>
              <button type="button" aria-label={text("Ứng dụng khác", "Other apps")} onClick={more}>
                <ShareGlyph name="more" />
              </button>
            </WikiTip>
          </li>
        )}
      </ul>
    </footer>
  )
}

/** A value once it has rested for a while, so that each letter typed does not ask for a picture. */
function useRested<T>(value: T, ms: number) {
  const [rested, setRested] = useState(value)
  useEffect(() => {
    const timer = window.setTimeout(() => setRested(value), ms)
    return () => window.clearTimeout(timer)
  }, [value, ms])
  return rested
}
