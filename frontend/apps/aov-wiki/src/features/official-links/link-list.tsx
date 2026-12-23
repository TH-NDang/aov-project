import { useWikiText } from "../../context/wiki-context"
import { NEED_NAMES, type LinkNeed, type ListedLink, type OfficialLinksStatus } from "../../lib/official-links"
import { CheckedDay } from "./checked-day"
import { LinkAddress } from "./link-address"
import { ListedAnchor } from "./listed-anchor"
import "./link-list.css"

/** Official pages to read, as an open list; a market without one for this need has no list. */
export function LinkList({
  need,
  links,
  status,
}: {
  need: LinkNeed
  links?: readonly ListedLink[]
  status?: OfficialLinksStatus
}) {
  const text = useWikiText()
  const id = `wiki-links-${need}`
  if (!links?.length) return null
  return (
    <section className="wiki-link-list" aria-labelledby={id}>
      <h2 id={id}>{text(...NEED_NAMES[need])}</h2>
      <ul>
        {links.map((link) => (
          <li key={link.url}>
            <ListedAnchor link={link} status={status} className="wiki-link-list-row">
              <span className="wiki-link-list-line">
                <b>{text(...link.name)}</b>
                <CheckedDay links={[link]} status={status} />
              </span>
              <LinkAddress link={link} need={need} />
            </ListedAnchor>
          </li>
        ))}
      </ul>
    </section>
  )
}
