import { useState, type FormEvent, type ReactNode } from "react"
import { Link } from "react-router"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { isCommunityProfile, type CommunityProfile, type SuggestedPerson } from "@aov/community-contracts"
import { DialogClose } from "@aov/ui/components/public-overlay"
import { playerName } from "@aov/ui/lib/player-name"
import { regionKey, regionName } from "../../../components/community-ui"
import { StreamIcon } from "../../../components/stream-icon"
import { StreamImage } from "../../../components/stream-image"
import { useStreamLocale } from "../../../components/stream-locale"
import { ApiError } from "../../../lib/api-client"
import { typedChannel } from "../../../lib/channel-links"
import { communityApi } from "../../../lib/community-api"
import { communityKeys } from "../../../lib/community-keys"
import { playerPageName } from "../../../lib/player-names"
import { profilePath } from "../../../lib/seo/page-meta"
import { useHomeRegion } from "../../../lib/use-home-region"
import { REMOTE_FROM, useSettled } from "../../../lib/use-search-suggestions"
import { RegionFlag } from "./channel-card"
import "./channel-suggest-forms.css"

/** Why sending a channel needs an account. */
export const SUGGEST_REASON = [
  "Đăng nhập để gửi kênh và nhận tin khi có kết quả.",
  "Sign in to send a channel and hear back about it.",
] as const

/** The most the service keeps of a note and of a name. */
const MAX_NOTE = 2000
const MAX_NAME = 200
/** Pages of the site shown under a typed name. */
const KNOWN = 3
/** Where the game is played and its channels come from; any other region is left to the note. */
const REGIONS = ["VN", "TH", "TW", "HK", "ID", "MY", "SG", "PH", "JP", "KR"]

/** Another channel for a page of the site. */
export function PageChannelForm({ profile }: { profile: CommunityProfile }) {
  const { text } = useStreamLocale()
  const channel = useChannelField()
  const [note, setNote] = useState("")
  const send = useSending(() =>
    communityApi.suggestChannel(profile.id, { url: channel.url!, note: note.trim() || null }),
  )
  if (send.isSuccess) return <Sent />
  return (
    <SuggestForm send={send} ready={channel.ready}>
      <ChannelField channel={channel} disabled={send.isPending} />
      <NoteField
        value={note}
        onChange={setNote}
        disabled={send.isPending}
        placeholder={text(
          "Vì sao bạn biết đây là kênh của họ, kênh cũ còn dùng không…",
          "How you know it is theirs, whether the old one is still used…",
        )}
      />
    </SuggestForm>
  )
}

/** Somebody without a page: who they are, where they are from and their channel. */
export function NominationForm({
  firstName = "",
  onFound,
}: {
  firstName?: string
  /** The reader says that the person is the one of this page. */
  onFound: (profile: CommunityProfile) => void
}) {
  const { text, languageTag } = useStreamLocale()
  const home = useHomeRegion()
  const channel = useChannelField()
  const [name, setName] = useState(firstName)
  const [person, setPerson] = useState<SuggestedPerson>("CREATOR")
  const [country, setCountry] = useState<string | null>(null)
  const [note, setNote] = useState("")
  const region = country ?? (home && REGIONS.includes(home) ? home : "")
  const send = useSending(() =>
    communityApi.nominateChannel({
      name: name.trim(),
      person,
      country: region || null,
      url: channel.url!,
      note: note.trim() || null,
    }),
  )
  if (send.isSuccess) return <Sent />
  const people: [SuggestedPerson, string][] = [
    ["CREATOR", text("Nhà sáng tạo", "Creator")],
    ["PLAYER", text("Tuyển thủ", "Player")],
  ]
  return (
    <SuggestForm send={send} ready={channel.ready && !!name.trim()}>
      <div className="csf-field">
        <label>
          {text("Tên", "Name")}
          <input
            required
            maxLength={MAX_NAME}
            value={name}
            disabled={send.isPending}
            autoComplete="off"
            onChange={(event) => setName(event.target.value)}
            placeholder={text("Tên mọi người hay gọi", "The name people know them by")}
          />
        </label>
        <KnownPages name={name} onFound={onFound} />
      </div>
      <div className="csf-who">
        <div className="csf-field" role="group" aria-label={text("Người này là", "This person is a")}>
          <span>{text("Người này là", "This person is a")}</span>
          <div className="hub-pills" data-field="">
            {people.map(([value, label]) => (
              <button key={value} type="button" aria-pressed={person === value} onClick={() => setPerson(value)}>
                {label}
              </button>
            ))}
          </div>
        </div>
        <label>
          {text("Khu vực", "Region")}
          <select value={region} disabled={send.isPending} onChange={(event) => setCountry(event.target.value)}>
            {REGIONS.map((code) => (
              <option key={code} value={code}>
                {regionName(code, languageTag)}
              </option>
            ))}
            <option value="">{text("Nơi khác", "Elsewhere")}</option>
          </select>
        </label>
      </div>
      <ChannelField channel={channel} disabled={send.isPending} />
      <NoteField
        value={note}
        onChange={setNote}
        disabled={send.isPending}
        placeholder={text("Họ hay làm nội dung gì…", "What they usually make…")}
      />
    </SuggestForm>
  )
}

