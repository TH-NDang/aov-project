package com.wikiaov.community.community.internal.domain;

import java.util.Arrays;
import java.util.Optional;

/**
 * What an account follows when there is no page to follow (spec 04, follows), and the word its address uses: a
 * competition, a team or a player of the registry, a person by the page that names them, or a hero of the Wiki.
 */
public enum FollowKind {
    COMPETITION("competitions"),
    TEAM("teams"),
    PLAYER("players"),
    PERSON("people"),
    HERO("heroes");

    private final String path;

    FollowKind(String path) {
        this.path = path;
    }

    public String path() {
        return path;
    }

    public static Optional<FollowKind> ofPath(String path) {
        return Arrays.stream(values()).filter(kind -> kind.path.equals(path)).findFirst();
    }
}
