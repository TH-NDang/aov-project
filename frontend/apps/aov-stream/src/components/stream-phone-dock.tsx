import { forwardRef, type ComponentPropsWithoutRef } from "react"
import { Link, useLocation } from "react-router"
import { PhoneDock } from "@aov/ui/components/phone-dock"
import { GameIcon, type GameIconName } from "@aov/ui/components/game-icons"
import { useCommunitySession } from "../lib/stream-auth"
import { CREATORS_PATH, inPeoplePlace, lastPeopleList, PEOPLE_PLACE_NAME } from "../lib/people-lists"
import { useOwnProfile } from "../lib/profile-api"
import { CommunitySessionButton } from "./community-session"
import { StreamIcon } from "./stream-icon"
import { useStreamLocale } from "./stream-locale"
import "./stream-phone-dock.css"

type Place = {
  to: string
  label: string
  english: string
  icon: GameIconName
  here: (path: string) => boolean
}

/**
 * The places of the bar, in the order of the wide header's tabs. The people's place opens on the list the reader saw
 * last, the teams at first.
 */
const PLACES: Place[] = [
  {
    to: "/",
    label: "Bảng tin",
    english: "Feed",
    icon: "newspaper",
    here: (path) => path === "/" || /^\/(pages|posts|members)\//.test(path),
  },
  {
    to: "/competitions",
    label: "Giải đấu",
    english: "Tournaments",
    icon: "trophy-cup",
    here: (path) => /^\/(competitions|matches|games)(\/|$)/.test(path),
  },
  {
    to: CREATORS_PATH,
    label: PEOPLE_PLACE_NAME[0],
    english: PEOPLE_PLACE_NAME[1],
    icon: "three-friends",
    here: inPeoplePlace,
  },
]

/** The account sheet's own button, drawn as a place of the bar: the reader's picture once signed in. */
const AccountButton = forwardRef<HTMLButtonElement, ComponentPropsWithoutRef<"button">>(
  function AccountButton(props, ref) {
    const { text } = useStreamLocale()
    const session = useCommunitySession()
    const profile = useOwnProfile()
    const picture = session.status === "authenticated" ? profile.data?.avatarUrl : undefined
    return (
      <button
        ref={ref}
        type="button"
        className="sd-place"
        aria-label={text("Tài khoản và cài đặt", "Account and settings")}
        {...props}
      >
        <span className="sd-mark">
          {picture ? (
            <img className="sd-avatar" src={picture} alt="" width={26} height={26} />
          ) : (
            <StreamIcon name="user" size={22} />
          )}
        </span>
        <span className="sd-name">{text("Tôi", "Me")}</span>
      </button>
    )
  },
)

/**
 * Stream's bar at the bottom of a phone screen: the feed, the competitions and the scene's people under the thumb, the search
 * raised in the middle and the account sheet at the right end. It replaces the tab row and the round buttons of the
 * phone's top bar. A page that belongs to a list elsewhere than its address says (a team's page under /pages) passes
 * `listedAt`, the address of that list, so the place it was found under stays lit.
 */
export function StreamPhoneDock({
  searching,
  onSearch,
  listedAt,
}: {
  searching: boolean
  onSearch: () => void
  listedAt?: string
}) {
  const { text } = useStreamLocale()
  const { pathname } = useLocation()
  const at = listedAt?.split("?")[0] ?? pathname
  const place = (item: Place) => {
    const here = item.here(at)
    const to = item.here === inPeoplePlace ? lastPeopleList() : item.to
    return (
      <Link
        key={item.to}
        to={to}
        className="sd-place"
        aria-current={here ? "page" : undefined}
        // A second tap on the open place takes its list back to the top, as a phone's own tab bars do.
        onClick={(event) => {
          if (!here || pathname !== to) return
          event.preventDefault()
          window.scrollTo({ top: 0, behavior: "smooth" })
        }}
      >
        <span className="sd-mark">
          <GameIcon name={item.icon} size={22} />
        </span>
        <span className="sd-name">{text(item.label, item.english)}</span>
      </Link>
    )
  }
  return (
    <PhoneDock label={text("Điều hướng chính", "Main navigation")} className="sd-dock">
      {PLACES.slice(0, 2).map(place)}
      <button
        type="button"
        className="sd-search"
        aria-label={text("Tìm kiếm", "Search")}
        aria-pressed={searching}
        aria-controls="stream-global-search"
        onClick={onSearch}
      >
        <span className="sd-search-disc">
          <StreamIcon name="search" size={22} />
        </span>
      </button>
      {place(PLACES[2])}
      <CommunitySessionButton bell={false} trigger={<AccountButton />} />
    </PhoneDock>
  )
}
