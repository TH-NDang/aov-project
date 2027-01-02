package com.wikiaov.community.community.internal.collections.domain;

import java.util.Arrays;
import java.util.List;
import java.util.Optional;
import org.jspecify.annotations.Nullable;

/** What an item of a collection is to its reader; {@code path} is its name in addresses. */
public enum ItemKind {
    POST("posts"),
    VIDEO("videos"),
    IMAGE("images");

    private final String path;

    ItemKind(String path) {
        this.path = path;
    }

    public String path() {
        return path;
    }

    public static Optional<ItemKind> ofPath(String path) {
        return Arrays.stream(values()).filter(kind -> kind.path.equals(path)).findFirst();
    }

    /**
     * What a post is to somebody looking through a collection: a post with a video is a video and one with pictures is a
     * picture, while news is read for its words whatever goes with them.
     */
    public static ItemKind ofPost(String postKind, @Nullable String videoUrl, @Nullable List<String> imageUrls) {
        if ("NEWS".equals(postKind)) {
            return POST;
        }
        if (videoUrl != null) {
            return VIDEO;
        }
        return imageUrls == null || imageUrls.isEmpty() ? POST : IMAGE;
    }
}
