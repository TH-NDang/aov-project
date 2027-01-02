package com.wikiaov.community.community.internal.collections.application;

import com.wikiaov.community.community.internal.collections.domain.ItemKind;
import com.wikiaov.community.community.internal.domain.PageRules;
import jakarta.validation.constraints.Size;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/**
 * Something to put in a collection: a post by {@code postId}, or the link of a video or a picture by {@code kind} and
 * {@code url}, with a line of its own.
 */
public record ItemCommand(
        @Nullable UUID postId,
        @Nullable ItemKind kind,
        @Nullable @Size(max = PageRules.MAX_URL) String url,
        @Nullable @Size(max = MAX_CAPTION) String caption
) {
    public static final int MAX_CAPTION = 200;
}
