package com.wikiaov.community.community.internal.social.persistence;

import java.time.LocalDate;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

public interface PostViewCountRepository extends JpaRepository<PostViewCount, UUID> {

    /**
     * Counts one more view, in all and on its day, so readers at the same moment need no lock on the post. Native for ON
     * CONFLICT.
     */
    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query(value = """
            WITH total AS (
              INSERT INTO community.post_view_count AS counted (post_id, views) VALUES (:postId, 1)
              ON CONFLICT (post_id) DO UPDATE SET views = counted.views + 1)
            INSERT INTO community.post_view_day AS counted (post_id, day, views) VALUES (:postId, :day, 1)
            ON CONFLICT (post_id, day) DO UPDATE SET views = counted.views + 1
            """, nativeQuery = true)
    int add(UUID postId, LocalDate day);
}
