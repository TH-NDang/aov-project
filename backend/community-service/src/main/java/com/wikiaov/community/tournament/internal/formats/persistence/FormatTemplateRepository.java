package com.wikiaov.community.tournament.internal.formats.persistence;

import jakarta.persistence.LockModeType;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;

public interface FormatTemplateRepository extends JpaRepository<FormatTemplateRecord, UUID> {
    List<FormatTemplateRecord> findAllByOrderByNameAscIdAsc();

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    Optional<FormatTemplateRecord> findWithLockById(UUID id);

    /** The tournaments, not deleted, whose draft plan remembers a shared format. */
    @Query(nativeQuery = true, value = """
        SELECT p.id
          FROM tournament.competition_plan p
          JOIN tournament.tournament t ON t.id = p.id
         WHERE jsonb_typeof(p.content -> 'formatTemplate') = 'object'
           AND t.deleted_at IS NULL
        """)
    List<UUID> remembering();
}
