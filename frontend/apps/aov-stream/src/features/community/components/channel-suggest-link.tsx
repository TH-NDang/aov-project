import { useState } from "react"
import { Link } from "react-router"
import { useQuery } from "@tanstack/react-query"
import type { ChannelCheck } from "@aov/community-contracts"
import { playerName } from "@aov/ui/lib/player-name"
import { StreamIcon } from "../../../components/stream-icon"
import { StreamImage } from "../../../components/stream-image"
import { useStreamLocale } from "../../../components/stream-locale"
import { typedChannel } from "../../../lib/channel-links"
import { communityApi } from "../../../lib/community-api"
import { communityKeys } from "../../../lib/community-keys"
import { profilePath } from "../../../lib/seo/page-meta"
import { useSettled } from "../../../lib/use-search-suggestions"
import { compactCount } from "../model/channel-model"
import { needlessChannel } from "../model/channel-check"
import "./channel-suggest-link.css"

/**
 * The link being typed: the channel it names once it names one, which is looked up when the typing rests, so the sender
 * sees whose channel it is and whether the site has it. What is wrong with the link shows after the field is left.
 * `pageId` is the page the channel is for; without one it is a nomination.
 */
export function useChannelField(pageId: string | null = null) {
  const [typed, setTyped] = useState("")
  const [left, setLeft] = useState(false)
  const channel = typedChannel(typed)
  const url = channel && "url" in channel ? channel.url : ""
  const wanted = useSettled(url, 500)
  const settled = !!url && wanted === url
  const check = useQuery({
    queryKey: communityKeys.channelCheck(wanted),
    queryFn: () => communityApi.checkChannel(wanted),
    enabled: settled,
    staleTime: 5 * 60_000,
    // The service looks again when the channel is sent, so a check that fails holds nobody up.
    retry: false,
  })
  const answer = settled ? check.data : undefined
  return {
    typed,
    setTyped,
    leave: () => setLeft(true),
    pageId,
    url,
    answer,
    waiting: !!url && (!settled || check.isLoading),
    ready: !!url && !needlessChannel(answer, pageId),
    problem: left && channel && "problem" in channel ? channel.problem : null,
  }
}

type ChannelFieldState = ReturnType<typeof useChannelField>

export function ChannelField({ channel, disabled }: { channel: ChannelFieldState; disabled: boolean }) {
  const { text } = useStreamLocale()
  const needless = needlessChannel(channel.answer, channel.pageId)
  return (
    <div className="csl">
      <label>
        {text("Link kênh YouTube", "YouTube channel link")}
        <input
          required
          inputMode="url"
          autoCapitalize="none"
          autoComplete="off"
          spellCheck={false}
          value={channel.typed}
          disabled={disabled}
          aria-invalid={!!channel.problem || needless || undefined}
          onChange={(event) => channel.setTyped(event.target.value)}
          onBlur={channel.leave}
          placeholder="youtube.com/@tenkenh"
        />
      </label>
      <div role="status">
        {channel.problem ? (
          <p className="csl-problem">
            {channel.problem === "video"
              ? text(
                  "Đây là link của một video. Hãy mở kênh rồi chép link kênh.",
                  "This is the link of a video. Open the channel and copy its link.",
                )
              : text("Link này không dẫn tới một kênh YouTube.", "This link does not lead to a YouTube channel.")}
          </p>
        ) : channel.waiting ? (
          <p className="csl-note">{text("Đang kiểm tra kênh…", "Checking the channel…")}</p>
        ) : (
          channel.answer && <Answer answer={channel.answer} pageId={channel.pageId} />
        )}
      </div>
    </div>
  )
}

/** Whose channel it is, or why there is no need to send it. */
function Answer({ answer, pageId }: { answer: ChannelCheck; pageId: string | null }) {
  const { text, languageTag } = useStreamLocale()
  if (answer.exists === false)
    return (
      <p className="csl-problem">
        {text(
          "YouTube không có kênh này. Hãy mở kênh rồi chép lại link.",
          "YouTube has no such channel. Open the channel and copy its link again.",
        )}
      </p>
    )
  if (answer.listedOn.some((page) => page.pageId === pageId))
    return <p className="csl-problem">{text("Trang này đã có kênh này rồi.", "This page has the channel already.")}</p>
  const [listed] = answer.listedOn
  if (listed)
    return (
      <p className={pageId ? "csl-note" : "csl-problem"}>
        {text("Kênh này đã có ở trang", "This channel is already on the page of")}{" "}
        <Link to={profilePath(listed.code)}>{listed.kind === "PLAYER" ? playerName(listed.name) : listed.name}</Link>.
        {pageId && text(" Nếu trang đó ghi nhầm, bạn cứ gửi.", " If that page is wrong, send it anyway.")}
      </p>
    )
  const { channel } = answer
  if (!channel) return null
  const count = channel.subscriberCount === null ? null : compactCount(channel.subscriberCount, languageTag)
  return (
    <div className="csl-channel">
      <StreamImage src={channel.avatarUrl} name={channel.title} />
      <p>
        <strong>{channel.title}</strong>
        <span>
          {[channel.handle, count && text(`${count} người đăng ký`, `${count} subscribers`)]
            .filter(Boolean)
            .join(" · ")}
        </span>
      </p>
      <StreamIcon name="check" size={18} />
    </div>
  )
}
