package com.wikiaov.hero.internal.ranking.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyCollection;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import com.wikiaov.hero.internal.authoring.persistence.HeroIdentityRepository;
import com.wikiaov.hero.internal.authoring.persistence.entity.HeroIdentity;
import com.wikiaov.hero.internal.ranking.domain.RankingMetric;
import com.wikiaov.hero.internal.ranking.persistence.RankingSnapshotHeroRepository;
import com.wikiaov.hero.internal.ranking.persistence.RankingSnapshotRepository;
import com.wikiaov.hero.internal.ranking.persistence.RankingSnapshotValueRepository;
import com.wikiaov.hero.internal.ranking.persistence.RankingSnapshotValueRepository.ReviewedValue;
import com.wikiaov.hero.internal.ranking.persistence.entity.RankingSnapshotHeroRow;
import com.wikiaov.hero.internal.ranking.persistence.entity.RankingSnapshotRow;
import com.wikiaov.platform.ApiException;
import com.wikiaov.platform.PlatformErrorCode;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.data.domain.Limit;

class PublishedRankingSeriesTest {
    private static final UUID AIRI = UUID.randomUUID();
    private static final UUID ZATA = UUID.randomUUID();

    private final RankingSnapshotRepository snapshots = mock(RankingSnapshotRepository.class);
    private final RankingSnapshotHeroRepository entries = mock(RankingSnapshotHeroRepository.class);
    private final RankingSnapshotValueRepository values = mock(RankingSnapshotValueRepository.class);
    private final HeroIdentityRepository heroes = mock(HeroIdentityRepository.class);
    private final PublishedRankingSeries series = new PublishedRankingSeries(snapshots, entries, values, heroes);

    private final RankingSnapshotRow before = snapshot("vn-1111", "VN", "2026-11-11T00:00:00Z");
    private final RankingSnapshotRow after = snapshot("vn-1118", "VN", "2026-11-18T00:00:00Z");

    PublishedRankingSeriesTest() {
        when(heroes.findAllById(any())).thenReturn(List.of(identity(AIRI, "airi"), identity(ZATA, "zata")));
    }

    @Test
    void snapshotsReadOldestFirstWithEveryHerosValuesInTheSameOrder() {
        market(List.of(after, before));
        when(entries.findBySnapshotIdIn(anyCollection())).thenReturn(List.of(listed(before, AIRI, "ASSASSIN"),
                listed(after, AIRI, "MAGE")));
        when(values.reviewed(anyCollection())).thenReturn(List.of(rate(after, AIRI, RankingMetric.WIN_RATE, "52"),
                rate(before, AIRI, RankingMetric.WIN_RATE, "49"), tier(after, AIRI, "T1")));

        var read = series.market("VN", "RANKED_ELITE", 8);

        assertThat(read.snapshots()).extracting(snapshot -> snapshot.code()).containsExactly("vn-1111", "vn-1118");
        assertThat(read.heroes()).singleElement().satisfies(hero -> {
            assertThat(hero.winRate()).containsExactly(new BigDecimal("49"), new BigDecimal("52"));
            assertThat(hero.tier()).containsExactly(null, "T1");
        });
    }

    @Test
    void aHerosRoleIsTheOneOfTheLatestSnapshotThatListsIt() {
        market(List.of(after, before));
        when(entries.findBySnapshotIdIn(anyCollection())).thenReturn(List.of(listed(after, AIRI, "MAGE"),
                listed(before, AIRI, "ASSASSIN"), listed(before, ZATA, "MAGE")));
        when(values.reviewed(anyCollection())).thenReturn(List.of());

        var read = series.market("VN", "RANKED_ELITE", 8);

        assertThat(read.heroes()).extracting(hero -> hero.role()).containsExactly("MAGE", "MAGE");
        assertThat(read.heroes().getLast().winRate()).containsExactly(null, null);
        assertThat(read.snapshots()).extracting(snapshot -> snapshot.heroes()).containsExactly(2, 1);
    }

