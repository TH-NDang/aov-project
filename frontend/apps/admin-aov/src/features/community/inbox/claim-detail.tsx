import { useQuery } from "@tanstack/react-query"
import { Check } from "lucide-react"
import type { PageClaim } from "@aov/community-contracts"
import { OfficialBadge } from "@aov/ui/components/official-badge"
import { QueueFoot } from "@/components/work-queue/queue-foot"
import { useTournamentAccess } from "@/features/esports/data/use-esports-data"
import { pageApi, pageKeys } from "../api/page-api"
import { PlatformIcon } from "../components/platform-icon"
import { AnswerChoice, useAnswer } from "./answer-choice"
import { CLAIM_OUTCOMES, OWNED_OUTCOMES } from "./answers"
import { EntryHead } from "./entry-head"
import { KIND_NAMES, namesChannel } from "./inbox-model"
import { addressesIn, LinkedText } from "../components/linked-text"

/**
 * Somebody asks to speak for a page. What they wrote stands beside the channels the page lists, and a channel that is
 * in both is marked: that is the comparison the answer rests on.
 */
export function ClaimDetail({
  claim,
  onAnswer,
}: {
  claim: PageClaim
  onAnswer: (approve: boolean, text: string) => void
}) {
  const { actorKey } = useTournamentAccess()
  const answer = useAnswer()
  const page = useQuery({
    queryKey: pageKeys.page(actorKey, claim.pageId),
    queryFn: () => pageApi.read(claim.pageId),
    staleTime: 60_000,
  })
  const members = useQuery({
    queryKey: pageKeys.members(claim.pageId),
    queryFn: () => pageApi.members(claim.pageId),
    staleTime: 60_000,
  })
  const owner = members.data?.find(({ role }) => role === "OWNER")
  const links = page.data?.content?.links ?? []
  const named = addressesIn(claim.evidence)

  return (
    <>
      <div className="que-detail-body">
        <EntryHead
          kind={KIND_NAMES.claim}
          title={claim.pageName}
          to={`/pages/${claim.pageId}`}
          from={claim.name}
          at={claim.createdAt}
        />
        <LinkedText text={claim.evidence} />
        {page.data && (
          <section aria-label="Kênh ghi trên trang" className="grid gap-1">
            <h3 className="type-label inb-soft">Kênh ghi trên trang</h3>
            {links.length ? (
              <ul className="inb-channels">
                {links.map((link) => (
                  <li key={link.url}>
                    <a href={link.url} target="_blank" rel="noreferrer" className="type-body">
                      <PlatformIcon url={link.url} className="size-5" />
                      <span className="truncate">{link.label || link.url}</span>
                      {link.official && <OfficialBadge label="Kênh chính chủ" />}
                    </a>
                    {namesChannel(named, link.url) && (
                      <span className="inb-match type-meta">
                        <Check aria-hidden className="size-3.5" /> Có trong yêu cầu
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="type-body inb-soft">Trang chưa ghi kênh nào.</p>
            )}
          </section>
        )}
        {owner && <p className="inb-warning type-body">{owner.name} đang là quản trị chính của trang này.</p>}
        <AnswerChoice answer={answer} outcomes={owner ? OWNED_OUTCOMES : CLAIM_OUTCOMES} reader={claim.name} />
      </div>
      <QueueFoot
        main={{
          label: answer.outcome?.label ?? "Chọn lý do",
          disabled: !answer.outcome || !answer.text,
          onClick: () => onAnswer(answer.outcome?.key === "yes", answer.text),
        }}
      />
    </>
  )
}
