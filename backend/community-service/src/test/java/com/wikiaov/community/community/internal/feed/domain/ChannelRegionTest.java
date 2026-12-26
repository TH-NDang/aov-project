package com.wikiaov.community.community.internal.feed.domain;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

class ChannelRegionTest {
    @ParameterizedTest
    @CsvSource({"VN,VN", "Việt Nam,VN", "thái lan,TH", "' Đài Loan ',TW", "Indonesia,ID", "PK,PK"})
    void aCountryIsReadByItsCodeOrItsName(String country, String region) {
        assertThat(ChannelRegion.of(country)).isEqualTo(region);
    }

    @ParameterizedTest
    @CsvSource({"''", "Khác", "vn "})
    void anUnknownCountryHasNoRegion(String country) {
        assertThat(ChannelRegion.of(country)).isNull();
        assertThat(ChannelRegion.of(null)).isNull();
    }

    @Test
    void aListKeepsItsRegionAndTheGlobalOneKeepsTheRest() {
        assertThat(ChannelRegion.matches("TH", "TH")).isTrue();
        assertThat(ChannelRegion.matches("TH", "VN")).isFalse();
        assertThat(ChannelRegion.matches("TH", null)).isFalse();
        assertThat(ChannelRegion.matches(ChannelRegion.GLOBAL, null)).isTrue();
        assertThat(ChannelRegion.matches(ChannelRegion.GLOBAL, "TH")).isFalse();
        assertThat(ChannelRegion.matches(null, "TH")).isTrue();
    }
}
