package com.wikiaov.hero.internal.application.response;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

/** Responses for in-game ranking snapshots (ADR-025). */
public final class HeroRankingViews {
    private HeroRankingViews() {
    }

    /** A snapshot as listed, with how many of its values still wait for review. */
    public record Summary(
            UUID id,
            String code,
            String regionCode,
            String modeCode,
            String modeLabel,
            String periodLabel,
            Instant capturedAt,
            String sourceTimeZone,
            Instant confirmedAt,
            int heroCount,
            int valueCount,
            int needsReviewCount,
            long version
    ) {
    }

    public record Detail(
            UUID id,
            String code,
            String regionCode,
            String modeCode,
            String modeLabel,
            String periodLabel,
            Instant capturedAt,
            String sourceTimeZone,
            Instant confirmedAt,
            int heroCount,
            int valueCount,
            int needsReviewCount,
            long version,
            String sourceRun,
            String sourceNote,
            Instant createdAt,
            List<Image> images,
            List<HeroEntry> heroes
    ) {
    }

    public record Image(
            String imageId,
            String board,
            int pageNo,
            String fileName,
            int width,
            int height
    ) {
    }

    public record HeroEntry(
            UUID heroId,
            String heroCode,
            String nameOnScreen,
            String roleOnScreen,
            Integer ratesPosition,
            Integer figuresPosition,
            List<Value> values
    ) {
    }

    public record Value(
            String metric,
            BigDecimal number,
            String tier,
            String readText,
            boolean needsReview,
            String note,
            Source source,
            Instant reviewedAt,
            long version
    ) {
    }

    public record Source(
            String imageId,
            int x,
            int y,
            int width,
            int height
    ) {
    }

    public record Reviewed(
            Value value,
            Summary snapshot
    ) {
    }

    /**
     * What readers see of one hero in the latest confirmed snapshot of a market and mode (ADR-029). Both parts are null
     * when no snapshot is confirmed; the entry is null when the snapshot lacks the hero.
     */
    public record Published(
            PublishedSnapshot snapshot,
            PublishedEntry entry
    ) {
    }

    public record PublishedSnapshot(
            String code,
            String regionCode,
            String modeCode,
            String modeLabel,
            String periodLabel,
            Instant capturedAt,
            String sourceTimeZone,
            int heroes
    ) {
    }

    /** Values still waiting for review are null and have no rank. */
    public record PublishedEntry(
            UUID heroId,
            String heroCode,
            String tier,
            BigDecimal winRate,
            BigDecimal pickRate,
            BigDecimal banRate,
            List<Figure> figures
    ) {
    }

    /**
     * The whole board readers see in the latest confirmed snapshot of a market and mode: every hero the single-hero
     * read gives an entry, in the order of the rates board. The snapshot is null and the list empty when no snapshot
     * is confirmed.
     */
    public record PublishedBoard(
            PublishedSnapshot snapshot,
            List<PublishedRates> entries
    ) {
    }

    /** One hero's tier and rates on the board, as its single-hero entry shows them; values waiting for review are null. */
    public record PublishedRates(
            UUID heroId,
            String heroCode,
            String tier,
            BigDecimal winRate,
            BigDecimal pickRate,
            BigDecimal banRate
    ) {
    }

    /** A per-match figure and its rank among the snapshot's heroes that have it, highest first. */
    public record Figure(
            String metric,
            BigDecimal value,
            Integer rank,
            int of
    ) {
    }

    /**
     * A market's confirmed snapshots of a mode in the order they were captured, with every hero's values across them
     * (ADR-068), so readers can compare any two. {@code markets} names every market that has such snapshots.
     */
    public record PublishedSeries(
            List<Market> markets,
            List<PublishedSnapshot> snapshots,
            List<HeroSeries> heroes
    ) {
    }

    /** A market with confirmed snapshots of the mode: how many, and when the latest was captured. */
    public record Market(
            String regionCode,
            int snapshots,
            Instant latestAt
    ) {
    }

    /**
     * One hero across the snapshots of a series: every list has one place per snapshot, in the same order, and null
     * where the snapshot lacks the hero or the value waits for review. The role is the one the latest snapshot that
     * lists the hero shows.
     */
    public record HeroSeries(
            UUID heroId,
            String heroCode,
            String role,
            List<String> tier,
            List<BigDecimal> winRate,
            List<BigDecimal> pickRate,
            List<BigDecimal> banRate,
            List<BigDecimal> damageDealt,
            List<BigDecimal> kills,
            List<BigDecimal> gold,
            List<BigDecimal> damageTaken,
            List<BigDecimal> assists
    ) {
    }

    /** One hero in every market whose confirmed snapshots list it. */
    public record HeroMarkets(
            List<HeroMarket> markets
    ) {
    }

    /** The hero's values across one market's snapshots, oldest first. */
    public record HeroMarket(
            String regionCode,
            List<PublishedSnapshot> snapshots,
            HeroSeries hero
    ) {
    }
}
