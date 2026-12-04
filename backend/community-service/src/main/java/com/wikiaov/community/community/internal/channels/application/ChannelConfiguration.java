package com.wikiaov.community.community.internal.channels.application;

import com.wikiaov.community.community.internal.channels.application.port.YouTubeSource;
import com.wikiaov.community.community.internal.pages.persistence.PageRepository;
import java.time.Clock;

import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
@EnableConfigurationProperties(YouTubeSettings.class)
class ChannelConfiguration {
    /** The day's Data API budget, counted on the system clock. */
    @Bean
    YouTubeBudget youTubeBudget(YouTubeSettings settings) {
        return new YouTubeBudget(settings.dailyUnits(), Clock.systemUTC());
    }

    /** The uploads of broadcast channels, for running tournaments (ADR-049). */
    @Bean
    BroadcastChannelReader broadcastChannelReader(YouTubeSource source, YouTubeBudget budget, PageRepository pages) {
        return new BroadcastChannelReader(source, budget, pages, Clock.systemUTC());
    }
}
