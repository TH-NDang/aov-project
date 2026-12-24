package com.wikiaov.community.tournament.internal.tiers.infrastructure;

import com.wikiaov.community.tournament.internal.tiers.application.TierUpdates;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.scheduling.annotation.EnableScheduling;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/** Brings the tiers of tournaments up to date, a while after startup and then on a fixed delay. */
@Component
@EnableScheduling
@ConditionalOnProperty(name = "community.tournament-tiers.enabled", havingValue = "true")
class TierWorker {
    private static final Logger LOG = LoggerFactory.getLogger(TierWorker.class);

    private final TierUpdates tiers;

    TierWorker(TierUpdates tiers) {
        this.tiers = tiers;
    }

    @Scheduled(initialDelayString = "${community.tournament-tiers.initial-delay}", fixedDelayString = "${community.tournament-tiers.refresh-every}")
    void update() {
        try {
            int moved = tiers.run();
            if (moved > 0) {
                LOG.info("The tiers of {} tournaments moved.", moved);
            }
        } catch (RuntimeException failure) {
            // The tiers already written stay, and the next run tries again.
            LOG.warn("Tournament tiers were not worked out: {}", failure.getMessage());
        }
    }
}
