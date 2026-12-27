package com.wikiaov.community.community.internal.history.domain;

import java.util.Arrays;
import java.util.Optional;

/** What an account's history holds; {@code path} is its name in addresses. */
public enum HistoryKind {
    POST("posts"),
    VIDEO("videos");

    private final String path;

    HistoryKind(String path) {
        this.path = path;
    }

    public String path() {
        return path;
    }

    public static Optional<HistoryKind> ofPath(String path) {
        return Arrays.stream(values()).filter(kind -> kind.path.equals(path)).findFirst();
    }
}
