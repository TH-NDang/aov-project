package com.wikiaov.community.community.internal.livechat.infrastructure;

import com.wikiaov.community.community.internal.livechat.application.ChatHub;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/** Beats the chat rooms once a second (ADR-046). */
@Component
class ChatTicker {
    private final ChatHub hub;

    ChatTicker(ChatHub hub) {
        this.hub = hub;
    }

    @Scheduled(initialDelay = 1000, fixedDelay = 1000)
    void beat() {
        hub.tick();
    }
}
