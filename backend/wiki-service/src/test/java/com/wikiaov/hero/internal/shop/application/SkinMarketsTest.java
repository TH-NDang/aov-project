package com.wikiaov.hero.internal.shop.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import com.wikiaov.hero.internal.release.application.HeroReleases;
import com.wikiaov.hero.internal.shop.domain.SkinAcquisitionMethod;
import com.wikiaov.hero.internal.shop.persistence.SkinAcquisitionRepository;
import com.wikiaov.hero.internal.shop.persistence.SkinAcquisitionRepository.MarketStep;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import org.junit.jupiter.api.Test;

class SkinMarketsTest {
    private static final UUID HERO = UUID.randomUUID();
    private static final LocalDate DAY = LocalDate.parse("2026-12-23");

    private final SkinAcquisitionRepository acquisitions = mock(SkinAcquisitionRepository.class);
    private final HeroReleases releases = mock(HeroReleases.class);
    private final SkinMarkets markets = new SkinMarkets(acquisitions, releases,
            Clock.fixed(Instant.parse("2026-12-23T03:00:00Z"), ZoneOffset.UTC));

    @Test
    void anyWayToGetASkinPutsItInTheMarketAndOnlyACheckedAbsenceTakesItOut() {
        when(acquisitions.findMarketSteps(List.of(HERO), DAY)).thenReturn(List.of(
                step("mermaid", "ID", SkinAcquisitionMethod.UNKNOWN),
                step("mermaid", "TH", SkinAcquisitionMethod.NOT_OPEN),
                step("mermaid", "VN", SkinAcquisitionMethod.NOT_RELEASED)));

        var found = markets.today(List.of(HERO)).get(HERO).get("mermaid");

        assertThat(found.released()).containsExactly("ID", "TH");
        assertThat(found.notReleased()).containsExactly("VN");
    }

    @Test
    void theNewestStepOfAMarketDecides() {
        when(acquisitions.findMarketSteps(List.of(HERO), DAY)).thenReturn(List.of(
                step("mermaid", "VN", SkinAcquisitionMethod.EVENT),
                step("mermaid", "VN", SkinAcquisitionMethod.NOT_RELEASED)));

        var found = markets.today(List.of(HERO)).get(HERO).get("mermaid");

        assertThat(found.released()).containsExactly("VN");
        assertThat(found.notReleased()).isEmpty();
    }

    @Test
    void aRecordedReleaseOutweighsAStepThatSaysOtherwise() {
        when(releases.marketsWithSkins(List.of(HERO), DAY)).thenReturn(Map.of(HERO, Map.of("mermaid", Set.of("TH"))));
        when(acquisitions.findMarketSteps(List.of(HERO), DAY)).thenReturn(List.of(
                step("mermaid", "TH", SkinAcquisitionMethod.NOT_RELEASED)));

        var found = markets.today(List.of(HERO)).get(HERO).get("mermaid");

        assertThat(found.released()).containsExactly("TH");
        assertThat(found.notReleased()).isEmpty();
    }

    @Test
    void aSkinNobodyRecordedIsLeftOut() {
        assertThat(markets.today(List.of(HERO))).isEmpty();
        assertThat(markets.today(List.of())).isEmpty();
    }

    private static MarketStep step(String skin, String region, SkinAcquisitionMethod method) {
        return new MarketStep() {
            @Override
            public UUID getHeroId() {
                return HERO;
            }

            @Override
            public String getSkinKey() {
                return skin;
            }

            @Override
            public String getRegionCode() {
                return region;
            }

            @Override
            public SkinAcquisitionMethod getMethod() {
                return method;
            }
        };
    }
}
