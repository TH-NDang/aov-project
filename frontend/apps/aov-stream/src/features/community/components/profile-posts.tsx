import { useState } from "react"
import { useQuery } from "@tanstack/react-query"
import type { CommunityProfile, PageRole } from "@aov/community-contracts"
import { StreamIcon } from "../../../components/stream-icon"
import { useStreamLocale } from "../../../components/stream-locale"
import { communityApi } from "../../../lib/community-api"
import { communityKeys } from "../../../lib/community-keys"
import { pageReferenceKey } from "../../../lib/reference-model"
import { CommunityFeed } from "./community-feed"

/**
 * The page's posts in a tab of their own, with all of them or only videos when it has some; its writers can post
 * from the top of the list.
 */
export function ProfilePosts({
  profile,
  role,
  avatarUrl,
}: {
  profile: CommunityProfile
  role: PageRole | ""
  avatarUrl: string | null | undefined
}) {
  const { text } = useStreamLocale()
  const [onlyVideo, setOnlyVideo] = useState(false)
  const videos = useQuery({
    queryKey: communityKeys.pagePostCount(profile.id, "VIDEO"),
    queryFn: () => communityApi.pagePostCount(profile.id, "VIDEO"),
  })
  return (
    <section className="pf-posts" aria-label={text("Bài viết", "Posts")}>
      {!!videos.data?.totalElements && (
        <div className="hub-pills" role="group" aria-label={text("Loại bài viết", "Post type")}>
          <button type="button" aria-pressed={!onlyVideo} onClick={() => setOnlyVideo(false)}>
            {text("Tất cả", "All")}
          </button>
          <button type="button" aria-pressed={onlyVideo} onClick={() => setOnlyVideo(true)}>
            <StreamIcon name="play" size={14} />
            Video
          </button>
        </div>
      )}
      <CommunityFeed
        key={onlyVideo ? "video" : "all"}
        pageId={profile.id}
        pageName={profile.content!.name}
        role={role}
        kind={onlyVideo ? "VIDEO" : undefined}
        avatarUrl={avatarUrl}
        composer={!onlyVideo}
        about={pageReferenceKey(profile)}
      />
    </section>
  )
}
