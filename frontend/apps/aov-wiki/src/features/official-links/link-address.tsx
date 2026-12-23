import { linkAddress, type LinkNeed, type ListedLink } from "../../lib/official-links"
import "./link-address.css"

/** Where a link leads, drawn as browsers do: the part that says whose site it is stands out, the rest is quiet. */
export function LinkAddress({ link, need }: { link: ListedLink; need: LinkNeed }) {
  const { before, own, after } = linkAddress(link, need)
  return (
    <span className="wiki-link-address">
      {before}
      <b>{own}</b>
      {after}
    </span>
  )
}
