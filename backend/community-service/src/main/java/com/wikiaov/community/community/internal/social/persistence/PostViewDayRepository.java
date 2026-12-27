package com.wikiaov.community.community.internal.social.persistence;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

/** Reads the views of posts by day (ADR-093). */
public interface PostViewDayRepository extends JpaRepository<PostViewDay, PostViewDay.Key> {

    /** What was counted on one day of Vietnam's calendar. */
    interface DayAmount {
        LocalDate getDay();

        long getAmount();
    }

    /** A writer, named by the post of theirs that had the most. */
    interface RankedWriter {
        UUID getPostId();

        long getPosts();

        long getAmount();
    }

    /** The first day anything was counted. */
    @Query("select min(d.day) from PostViewDay d")
    Optional<LocalDate> firstDay();

    /** The views of each day that has any, of one post or, with {@code postId} null, of all. */
    @Query("""
            select d.day as day, sum(d.views) as amount from PostViewDay d
            where d.day >= :from and (:postId is null or d.postId = :postId)
            group by d.day
            """)
    List<DayAmount> daily(LocalDate from, @Nullable UUID postId);

    /**
     * The pages and members whose posts had the most views or likes, whichever {@code measure} names, since {@code day},
     * which began at {@code from}. A post speaks for its page or for the account that wrote it; a draft and a post of a
     * withdrawn page are left out, as on Admin's desk. Native for picking one post of each.
     */
    @Query(value = """
            WITH counted AS (
              SELECT post_id, sum(views) AS amount FROM community.post_view_day
              WHERE :measure = 'VIEWS' AND day >= :day GROUP BY post_id
              UNION ALL
              SELECT post_id, count(*) FROM community.post_like
              WHERE :measure = 'LIKES' AND created_at >= :from GROUP BY post_id)
            SELECT (array_agg(c.post_id ORDER BY c.amount DESC, c.post_id))[1] AS "postId", count(*) AS posts,
              sum(c.amount) AS amount
            FROM counted c JOIN community.post p ON p.id = c.post_id LEFT JOIN community.page g ON g.id = p.page_id
            WHERE p.status <> 'DRAFT' AND (p.page_id IS NULL OR g.published_content IS NOT NULL)
            GROUP BY CASE WHEN p.as_page THEN CAST(p.page_id AS TEXT) ELSE p.actor END
            ORDER BY sum(c.amount) DESC, 1
            LIMIT :most
            """, nativeQuery = true)
    List<RankedWriter> writers(String measure, LocalDate day, Instant from, int most);
}
