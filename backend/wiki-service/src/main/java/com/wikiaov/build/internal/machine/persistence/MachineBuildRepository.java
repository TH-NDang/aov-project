package com.wikiaov.build.internal.machine.persistence;

import com.wikiaov.build.internal.machine.domain.ReviewStatus;
import com.wikiaov.build.internal.machine.persistence.entity.MachineBuild;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface MachineBuildRepository extends JpaRepository<MachineBuild, UUID> {
    List<MachineBuild> findByRunId(UUID runId);

    Optional<MachineBuild> findByIdAndRunId(UUID id, UUID runId);

    List<MachineBuild> findByRunIdAndIdIn(UUID runId, Collection<UUID> ids);

    List<MachineBuild> findByHeroIdAndStatus(UUID heroId, ReviewStatus status);

    @Query("""
            select b.runId as runId, b.status as status, count(b) as builds from MachineBuild b
            where b.runId in :runIds group by b.runId, b.status
            """)
    List<StatusCount> countByStatus(Collection<UUID> runIds);

    /** How many builds of a run have one review status. */
    interface StatusCount {
        UUID getRunId();

        ReviewStatus getStatus();

        long getBuilds();
    }
}
