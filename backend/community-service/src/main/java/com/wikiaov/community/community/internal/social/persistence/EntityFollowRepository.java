package com.wikiaov.community.community.internal.social.persistence;

import com.wikiaov.community.community.internal.domain.FollowKind;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

/** Follows of competitions, teams, players, people and heroes that have no page to follow. */
public interface EntityFollowRepository extends JpaRepository<EntityFollow, UUID> {

    /** Adds the follow unless the account already has it. Native for ON CONFLICT. */
    @Modifying(flushAutomatically = true)
    @Query(value = """
            INSERT INTO community.entity_follow (id, kind, entity_id, actor, created_at)
            VALUES (:id, :kind, :entityId, :actor, now())
            ON CONFLICT (kind, entity_id, actor) DO NOTHING
            """, nativeQuery = true)
    int follow(UUID id, String kind, UUID entityId, String actor);

    @Modifying(flushAutomatically = true)
    @Query("delete from EntityFollow f where f.kind = :kind and f.entityId = :entityId and f.actor = :actor")
    int unfollow(FollowKind kind, UUID entityId, String actor);

    boolean existsByKindAndEntityIdAndActor(FollowKind kind, UUID entityId, String actor);

    long countByKindAndEntityId(FollowKind kind, UUID entityId);

    /** What the account follows, the latest first. */
    Page<EntityFollow> findByActorOrderByCreatedAtDescIdAsc(String actor, Pageable pageable);

    /**
     * Turns the follows of a team, player or person into follows of the page now published for it; an account that
     * already follows the page keeps one follow.
     */
    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query(value = """
            INSERT INTO community.follow (id, page_id, actor)
            SELECT gen_random_uuid(), :pageId, actor FROM community.entity_follow
            WHERE kind = :kind AND entity_id = :entityId
            ON CONFLICT (page_id, actor) DO NOTHING
            """, nativeQuery = true)
    int copyToPage(String kind, UUID entityId, UUID pageId);

    @Modifying(flushAutomatically = true)
    @Query("delete from EntityFollow f where f.kind = :kind and f.entityId = :entityId")
    int deleteAllOf(FollowKind kind, UUID entityId);
}
