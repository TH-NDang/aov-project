import { forwardRef, useId, type ComponentPropsWithoutRef } from "react"
import { Link, useLocation } from "react-router"
import { PhoneDock, tapLitPlace } from "@aov/ui/components/phone-dock"
import { GameIcon, type GameIconName } from "@aov/ui/components/game-icons"
import { useUnreadCount } from "../lib/community-queries"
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

/**
 * The account sheet's own button, drawn as a place of the bar: the reader's picture once signed in, with a dot while
 * notifications wait unread. The top bar's bell stays the way to them; the dot only tells the thumb they are there.
 */
const AccountButton = forwardRef<HTMLButtonElement, ComponentPropsWithoutRef<"button">>(
  function AccountButton(props, ref) {
    const { text } = useStreamLocale()
    const session = useCommunitySession()
    const profile = useOwnProfile()
    // The bell's own count, from the same query: no request of its own.
    const unread = useUnreadCount().data?.unread ?? 0
    const dot = useId()
    const signedIn = session.status === "authenticated"
    const picture = signedIn ? profile.data?.avatarUrl : undefined
    const waiting = signedIn && unread > 0
    return (
      <button
        ref={ref}
        type="button"
        className="sd-place"
        aria-label={text("Tài khoản và cài đặt", "Account and settings")}
        aria-describedby={waiting ? dot : undefined}
        {...props}
      >
        <span className="sd-mark">
          {picture ? (
            <img className="sd-avatar" src={picture} alt="" width={26} height={26} />
          ) : (
            <StreamIcon name="user" size={22} />
          )}
          {waiting && (
            <span
              id={dot}
              className="sd-dot"
              role="img"
              aria-label={text("Có thông báo chưa đọc", "Unread notifications")}
            />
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
  const location = useLocation()
  const at = listedAt?.split("?")[0] ?? location.pathname
  const place = (item: Place) => {
    const here = item.here(at)
    const to = item.here === inPeoplePlace ? lastPeopleList() : item.to
    return (
      <Link
        key={item.to}
        to={to}
        className="sd-place"
        aria-current={here ? "page" : undefined}
        // A tap on the lit place goes back to its first page, and there takes it back to the top.
        onClick={(event) => here && tapLitPlace(event, location, to)}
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
