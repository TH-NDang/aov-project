package com.wikiaov.community.community.internal.social.persistence;

import com.wikiaov.community.community.internal.domain.PostStatus;
import com.wikiaov.community.community.internal.domain.PostSubject;
import jakarta.persistence.LockModeType;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Modifying;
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
     * them to the pages and members that account follows, {@code kind} to one post kind and {@code pattern} (an escaped ILIKE
     * pattern) to matching titles or text.
     */
    @Query("""
            select p from CommunityPost p left join PageRecord g on g.id = p.pageId
            where p.status = PUBLISHED and (p.pageId is null or (g.publishedContent is not null and g.kind <> CIRCUIT))
              and (:follower is null or exists (
                select 1 from PageFollow f where f.pageId = p.pageId and f.actor = :follower) or exists (
                select 1 from MemberFollow mf, CommunityMember m
                where p.pageId is null and m.actor = p.actor and mf.memberId = m.id and mf.actor = :follower))
              and (:kind is null or p.kind = :kind)
              and (:pattern is null or p.body ilike :pattern escape '\\' or p.title ilike :pattern escape '\\')
            order by p.createdAt desc, p.id
            """)
    Page<CommunityPost> published(@Nullable String follower, @Nullable String kind, @Nullable String pattern,
            Pageable pageable);

    /**
     * Published posts others wrote about one subject, newest first, seen as {@link #published} shows them: those that
     * name it, except the posts of {@code pageId}, the page standing for it (null when none does), which its own tab
     * lists.
     */
    @Query("""
            select p from CommunityPost p left join PageRecord g on g.id = p.pageId
            where p.status = PUBLISHED and (p.pageId is null or (g.publishedContent is not null and g.kind <> CIRCUIT))
              and exists (
                select 1 from PostSubjectRecord s where s.postId = p.id and s.kind = :kind and s.entityId = :entityId)
              and (:pageId is null or p.pageId is null or p.pageId <> :pageId)
              and (:postKind is null or p.kind = :postKind)
              and (:pattern is null or p.body ilike :pattern escape '\\' or p.title ilike :pattern escape '\\')
            order by p.createdAt desc, p.id
            """)
    Page<CommunityPost> about(PostSubject.Kind kind, UUID entityId, @Nullable UUID pageId, @Nullable String postKind,
            @Nullable String pattern, Pageable pageable);

    /**
     * Posts as Admin staff go through them, newest first: published and hidden ones of published pages and of members,
     * never a draft. {@code status} keeps one state, {@code untagged} only posts that name no subject and that staff have
     * not settled as being about nothing in particular.
     */
    @Query("""
            select p from CommunityPost p left join PageRecord g on g.id = p.pageId
            where p.status <> DRAFT and (p.pageId is null or g.publishedContent is not null)
              and (:status is null or p.status = :status)
              and (:untagged = false or (p.subjectsSettledAt is null
                and not exists (select 1 from PostSubjectRecord s where s.postId = p.id)))
              and (:pattern is null or p.body ilike :pattern escape '\\' or p.title ilike :pattern escape '\\'
                or p.authorName ilike :pattern escape '\\')
            order by p.createdAt desc, p.id
            """)
    Page<CommunityPost> forStaff(@Nullable PostStatus status, boolean untagged, @Nullable String pattern,
            Pageable pageable);

    /** Marks when staff settled what a post is about, null for not yet; the post's version stays as it is. */
    @Modifying(flushAutomatically = true)
    @Query("update CommunityPost p set p.subjectsSettledAt = :at where p.id = :id")
    void settleSubjects(UUID id, @Nullable Instant at);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select p from CommunityPost p where p.id = :id")
    Optional<CommunityPost> lock(UUID id);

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
