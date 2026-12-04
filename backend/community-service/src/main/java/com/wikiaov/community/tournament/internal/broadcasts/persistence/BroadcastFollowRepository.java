package com.wikiaov.community.tournament.internal.broadcasts.persistence;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface BroadcastFollowRepository extends JpaRepository<BroadcastFollowRecord, UUID> {
    /**
     * Tournaments with a plan that are played between {@code from} and {@code to}, not in the trash and not switched
     * off. Native: the days live in the tournament's jsonb content.
     */
    @Query(value = """
        SELECT t.id FROM tournament.tournament t
          JOIN tournament.competition_plan p ON p.id = t.id
          LEFT JOIN tournament.broadcast_follow f ON f.tournament_id = t.id
         WHERE t.deleted_at IS NULL AND coalesce(f.enabled, true)
           AND t.content->>'startsOn' IS NOT NULL
           AND cast(t.content->>'startsOn' AS date) <= :to
           AND cast(coalesce(t.content->>'endsOn', t.content->>'startsOn') AS date) >= :from
         ORDER BY cast(t.content->>'startsOn' AS date), t.id
        """, nativeQuery = true)
    List<UUID> playedBetween(LocalDate from, LocalDate to);
}
