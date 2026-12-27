package com.wikiaov.community.community.internal.history.persistence;

import com.wikiaov.community.community.internal.history.domain.HistoryKind;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

public interface HistoryEntryRepository extends JpaRepository<HistoryEntry, UUID> {

    /** Puts what the account saw at the top of its history, adding it the first time. Native for ON CONFLICT. */
    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query(value = """
            INSERT INTO community.history_entry (id, actor, kind, subject, seen_at)
            VALUES (:id, :actor, :kind, :subject, now())
            ON CONFLICT (actor, kind, subject) DO UPDATE SET seen_at = EXCLUDED.seen_at
            """, nativeQuery = true)
    int see(UUID id, String actor, String kind, String subject);

    Optional<HistoryEntry> findByActorAndKindAndSubject(String actor, HistoryKind kind, String subject);

    /** What the account saw, the latest first; {@code kind} null keeps both kinds. */
    @Query("""
            select h from HistoryEntry h where h.actor = :actor and (:kind is null or h.kind = :kind)
            order by h.seenAt desc, h.id
            """)
    Page<HistoryEntry> seen(String actor, @Nullable HistoryKind kind, Pageable pageable);

    List<HistoryEntry> findByActorAndKindOrderBySeenAtDescIdAsc(String actor, HistoryKind kind, Pageable pageable);

    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query("delete from HistoryEntry h where h.actor = :actor and h.kind = :kind and h.subject = :subject")
    int forget(String actor, HistoryKind kind, String subject);

    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query("delete from HistoryEntry h where h.actor = :actor")
    int forgetAll(String actor);

    /** Lets go of all but the account's latest {@code kept} entries. Native for OFFSET in a subquery. */
    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query(value = """
            DELETE FROM community.history_entry WHERE id IN (
              SELECT id FROM community.history_entry WHERE actor = :actor ORDER BY seen_at DESC, id OFFSET :kept)
            """, nativeQuery = true)
    int trim(String actor, int kept);
}
