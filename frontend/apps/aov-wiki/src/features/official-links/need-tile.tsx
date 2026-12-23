import { WikiIcon, type WikiIconName } from "../../components/wiki-icon"
import { useWikiText } from "../../context/wiki-context"
import {
  linkAddress,
  NEED_NAMES,
  type MAIN_NEEDS,
  type OfficialLink,
  type OfficialLinksStatus,
} from "../../lib/official-links"
import { CheckedDay } from "./checked-day"
import { LinkAddress } from "./link-address"
import { OfficialAnchor } from "./official-anchor"
import "./need-tile.css"

export type MainNeed = (typeof MAIN_NEEDS)[number]

export const NEED_ICONS: Record<MainNeed, WikiIconName> = {
  download: "download",
  topUp: "coins",
  redeem: "gift",
  support: "headset",
}

/**
 * One thing readers come to do, on the wide page: its mark, its name and a bar for each official page. The only page of
 * a need shows its whole address; several share the tile, each bar with its name and its owner's domain.
 */
export function NeedTile({
  need,
  links = [],
  status,
}: {
  need: MainNeed
  links?: readonly OfficialLink[]
  status?: OfficialLinksStatus
}) {
  const text = useWikiText()
  const alone = links.length === 1
  return (
    <li className="wiki-need-tile">
      <div className="wiki-need-tile-head">
        <WikiIcon name={NEED_ICONS[need]} size={26} />
        <CheckedDay links={links} status={status} />
      </div>
      <h2>{text(...NEED_NAMES[need])}</h2>
      {links.length === 0 && (
        <p className="wiki-need-tile-none">{text("Chưa tìm thấy trang chính thức", "No official page found")}</p>
      )}
      {links.map((link) => (
        <OfficialAnchor key={link.url} link={link} status={status} className="wiki-need-tile-link">
          {alone && <span className="wiki-need-tile-name">{text(...link.name)}</span>}
          <span className="wiki-need-tile-bar">
            {alone ? (
              <LinkAddress link={link} need={need} />
            ) : (
              <>
                <b>{text(...link.name)}</b>
                <small>{linkAddress(link, need).own}</small>
              </>
            )}
            <WikiIcon name="external" size={14} />
          </span>
        </OfficialAnchor>
      ))}
    </li>
  )
}
