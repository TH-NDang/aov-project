package com.wikiaov.community.tournament.internal.directory.application;

import java.util.List;
import java.util.UUID;

/** What the player directory is narrowed and ordered by; an empty text or list leaves its filter out. */
public record PlayerFilter(
        String q,
        String country,
        String lane,
        String status,
        List<UUID> ids,
        String sort
) {
}
