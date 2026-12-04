package com.wikiaov.community.community.internal.livechat.domain;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

class ChatRoomKeyTest {
    @Test
    void aRoomIsAYouTubeVideo() {
        assertThat(ChatRoomKey.of("youtube", "zrmBrMzQbJ0")).map(ChatRoomKey::key).contains("youtube:zrmBrMzQbJ0");
    }

    @Test
    void otherPlatformsAndMalformedIdsHaveNoRoom() {
        assertThat(ChatRoomKey.of("tiktok", "zrmBrMzQbJ0")).isEmpty();
        assertThat(ChatRoomKey.of("youtube", "short")).isEmpty();
        assertThat(ChatRoomKey.of("youtube", "zrmBrMzQb%0")).isEmpty();
    }
}
