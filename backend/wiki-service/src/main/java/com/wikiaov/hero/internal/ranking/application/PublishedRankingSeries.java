package com.wikiaov.hero.internal.ranking.application;

import com.wikiaov.hero.internal.application.response.HeroRankingViews;
import com.wikiaov.hero.internal.application.response.HeroRankingViews.HeroSeries;
import com.wikiaov.hero.internal.authoring.persistence.HeroIdentityRepository;
import com.wikiaov.hero.internal.authoring.persistence.entity.HeroIdentity;
import com.wikiaov.hero.internal.ranking.domain.RankingMetric;
import com.wikiaov.hero.internal.ranking.persistence.RankingSnapshotHeroRepository;
import com.wikiaov.hero.internal.ranking.persistence.RankingSnapshotRepository;
import com.wikiaov.hero.internal.ranking.persistence.RankingSnapshotValueRepository;
import com.wikiaov.hero.internal.ranking.persistence.RankingSnapshotValueRepository.ReviewedValue;
import com.wikiaov.hero.internal.ranking.persistence.entity.RankingSnapshotHeroRow;
import com.wikiaov.hero.internal.ranking.persistence.entity.RankingSnapshotRow;
import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.Collection;
import java.util.Comparator;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.jspecify.annotations.Nullable;
import org.springframework.data.domain.Limit;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Heroes across the confirmed ranking snapshots of a mode (ADR-068): every hero of one market, or one hero in every
 * market. Like {@link PublishedHeroRankings} it leaves out snapshots nobody confirmed and values waiting for review;
 * a value left out is a gap in the hero's list, so every list keeps one place per snapshot. Which two snapshots to
 * compare, and what a patch changed between them, is the reader's choice and stays out of here.
 */
@Service
@Transactional(readOnly = true)
public class PublishedRankingSeries {
    /** The most snapshots of one market a read gives: a year of weekly captures. */
    public static final int MAX_SNAPSHOTS = 52;

    private final RankingSnapshotRepository snapshots;
    private final RankingSnapshotHeroRepository entries;
    private final RankingSnapshotValueRepository values;
    private final HeroIdentityRepository heroes;

    public PublishedRankingSeries(RankingSnapshotRepository snapshots, RankingSnapshotHeroRepository entries,
            RankingSnapshotValueRepository values, HeroIdentityRepository heroes) {
        this.snapshots = snapshots;
        this.entries = entries;
        this.values = values;
        this.heroes = heroes;
    }

    /** The latest {@code count} confirmed snapshots of a market, oldest first, with every hero they list. */
    public HeroRankingViews.PublishedSeries market(String region, String mode, int count) {
        PublishedHeroRankings.requireMarketAndMode(region, mode);
        var markets = snapshots.confirmedMarkets(mode).stream()
                .map(row -> new HeroRankingViews.Market(row.getRegionCode(), (int) row.getTotal(), row.getLatestAt()))
                .toList();
        var rows = snapshots.findByRegionCodeAndModeCodeAndConfirmedAtIsNotNullOrderByCapturedAtDescIdAsc(region, mode,
                Limit.of(count)).reversed();
        if (rows.isEmpty()) {
            return new HeroRankingViews.PublishedSeries(markets, List.of(), List.of());
        }

        var ids = ids(rows);
        var listed = entries.findBySnapshotIdIn(ids);
        var series = series(rows, listed, values.reviewed(ids));
        return new HeroRankingViews.PublishedSeries(markets, views(rows, listed), series);
    }

