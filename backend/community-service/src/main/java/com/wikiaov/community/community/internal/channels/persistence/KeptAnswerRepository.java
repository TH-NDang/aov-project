package com.wikiaov.community.community.internal.channels.persistence;

import java.time.Instant;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

public interface KeptAnswerRepository extends JpaRepository<KeptAnswerRecord, String> {

    /**
     * Keeps the answer unless a newer one is there: two services run side by side during a deployment. In a transaction
     * of its own, as what asked for the answer may only read. Native for ON CONFLICT.
     */
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    @Modifying
    @Query(value = """
            INSERT INTO community.kept_youtube_answer (name, answer, read_at) VALUES (:name, :answer, :readAt)
            ON CONFLICT (name) DO UPDATE SET answer = EXCLUDED.answer, read_at = EXCLUDED.read_at
            WHERE kept_youtube_answer.read_at <= EXCLUDED.read_at
            """, nativeQuery = true)
    int keep(String name, String answer, Instant readAt);
}
