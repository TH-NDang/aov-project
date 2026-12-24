package com.wikiaov.community.tournament.internal.forecasts.application;

import com.wikiaov.community.tournament.internal.forecasts.domain.ForecastCompetition;
import com.wikiaov.community.tournament.internal.forecasts.domain.ForecastGame;
import com.wikiaov.community.tournament.internal.forecasts.persistence.PublishedMatches;
import java.util.ArrayList;
import java.util.Collection;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.function.Function;

/**
 * Every published competition and game, kept in memory. Opening all snapshots takes seconds and a match being played is
 * published every few of them, so each renewal opens only what changed since the last one. Not safe for several threads
 * at once.
 */
final class PublishedArchive {
    /** Snapshots opened together: all of them at once would hold every document in memory. */
    private static final int BATCH = 500;

    private final Shelf<ForecastCompetition> competitions;
    private final Shelf<ForecastGame> games;
    private final PublishedMatches matches;

    PublishedArchive(PublishedMatches matches) {
        this.matches = matches;
        this.competitions = new Shelf<>(matches::competitions, ForecastCompetition::id);
        this.games = new Shelf<>(matches::games, ForecastGame::id);
    }

    void renew() {
        competitions.renew(matches.competitionVersions());
        games.renew(matches.gameVersions());
    }

    Collection<ForecastCompetition> competitions() {
        return competitions.kept.values();
    }

    Collection<ForecastGame> games() {
        return games.kept.values();
    }

    private static final class Shelf<T> {
        private final Function<Collection<UUID>, List<T>> open;
        private final Function<T, UUID> id;
        private final Map<UUID, String> versions = new HashMap<>();
        private final Map<UUID, T> kept = new HashMap<>();

        Shelf(Function<Collection<UUID>, List<T>> open, Function<T, UUID> id) {
            this.open = open;
            this.id = id;
        }

        void renew(Map<UUID, String> published) {
            versions.keySet().retainAll(published.keySet());
            kept.keySet().retainAll(published.keySet());

            var changed = published.keySet().stream()
                    .filter(record -> !published.get(record).equals(versions.get(record))).toList();
            for (int from = 0; from < changed.size(); from += BATCH) {
                var batch = new ArrayList<>(changed.subList(from, Math.min(from + BATCH, changed.size())));
                kept.keySet().removeAll(batch);
                open.apply(batch).forEach(record -> kept.put(id.apply(record), record));
                // Only once they are read: a reading that fails leaves them to the next one.
                batch.forEach(record -> versions.put(record, published.get(record)));
            }
        }
    }
}
