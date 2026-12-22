package com.wikiaov.community.community.internal.library.domain;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Duration;
import java.time.Instant;
import org.junit.jupiter.api.Test;

class CreatorPickTest {
    private static final Instant NOW = Instant.parse("2026-12-13T00:00:00Z");
    private static final String TIP = "5 Mẹo Giúp Bạn Múa Murad Giỏi Hơn";

    @Test
    void aRecentShortTipOnOneOrTwoHeroesIsPicked() {
        assertThat(CreatorPick.picked(TIP, 1, VideoForm.VIDEO, 620, NOW.minus(Duration.ofDays(30)), NOW)).isTrue();
        assertThat(CreatorPick.picked(TIP, 2, VideoForm.SHORT, 40, NOW.minus(Duration.ofDays(3)), NOW)).isTrue();
        assertThat(CreatorPick.picked(TIP, 1, VideoForm.VIDEO, null, NOW, NOW)).isTrue();
    }

    @Test
    void aListAWholeGameAnOldVideoOrABroadcastIsNot() {
        assertThat(CreatorPick.picked(TIP, 0, VideoForm.VIDEO, 620, NOW, NOW)).isFalse();
        assertThat(CreatorPick.picked("Top 5 tướng dễ chơi: mẹo cho người mới", 5, VideoForm.VIDEO, 620, NOW, NOW))
                .isFalse();
        assertThat(CreatorPick.picked(TIP, 1, VideoForm.VIDEO, CreatorPick.LONGEST_SECONDS + 1, NOW, NOW)).isFalse();
        assertThat(CreatorPick.picked(TIP, 1, VideoForm.VIDEO, 620, NOW.minus(Duration.ofDays(800)), NOW)).isFalse();
        assertThat(CreatorPick.picked(TIP, 1, VideoForm.LIVE, 620, NOW, NOW)).isFalse();
        assertThat(CreatorPick.picked("Bá Khí Vs Murad | Siêu Sao Đại Chiến", 1, VideoForm.VIDEO, 620, NOW, NOW))
                .isFalse();
    }
}
