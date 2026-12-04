package com.wikiaov.community.community.internal.livechat.application;

import com.wikiaov.community.community.internal.livechat.application.port.YouTubeChatSource;
import com.wikiaov.community.community.internal.translation.application.ChatTranslations;
import java.time.Clock;
import java.util.concurrent.Executors;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
@EnableConfigurationProperties(LiveChatSettings.class)
class LiveChatConfiguration {
    /** The day's Data API budget of the chat, counted on the system clock. */
    @Bean
    ChatQuota chatQuota(LiveChatSettings settings) {
        return new ChatQuota(settings.youtubeDailyUnits(), Clock.systemUTC());
    }

    /**
     * Readings of YouTube and calls to the Claude API wait on the network, each on a virtual thread of its own. The
     * executor is the hub's alone, not a bean, so it never stands in for the application's task executor.
     */
    @Bean(destroyMethod = "close")
    ChatHub chatHub(LiveChatSettings settings, ChatStore store, ChatRooms rooms, YouTubeChatSource youtube,
            ChatQuota quota, ChatTranslations translations) {
        var work = Executors.newThreadPerTaskExecutor(Thread.ofVirtual().name("live-chat-", 0).factory());
        return new ChatHub(settings, store, rooms, youtube, quota, translations, work, Clock.systemUTC());
    }
}
