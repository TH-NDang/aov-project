package com.wikiaov.community.community.internal.livechat.application;

import com.wikiaov.community.community.internal.livechat.domain.ChatMessage;
import java.time.Instant;
import org.jspecify.annotations.Nullable;

/**
 * A message of the site's chat as a moderator sees it.
 *
 * @param hiddenAt
 *            when it was hidden, null while it is on show
 * @param authorMutedUntil
 *            until when its writer may not write, null when they may
 */
public record ModeratedMessage(
        ChatMessage message,
        @Nullable Instant hiddenAt,
        @Nullable Instant authorMutedUntil
) {
}
