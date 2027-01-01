package com.wikiaov.community.community.internal.channels.application.port;

import java.time.Instant;
import java.util.Optional;

/**
 * The last answers read from YouTube, kept outside the running service so that a new start goes on with them (ADR-098).
 * Losing one costs a reading, nothing more, so neither method fails: an answer that cannot be stored is only kept in
 * memory, and one that cannot be read back is absent.
 */
public interface KeptAnswers {
    /** Keeps an answer under its name, in place of an older one. */
    void keep(String name, Object answer, Instant readAt);

    /** What was last kept under the name; absent when it has another shape than this version of the service writes. */
    <T> Optional<Kept<T>> last(String name, Class<T> type);

    record Kept<T>(
            T answer,
            Instant readAt
    ) {
    }
}
