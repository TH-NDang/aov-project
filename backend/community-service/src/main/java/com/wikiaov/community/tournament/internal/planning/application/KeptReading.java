package com.wikiaov.community.tournament.internal.planning.application;

import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.function.Function;
import java.util.function.Supplier;
import org.jspecify.annotations.Nullable;

/**
 * An answer worked out from every published competition, kept in memory until one of them is published or withdrawn, or
 * until the day turns. Requests that arrive during a reading wait for it without a database connection of their own.
 */
public final class KeptReading<T> {
    private final Supplier<String> publications;
    private final Function<LocalDate, T> read;
    private volatile @Nullable Kept<T> kept;

    /** {@code publications} names what is published now; {@code read} works the answer out as of a day. */
    public KeptReading(Supplier<String> publications, Function<LocalDate, T> read) {
        this.publications = publications;
        this.read = read;
    }

    public T get() {
        var today = LocalDate.now(ZoneOffset.UTC);
        var now = publications.get();
        var known = kept;
        if (known != null && known.holds(now, today)) {
            return known.answer;
        }

        synchronized (this) {
            // Taken before the snapshots are read: a competition published in between is read again, never missed.
            now = publications.get();
            known = kept;
            if (known == null || !known.holds(now, today)) {
                known = new Kept<>(now, today, read.apply(today));
                kept = known;
            }
            return known.answer;
        }
    }

    private record Kept<T>(
            String publications,
            LocalDate day,
            T answer
    ) {
        boolean holds(String now, LocalDate today) {
            return publications.equals(now) && day.equals(today);
        }
    }
}
