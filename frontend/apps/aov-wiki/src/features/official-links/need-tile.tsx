import { WikiIcon, type WikiIconName } from "../../components/wiki-icon"
import { useWikiText } from "../../context/wiki-context"
import { NEED_NAMES, type MAIN_NEEDS, type ListedLink, type OfficialLinksStatus } from "../../lib/official-links"
import { CheckedDay } from "./checked-day"
import { LinkAddress } from "./link-address"
import { ListedAnchor } from "./listed-anchor"
import "./need-tile.css"

export type MainNeed = (typeof MAIN_NEEDS)[number]

export const NEED_ICONS: Record<MainNeed, WikiIconName> = {
  download: "download",
  topUp: "coins",
  redeem: "gift",
  support: "headset",
}

/**
 * One thing readers come to do, on the wide page: its mark and name on one line with the day it was checked, then a bar
 * for each official page with the page's name and its whole host, so a look-alike shows. The two app stores are well
 * known, so their bars stand side by side with the owner's domain alone.
 */
export function NeedTile({
  need,
  links = [],
  status,
}: {
  need: MainNeed
  links?: readonly ListedLink[]
  status?: OfficialLinksStatus
}) {
  const text = useWikiText()
  const stores = need === "download"
  return (
    <li className="wiki-need-tile">
      <div className="wiki-need-tile-head">
        <WikiIcon name={NEED_ICONS[need]} size={22} />
        <h2>{text(...NEED_NAMES[need])}</h2>
        <CheckedDay links={links} status={status} />
      </div>
      {links.length === 0 && (
        <p className="wiki-need-tile-none">{text("Chưa tìm thấy trang chính thức", "No official page found")}</p>
      )}
      {links.length > 0 && (
        <div className="wiki-need-tile-links" data-stores={stores || undefined}>
          {links.map((link) => (
            <ListedAnchor key={link.url} link={link} status={status} className="wiki-need-tile-link">
              <span className="wiki-need-tile-bar">
                <span className="wiki-need-tile-name">{text(...link.name)}</span>
                <LinkAddress link={link} need={need} part={stores ? "owner" : "host"} />
                <WikiIcon name="external" size={14} />
              </span>
            </ListedAnchor>
          ))}
        </div>
      )}
    </li>
  )
}
