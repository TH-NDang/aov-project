package com.wikiaov.hero.internal.ranking.persistence;

import com.wikiaov.hero.internal.ranking.persistence.entity.RankingSnapshotRow;
import jakarta.persistence.LockModeType;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.domain.Limit;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;

public interface RankingSnapshotRepository
        extends
            JpaRepository<RankingSnapshotRow, UUID>,
            JpaSpecificationExecutor<RankingSnapshotRow> {
    boolean existsByCode(String code);

    /** The snapshot readers see: the latest one an editor confirmed for the market and mode. */
    Optional<RankingSnapshotRow> findFirstByRegionCodeAndModeCodeAndConfirmedAtIsNotNullOrderByCapturedAtDescIdAsc(
            String regionCode, String modeCode);

    /** A market's confirmed snapshots, newest first (ADR-068). */
    List<RankingSnapshotRow> findByRegionCodeAndModeCodeAndConfirmedAtIsNotNullOrderByCapturedAtDescIdAsc(
            String regionCode, String modeCode, Limit limit);

    /** Every market's confirmed snapshots of a mode, newest first. */
    List<RankingSnapshotRow> findByModeCodeAndConfirmedAtIsNotNullOrderByCapturedAtDescIdAsc(String modeCode);

    /** The markets that have confirmed snapshots of a mode. */
    @Query("select s.regionCode as regionCode, count(s) as total, max(s.capturedAt) as latestAt "
            + "from RankingSnapshotRow s where s.modeCode = :mode and s.confirmedAt is not null "
            + "group by s.regionCode order by s.regionCode")
    List<ConfirmedMarket> confirmedMarkets(String mode);

    /** Serializes review writes on one snapshot, so its open review count cannot change under a confirmation. */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select s from RankingSnapshotRow s where s.id = :id")
    Optional<RankingSnapshotRow> lockById(UUID id);

    static Specification<RankingSnapshotRow> matching(String region, String mode) {
        return (root, query, builder) -> builder.and(
                region == null ? builder.conjunction() : builder.equal(root.get("regionCode"), region),
                mode == null ? builder.conjunction() : builder.equal(root.get("modeCode"), mode));
    }

    interface ConfirmedMarket {
        String getRegionCode();

        long getTotal();

        Instant getLatestAt();
    }
}
