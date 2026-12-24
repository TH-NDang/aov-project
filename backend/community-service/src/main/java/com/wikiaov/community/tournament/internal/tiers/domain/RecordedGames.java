package com.wikiaov.community.tournament.internal.tiers.domain;

import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/**
 * What the published games add to the matches they belong to: how many games of a match have a video of their own, by
 * match, and how many games of a tournament had how many bans a side, by tournament.
 */
public record RecordedGames(
        Map<UUID, Integer> videos,
        Map<UUID, Map<Integer, Integer>> bans
) {
    public RecordedGames {
        videos = Map.copyOf(videos);
        bans = Map.copyOf(bans);
    }

    int videosOf(@Nullable UUID seriesId) {
        return seriesId == null ? 0 : videos.getOrDefault(seriesId, 0);
    }

    /** The bans a side most games of these tournaments had; absent when no game records any. */
    @Nullable
    Integer usualBans(List<UUID> tournaments) {
        var counted = new HashMap<Integer, Integer>();
        tournaments.forEach(id -> bans.getOrDefault(id, Map.of())
                .forEach((count, games) -> counted.merge(count, games, Integer::sum)));

        return counted.entrySet().stream()
                .max(Map.Entry.<Integer, Integer>comparingByValue().thenComparing(Map.Entry.comparingByKey(
                        Comparator.naturalOrder())))
                .map(Map.Entry::getKey).orElse(null);
    }
}
