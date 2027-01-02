package com.wikiaov.community.community.internal.collections.persistence;

import com.wikiaov.community.community.internal.collections.domain.ItemKind;
import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface CollectionItemRepository extends JpaRepository<CollectionItem, UUID> {

    List<CollectionItem> findByCollectionIdOrderByPositionAscIdAsc(UUID collectionId);

    Optional<CollectionItem> findByIdAndCollectionId(UUID id, UUID collectionId);

    Optional<CollectionItem> findByCollectionIdAndPostId(UUID collectionId, UUID postId);

    Optional<CollectionItem> findByCollectionIdAndUrl(UUID collectionId, String url);

    /** An item with as much of its post as tells what it is and draws its tile on a cover. */
    interface ItemFace {
        UUID getId();

        UUID getCollectionId();

        ItemKind getKind();

        @Nullable
        UUID getPostId();

        @Nullable
        String getUrl();

        @Nullable
        String getCaption();

        Instant getAddedAt();

        @Nullable
        String getPostKind();

        @Nullable
        String getTitle();

        /** The beginning of the post's text. */
        @Nullable
        String getWords();

        @Nullable
        String getVideoUrl();

        @Nullable
        List<String> getImageUrls();
    }

    /**
     * What the collections hold, in order, without the posts that are not on show; {@code drafts} keeps the drafts, which
     * only their writer reads.
     */
    @Query("""
            select i.id as id, i.collectionId as collectionId, i.kind as kind, i.postId as postId, i.url as url,
              i.caption as caption, i.addedAt as addedAt, p.kind as postKind, p.title as title,
              substring(p.body, 1, 280) as words, p.videoUrl as videoUrl, p.imageUrls as imageUrls
            from CollectionItem i left join CommunityPost p on p.id = i.postId left join PageRecord g on g.id = p.pageId
            where i.collectionId in :collections
              and (i.postId is null or ((p.status = PUBLISHED or (:drafts = true and p.status = DRAFT))
                and (p.pageId is null or (g.publishedContent is not null and g.kind <> CIRCUIT))))
            order by i.position, i.id
            """)
    List<ItemFace> faces(Collection<UUID> collections, boolean drafts);

    /** Which of an account's collections hold a post. */
    @Query("""
            select i.collectionId from CollectionItem i join MemberCollection c on c.id = i.collectionId
            where c.actor = :actor and i.postId = :postId
            """)
    List<UUID> holding(String actor, UUID postId);

    @Query("select count(i) from CollectionItem i where i.url like concat('%/', :id, '/%')")
    long countMedia(String id);

    /** Native: finds the managed asset of each link with a PostgreSQL regular expression. */
    @Query(value = """
            SELECT lower(m[2]) FROM community.collection_item i,
              LATERAL regexp_matches(i.url, '/(assets|media)/([0-9a-fA-F-]{36})/') m
            """, nativeQuery = true)
    List<String> allMedia();
}
