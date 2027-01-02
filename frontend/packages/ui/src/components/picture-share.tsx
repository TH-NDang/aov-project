import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ComponentType,
  type ReactElement,
  type ReactNode,
} from "react"
import { useLocaleText } from "@aov/ui/hooks/use-locale-text"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { canCopyPictures, copyPicture } from "@aov/ui/lib/copy-picture"
import { SHARE_TARGET_NAMES, SHARE_TARGETS, shareTargetUrl, type ShareTarget } from "@aov/ui/lib/share-targets"
import { Dialog, DialogClose, DialogContent, DialogTitle } from "./public-overlay"
import { deviceShare, ShareGlyph, useCopy, useLinkCopy } from "./share-link"
import "./picture-share.css"

/** The sizes of the two pictures: the 1.91:1 every app shows as a large card, and the upright one for a feed or a story. */
export const WIDE_PICTURE = { width: 1200, height: 630 }
export const TALL_PICTURE = { width: 1080, height: 1350 }

/** An app's own tip, which names a mark the pointer rests on. */
type MarkTip = ComponentType<{ title: string; children: ReactElement }>

/**
 * What shares something by its drawn picture: a sheet over the page, from the bottom on a phone, where it becomes a page
 * of the sheet it was opened from and `title` stands in the bar of it. The first children hold the button that opens it,
 * a `DialogTrigger`; `sheet` is read each time it opens.
 */
export function PictureShare({
  title,
  children,
  sheet,
}: {
  title: string
  children: ReactNode
  sheet: () => ReactNode
}) {
  const [open, setOpen] = useState(false)
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      {children}
      <DialogContent
        className="aov-picture-share"
        overlayClassName="aov-picture-share-behind"
        pageTitle={title}
        showCloseButton={false}
        aria-describedby={undefined}
      >
        {open && <SheetTitle.Provider value={title}>{sheet()}</SheetTitle.Provider>}
      </DialogContent>
    </Dialog>
  )
}

const SheetTitle = createContext("")

/**
 * The sheet: the picture as the share service draws it, live as the choices beside it change, in the shape its link
 * shows or the upright one, then the ways to pass it on. The children are those choices.
 */
export function PictureShareSheet({
  tall,
  onTall,
  picture,
  alt,
  file,
  link,
  Tip,
  children,
}: {
  /** Whether the upright picture is the one shown, copied and saved; a link always shows the wide one. */
  tall: boolean
  onTall: (tall: boolean) => void
  /** The address of the picture as it is chosen now. */
  picture: string
  alt: string
  /** The name of the saved picture, without its ending. */
  file: string
  /** The address that is passed on, and what an app is told of it. */
  link: { url: string; title: string }
  Tip: MarkTip
  children: ReactNode
}) {
  const text = useLocaleText()
  return (
    <>
      <header className="aov-picture-share-head">
        <DialogTitle>{useContext(SheetTitle)}</DialogTitle>
        <div className="aov-picture-share-shapes" role="group" aria-label={text("Khổ ảnh", "Picture shape")}>
          {[false, true].map((upright) => {
            const name = upright ? text("Dọc", "Tall") : text("Ngang", "Wide")
            return (
              <button
                key={String(upright)}
                type="button"
                aria-label={name}
                aria-pressed={tall === upright}
                onClick={() => onTall(upright)}
              >
                <i data-tall={upright || undefined} />
                <span>{name}</span>
              </button>
            )
          })}
        </div>
        <DialogClose className="aov-picture-share-close" aria-label={text("Đóng", "Close")}>
          <Mark name="close" size={18} />
        </DialogClose>
      </header>
      <div className="aov-picture-share-body">
        <SharePicture key={String(tall)} address={picture} alt={alt} tall={tall} />
        <div className="aov-picture-share-choices">{children}</div>
      </div>
      <ShareWays link={link} picture={picture} file={file} Tip={Tip} />
    </>
  )
}

export const toggled = <P,>(parts: readonly P[], part: P) =>
  parts.includes(part) ? parts.filter((other) => other !== part) : [...parts, part]

