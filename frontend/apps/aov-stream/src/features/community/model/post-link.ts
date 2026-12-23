import type { CommunityPost } from "@aov/community-contracts"
import type { SharedLink } from "@aov/ui/components/share-link"
import { plainReferences } from "../../../lib/reference-model"
import { pageSummary, STREAM_SITE_NAME } from "../../../lib/stream-head"

/**
 * A post as its share panel shows it, wherever the post is drawn: the address of its own page (`url`), the title that
 * page gives itself, its first words and its first picture.
 */
export function postLink(post: CommunityPost, url: string): SharedLink {
  return {
    url,
    title: `${post.title || post.authorName} — ${STREAM_SITE_NAME}`,
    description: pageSummary(plainReferences(post.body)),
    image: post.imageUrls?.[0],
    site: STREAM_SITE_NAME,
  }
}
