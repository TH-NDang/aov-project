import { linkAddress, type LinkNeed, type OfficialLink } from "../../lib/official-links"
import "./link-address.css"

/** Where a link leads, drawn as browsers do: the part that says whose site it is stands out, the rest is quiet. */
export function LinkAddress({ link, need }: { link: OfficialLink; need: LinkNeed }) {
  const { before, own, after } = linkAddress(link, need)
  return (
    <span className="wiki-link-address">
      {before}
      <b>{own}</b>
      {after}
    </span>
  )
}
