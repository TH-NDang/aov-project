package com.wikiaov.community.community.internal.social.persistence;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

/** Reads the views of posts by day (ADR-093), of the posts Admin's desk lists: never a draft. */
public interface PostViewDayRepository extends JpaRepository<PostViewDay, PostViewDay.Key> {

    interface DayViews {
        LocalDate getDay();

        long getViews();
    }

    interface RankedPost {
        UUID getPostId();

        long getViews();
    }

    /** A writer, named by the post of theirs that was read the most on one day. */
    interface RankedWriter {
        UUID getPostId();

        long getPosts();

        long getViews();
    }

    /** The first day anything was counted. */
    @Query("select min(d.day) from PostViewDay d")
    Optional<LocalDate> firstDay();

    /** The views of each day that has any, of one post or, with {@code postId} null, of all. */
    @Query("""
            select d.day as day, sum(d.views) as views from PostViewDay d
            where d.day >= :from and (:postId is null or d.postId = :postId)
            group by d.day
            """)
    List<DayViews> daily(LocalDate from, @Nullable UUID postId);

    /** The posts read since {@code from}, the most read first. */
    @Query(value = """
            select d.postId as postId, sum(d.views) as views from PostViewDay d join CommunityPost p on p.id = d.postId
              left join PageRecord g on g.id = p.pageId
            where d.day >= :from and p.status <> DRAFT and (p.pageId is null or g.publishedContent is not null)
            group by d.postId, p.createdAt
            order by sum(d.views) desc, p.createdAt desc, d.postId
            """, countQuery = """
            select count(distinct d.postId) from PostViewDay d join CommunityPost p on p.id = d.postId
              left join PageRecord g on g.id = p.pageId
            where d.day >= :from and p.status <> DRAFT and (p.pageId is null or g.publishedContent is not null)
            """)
    Page<RankedPost> ranked(LocalDate from, Pageable pageable);

    /**
     * The pages and members whose posts were read the most since {@code from}. A post speaks for its page or for the
     * account that wrote it. Native for picking one post of each.
     */
    @Query(value = """
            SELECT (array_agg(d.post_id ORDER BY d.views DESC, d.post_id))[1] AS "postId",
              count(DISTINCT d.post_id) AS posts, sum(d.views) AS views
            FROM community.post_view_day d JOIN community.post p ON p.id = d.post_id
              LEFT JOIN community.page g ON g.id = p.page_id
            WHERE d.day >= :from AND p.status <> 'DRAFT' AND (p.page_id IS NULL OR g.published_content IS NOT NULL)
            GROUP BY CASE WHEN p.as_page THEN CAST(p.page_id AS TEXT) ELSE p.actor END
            ORDER BY sum(d.views) DESC, 1
            LIMIT :most
            """, nativeQuery = true)
    List<RankedWriter> writers(LocalDate from, int most);
}