/** Parts to turn on and off; one that the picture leaves out keeps its place, out of use. */
export function PartChoice<P extends string>({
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
  const text = useLocaleText()
  if (!parts.length) return null
  return (
    <fieldset className="aov-picture-share-field">
      <legend>{legend}</legend>
      <div className="aov-picture-share-parts">
        {parts.map(({ part, name }) => {
          const on = has(part) && chosen.includes(part)
          return (
            <button key={part} type="button" aria-pressed={on} disabled={!has(part)} onClick={() => onToggle(part)}>
              <Mark name={on ? "check" : "plus"} size={14} />
              {text(...name)}
            </button>
          )
        })}
      </div>
    </fieldset>
  )
}

/** A skin to choose; the hero as the hero list shows them has no key. */
export type SkinOption = { key: string | null; name: string; src?: string }

/** How wide the picture of a skin is drawn in the row of them. */
export const SKIN_WIDTH = 76

/** The looks of a hero, a picture each; `picture` draws one with the app's own image. */
export function SkinChoice({
  options,
  chosen,
  onChoose,
  picture,
}: {
  options: readonly SkinOption[]
  chosen: string | null
  onChoose: (skin: string | null) => void
  picture: (src: string) => ReactNode
}) {
  const text = useLocaleText()
  const row = useRef<HTMLDivElement>(null)
  const known = options.length > 1
  // A skin chosen before is in sight when the sheet opens.
  useEffect(() => {
    const list = row.current
    const own = list?.querySelector<HTMLElement>('[aria-pressed="true"]')
    if (!list || !own) return
    list.scrollLeft = own.offsetLeft - (list.clientWidth - own.offsetWidth) / 2
    list.scrollTop = own.offsetTop - (list.clientHeight - own.offsetHeight) / 2
  }, [known])
  return (
    <fieldset className="aov-picture-share-field">
      <legend>
        {text("Trang phục", "Skin")}
        <strong aria-live="polite">{options.find((option) => option.key === chosen)?.name}</strong>
      </legend>
      <div className="aov-picture-share-skins" ref={row} data-vaul-no-drag>
        {options.map(({ key, name, src }) => (
          <button
            key={key ?? ""}
            type="button"
            aria-label={name}
            aria-pressed={key === chosen}
            onClick={() => onChoose(key)}
          >
            {src && picture(src)}
          </button>
        ))}
      </div>
    </fieldset>
  )
}

/** A line of the reader's own words on the picture. */
export function ShareWords({
  label,
  value,
  most,
  placeholder,
  onChange,
}: {
  label: string
  value: string | null
  most: number
  placeholder: string
  onChange: (words: string | null) => void
}) {
  return (
    <label className="aov-picture-share-field">
      <span>{label}</span>
      <input
        value={value ?? ""}
        maxLength={most}
        autoComplete="off"
        enterKeyHint="done"
        placeholder={placeholder}
        onChange={(event) => onChange(event.target.value || null)}
      />
    </label>
  )
}

/** The picture as the share service draws it; the one before stays until the next is there. */
function SharePicture({ address, alt, tall }: { address: string; alt: string; tall: boolean }) {
  const text = useLocaleText()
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
  return (
    <div className="aov-picture-share-look" data-tall={tall || undefined}>
      {shown?.failed ? (
        <div className="aov-picture-share-failed" role="status">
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
          {shown && <img src={shown.address} alt={alt} {...(tall ? TALL_PICTURE : WIDE_PICTURE)} />}
        </figure>
      )}
    </div>
  )
}

/** The ways to pass it on: its link to copy, its picture to paste or to keep, then the networks and the device's own list. */
function ShareWays({
  link,
  picture,
  file,
  Tip,
}: {
  link: { url: string; title: string }
  picture: string
  file: string
  Tip: MarkTip
}) {
  const text = useLocaleText()
  const compact = usePageLayout() === "compact"
  const { copied, copy } = useLinkCopy(link.url)
  const more = deviceShare(link)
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
    <footer className="aov-picture-share-ways">
      <button type="button" className="aov-picture-share-copy" onClick={copy} aria-live="polite">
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
          className="aov-picture-share-picture"
          aria-label={pictureLabel}
          aria-live="polite"
          onClick={onCopyPicture}
        >
          <Mark
            name={pictureCopied === "done" ? "check" : pictureCopied === "failed" ? "close" : "picture"}
            size={18}
          />
          <span>{pictureLabel}</span>
        </button>
      )}
      <a
        className="aov-picture-share-save"
        href={picture}
        download={`${file}.jpg`}
        aria-label={text("Tải ảnh", "Save picture")}
      >
        <Mark name="download" size={18} />
        <span>{text("Tải ảnh", "Save picture")}</span>
      </a>
      <ul aria-label={text("Chia sẻ lên", "Share to")}>
        {targets.map((target) => (
          <li key={target}>
            <Tip title={SHARE_TARGET_NAMES[target]}>
              <a
                href={shareTargetUrl(target, link)}
                aria-label={SHARE_TARGET_NAMES[target]}
                {...(target === "email" ? {} : { target: "_blank", rel: "noopener noreferrer" })}
              >
                <ShareGlyph name={target} />
              </a>
            </Tip>
          </li>
        ))}
        {more && (
          <li>
            <Tip title={text("Ứng dụng khác", "Other apps")}>
              <button type="button" aria-label={text("Ứng dụng khác", "Other apps")} onClick={more}>
                <ShareGlyph name="more" />
              </button>
            </Tip>
          </li>
        )}
      </ul>
    </footer>
  )
}

const MARKS = {
  close: "m6 6 12 12M18 6 6 18",
  plus: "M12 5v14M5 12h14",
  check: "m5 12.5 4.5 4.5L19 7.5",
  download: "M12 4v11m-4.5-4.5L12 15l4.5-4.5M4 15v5h16v-5",
  picture:
    "M6 4h12a3 3 0 0 1 3 3v10a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3V7a3 3 0 0 1 3-3Zm4 5.5a1.5 1.5 0 1 1-3 0 1.5 1.5 0 0 1 3 0ZM4 17.5l5-5 4 4 3-3 4.5 4.5",
}

/** One of the sheet's own marks, in the line both apps draw theirs with. */
function Mark({ name, size }: { name: keyof typeof MARKS; size: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={MARKS[name]} />
    </svg>
  )
}

/** A value once it has rested for a while, so that each letter typed does not ask for a picture. */
export function useRested<T>(value: T, ms: number) {
  const [rested, setRested] = useState(value)
  useEffect(() => {
    const timer = window.setTimeout(() => setRested(value), ms)
    return () => window.clearTimeout(timer)
  }, [value, ms])
  return rested
}
