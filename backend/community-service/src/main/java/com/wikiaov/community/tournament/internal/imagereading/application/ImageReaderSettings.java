package com.wikiaov.community.tournament.internal.imagereading.application;

import java.time.Duration;
import org.jspecify.annotations.Nullable;
import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * Where the image reader of the match recorder runs (ADR-045).
 *
 * @param url
 *            the reader's base address on the stack's network; without one, reading pictures is off
 * @param timeout
 *            how long one reading may take; the first reading of a catalogue downloads its icons
 * @param maxImageBytes
 *            the largest picture accepted
 */
@ConfigurationProperties("community.image-reader")
public record ImageReaderSettings(
        @Nullable String url,
        Duration timeout,
        int maxImageBytes
) {
    public boolean enabled() {
        return url != null && !url.isBlank();
    }
}
