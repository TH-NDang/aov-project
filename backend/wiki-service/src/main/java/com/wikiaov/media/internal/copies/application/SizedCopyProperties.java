package com.wikiaov.media.internal.copies.application;

import java.time.Duration;
import java.util.List;
import java.util.stream.Collectors;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.DefaultValue;

/**
 * The copies made of every stored picture ({@code wiki.media.copies.*}, ADR-055).
 *
 * @param enabled     whether the background worker makes copies; deleting an image removes its copies either way
 * @param widths      the widths made; they must stay those of {@code sized-image.ts} in the Wiki
 * @param quality     WebP quality from 0 to 1
 * @param batchSize   versions read per query of the worker
 * @param pause       rest between two versions, so a long backfill leaves the processor to readers
 * @param retryAfter  wait after a failed attempt before the version is tried again
 * @param maxFailures failed attempts after which a version is left without copies until someone looks at it
 */
@ConfigurationProperties("wiki.media.copies")
public record SizedCopyProperties(
        @DefaultValue("true") boolean enabled,
        @DefaultValue({
                "128", "256", "384", "768", "1536"}) List<Integer> widths,
        @DefaultValue("0.82") float quality,
        @DefaultValue("20") int batchSize,
        @DefaultValue("200ms") Duration pause,
        @DefaultValue("30m") Duration retryAfter,
        @DefaultValue("5") int maxFailures
) {

    public SizedCopyProperties {
        widths = widths.stream().distinct().sorted().toList();
        if (widths.isEmpty() || widths.getFirst() < 1) {
            throw new IllegalArgumentException("wiki.media.copies.widths needs at least one positive width.");
        }
    }

    /** The widths as recorded on a version: ascending and comma separated. */
    public String recordedWidths() {
        return widths.stream().map(String::valueOf).collect(Collectors.joining(","));
    }
}
