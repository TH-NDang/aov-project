package com.wikiaov.community.tournament.internal.suggestions.application;

import com.wikiaov.community.tournament.internal.suggestions.domain.SeatLoadout;
import com.wikiaov.community.tournament.internal.suggestions.persistence.RecordedSeats;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;
import java.util.stream.Collectors;
import org.jspecify.annotations.Nullable;
import org.springframework.stereotype.Component;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

/**
 * The loadouts of the recorded games, kept between requests. Each read compares when every game was last written with
 * what is kept and reads again only the games that changed, so asking after every edit of the recorder stays cheap.
 */
@Component
class RecordedLoadouts {
    /** With this many games changed, they are all read at once. */
    private static final int READ_ALL_FROM = 500;

    private final RecordedSeats seats;
    private final TransactionTemplate reads;
    private Map<UUID, String> stamps = Map.of();
    private Map<UUID, List<SeatLoadout>> byGame = Map.of();

    RecordedLoadouts(RecordedSeats seats, PlatformTransactionManager transactions) {
        this.seats = seats;
        this.reads = new TransactionTemplate(transactions);
        this.reads.setReadOnly(true);
    }

    /** The players of every game that is not deleted and shows part of a loadout, but those of {@code except}. */
    synchronized List<SeatLoadout> current(@Nullable UUID except) {
        reads.executeWithoutResult(status -> refresh());

        return byGame.entrySet().stream().filter(game -> !game.getKey().equals(except))
                .flatMap(game -> game.getValue().stream()).toList();
    }

    private void refresh() {
        var now = seats.stamps();
        var changed = now.keySet().stream().filter(id -> !Objects.equals(now.get(id), stamps.get(id)))
                .collect(Collectors.toSet());
        // Nothing written and nothing deleted since the last read.
        if (changed.isEmpty() && now.size() == stamps.size()) {
            return;
        }

        var read = changed.size() >= READ_ALL_FROM ? seats.all() : seats.of(changed);
        var fresh = read.stream().collect(Collectors.groupingBy(SeatLoadout::gameId));
        var next = new HashMap<UUID, List<SeatLoadout>>();
        for (var id : now.keySet()) {
            var kept = changed.contains(id) ? fresh.get(id) : byGame.get(id);
            if (kept != null && !kept.isEmpty()) {
                next.put(id, List.copyOf(kept));
            }
        }

        stamps = Map.copyOf(now);
        byGame = Map.copyOf(next);
    }
}
