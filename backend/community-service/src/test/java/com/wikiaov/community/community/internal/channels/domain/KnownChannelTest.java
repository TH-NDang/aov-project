package com.wikiaov.community.community.internal.channels.domain;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

class KnownChannelTest {
    private static final String ID = "UCy19QXxbCHh8qVVCbuGk-ig";
    private static final String BY_ID = "https://www.youtube.com/channel/" + ID;

    @Test
    void aChannelYouTubeToldIsKnownByItsIdItsHandleAndTheLinkGiven() {
        var channel = KnownChannel.told(address("https://www.youtube.com/c/KawhiOld"), ID, "@KawhiTV");

        assertThat(channel.isAt(BY_ID)).isTrue();
        assertThat(channel.isAt("https://m.youtube.com/@kawhitv/videos")).isTrue();
        assertThat(channel.isAt("https://www.youtube.com/c/kawhiold")).isTrue();
        assertThat(channel.isAt("https://www.youtube.com/@kawhi")).isFalse();
    }

    @Test
    void peopleReadItsHandleWhileItsIdKeepsIt() {
        var channel = KnownChannel.told(address(BY_ID), ID, "@KawhiTV");

        assertThat(channel.url()).isEqualTo("https://www.youtube.com/@KawhiTV");
        assertThat(channel.key()).isEqualTo("ID:" + ID);
    }

    @Test
    void aKeptChannelIsKnownByBothAddresses() {
        var channel = KnownChannel.kept("https://www.youtube.com/@KawhiTV", "ID:" + ID);

        assertThat(channel.isAt(BY_ID)).isTrue();
        assertThat(channel.isAt("https://www.youtube.com/@kawhitv")).isTrue();
    }

    @Test
    void aChannelWithoutAHandleKeepsTheLinkGiven() {
        var channel = KnownChannel.told(address("https://www.youtube.com/user/kawhi"), ID, null);

        assertThat(channel.url()).isEqualTo("https://www.youtube.com/user/kawhi");
    }

    private static ChannelAddress address(String url) {
        return ChannelAddress.of(url).orElseThrow();
    }
}
