package com.wikiaov.community.community.internal.social.persistence;

import java.util.Collection;
import java.util.List;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

/**
 * Comments of posts. A visible comment is not hidden and, when it answers another, answers one that is not hidden
 * either: hiding a comment takes its replies out of the lists and the counts with it.
 */
public interface CommunityCommentRepository extends JpaRepository<CommunityComment, UUID> {

    String VISIBLE = """
            c.hidden = false and (c.parentId is null or exists (
                select p.id from CommunityComment p where p.id = c.parentId and p.hidden = false))
            """;

    @Query(value = "select c from CommunityComment c where c.postId = :postId and " + VISIBLE
            + " order by c.createdAt asc, c.id asc", countQuery = "select count(c) from CommunityComment c where c.postId = :postId and "
                    + VISIBLE)
    Page<CommunityComment> findVisible(UUID postId, Pageable pageable);

    @Query("select count(c) from CommunityComment c where c.postId = :postId and " + VISIBLE)
    long countVisible(UUID postId);

    @Query("select c.postId as postId, count(c) as comments from CommunityComment c where c.postId in :posts and "
            + VISIBLE + " group by c.postId")
    List<CommentCount> countByPosts(Collection<UUID> posts);

    /** Visible comments an account wrote as itself under published posts, newest first. */
    @Query(value = "select c from CommunityComment c where c.actor = :actor and c.asPage = false and " + VISIBLE
            + " and exists (select p.id from CommunityPost p where p.id = c.postId and p.status = PUBLISHED)"
            + " order by c.createdAt desc, c.id", countQuery = "select count(c) from CommunityComment c where c.actor = :actor"
                    + " and c.asPage = false and " + VISIBLE
                    + " and exists (select p.id from CommunityPost p where p.id = c.postId and p.status = PUBLISHED)")
    Page<CommunityComment> writtenBy(String actor, Pageable pageable);

    /** Visible comments an account wrote as itself under published posts. */
    @Query("select count(c) from CommunityComment c where c.actor = :actor and c.asPage = false and " + VISIBLE
            + " and exists (select p.id from CommunityPost p where p.id = c.postId and p.status = PUBLISHED)")
    long countWrittenBy(String actor);

    interface CommentCount {
        UUID getPostId();

        long getComments();
    }
}
