import type { TopWriter } from "@aov/community-contracts/post-figures"
import { UserAvatar } from "@/features/users/user-avatar"
import { formatNumber } from "@/lib/text"
import { publicSite } from "../api/page-api"
import "./top-writers.css"

/** Where Stream shows a writer; a member who hides their page has no place. */
const placeOf = ({ page, memberId }: TopWriter) =>
  page ? `${publicSite}/pages/${encodeURIComponent(page.code)}` : memberId ? `${publicSite}/members/${memberId}` : null

/** The pages and members whose posts had the most: lines on a wide screen, cards to swipe through on a phone. */
export function TopWriters({ writers }: { writers: readonly TopWriter[] }) {
  return (
    <ul className="tpw">
      {writers.map((writer, index) => {
        const place = placeOf(writer)
        const shown = (
          <>
            <UserAvatar name={writer.name} url={writer.page?.avatarUrl ?? null} className="size-9" />
            <span className="tpw-name">
              <span className="type-label truncate">{writer.name}</span>
              <span className="type-meta">{formatNumber(writer.posts)} bài</span>
            </span>
            <span className="tpw-amount">
              {formatNumber(writer.amount)} <span className="type-meta">lượt</span>
            </span>
          </>
        )
        return (
          <li key={writer.page?.id ?? writer.memberId ?? `${writer.name} ${index}`}>
            {place ? (
              <a className="tpw-writer" href={place} target="_blank" rel="noreferrer" title="Mở trên Stream">
                {shown}
              </a>
            ) : (
              <span className="tpw-writer">{shown}</span>
            )}
          </li>
        )
      })}
    </ul>
  )
}
