import { DialogClose, DialogDescription, DialogTitle } from "@aov/ui/components/public-overlay"
import { Link } from "react-router"
import { useWikiContext, useWikiText } from "../context/wiki-context"
import { skinPath } from "../lib/skin-address"
import type { SkinEntry } from "../lib/skin-api"
import { FeedbackDialog } from "./feedback-dialog"
import { sharedSkin } from "./shared-skin"
import { HeroHead } from "./skin-artwork"
import { SkinIcon } from "./skin-icon"
import { SkinNameMark } from "./skin-name-mark"
import { WikiShareButton } from "./wiki-share-button"
import "./skin-preview-head.css"

/**
 * The viewer's title bar: the skin, where it stands in its list, its hero, and what can be done with it (share its
 * link, suggest an edit, close). It stays in place while what is under it scrolls.
 */
export function SkinPreviewHead({
  skin,
  position,
  heroLink,
  replace,
}: {
  skin: SkinEntry
  /** Where the skin stands among those the viewer steps through; left out for one alone. */
  position?: { index: number; total: number }
  /** Whether the hero's name leads to the hero's page. */
  heroLink: boolean
  /** The hero's page takes the viewer's place in the history, so back returns to the skins. */
  replace: boolean
}) {
  const { href, link, locale } = useWikiContext()
  const text = useWikiText()
  const hero = (
    <>
      <HeroHead skin={skin} />
      <span className="wiki-skin-preview-hero-name">{skin.heroName}</span>
    </>
  )
  return (
    <header className="wiki-skin-preview-head">
      <div className="wiki-skin-preview-name">
        <DialogTitle className="wiki-skin-preview-title">{skin.name}</DialogTitle>
        <SkinNameMark skin={skin} />
        {position && (
          <span className="wiki-skin-preview-count" aria-live="polite">
            <span className="sr-only">{skin.name}: </span>
            {position.index + 1}/{position.total}
          </span>
        )}
      </div>
      <DialogDescription className="sr-only">
        {text("Trang phục của", "Skin for")} {skin.heroName}
      </DialogDescription>
      {heroLink ? (
        <Link className="wiki-skin-preview-hero" to={href(`/hero/${skin.heroCode}`)} replace={replace}>
          {hero}
          <SkinIcon name="arrow" size={14} />
        </Link>
      ) : (
        <span className="wiki-skin-preview-hero">{hero}</span>
      )}
      <div className="wiki-skin-preview-actions">
        <WikiShareButton
          link={() => sharedSkin(skin, new URL(link(skinPath(skin.skinKey)), window.location.origin).href, locale)}
        />
        <FeedbackDialog
          target={[skin.heroName, skin.name]}
          identity={`${skin.heroCode}/${skin.skinKey}`}
          fields={[
            { label: text("Tên trang phục", "Skin name"), value: skin.name },
            { label: text("Bậc trang phục", "Skin tier"), value: skin.badge?.name ?? "" },
          ]}
        />
        <DialogClose className="wiki-skin-preview-close" aria-label={text("Đóng ảnh trang phục", "Close skin preview")}>
          <SkinIcon name="close" size={18} />
        </DialogClose>
      </div>
    </header>
  )
}
