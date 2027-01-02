import { useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { UserRound } from "lucide-react"
import type { ProfileLink } from "@aov/community-contracts"
import { Checkbox } from "@aov/ui/components/checkbox"
import { QueueFoot } from "@/components/work-queue/queue-foot"
import { useTournamentAccess } from "@/features/esports/data/use-esports-data"
import { pageApi, pageKeys, type ChannelAnswer } from "../api/page-api"
import { PlatformIcon } from "../components/platform-icon"
import { ProfileCountryPicker } from "../components/profile-country-picker"
import { Field } from "../components/profile-form-primitives"
import { profileSlug } from "../model/profile-slug"
import { AnswerChoice, useAnswer } from "./answer-choice"
import { CHANNEL_OUTCOMES, NOMINATION_OUTCOMES } from "./answers"
import { EntryHead } from "./entry-head"
import { channelHandle, suggestedName, type ChannelEntry } from "./inbox-model"
import { SuggestedChannelCard } from "./suggested-channel-card"

const isYouTube = ({ url }: ProfileLink) => /^https?:\/\/((www|m)\.)?youtube\.com\//i.test(url)
const CODE = /^[a-z0-9][a-z0-9-]{1,99}$/

/**
 * A YouTube channel readers suggest: what is on it, beside what the page has now. Yes puts it on the page at once; for
 * somebody without a page it makes that page, with the name, address and region given here.
 */
export function ChannelDetail({ entry, onAnswer }: { entry: ChannelEntry; onAnswer: (answer: ChannelAnswer) => void }) {
  const { actorKey } = useTournamentAccess()
  const answer = useAnswer()
  const [first] = entry.suggestions
  const { id, pageId, person, country: region, url, name } = first!
  const page = useQuery({
    queryKey: pageKeys.page(actorKey, pageId),
    queryFn: () => pageApi.read(pageId!),
    enabled: !!pageId,
    staleTime: 60_000,
  })
  const current = (page.data?.content?.links ?? []).filter(isYouTube)
  const [replace, setReplace] = useState(false)
  const [title, setTitle] = useState(name)
  const [typedCode, setTypedCode] = useState<string | null>(null)
  const [country, setCountry] = useState(region ?? "")
  const code = typedCode ?? profileSlug(title) ?? ""
  const approve = answer.outcome?.key === "yes"
  const ready = !!answer.outcome && !!answer.text && (!approve || !!pageId || (!!title.trim() && CODE.test(code)))
  const notes = entry.suggestions.filter(({ note }) => note)
  const senders = entry.suggestions.map(({ sender }) => sender).join(", ")

  return (
    <>
      <div className="que-detail-body">
        <EntryHead
          kind={pageId ? "Góp ý kênh YouTube" : `Đề cử ${person === "PLAYER" ? "tuyển thủ" : "nhà sáng tạo"}`}
          title={suggestedName(first!)}
          to={pageId ? `/pages/${pageId}` : undefined}
          from={senders}
          at={entry.at}
        />
        <SuggestedChannelCard id={id} url={url} pageId={pageId} />
        {notes.length > 0 && (
          <section className="grid gap-1" aria-label="Ghi chú của người gửi">
            <h3 className="type-label inb-soft">Ghi chú của người gửi</h3>
            <ul className="inb-reports">
              {notes.map(({ id: key, note }) => (
                <li key={key}>
                  <UserRound aria-hidden className="size-4" />
                  <span className="type-body">{note}</span>
                </li>
              ))}
            </ul>
          </section>
        )}
        {pageId && page.data && (
          <section className="grid gap-1" aria-label="Kênh trang đang có">
            <h3 className="type-label inb-soft">Kênh trang đang có</h3>
            {current.length ? (
              <ul className="inb-channels">
                {current.map((link) => (
                  <li key={link.url}>
                    <a href={link.url} target="_blank" rel="noreferrer" className="type-body">
                      <PlatformIcon url={link.url} className="size-5" />
                      <span className="truncate">{channelHandle(link.url)}</span>
                    </a>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="type-body inb-soft">Trang chưa có kênh YouTube.</p>
            )}
            {current.length > 0 && answer.outcome?.key !== "no" && (
              <label className="inb-replace type-body">
                <Checkbox checked={replace} onCheckedChange={(checked) => setReplace(checked === true)} />
                Bỏ {current.length > 1 ? "các kênh này" : "kênh này"} khi gắn kênh mới
              </label>
            )}
          </section>
        )}
        {!pageId && (
          <section className="inb-new-page" aria-label="Trang sẽ tạo">
            <h3 className="type-label inb-soft">Trang sẽ tạo</h3>
            <Field
              label="Tên hiển thị"
              required
              maxLength={200}
              value={title}
              onChange={(event) => setTitle(event.target.value)}
            />
            <Field
              label="Đường dẫn"
              required
              maxLength={100}
              placeholder="chữ thường không dấu, số, gạch nối"
              aria-invalid={(!!code && !CODE.test(code)) || undefined}
              value={code}
              onChange={(event) => setTypedCode(event.target.value)}
            />
            <ProfileCountryPicker value={country} onChange={setCountry} />
          </section>
        )}
        <AnswerChoice answer={answer} outcomes={pageId ? CHANNEL_OUTCOMES : NOMINATION_OUTCOMES} reader={senders} />
      </div>
      <QueueFoot
        main={{
          label: answer.outcome?.label ?? "Chọn lý do",
          disabled: !ready,
          onClick: () =>
            onAnswer({
              approve,
              resolution: answer.text,
              ...(approve && pageId ? { replace } : {}),
              ...(approve && !pageId ? { page: { name: title.trim(), code, country: country || null } } : {}),
            }),
        }}
      />
    </>
  )
}
