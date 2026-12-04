package com.wikiaov.community.tournament.internal.broadcasts.infrastructure;

import com.wikiaov.community.tournament.internal.broadcasts.application.BroadcastUpdates;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.scheduling.annotation.EnableScheduling;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/** Reads the broadcasts of the tournaments played around today, a while after startup and then on a fixed delay. */
@Component
@EnableScheduling
@ConditionalOnProperty(name = "community.tournament-updates.enabled", havingValue = "true")
class BroadcastWorker {
    private static final Logger LOG = LoggerFactory.getLogger(BroadcastWorker.class);

    private final BroadcastUpdates updates;

    BroadcastWorker(BroadcastUpdates updates) {
        this.updates = updates;
    }

    @Scheduled(initialDelayString = "${community.tournament-updates.initial-delay}", fixedDelayString = "${community.tournament-updates.refresh-every}")
    void read() {
        try {
            var changed = updates.runAll();
            if (changed > 0) {
                LOG.info("Broadcasts changed {} tournaments.", changed);
            }
        } catch (RuntimeException failure) {
            // Nothing half written stays: each tournament is written in its own transaction.
            LOG.warn("Tournament broadcasts were not read: {}", failure.getMessage());
        }
    }
}
