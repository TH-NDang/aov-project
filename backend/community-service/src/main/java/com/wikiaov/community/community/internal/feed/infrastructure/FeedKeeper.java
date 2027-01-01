package com.wikiaov.community.community.internal.feed.infrastructure;

import com.wikiaov.community.community.internal.feed.application.CommunityFeed;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.scheduling.annotation.EnableScheduling;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/**
 * Has the feed's readings of YouTube renewed at the start and every hour (ADR-098), so that no reader is the one who
 * sets them off. Readers renew them more often than that while the site is in use.
 */
@Component
@EnableScheduling
@ConditionalOnProperty(name = "community.feed.keep", havingValue = "true")
class FeedKeeper {
    private static final Logger LOG = LoggerFactory.getLogger(FeedKeeper.class);

    private final CommunityFeed feed;

    FeedKeeper(CommunityFeed feed) {
        this.feed = feed;
    }

    @Scheduled(initialDelayString = "${community.feed.initial-delay}", fixedDelayString = "${community.feed.keep-every}")
    void keep() {
        try {
            feed.refresh();
        } catch (RuntimeException failure) {
            // The next reader sets the readings off instead.
            LOG.warn("The feed's readings were not renewed: {}", failure.getMessage());
        }
    }
}
