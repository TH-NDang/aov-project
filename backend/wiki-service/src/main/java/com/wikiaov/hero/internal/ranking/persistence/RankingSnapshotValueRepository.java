package com.wikiaov.hero.internal.ranking.persistence;

import com.wikiaov.hero.internal.ranking.persistence.entity.RankingSnapshotValueRow;
import java.math.BigDecimal;
import java.util.Collection;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface RankingSnapshotValueRepository
        extends
            JpaRepository<RankingSnapshotValueRow, RankingSnapshotValueRow.Key> {
    List<RankingSnapshotValueRow> findBySnapshotId(UUID snapshotId);

    long countBySnapshotIdAndNeedsReviewTrue(UUID snapshotId);

    /** The values readers may see in these snapshots, without their evidence. */
    @Query("select v.snapshotId as snapshotId, v.heroId as heroId, v.metric as metric, v.numberValue as numberValue, "
            + "v.tierValue as tierValue from RankingSnapshotValueRow v "
            + "where v.snapshotId in :snapshotIds and v.needsReview = false")
    List<ReviewedValue> reviewed(Collection<UUID> snapshotIds);

    /** The same for one hero or form. */
    @Query("select v.snapshotId as snapshotId, v.heroId as heroId, v.metric as metric, v.numberValue as numberValue, "
            + "v.tierValue as tierValue from RankingSnapshotValueRow v "
            + "where v.heroId = :heroId and v.snapshotId in :snapshotIds and v.needsReview = false")
    List<ReviewedValue> reviewedOf(UUID heroId, Collection<UUID> snapshotIds);

    @Query("select v.snapshotId as snapshotId, count(v) as total, "
            + "sum(case when v.needsReview = true then 1 else 0 end) as needsReview "
            + "from RankingSnapshotValueRow v where v.snapshotId in :snapshotIds group by v.snapshotId")
    List<ValueCount> countBySnapshot(Collection<UUID> snapshotIds);

    interface ReviewedValue {
        UUID getSnapshotId();

        UUID getHeroId();

        String getMetric();

        BigDecimal getNumberValue();

        String getTierValue();
    }

    interface ValueCount {
        UUID getSnapshotId();

        long getTotal();

        long getNeedsReview();
    }
}
