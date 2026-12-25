package com.wikiaov.community.tournament.internal.directory.application;

import java.util.List;
import java.util.UUID;

/**
 * What the team directory is narrowed and ordered by; an empty text or list leaves its filter out. {@code missing} names
 * what the teams must lack, only LOGO so far.
 */
public record TeamFilter(
        String q,
        String country,
        String missing,
        List<UUID> ids,
        String sort
) {
}
