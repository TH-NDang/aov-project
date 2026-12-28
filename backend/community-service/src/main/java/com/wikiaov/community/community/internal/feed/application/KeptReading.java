package com.wikiaov.community.community.internal.feed.application;

import com.wikiaov.community.community.internal.channels.application.port.KeptAnswers;
import com.wikiaov.community.community.internal.channels.application.port.YouTubeSource.Unavailable;
import com.wikiaov.community.platform.ApiException;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.concurrent.Executor;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.function.UnaryOperator;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.dao.DataAccessException;

/**
 * An answer read from YouTube behind the readers' backs and kept in memory (ADR-073): a reader gets what is kept at
 * once, and asking for one older than its lifetime has it read again. A reading that fails keeps the answer before it,
 * and waits as long as one that worked. Every reading is stored too, so a start goes on with the last one (ADR-098);
 * only where none is stored does a reader get the empty answer.
 */
final class KeptReading<T> {
    /** An older stored answer says too little about now. */
    static final Duration OLDEST = Duration.ofDays(1);
    private static final Logger LOG = LoggerFactory.getLogger(KeptReading.class);

    private final Subject<T> subject;
    private final UnaryOperator<T> read;
    private final KeptAnswers stored;
    private final Executor behind;
    private final Clock clock;
    private final AtomicBoolean reading = new AtomicBoolean();
    private volatile boolean restored;
    private volatile T value;
    private volatile Instant readAt = Instant.EPOCH;

    /** {@code read} is given the answer kept so far. */
    KeptReading(Subject<T> subject, UnaryOperator<T> read, KeptAnswers stored, Executor behind, Clock clock) {
        this.subject = subject;
        this.value = subject.empty();
        this.read = read;
        this.stored = stored;
        this.behind = behind;
        this.clock = clock;
    }

    T get() {
        if (!restored) {
            restore();
        }
        if (clock.instant().isAfter(readAt.plus(subject.lifetime())) && reading.compareAndSet(false, true)) {
            behind.execute(() -> {
                try {
                    value = read.apply(value);
                    stored.keep(subject.name(), value, clock.instant());
                } catch (ApiException | DataAccessException | Unavailable failure) {
                    LOG.warn("{} could not be read for the feed: {}", subject.name(), failure.getMessage());
                } finally {
                    readAt = clock.instant();
                    reading.set(false);
                }
            });
        }
        return value;
    }

    /** Whether there is an answer that was read, and not only the empty one before any. */
    boolean known() {
        get();
        return readAt.isAfter(Instant.EPOCH);
    }

    /** Goes on with the stored answer, once, before the first answer is given. */
    private synchronized void restore() {
        if (restored) {
            return;
        }
        stored.last(subject.name(), subject.type())
                .filter(last -> last.readAt().isAfter(clock.instant().minus(OLDEST)))
                .ifPresent(last -> {
                    value = last.answer();
                    readAt = last.readAt();
                });
        restored = true;
    }

    /**
     * What is read: the name it is stored under, which changes when the shape of its answer does, the answer before
     * anything was read, and how long a reading counts as new.
     */
    record Subject<T>(
            String name,
            Class<T> type,
            T empty,
            Duration lifetime
    ) {
    }
}
