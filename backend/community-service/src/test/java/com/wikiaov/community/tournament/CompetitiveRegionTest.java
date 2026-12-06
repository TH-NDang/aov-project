package com.wikiaov.community.tournament;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

class CompetitiveRegionTest {
    @Test
    void aCountryBelongsToTheRegionWhoseLeagueItPlaysIn() {
        assertThat(CompetitiveRegion.ofCountry("VN")).isEqualTo(CompetitiveRegion.VN);
        assertThat(CompetitiveRegion.ofCountry("hk")).isEqualTo(CompetitiveRegion.TW);
        assertThat(CompetitiveRegion.ofCountry("TW/HK/MO")).isEqualTo(CompetitiveRegion.TW);
        assertThat(CompetitiveRegion.ofCountry("PH")).isEqualTo(CompetitiveRegion.MSP);
        assertThat(CompetitiveRegion.ofCountry("MSP")).isEqualTo(CompetitiveRegion.MSP);
    }

    @Test
    void anEmptyOrUnknownCodeHasNoRegion() {
        assertThat(CompetitiveRegion.ofCountry(null)).isNull();
        assertThat(CompetitiveRegion.ofCountry(" ")).isNull();
        assertThat(CompetitiveRegion.ofCountry("GLOBAL")).isNull();
    }
}
