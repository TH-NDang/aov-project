package com.wikiaov.community.tournament;

import java.util.Collection;
import java.util.Map;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/**
 * What an account may follow in the registry when there is no page to follow (spec 04, follows): a published
 * competition, a team or a player, with the name and picture a list of follows shows.
 */
public interface CompetitionFollowTargets {
    enum Kind {
        COMPETITION,
        TEAM,
        PLAYER
    }

    record Target(
            UUID id,
            String name,
            @Nullable String imageUrl
    ) {
    }

    /** The targets among {@code ids} that are on show: a competition published, a team or player not in the trash. */
    Map<UUID, Target> read(Kind kind, Collection<UUID> ids);
}