    /** One hero or form in every market that lists it, markets in alphabetical order. */
    public HeroRankingViews.HeroMarkets hero(UUID heroId, String mode, int count) {
        Map<String, List<RankingSnapshotRow>> byMarket = new TreeMap<>();
        for (var row : snapshots.findByModeCodeAndConfirmedAtIsNotNullOrderByCapturedAtDescIdAsc(mode)) {
            var market = byMarket.computeIfAbsent(row.getRegionCode(), region -> new ArrayList<>());
            if (market.size() < count) {
                market.addFirst(row);
            }
        }

        List<HeroRankingViews.HeroMarket> markets = new ArrayList<>();
        byMarket.forEach((region, rows) -> {
            var ids = ids(rows);
            var listed = entries.findBySnapshotIdIn(ids);
            var own = listed.stream().filter(row -> row.getHeroId().equals(heroId)).toList();
            if (own.isEmpty()) {
                return;
            }
            var hero = series(rows, own, values.reviewedOf(heroId, ids)).getFirst();
            markets.add(new HeroRankingViews.HeroMarket(region, views(rows, listed), hero));
        });
        return new HeroRankingViews.HeroMarkets(markets);
    }

    private static List<UUID> ids(List<RankingSnapshotRow> rows) {
        return rows.stream().map(RankingSnapshotRow::getId).toList();
    }

    private static List<HeroRankingViews.PublishedSnapshot> views(List<RankingSnapshotRow> rows,
            Collection<RankingSnapshotHeroRow> listed) {
        var sizes = listed.stream()
                .collect(Collectors.groupingBy(RankingSnapshotHeroRow::getSnapshotId, Collectors.counting()));
        return rows.stream()
                .map(row -> PublishedHeroRankings.snapshot(row, sizes.getOrDefault(row.getId(), 0L).intValue()))
                .toList();
    }

    /** The heroes of the rows, each with one place per snapshot, in the order of their codes. */
    private List<HeroSeries> series(List<RankingSnapshotRow> rows, Collection<RankingSnapshotHeroRow> listed,
            Collection<ReviewedValue> reviewed) {
        Map<UUID, Integer> places = new HashMap<>();
        rows.forEach(row -> places.put(row.getId(), places.size()));

        Map<UUID, ReviewedValue[][]> grids = new LinkedHashMap<>();
        Map<UUID, RankingSnapshotHeroRow> latest = new HashMap<>();
        for (var row : listed) {
            grids.computeIfAbsent(row.getHeroId(), id -> new ReviewedValue[RankingMetric.values().length][rows.size()]);
            latest.merge(row.getHeroId(), row, (a, b) -> places.get(a.getSnapshotId()) > places.get(b.getSnapshotId())
                    ? a
                    : b);
        }
        for (var value : reviewed) {
            grids.get(value.getHeroId())[RankingMetric.valueOf(value.getMetric()).ordinal()][places
                    .get(value.getSnapshotId())] = value;
        }

        var codes = heroes.findAllById(grids.keySet()).stream()
                .collect(Collectors.toMap(HeroIdentity::getId, HeroIdentity::getCode));
        return grids.entrySet().stream()
                .map(entry -> new Row(entry.getKey(), codes.get(entry.getKey()), entry.getValue()))
                .sorted(Comparator.comparing(Row::code))
                .map(row -> row.view(latest.get(row.heroId()).getRoleOnScreen())).toList();
    }

    /** A hero's values by metric, then by the place of the snapshot. */
    private record Row(
            UUID heroId,
            String code,
            ReviewedValue[][] values
    ) {
        HeroSeries view(String role) {
            return new HeroSeries(heroId, code, role, list(RankingMetric.TIER, ReviewedValue::getTierValue),
                    numbers(RankingMetric.WIN_RATE), numbers(RankingMetric.PICK_RATE), numbers(RankingMetric.BAN_RATE),
                    numbers(RankingMetric.DAMAGE_DEALT), numbers(RankingMetric.KILLS), numbers(RankingMetric.GOLD),
                    numbers(RankingMetric.DAMAGE_TAKEN), numbers(RankingMetric.ASSISTS));
        }

        private List<@Nullable BigDecimal> numbers(RankingMetric metric) {
            return list(metric, ReviewedValue::getNumberValue);
        }

        private <T> List<@Nullable T> list(RankingMetric metric, Function<ReviewedValue, T> read) {
            List<@Nullable T> list = new ArrayList<>();
            for (var value : values[metric.ordinal()]) {
                list.add(value == null ? null : read.apply(value));
            }
            return list;
        }
    }
}
