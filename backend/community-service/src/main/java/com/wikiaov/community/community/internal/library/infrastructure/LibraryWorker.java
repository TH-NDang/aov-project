package com.wikiaov.community.community.internal.library.infrastructure;

import com.wikiaov.community.community.internal.library.application.LibrarySync;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.scheduling.annotation.EnableScheduling;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/** Reads the library's channels a while after startup and then on a fixed delay (ADR-046). */
@Component
@EnableScheduling
@ConditionalOnProperty(name = "community.video-library.enabled", havingValue = "true")
class LibraryWorker {
    private static final Logger LOG = LoggerFactory.getLogger(LibraryWorker.class);

    private final LibrarySync sync;

    LibraryWorker(LibrarySync sync) {
        this.sync = sync;
    }

    @Scheduled(initialDelayString = "${community.video-library.initial-delay}", fixedDelayString = "${community.video-library.refresh-every}")
    void read() {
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
    }
}
