import { useId } from "react"
import { Link } from "react-router"
import { useQuery } from "@tanstack/react-query"
import type { PageClaim } from "@aov/community-contracts"
import { playerName } from "@aov/ui/lib/player-name"
import { TimeAgo } from "../../../components/community-ui"
import { StreamIcon, type StreamIconName } from "../../../components/stream-icon"
import { useStreamLocale } from "../../../components/stream-locale"
import { communityApi } from "../../../lib/community-api"
import { communityKeys } from "../../../lib/community-keys"
import { useCommunitySession } from "../../../lib/stream-auth"

const LABELS: Record<PageClaim["status"], readonly [string, string]> = {
  PENDING: ["Đang chờ xét duyệt", "Pending review"],
  APPROVED: ["Đã chấp thuận", "Approved"],
  REJECTED: ["Chưa được chấp thuận", "Not approved"],
}
const MARKS: Record<PageClaim["status"], StreamIconName> = {
  PENDING: "clock",
  APPROVED: "check",
  REJECTED: "close",
}

interface SentRequest {
  id: string
  name: string
  /** The id or code of the page it is about; null when there is none. */
  page: string | null
  /** What was sent, where the name does not say it all. */
  sent?: string
  createdAt: string
  status: PageClaim["status"]
  resolution?: string | null
}

/** What the reader asked the editors, newest first, each with where it stands and the words of the answer. */
export function RequestList({ requests }: { requests: SentRequest[] }) {
  const { text } = useStreamLocale()
  return (
    <ol className="ac-claims">
      {requests.map(({ id, name, page, sent, createdAt, status, resolution }) => (
        <li key={id} className="ac-claim" data-status={status}>
          <span className="ac-claim-mark" aria-hidden="true">
            <StreamIcon name={MARKS[status]} size={15} />
          </span>
          <span className="ac-claim-words">
            {page ? <Link to={`/pages/${page}`}>{name}</Link> : <strong>{name}</strong>}
            <small>
              {sent && <>{sent} · </>}
              <TimeAgo value={createdAt} />
            </small>
            {resolution && <q>{resolution}</q>}
          </span>
          <span className="cp-badge" data-status={status}>
            {text(...LABELS[status])}
          </span>
        </li>
      ))}
    </ol>
  )
}

/** The YouTube channels the reader suggested; nothing before the first. */
export function SentChannels() {
  const { text } = useStreamLocale()
  const session = useCommunitySession()
  const title = useId()
  const sent = useQuery({
    queryKey: communityKeys.channelSuggestions(session.revision),
    queryFn: () => communityApi.channelSuggestions(),
  })
  if (!sent.data?.length) return null
  return (
    <section className="cp-section" aria-labelledby={title}>
      <div className="tn-heading" data-flush="">
        <h2 id={title}>{text("Kênh bạn đã góp ý", "Channels you suggested")}</h2>
      </div>
      <RequestList
        requests={sent.data.map((one) => ({
          ...one,
          name: one.pageKind === "PLAYER" ? playerName(one.name) : one.name,
          page: one.pageCode,
          sent: one.url.replace("https://www.youtube.com/", ""),
        }))}
      />
    </section>
  )
}
