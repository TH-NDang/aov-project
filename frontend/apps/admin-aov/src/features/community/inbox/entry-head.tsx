import type { ReactNode } from "react"
import { Link } from "react-router"
import { Clock3, UserRound } from "lucide-react"
import { LocalTime } from "@aov/ui/components/local-time"
import { MetaFacts } from "@aov/ui/components/meta-facts"

const WHEN: Intl.DateTimeFormatOptions = { dateStyle: "short", timeStyle: "short" }
const ICON = "size-3.5"

/** What an entry is about, who sent it and when. */
export function EntryHead({
  kind,
  title,
  to,
  from,
  at,
}: {
  kind: string
  title: ReactNode
  /** The page in Admin it is about. */
  to?: string
  /** Who sent it, where the service says so. */
  from?: string
  at: string
}) {
  return (
    <header className="grid gap-1">
      <p className="type-meta">{kind}</p>
      <h2 className="type-page-title text-balance">
        {to ? (
          <Link to={to} className="hover:underline">
            {title}
          </Link>
        ) : (
          title
        )}
      </h2>
      <MetaFacts
        className="type-body"
        facts={[
          from && { label: "Người gửi", value: from, icon: <UserRound className={ICON} /> },
          { label: "Gửi lúc", value: <LocalTime value={at} format={WHEN} />, icon: <Clock3 className={ICON} /> },
        ]}
      />
    </header>
  )
}
