package com.wikiaov.community.community.internal.feed.application;

import com.wikiaov.community.community.internal.channels.application.PageChannels;
import com.wikiaov.community.community.internal.channels.application.YouTubeBudget;
import com.wikiaov.community.community.internal.channels.application.port.KeptAnswers;
import com.wikiaov.community.community.internal.channels.application.port.YouTubeSource;
import com.wikiaov.community.community.internal.library.application.VideoLibrary;
import com.wikiaov.community.community.internal.library.application.port.HeroNames;
import com.wikiaov.community.community.internal.library.persistence.VideoChannelRepository;
import com.wikiaov.community.community.internal.pages.application.PageProfiles;
import com.wikiaov.community.community.internal.pages.persistence.PageRepository;
import com.wikiaov.community.community.internal.social.application.PageBroadcasts;
import com.wikiaov.community.community.internal.social.persistence.CommunityPostRepository;
import java.time.Clock;
import java.util.concurrent.Executors;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/** The feed's services, on the system clock; what they keep of YouTube is read on threads of its own. */
@Configuration
class FeedConfiguration {

    @Bean
    ChannelBook channelBook(PageRepository pages, PageProfiles profiles, PageChannels channels) {
        return new ChannelBook(pages, profiles, channels);
    }

    @Bean
    CreatorUploads creatorUploads(ChannelBook book, HeroNames heroNames, KeptAnswers stored) {
        return new CreatorUploads(book, heroNames, stored, Executors.newVirtualThreadPerTaskExecutor(),
                Clock.systemUTC());
    }

    @Bean
    OfficialUploads officialUploads(ChannelBook book, VideoChannelRepository library, YouTubeSource source,
            YouTubeBudget budget, HeroNames heroNames, KeptAnswers stored) {
        return new OfficialUploads(book, library, source, budget, heroNames, stored,
                Executors.newVirtualThreadPerTaskExecutor(), Clock.systemUTC());
    }

    @Bean
    LiveBroadcasts liveBroadcasts(ChannelBook book, YouTubeSource source, YouTubeBudget budget, HeroNames heroNames,
            KeptAnswers stored) {
        return new LiveBroadcasts(book, source, budget, heroNames, stored,
                Executors.newVirtualThreadPerTaskExecutor(), Clock.systemUTC());
    }

    @Bean
    CommunityFeed communityFeed(VideoLibrary library, VideoChannelRepository officialChannels,
            CreatorUploads creators, OfficialUploads regional, LiveBroadcasts broadcasts, PageBroadcasts announced,
            PageProfiles profiles, CommunityPostRepository posts) {
        return new CommunityFeed(library, officialChannels, creators, regional, broadcasts, announced, profiles, posts,
                Clock.systemUTC());
    }

    @Bean
    WatchPage watchPage(CommunityFeed feed, YouTubeSource source, YouTubeBudget budget, HeroNames heroNames) {
        return new WatchPage(feed,
                new OlderVideos(source, budget, heroNames, Executors.newVirtualThreadPerTaskExecutor()));
    }
}
