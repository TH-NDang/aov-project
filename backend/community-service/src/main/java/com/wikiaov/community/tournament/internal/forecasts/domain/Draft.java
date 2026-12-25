package com.wikiaov.community.tournament.internal.forecasts.domain;

import java.util.List;
import java.util.UUID;

/** The heroes both sides picked in a game, and those banned from it. */
record Draft(
        List<UUID> heroesA,
        List<UUID> heroesB,
        List<UUID> bans
) {
    /** The draft of a game nobody recorded, or not all of it. */
    static final Draft UNKNOWN = new Draft(List.of(), List.of(), List.of());
}
