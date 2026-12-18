import { forwardRef, type ComponentPropsWithoutRef } from "react"
import { Link, useLocation, useNavigate } from "react-router"
import { PhoneDock } from "@aov/ui/components/phone-dock"
import { useWikiContext, useWikiText } from "../context/wiki-context"
import { sectionOfPath } from "../lib/section-of-path"
import { WikiIcon, type WikiIconName } from "./wiki-icon"
import { LibraryContents } from "./library-contents"
import "./wiki-phone-dock.css"

type Place = { key: string; to: string; icon: WikiIconName; label: readonly [string, string]; here: boolean }

/** The contents sheet's own button, drawn as a place of the bar. */
const ContentsButton = forwardRef<HTMLButtonElement, ComponentPropsWithoutRef<"button"> & { label: string }>(
  function ContentsButton({ label, ...props }, ref) {
    return (
      <button ref={ref} type="button" className="wiki-dock-place" {...props}>
        <span className="wiki-dock-socket">
          <WikiIcon name="sections" size={22} weight="bold" />
        </span>
        <span className="wiki-dock-name">{label}</span>
      </button>
    )
  },
)

/**
 * The phone's bar at the bottom of the screen: heroes, skins and the armory one tap away under the thumb, the search
 * raised in the middle, and every other section in the contents sheet at the right end.
 */
export function WikiPhoneDock() {
  const { href } = useWikiContext()
  const t = useWikiText()
  const location = useLocation()
  const navigate = useNavigate()
  const section = sectionOfPath(location.pathname)
  const searching = Boolean((location.state as { wikiSearch?: boolean } | null)?.wikiSearch)
  const armory = section === "items" || section === "enchantments" || section === "arcana" || section === "spells"
  const places: Place[] = [
    { key: "heroes", to: "/hero", icon: "hero", label: ["Tướng", "Heroes"], here: section === "heroes" },
    { key: "skins", to: "/skins", icon: "skin", label: ["Trang phục", "Skins"], here: section === "skins" },
    {
      key: "armory",
      to: "/warehouse/items",
      icon: "items",
      label: ["Kho đồ", "Armory"],
      here: armory || section === "builds",
    },
  ]
  const placeLink = (place: Place) => (
    <Link
      key={place.key}
      className="wiki-dock-place"
      to={href(place.to)}
      aria-current={place.here ? "page" : undefined}
      // A second tap on the open place takes its list back to the top, as a phone's own tab bars do.
      onClick={(event) => {
        if (!place.here || location.pathname !== place.to) return
        event.preventDefault()
        window.scrollTo({ top: 0, behavior: "smooth" })
      }}
    >
      <span className="wiki-dock-socket">
        <WikiIcon name={place.icon} size={22} />
      </span>
      <span className="wiki-dock-name">{t(...place.label)}</span>
    </Link>
  )
  return (
    <PhoneDock label={t("Điều hướng chính", "Main navigation")} className="wiki-dock">
      {places.slice(0, 2).map(placeLink)}
      <button
        type="button"
        className="wiki-dock-search"
        aria-label={t("Tìm kiếm", "Search")}
        aria-pressed={searching}
        // The open search is an entry of the history of its own (wiki-header.tsx), so back closes it.
        onClick={() => {
          if (!searching) void navigate(location, { state: { wikiSearch: true } })
        }}
      >
        <span className="wiki-dock-search-gem">
          <WikiIcon name="search" size={22} weight="bold" />
        </span>
      </button>
      {placeLink(places[2])}
      <LibraryContents active={section} trigger={<ContentsButton label={t("Mục lục", "Contents")} />} />
    </PhoneDock>
  )
}
