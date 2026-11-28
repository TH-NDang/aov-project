package com.wikiaov.community.community.internal.social.persistence;

import java.util.Collection;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

public interface CommentLikeRepository extends JpaRepository<CommentLike, UUID> {

    /** Gives the account's reaction to the comment, replacing the one it gave before. Native for ON CONFLICT. */
    @Modifying(flushAutomatically = true)
    @Query(value = """
            INSERT INTO community.comment_like (id, comment_id, actor, reaction, created_at)
            VALUES (:id, :commentId, :actor, :reaction, now())
            ON CONFLICT (comment_id, actor) DO UPDATE SET reaction = EXCLUDED.reaction
            """, nativeQuery = true)
    int react(UUID id, UUID commentId, String actor, String reaction);

    @Modifying(flushAutomatically = true)
    @Query("delete from CommentLike l where l.commentId = :commentId and l.actor = :actor")
    int unlike(UUID commentId, String actor);

    @Query("""
            select l.commentId as target, l.reaction as reaction, count(l) as count from CommentLike l
            where l.commentId in :comments group by l.commentId, l.reaction
            """)
    List<ReactionCount> countReactions(Collection<UUID> comments);

    /** Reactions given to the comments the account wrote as itself and that are on show. */
    @Query("""
            select count(l) from CommentLike l, CommunityComment c
            where c.id = l.commentId and c.actor = :actor and c.asPage = false and c.hidden = false
            """)
    long countOnCommentsOf(String actor);

    @Query("""
            select l.commentId as target, l.reaction as reaction from CommentLike l
            where l.actor = :actor and l.commentId in :comments
            """)
    List<ReaderReaction> reactionsOf(String actor, Collection<UUID> comments);
}
