package com.wikiaov.community.community.internal.channels.domain;

import static org.assertj.core.api.Assertions.assertThat;

import com.wikiaov.community.community.internal.domain.PageContent.Link;
import java.util.List;
import org.junit.jupiter.api.Test;

class ChannelLinksTest {
    private static final Link FACEBOOK = new Link("Facebook", "https://www.facebook.com/kawhi", true);
    private static final Link OLD = new Link("YouTube", "https://www.youtube.com/@kawhi.old", true);
    private static final Link OTHER = new Link("Phụ", "https://www.youtube.com/@kawhi.clips", false);
    private static final KnownChannel NEW = KnownChannel
            .of(ChannelAddress.of("https://youtube.com/@KawhiTV?si=abc").orElseThrow());
    private static final Link LEAD = new Link("YouTube", "https://www.youtube.com/@KawhiTV", true);

    @Test
    void theNewChannelStandsBeforeTheOneThePageHad() {
        assertThat(ChannelLinks.withLead(List.of(FACEBOOK, OLD, OTHER), NEW, false))
                .containsExactly(FACEBOOK, LEAD, OLD, OTHER);
    }

    @Test
    void aReplacedChannelGoesAndTheOthersStay() {
        assertThat(ChannelLinks.withLead(List.of(FACEBOOK, OLD, OTHER), NEW, true))
                .containsExactly(FACEBOOK, LEAD, OTHER);
    }

    @Test
    void aPageWithoutAChannelGetsItFirst() {
        assertThat(ChannelLinks.withLead(List.of(FACEBOOK), NEW, true)).containsExactly(LEAD, FACEBOOK);
    }

    @Test
    void aChannelThePageLinksToAlreadyMovesUpInsteadOfStandingTwice() {
        var same = new Link("Kênh mới", "https://www.youtube.com/@kawhitv", null);

        assertThat(ChannelLinks.withLead(List.of(OLD, FACEBOOK, same), NEW, false))
                .containsExactly(LEAD, OLD, FACEBOOK);
    }

    @Test
    void aChannelIsKnownAgainInAnotherCase() {
        assertThat(ChannelLinks.names(List.of(new Link("YouTube", "https://m.youtube.com/@kawhitv/videos", true)), NEW))
                .isTrue();
    }
}
