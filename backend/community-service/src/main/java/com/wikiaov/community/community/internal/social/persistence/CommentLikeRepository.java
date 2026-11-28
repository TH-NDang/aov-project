package com.wikiaov.community.community.internal.social.persistence;

import java.util.Collection;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

public interface CommentLikeRepository extends JpaRepository<CommentLike, UUID> {

    /** Adds the like unless the account already liked the comment. Native for ON CONFLICT. */
    @Modifying(flushAutomatically = true)
    @Query(value = """
            INSERT INTO community.comment_like (id, comment_id, actor, created_at)
            VALUES (:id, :commentId, :actor, now())
            ON CONFLICT (comment_id, actor) DO NOTHING
            """, nativeQuery = true)
    int like(UUID id, UUID commentId, String actor);

    @Modifying(flushAutomatically = true)
    @Query("delete from CommentLike l where l.commentId = :commentId and l.actor = :actor")
    int unlike(UUID commentId, String actor);

    long countByCommentId(UUID commentId);

    @Query("select l.commentId as commentId, count(l) as likes from CommentLike l where l.commentId in :comments "
            + "group by l.commentId")
    List<LikeCount> countByComments(Collection<UUID> comments);

    @Query("select l.commentId from CommentLike l where l.actor = :actor and l.commentId in :comments")
    Set<UUID> likedBy(String actor, Collection<UUID> comments);

    interface LikeCount {
        UUID getCommentId();

        long getLikes();
    }
}
