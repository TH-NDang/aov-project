package com.wikiaov.community.community.internal.feed.application;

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
 * once, the empty answer right after a start, and asking for one older than its lifetime has it read again. A reading
 * that fails keeps the answer before it, and waits as long as one that worked.
 */
final class KeptReading<T> {
    private static final Logger LOG = LoggerFactory.getLogger(KeptReading.class);

    private final String what;
    private final Duration lifetime;
    private final UnaryOperator<T> read;
    private final Executor behind;
    private final Clock clock;
    private final AtomicBoolean reading = new AtomicBoolean();
    private volatile T value;
    private volatile Instant readAt = Instant.EPOCH;

    /** {@code read} is given the answer kept so far; {@code what} names it in the log. */
    KeptReading(String what, T empty, Duration lifetime, UnaryOperator<T> read, Executor behind, Clock clock) {
        this.what = what;
        this.value = empty;
        this.lifetime = lifetime;
        this.read = read;
        this.behind = behind;
        this.clock = clock;
    }

    T get() {
        if (clock.instant().isAfter(readAt.plus(lifetime)) && reading.compareAndSet(false, true)) {
            behind.execute(() -> {
                try {
                    value = read.apply(value);
                } catch (ApiException | DataAccessException | Unavailable failure) {
                    LOG.warn("{} could not be read for the feed: {}", what, failure.getMessage());
                } finally {
                    readAt = clock.instant();
                    reading.set(false);
                }
            });
        }
        return value;
    }
}
