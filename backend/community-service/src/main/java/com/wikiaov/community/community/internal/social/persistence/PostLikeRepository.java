package com.wikiaov.community.community.internal.social.persistence;

import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

public interface PostLikeRepository extends JpaRepository<PostLike, UUID> {

    /**
     * Gives the account's reaction to the post, replacing the one it gave before, so concurrent repeats need no page
     * lock. Native for ON CONFLICT.
     */
    @Modifying(flushAutomatically = true)
    @Query(value = """
            INSERT INTO community.post_like (id, post_id, actor, reaction, created_at)
            VALUES (:id, :postId, :actor, :reaction, now())
            ON CONFLICT (post_id, actor) DO UPDATE SET reaction = EXCLUDED.reaction
            """, nativeQuery = true)
    int react(UUID id, UUID postId, String actor, String reaction);

    @Modifying(flushAutomatically = true)
    @Query("delete from PostLike l where l.postId = :postId and l.actor = :actor")
    int unlike(UUID postId, String actor);

    @Query("""
            select l.postId as target, l.reaction as reaction, count(l) as count from PostLike l
            where l.postId in :posts group by l.postId, l.reaction
            """)
    List<ReactionCount> countReactions(Collection<UUID> posts);

    /**
     * The likes given on each day of Vietnam's calendar that has any and still standing, of one post or, with
     * {@code postId} null, of all. Native for the time zone.
     */
    @Query(value = """
            SELECT CAST(created_at AT TIME ZONE 'Asia/Ho_Chi_Minh' AS DATE) AS day, count(*) AS amount
            FROM community.post_like
            WHERE created_at >= :from AND (CAST(:postId AS UUID) IS NULL OR post_id = :postId)
            GROUP BY 1
            """, nativeQuery = true)
    List<PostViewDayRepository.DayAmount> daily(Instant from, @Nullable UUID postId);

    /** Reactions given to the account's own published posts. */
    @Query("""
            select count(l) from PostLike l, CommunityPost p
            where p.id = l.postId and p.actor = :actor and p.pageId is null and p.status = PUBLISHED
            """)
    long countOnPostsOf(String actor);

    @Query("select l.postId as target, l.reaction as reaction from PostLike l where l.actor = :actor and l.postId in :posts")
    List<ReaderReaction> reactionsOf(String actor, Collection<UUID> posts);
}
