import { WikiIcon } from "../../components/wiki-icon"
import { useWikiText } from "../../context/wiki-context"
import { NEED_NAMES, type OfficialLink, type OfficialLinksStatus } from "../../lib/official-links"
import { CheckedDay } from "./checked-day"
import { LinkAddress } from "./link-address"
import { NEED_ICONS, type MainNeed } from "./need-tile"
import { OfficialAnchor } from "./official-anchor"
import "./need-row.css"

interface NeedProps {
  links?: readonly OfficialLink[]
  status?: OfficialLinksStatus
}

/** The app stores at the top of the compact page: two buttons side by side, since a phone needs one of them. */
export function StoreButtons({ links = [], status }: NeedProps) {
  const text = useWikiText()
  return (
    <section className="wiki-links-stores" aria-labelledby="wiki-links-stores">
      <div className="wiki-links-stores-head">
        <h2 id="wiki-links-stores">{text(...NEED_NAMES.download)}</h2>
        <CheckedDay links={links} status={status} />
      </div>
      <ul>
        {links.map((link) => (
          <li key={link.url}>
            <OfficialAnchor link={link} status={status} className="wiki-links-store" brief>
              <WikiIcon name={NEED_ICONS.download} size={18} />
              {text(...link.name)}
            </OfficialAnchor>
          </li>
        ))}
      </ul>
    </section>
  )
}

/** One thing readers come to do, on the compact page: a row to tap for each official page. */
export function NeedRow({ need, links = [], status }: NeedProps & { need: MainNeed }) {
  const text = useWikiText()
  const name = text(...NEED_NAMES[need])
  if (links.length === 0)
    return (
      <li>
        <div className="wiki-need-row">
          <WikiIcon name={NEED_ICONS[need]} size={22} />
          <div>
            <h2>{name}</h2>
            <span className="wiki-need-row-name">
              {text("Chưa tìm thấy trang chính thức", "No official page found")}
            </span>
          </div>
        </div>
      </li>
    )
  return links.map((link, index) => (
    <li key={link.url}>
      <OfficialAnchor link={link} status={status} className="wiki-need-row">
        {index === 0 && <WikiIcon name={NEED_ICONS[need]} size={22} />}
        <div>
          <div className="wiki-need-row-line">
            {/* A second page of the same need takes the place of the need's name with its own. */}
            {index === 0 ? <h2>{name}</h2> : <b>{text(...link.name)}</b>}
            <CheckedDay links={[link]} status={status} />
          </div>
          {index === 0 && <span className="wiki-need-row-name">{text(...link.name)}</span>}
          <LinkAddress link={link} need={need} />
        </div>
      </OfficialAnchor>
    </li>
  ))
}