/** Pages whose name holds the typed one, so that nobody is nominated who is on the site already. */
function KnownPages({ name, onFound }: { name: string; onFound: (profile: CommunityProfile) => void }) {
  const { text } = useStreamLocale()
  const wanted = useSettled(name.trim(), 300)
  const pages = useQuery({
    queryKey: communityKeys.pageSearch("suggest", wanted),
    queryFn: () => communityApi.pages({ q: wanted, size: String(KNOWN) }),
    enabled: wanted.length >= REMOTE_FROM,
    staleTime: 60_000,
  })
  const known =
    wanted.length >= REMOTE_FROM ? (pages.data?.items ?? []).filter(({ kind }) => isCommunityProfile(kind)) : []
  if (!known.length) return null
  return (
    <div className="csf-known">
      <p>{text("Đã có trên web, bấm để góp ý kênh:", "On the site already, press to suggest a channel:")}</p>
      <ul>
        {known.map(playerPageName).map((profile) => {
          const region = regionKey(profile.content?.country)
          const title = profile.content?.name || profile.code
          return (
            <li key={profile.id}>
              <button type="button" onClick={() => onFound(profile)}>
                <StreamImage src={profile.content?.avatarUrl} name={title} />
                <span>{title}</span>
                {region && <RegionFlag code={region} />}
              </button>
            </li>
          )
        })}
      </ul>
    </div>
  )
}

/** The link being typed: the channel it names once it names one. What is wrong shows after the field is left. */
function useChannelField() {
  const [typed, setTyped] = useState("")
  const [left, setLeft] = useState(false)
  const channel = typedChannel(typed)
  return {
    typed,
    setTyped,
    leave: () => setLeft(true),
    ready: !!channel && "url" in channel,
    url: channel && "url" in channel ? channel.url : null,
    problem: left && channel && "problem" in channel ? channel.problem : null,
  }
}

function ChannelField({ channel, disabled }: { channel: ReturnType<typeof useChannelField>; disabled: boolean }) {
  const { text } = useStreamLocale()
  return (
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
        aria-invalid={!!channel.problem || undefined}
        onChange={(event) => channel.setTyped(event.target.value)}
        onBlur={channel.leave}
        placeholder="youtube.com/@tenkenh"
      />
      {channel.problem && (
        <span className="csf-problem" role="alert">
          {channel.problem === "video"
            ? text(
                "Đây là link của một video. Hãy mở kênh rồi chép link kênh.",
                "This is the link of a video. Open the channel and copy its link.",
              )
            : text("Link này không dẫn tới một kênh YouTube.", "This link does not lead to a YouTube channel.")}
        </span>
      )}
    </label>
  )
}

function NoteField({
  value,
  onChange,
  disabled,
  placeholder,
}: {
  value: string
  onChange: (value: string) => void
  disabled: boolean
  placeholder: string
}) {
  const { text } = useStreamLocale()
  return (
    <label>
      {text("Ghi chú (không bắt buộc)", "Note (optional)")}
      <textarea
        rows={3}
        maxLength={MAX_NOTE}
        value={value}
        disabled={disabled}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
      />
    </label>
  )
}

/** Sends a suggestion, and lets the account's list of them be read again. */
function useSending(write: () => Promise<unknown>) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: write,
    meta: { silent: true },
    onSuccess: () => client.invalidateQueries({ queryKey: communityKeys.channelSuggestionAll }),
  })
}

function SuggestForm({
  send,
  ready,
  children,
}: {
  send: ReturnType<typeof useSending>
  ready: boolean
  children: ReactNode
}) {
  const { text } = useStreamLocale()
  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (ready && !send.isPending) send.mutate()
  }
  return (
    <form className="cp-profile-dialog-body csf-form" onSubmit={submit}>
      {children}
      {send.isError && <SendProblem error={send.error} />}
      <div className="cp-profile-dialog-actions">
        <DialogClose asChild>
          <button type="button" className="cp-button">
            {text("Hủy", "Cancel")}
          </button>
        </DialogClose>
        <button type="submit" className="cp-button cp-primary" disabled={!ready || send.isPending}>
          {send.isPending ? text("Đang gửi…", "Sending…") : text("Gửi", "Send")}
        </button>
      </div>
    </form>
  )
}

/** Why it was not taken. A channel the site has leads to its page. */
function SendProblem({ error }: { error: Error }) {
  const { text } = useStreamLocale()
  const details = error instanceof ApiError && error.code === "CHANNEL_SUGGESTION_LISTED" ? error.details : null
  const { pageCode, pageKind, pageName } = details ?? {}
  return (
    <p className="cp-error" role="alert">
      {typeof pageCode === "string" && typeof pageName === "string" ? (
        <>
          {text("Kênh này đã có ở trang", "This channel is already on the page of")}{" "}
          <Link to={profilePath(pageCode)} className="csf-page">
            {pageKind === "PLAYER" ? playerName(pageName) : pageName}
          </Link>
          .
        </>
      ) : (
        error.message
      )}
    </p>
  )
}

function Sent() {
  const { text } = useStreamLocale()
  return (
    <div className="cp-profile-request-success" role="status">
      <StreamIcon name="check" size={24} />
      <strong>{text("Đã gửi, cảm ơn bạn", "Sent, thank you")}</strong>
      <p>{text("Có kết quả, bạn sẽ nhận được thông báo.", "You will get a notification once it is answered.")}</p>
      <DialogClose asChild>
        <button type="button" className="cp-button">
          {text("Đóng", "Close")}
        </button>
      </DialogClose>
    </div>
  )
}
