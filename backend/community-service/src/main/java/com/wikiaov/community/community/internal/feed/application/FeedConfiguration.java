package com.wikiaov.community.community.internal.feed.application;

import com.wikiaov.community.community.internal.channels.application.PageChannels;
import com.wikiaov.community.community.internal.library.application.VideoLibrary;
import com.wikiaov.community.community.internal.library.application.port.HeroNames;
import com.wikiaov.community.community.internal.library.persistence.VideoChannelRepository;
import com.wikiaov.community.community.internal.pages.application.PageProfiles;
import com.wikiaov.community.community.internal.pages.persistence.PageRepository;
import com.wikiaov.community.community.internal.social.persistence.CommunityPostRepository;
import java.time.Clock;
import java.util.concurrent.Executors;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/** The feed's services, on the system clock; creators' channels are read on threads of their own. */
@Configuration
class FeedConfiguration {

    @Bean
    CreatorUploads creatorUploads(PageRepository pages, PageProfiles profiles, PageChannels channels,
            HeroNames heroNames) {
        return new CreatorUploads(pages, profiles, channels, heroNames,
                Executors.newVirtualThreadPerTaskExecutor(), Clock.systemUTC());
    }

    @Bean
    CommunityFeed communityFeed(VideoLibrary library, VideoChannelRepository officialChannels,
            CreatorUploads creators, PageProfiles profiles, CommunityPostRepository posts) {
        return new CommunityFeed(library, officialChannels, creators, profiles, posts, Clock.systemUTC());
    }
}
