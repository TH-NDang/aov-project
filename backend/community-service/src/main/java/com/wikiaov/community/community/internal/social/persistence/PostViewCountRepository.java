package com.wikiaov.community.community.internal.social.persistence;

import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

public interface PostViewCountRepository extends JpaRepository<PostViewCount, UUID> {

    /** Counts one more view, so readers at the same moment need no lock on the post. Native for ON CONFLICT. */
    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query(value = """
            INSERT INTO community.post_view_count AS counted (post_id, views) VALUES (:postId, 1)
            ON CONFLICT (post_id) DO UPDATE SET views = counted.views + 1
            """, nativeQuery = true)
    int add(UUID postId);
}
