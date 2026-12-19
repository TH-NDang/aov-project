import { useQuery } from "@tanstack/react-query"
import type { CommunityProfile, PageRole } from "@aov/community-contracts"
import { StreamIcon } from "../../../components/stream-icon"
import { useStreamLocale } from "../../../components/stream-locale"
import { communityApi } from "../../../lib/community-api"
import { communityKeys } from "../../../lib/community-keys"
import { pageReferenceKey } from "../../../lib/reference-model"
import { CommunityFeed } from "./community-feed"
import "./profile-own-posts.css"

/** The page's own posts, and apart from them its own videos, that the overview shows before the posts tab. */
const OWN_POSTS = 2

/**
 * What the page's own people published on the site, on the overview: the newest posts, and apart from them the
 * newest videos uploaded here, each with its way to all of them in the posts tab.
 */
export function ProfileOwnPosts({
  profile,
  posts,
  role,
  avatarUrl,
  more,
}: {
  profile: CommunityProfile
  posts: number
  role: PageRole | ""
  /** The page's picture where it has none of its own. */
  avatarUrl?: string | null
  more: () => void
}) {
  const { text, languageTag } = useStreamLocale()
  const videos = useQuery({
    queryKey: communityKeys.pagePostCount(profile.id, "VIDEO"),
    queryFn: () => communityApi.pagePostCount(profile.id, "VIDEO"),
  })
  const videoCount = videos.data?.totalElements ?? 0
  const written = posts - videoCount
  const name = profile.content!.name
  return (
    <>
      {written > 0 && (
        <section className="pf-own" aria-labelledby="profile-own-posts">
          <div className="tn-heading" data-flush="">
            <h2 id="profile-own-posts">
              {text("Bài viết", "Posts")} <small>{written.toLocaleString(languageTag)}</small>
            </h2>
            {written > OWN_POSTS && (
              <button type="button" onClick={more}>
                {text("Tất cả bài viết", "All posts")}
                <StreamIcon name="arrow" size={15} />
              </button>
            )}
          </div>
          <CommunityFeed
            pageId={profile.id}
            pageName={name}
            role={role}
            skip="VIDEO"
            limit={OWN_POSTS}
            avatarUrl={avatarUrl}
            composer={false}
            about={pageReferenceKey(profile)}
          />
        </section>
      )}
      {videoCount > 0 && (
        <section className="pf-own" aria-labelledby="profile-own-videos">
          <div className="tn-heading" data-flush="">
            <h2 id="profile-own-videos">
              {text("Video đăng trên trang", "Videos posted here")}{" "}
              <small>{videoCount.toLocaleString(languageTag)}</small>
            </h2>
            {videoCount > OWN_POSTS && (
              <button type="button" onClick={more}>
                {text("Tất cả video", "All videos")}
                <StreamIcon name="arrow" size={15} />
              </button>
            )}
          </div>
          <CommunityFeed
            pageId={profile.id}
            pageName={name}
            role={role}
            kind="VIDEO"
            limit={OWN_POSTS}
            avatarUrl={avatarUrl}
            composer={false}
            about={pageReferenceKey(profile)}
          />
        </section>
      )}
    </>
  )
}
