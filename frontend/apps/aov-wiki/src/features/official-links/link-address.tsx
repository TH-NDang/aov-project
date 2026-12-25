import { linkAddress, type LinkNeed, type ListedLink } from "../../lib/official-links"
import "./link-address.css"

/**
 * Where a link leads, drawn as browsers do: the part that says whose site it is stands out, the rest is quiet.
 * A bar that also carries the page's name shows a part of it: the whole host, or only the owner's domain.
 */
export function LinkAddress({
  link,
  need,
  part = "address",
}: {
  link: ListedLink
  need: LinkNeed
  part?: "address" | "host" | "owner"
}) {
  const { before, own, after } = linkAddress(link, need)
  return (
    <span className="wiki-link-address" data-whole={part !== "address" || undefined}>
      {part !== "owner" && before}
      <b>{own}</b>
      {part === "address" && after}
    </span>
  )
}
