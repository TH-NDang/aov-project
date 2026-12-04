package com.wikiaov.community.community.internal.livechat.domain;

import java.time.Instant;
import java.util.Set;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/**
 * A message as a viewer reads it, from either source.
 *
 * @param id
 *            the site's own messages keep their UUID; a platform's carry its id after the source, such as
 *            {@code yt:LCC...}
 * @param authorName
 *            the name the writer had when writing
 * @param authorAvatarUrl
 *            the platform's picture of the writer; the site's own writers have none here
 * @param authorId
 *            the member page of a site writer who shows one
 * @param authorProfileKey
 *            the key of that writer's profile card (ADR-042)
 * @param badges
 *            what the platform says of the writer in that chat
 * @param paid
 *            what a paid message cost, as the platform writes it (Super Chat), else null
 */
public record ChatMessage(
        String id,
        ChatSource source,
        String authorName,
        @Nullable String authorAvatarUrl,
        @Nullable UUID authorId,
        @Nullable UUID authorProfileKey,
        Set<Badge> badges,
        String text,
        Instant at,
        @Nullable String paid
) {
    public static final String YOUTUBE_PREFIX = "yt:";

    public enum Badge {
        OWNER,
        MODERATOR,
        MEMBER,
        VERIFIED
    }

    public ChatMessage {
        badges = Set.copyOf(badges);
    }
}
