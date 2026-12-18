package com.wikiaov.community.community.internal.social.persistence;

import com.wikiaov.community.community.internal.domain.PostStatus;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface CommunityPostRepository extends JpaRepository<CommunityPost, UUID> {
    @Query("select p from CommunityPost p where p.pageId = :pageId and (p.status = PUBLISHED or (p.actor = :actor and p.status = DRAFT)) order by p.createdAt desc")
    Page<CommunityPost> visibleTo(UUID pageId, String actor,
            Pageable page);

    Page<CommunityPost> findByPageIdAndStatusOrderByCreatedAtDesc(UUID pageId, PostStatus status, Pageable pageable);

    /** A page's published posts with its pinned post first; {@code kind} null keeps every kind. */
    @Query("""
            select p from CommunityPost p where p.pageId = :pageId and p.status = PUBLISHED
            and (:kind is null or p.kind = :kind)
            order by case when p.pinnedAt is null then 1 else 0 end, p.createdAt desc
            """)
    Page<CommunityPost> pagePosts(UUID pageId, String kind, Pageable pageable);

    Optional<CommunityPost> findByPageIdAndPinnedAtIsNotNull(UUID pageId);

    /** Native: looks for the image path in the text of the jsonb image list. */
    @Query(value = "select count(*) from community.post where cast(image_urls as text) like concat('%/', :id, '/%')", nativeQuery = true)
    long countMedia(String id);

    /** Native: finds image paths in the jsonb image lists with a PostgreSQL regular expression. */
    @Query(value = """
        SELECT pairs.asset FROM (
        SELECT DISTINCT found.owner, lower(m[2]) AS asset FROM (
            SELECT id AS owner, image_urls AS body FROM community.post
        ) found, LATERAL regexp_matches(CAST(found.body AS text), '/(assets|media)/([0-9a-fA-F-]{36})/', 'g') m
        ) pairs
        """, nativeQuery = true)
    List<String> allMedia();

    @Query("select p from CommunityPost p where p.pageId = :pageId and (p.asPage = true or p.status <> DRAFT) order by p.createdAt desc")
    Page<CommunityPost> findByPageIdOrderByCreatedAtDesc(UUID pageId, Pageable pageable);

    /**
     * Published posts of published pages and of members, newest first; circuits have none. {@code follower} limits
     * them to the pages and members that account follows and {@code kind} to one post kind.
     */
    @Query("""
            select p from CommunityPost p left join PageRecord g on g.id = p.pageId
            where p.status = PUBLISHED and (p.pageId is null or (g.publishedContent is not null and g.kind <> CIRCUIT))
              and (:follower is null or exists (
                select 1 from PageFollow f where f.pageId = p.pageId and f.actor = :follower) or exists (
                select 1 from MemberFollow mf, CommunityMember m
                where p.pageId is null and m.actor = p.actor and mf.memberId = m.id and mf.actor = :follower))
              and (:kind is null or p.kind = :kind)
            order by p.createdAt desc, p.id
            """)
    Page<CommunityPost> published(@Nullable String follower, @Nullable String kind, Pageable pageable);

    /**
     * The posts of {@link #published} whose title and text hold every word of {@code query}, in any order, accents and
     * case aside ({@code word_match_rank} of V051): a title or text that starts with the search comes first, then one
     * where it starts a word, then the posts holding each word, the newest first among equals. {@code published} and
     * {@code circuit} are the names of the published status and of the circuit kind. Native: ranks with the SQL search
     * functions.
     */
    @Query(value = """
            SELECT p.* FROM community.post p
            LEFT JOIN community.page g ON g.id = p.page_id
            CROSS JOIN LATERAL (
              SELECT tournament.word_match_rank(tournament.search_key(:query), p.search_names) AS match) m
            WHERE p.status = :published AND (p.page_id IS NULL OR (g.published_content IS NOT NULL AND g.kind <> :circuit))
              AND (:kind IS NULL OR p.kind = :kind)
              AND m.match < 6
            ORDER BY m.match, p.created_at DESC, p.id
            """, countQuery = """
            SELECT count(*) FROM community.post p
            LEFT JOIN community.page g ON g.id = p.page_id
            WHERE p.status = :published AND (p.page_id IS NULL OR (g.published_content IS NOT NULL AND g.kind <> :circuit))
              AND (:kind IS NULL OR p.kind = :kind)
              AND tournament.word_match_rank(tournament.search_key(:query), p.search_names) < 6
            """, nativeQuery = true)
    Page<CommunityPost> search(String query, @Nullable String kind, String published, String circuit,
            Pageable pageable);

    /** The posts an account published as itself, newest first. */
    @Query(value = """
            select p from CommunityPost p where p.pageId is null and p.actor = :actor and p.status = PUBLISHED
            order by p.createdAt desc, p.id
            """, countQuery = """
            select count(p) from CommunityPost p where p.pageId is null and p.actor = :actor and p.status = PUBLISHED
            """)
    Page<CommunityPost> writtenBy(String actor, Pageable pageable);

    /** The account's own posts with its drafts among them, newest first; others never see its drafts. */
    @Query(value = """
            select p from CommunityPost p where p.pageId is null and p.actor = :actor and p.status <> HIDDEN
            order by p.createdAt desc, p.id
            """, countQuery = """
            select count(p) from CommunityPost p where p.pageId is null and p.actor = :actor and p.status <> HIDDEN
            """)
    Page<CommunityPost> ownPosts(String actor, Pageable pageable);

    /** Published posts the account reacted to, on published pages or of members, the latest reaction first. */
    @Query(value = """
            select p from CommunityPost p join PostLike l on l.postId = p.id left join PageRecord g on g.id = p.pageId
            where l.actor = :actor and p.status = PUBLISHED
              and (p.pageId is null or (g.publishedContent is not null and g.kind <> CIRCUIT))
            order by l.createdAt desc, p.id
            """, countQuery = """
            select count(p) from CommunityPost p join PostLike l on l.postId = p.id left join PageRecord g on g.id = p.pageId
            where l.actor = :actor and p.status = PUBLISHED
              and (p.pageId is null or (g.publishedContent is not null and g.kind <> CIRCUIT))
            """)
    Page<CommunityPost> reactedBy(String actor, Pageable pageable);
}