    @Test
    void aHeroIsReadInEveryMarketThatListsItWithThatMarketsLatestSnapshots() {
        var thai = snapshot("th-1112", "TH", "2026-11-12T00:00:00Z");
        var taiwan = snapshot("tw-1112", "TW", "2026-11-12T00:00:00Z");
        when(snapshots.findByModeCodeAndConfirmedAtIsNotNullOrderByCapturedAtDescIdAsc("RANKED_ELITE"))
                .thenReturn(List.of(after, thai, taiwan, before));
        when(entries.findBySnapshotIdIn(List.of(after.getId()))).thenReturn(List.of(listed(after, AIRI, "MAGE")));
        when(entries.findBySnapshotIdIn(List.of(thai.getId()))).thenReturn(List.of(listed(thai, AIRI, "MAGE"),
                listed(thai, ZATA, "MAGE")));
        when(entries.findBySnapshotIdIn(List.of(taiwan.getId()))).thenReturn(List.of(listed(taiwan, ZATA, "MAGE")));
        when(values.reviewedOf(eq(AIRI), anyCollection())).thenReturn(List.of());

        var markets = series.hero(AIRI, "RANKED_ELITE", 1).markets();

        assertThat(markets).extracting(market -> market.regionCode()).containsExactly("TH", "VN");
        assertThat(markets.getFirst().snapshots()).singleElement()
                .satisfies(snapshot -> assertThat(snapshot.heroes()).isEqualTo(2));
        assertThat(markets.getLast().snapshots()).extracting(snapshot -> snapshot.code()).containsExactly("vn-1118");
    }

    @Test
    void aMarketWithoutConfirmedSnapshotsIsEmpty() {
        market(List.of());

        var read = series.market("VN", "RANKED_ELITE", 8);

        assertThat(read.snapshots()).isEmpty();
        assertThat(read.heroes()).isEmpty();
        verifyNoInteractions(entries, values);
    }

    @Test
    void aMarketOutsideItsPatternIsABadQueryParameter() {
        assertThatThrownBy(() -> series.market("vn", "RANKED_ELITE", 8)).isInstanceOfSatisfying(ApiException.class,
                error -> assertThat(error.getErrorCode()).isEqualTo(PlatformErrorCode.INVALID_QUERY_PARAMETER));
        verifyNoInteractions(snapshots, values);
    }

    private void market(List<RankingSnapshotRow> newestFirst) {
        when(snapshots.findByRegionCodeAndModeCodeAndConfirmedAtIsNotNullOrderByCapturedAtDescIdAsc("VN",
                "RANKED_ELITE", Limit.of(8))).thenReturn(newestFirst);
    }

    private static RankingSnapshotRow snapshot(String code, String region, String at) {
        var row = new RankingSnapshotRow();
        row.setId(UUID.randomUUID());
        row.setCode(code);
        row.setRegionCode(region);
        row.setModeCode("RANKED_ELITE");
        row.setCapturedAt(Instant.parse(at));
        return row;
    }

    private static RankingSnapshotHeroRow listed(RankingSnapshotRow snapshot, UUID heroId, String role) {
        var row = new RankingSnapshotHeroRow();
        row.setSnapshotId(snapshot.getId());
        row.setHeroId(heroId);
        row.setRoleOnScreen(role);
        return row;
    }

    private static ReviewedValue rate(RankingSnapshotRow snapshot, UUID heroId, RankingMetric metric, String number) {
        return new Reviewed(snapshot.getId(), heroId, metric.name(), new BigDecimal(number), null);
    }

    private static ReviewedValue tier(RankingSnapshotRow snapshot, UUID heroId, String tier) {
        return new Reviewed(snapshot.getId(), heroId, RankingMetric.TIER.name(), null, tier);
    }

    private static HeroIdentity identity(UUID id, String code) {
        var hero = new HeroIdentity();
        hero.setId(id);
        hero.setCode(code);
        return hero;
    }

    private record Reviewed(
            UUID getSnapshotId,
            UUID getHeroId,
            String getMetric,
            BigDecimal getNumberValue,
            String getTierValue
    ) implements ReviewedValue {
    }
}
