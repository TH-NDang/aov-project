package com.wikiaov.community.community.internal.social.persistence;

import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

public interface CommunityMemberRepository extends JpaRepository<CommunityMember, UUID> {

    /** Adds the account, or keeps its row and takes the newer name. Native for ON CONFLICT. */
    @Modifying(flushAutomatically = true)
    @Query(value = """
            INSERT INTO community.member (id, actor, name, hidden, created_at)
            VALUES (:id, :actor, :name, false, :now)
            ON CONFLICT (actor) DO UPDATE SET name = EXCLUDED.name
            """, nativeQuery = true)
    int enlist(UUID id, String actor, String name, Instant now);

    Optional<CommunityMember> findByActor(String actor);

    List<CommunityMember> findByActorInAndHiddenFalse(Collection<String> actors);
}
