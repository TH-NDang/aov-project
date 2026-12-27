import { Link } from "react-router"
import { OfficialName } from "../../../components/official-name"
import { ProfileMark } from "../../../components/page-mark"
import { StreamIcon } from "../../../components/stream-icon"
import { useStreamLocale } from "../../../components/stream-locale"
import { useFollowPage, useSuggestions } from "../../../lib/community-queries"
import { ProfileFacts } from "../../../components/community-ui"
import { officialOf } from "../../../lib/official"
import { CHANNELS_PATH } from "../../../lib/people-lists"
import { Tip } from "../../../components/stream-tip"

/**
 * Pages to follow next, for a signed-in reader. The pages they follow already are the round pictures over the feed
 * (active-pages.tsx).
 */
export function FollowSuggestions() {
  const { text } = useStreamLocale()
  const pages = useSuggestions(5)
  const follow = useFollowPage()
  return (
    <section className="hub-card cp-follow-suggestions" aria-labelledby="side-suggestions">
      <div className="hub-card-heading">
        <h2 id="side-suggestions" className="hub-card-title">
          {text("Gợi ý theo dõi", "Who to follow")}
        </h2>
        <Link to={CHANNELS_PATH} className="hub-card-more">
          {text("Xem tất cả", "See all")}
        </Link>
      </div>
      {pages.isPending && (
        <div className="hub-skeleton-rows" role="status" aria-label={text("Đang tải gợi ý", "Loading suggestions")} />
      )}
      {pages.isError && (
        <p className="hub-card-text">{text("Chưa tải được gợi ý.", "Suggestions could not be loaded.")}</p>
      )}
      {pages.data && !pages.data.items.length && (
        <p className="hub-card-text">
          {text(
            "Bạn đã theo dõi mọi trang hiện có. Trang mới sẽ được gợi ý tại đây.",
            "You already follow every page available. New pages will be suggested here.",
          )}
        </p>
      )}
      {!!pages.data?.items.length && (
        <ul className="tn-mini-list cp-page-rows">
          {pages.data.items.map((profile) => {
            const name = profile.content?.name || profile.code
            return (
              <li key={profile.id}>
                <Link to={`/pages/${profile.code}`}>
                  <ProfileMark profile={profile} size={40} />
                  <span>
                    <strong>
                      <OfficialName name={name} official={officialOf(profile)} />
                    </strong>
                    <small>
                      <ProfileFacts profile={profile} />
                    </small>
                  </span>
                </Link>
                <Tip label={text(`Theo dõi ${name}`, `Follow ${name}`)}>
                  <button
                    className="cp-follow-chip cp-follow-primary cp-follow-icon"
                    disabled={follow.isPending}
                    onClick={() => follow.mutate({ pageId: profile.id, following: true })}
                    aria-label={text(`Theo dõi ${name}`, `Follow ${name}`)}
                  >
                    <StreamIcon name="plus" size={16} />
                  </button>
                </Tip>
              </li>
            )
          })}
        </ul>
      )}
      {follow.isError && (
        <p className="cp-field-error" role="alert">
          {follow.error.message}
        </p>
      )}
    </section>
  )
}
