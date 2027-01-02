package com.wikiaov.community.community.internal.library.infrastructure;

import com.wikiaov.community.community.internal.library.application.LibrarySync;
import com.wikiaov.community.community.internal.library.application.MatchLinking;
import com.wikiaov.community.community.internal.library.application.TitleRereading;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.scheduling.annotation.EnableScheduling;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/**
 * Reads the library's channels a while after startup and then on a fixed delay (ADR-047). The first run also reads the
 * stored titles again, so the reading rules of a new version reach the videos already stored. Every run then links the
 * player's-view videos to recorded matches (ADR-111).
 */
@Component
@EnableScheduling
@ConditionalOnProperty(name = "community.video-library.enabled", havingValue = "true")
class LibraryWorker {
    private static final Logger LOG = LoggerFactory.getLogger(LibraryWorker.class);

    private final LibrarySync sync;
    private final TitleRereading rereading;
    private final MatchLinking linking;
    private boolean titlesReread;

    LibraryWorker(LibrarySync sync, TitleRereading rereading, MatchLinking linking) {
        this.sync = sync;
        this.rereading = rereading;
        this.linking = linking;
    }

    @Scheduled(initialDelayString = "${community.video-library.initial-delay}", fixedDelayString = "${community.video-library.refresh-every}")
    void read() {
        if (!titlesReread) {
            rereadTitles();
        }
        try {
            var reports = sync.runAll();
            var added = reports.stream().mapToInt(report -> report.added()).sum();
            if (added > 0) {
                LOG.info("Video library added {} videos.", added);
            }
        } catch (RuntimeException failure) {
            // The library keeps what it has; the next run starts where this one stopped.
            LOG.warn("Video library was not read: {}", failure.getMessage());
        }
        linkMatches();
    }

    private void linkMatches() {
        try {
            int linked = linking.run();
            if (linked > 0) {
                LOG.info("Video library linked {} player's-view videos to their players and matches.", linked);
            }
        } catch (RuntimeException failure) {
            // Tried again on the next run.
            LOG.warn("Player's-view videos were not linked to matches: {}", failure.getMessage());
        }
    }

    private void rereadTitles() {
        try {
            rereading.run().ifPresent(result -> {
                titlesReread = true;
                if (result.changed() > 0) {
                    LOG.info("Video library read {} titles again; {} changed.", result.read(), result.changed());
                }
            });
        } catch (RuntimeException failure) {
            // Tried again on the next run.
            LOG.warn("Video library titles were not read again: {}", failure.getMessage());
        }
    }
}
