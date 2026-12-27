import type { ViewedWriter } from "@aov/community-contracts/post-views"
import { UserAvatar } from "@/features/users/user-avatar"
import { formatNumber } from "@/lib/text"
import { publicSite } from "../api/page-api"
import "./viewed-writers.css"

/** Where Stream shows a writer; a member who hides their page has no place. */
const placeOf = ({ page, memberId }: ViewedWriter) =>
  page ? `${publicSite}/pages/${encodeURIComponent(page.code)}` : memberId ? `${publicSite}/members/${memberId}` : null

/** The pages and members read the most: lines on a wide screen, cards to swipe through on a phone. */
export function ViewedWriters({ writers }: { writers: readonly ViewedWriter[] }) {
  return (
    <ul className="vww">
      {writers.map((writer, index) => {
        const place = placeOf(writer)
        const shown = (
          <>
            <UserAvatar name={writer.name} url={writer.page?.avatarUrl ?? null} className="size-9" />
            <span className="vww-name">
              <span className="type-label truncate">{writer.name}</span>
              <span className="type-meta">{formatNumber(writer.posts)} bài</span>
            </span>
            <span className="vww-views">
              {formatNumber(writer.views)} <span className="type-meta">lượt</span>
            </span>
          </>
        )
        return (
          <li key={writer.page?.id ?? writer.memberId ?? `${writer.name} ${index}`}>
            {place ? (
              <a className="vww-writer" href={place} target="_blank" rel="noreferrer" title="Mở trên Stream">
                {shown}
              </a>
            ) : (
              <span className="vww-writer">{shown}</span>
            )}
          </li>
        )
      })}
    </ul>
  )
}
