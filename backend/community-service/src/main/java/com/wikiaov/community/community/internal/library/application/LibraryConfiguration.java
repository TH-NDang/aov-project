package com.wikiaov.community.community.internal.library.application;

import com.wikiaov.community.community.internal.channels.application.YouTubeBudget;
import com.wikiaov.community.community.internal.channels.application.port.YouTubeSource;
import com.wikiaov.community.community.internal.library.application.port.HeroNames;
import com.wikiaov.community.community.internal.library.persistence.LibraryVideoRepository;
import com.wikiaov.community.community.internal.library.persistence.VideoChannelRepository;
import com.wikiaov.community.community.internal.pages.persistence.PageRepository;
import com.wikiaov.community.tournament.RecordedMatches;
import java.time.Clock;
import java.time.Duration;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

/** The video library's services, on the system clock. */
@Configuration
@EnableConfigurationProperties(LibrarySettings.class)
class LibraryConfiguration {
    /** How long the start of the library and its channels are kept before they are read again. */
    private static final Duration KEPT = Duration.ofMinutes(2);

    @Bean
    LibraryCache libraryCache() {
        return new LibraryCache(KEPT);
    }

    @Bean
    LibrarySync librarySync(VideoChannelRepository channels, LibraryVideoRepository videos, YouTubeSource source,
            YouTubeBudget budget, HeroNames heroNames, LibrarySettings settings,
            PlatformTransactionManager transactions, LibraryCache cache) {
        return new LibrarySync(channels, videos, source, budget, heroNames, settings,
                new TransactionTemplate(transactions), cache, Clock.systemUTC());
    }

    @Bean
    TitleRereading titleRereading(LibraryVideoRepository videos, HeroNames heroNames,
            PlatformTransactionManager transactions, LibraryCache cache) {
        return new TitleRereading(videos, heroNames, new TransactionTemplate(transactions), cache, Clock.systemUTC());
    }

    @Bean
    MatchLinking matchLinking(LibraryVideoRepository videos, RecordedMatches matches,
            PlatformTransactionManager transactions, LibraryCache cache) {
        return new MatchLinking(videos, matches, new TransactionTemplate(transactions), cache, Clock.systemUTC());
    }

    @Bean
    VideoLibrary videoLibrary(VideoChannelRepository channels, LibraryVideoRepository videos, PageRepository pages,
            LibrarySync sync, HeroNames heroNames, YouTubeSource source, YouTubeBudget budget, LibraryCache cache,
            TitleRereading rereading, MatchLinking linking) {
        return new VideoLibrary(channels, videos, pages, sync, heroNames, source, budget, cache, rereading, linking,
                Clock.systemUTC());
    }
}
