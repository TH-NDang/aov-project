package com.wikiaov.community.tournament.internal.tiers.persistence;

import java.time.Instant;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

public interface TierAssessmentRepository extends JpaRepository<TierAssessmentRecord, UUID> {
    /**
     * Writes the tiers worked out into the tournaments that stand in another one, except where an editor pinned a tier
     * or has just made the tournament a contest of single players, which has none.
     * The version and the day of change stay, as no person changed anything: an editor with the tournament open can still
     * save, and the save keeps the tier written here. Native: changes one field of the jsonb content.
     */
    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query(value = """
        UPDATE tournament.tournament t
           SET content = jsonb_set(t.content, '{tier}', to_jsonb(CAST(a.tier AS text)))
          FROM tournament.tier_assessment a
         WHERE a.tournament_id = t.id AND t.content #> '{tierPin,tier}' IS NULL
           AND t.content ->> 'competitionType' IS DISTINCT FROM 'SOLO'
           AND t.content ->> 'tier' IS DISTINCT FROM a.tier
        """, nativeQuery = true)
    int writeTiers();

    /**
     * The same for the copies readers see, whose tier an editor pinned only once the pin is published. The time is kept,
     * so answers held in memory are read again. Native: changes one field of the jsonb copy.
     */
    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query(value = """
        WITH written AS (
            UPDATE tournament.competition_plan p
               SET published_snapshot = jsonb_set(p.published_snapshot, '{tournament,tier}',
                                                  to_jsonb(CAST(a.tier AS text)))
              FROM tournament.tier_assessment a
             WHERE a.tournament_id = p.id AND p.published_snapshot IS NOT NULL
               AND p.published_snapshot #> '{tournament,tierPin,tier}' IS NULL
               AND p.published_snapshot #>> '{tournament,tier}' IS DISTINCT FROM a.tier
            RETURNING p.id)
        UPDATE tournament.tier_assessment a SET applied_at = :now FROM written WHERE a.tournament_id = written.id
        """, nativeQuery = true)
    int publishTiers(Instant now);
}
