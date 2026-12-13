package com.wikiaov.community.community.internal.library.persistence;

import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

/**
 * Videos of the library. Native SQL binds an absent filter as an empty text: {@code form}, {@code category},
 * {@code status} and {@code kind} (of the channel) by their names, {@code hero} as a hero id that {@code hero_ids} must
 * hold, {@code channel} as the YouTube id of the channel.
 */
public interface LibraryVideoRepository extends JpaRepository<LibraryVideoRecord, UUID> {

    Optional<LibraryVideoRecord> findByYoutubeId(String youtubeId);

    @Query("select v.youtubeId from LibraryVideoRecord v where v.youtubeId in :youtubeIds")
    List<String> knownIds(Collection<String> youtubeIds);

    /**
     * What the Wiki shows: published videos that YouTube still lists, newest first. A recording of a broadcast an editor
     * showed counts as a long video. With a hero, {@code holder} also keeps the videos tagged with the hero holding
     * it as a form (ADR-024), which name the hero without saying which form.
     */
    @Query(value = """
        SELECT v.* FROM community.library_video v JOIN community.video_channel c ON c.id = v.channel_id
        WHERE v.status = 'PUBLISHED' AND v.gone_at IS NULL
          AND (:form = '' OR v.form = :form OR (:form = 'VIDEO' AND v.form = 'LIVE'))
          AND (:category = '' OR v.category = :category)
          AND (:hero = '' OR v.hero_ids @> jsonb_build_array(:hero)
            OR (:holder <> '' AND v.hero_ids @> jsonb_build_array(:holder)))
          AND (:channel = '' OR c.channel_id = :channel)
          AND (:kind = '' OR c.kind = :kind)
          AND (:query = '' OR lower(v.title) LIKE lower(concat('%', :query, '%')))
        ORDER BY v.published_at DESC, v.id
        """, countQuery = """
        SELECT count(*) FROM community.library_video v JOIN community.video_channel c ON c.id = v.channel_id
        WHERE v.status = 'PUBLISHED' AND v.gone_at IS NULL
          AND (:form = '' OR v.form = :form OR (:form = 'VIDEO' AND v.form = 'LIVE'))
          AND (:category = '' OR v.category = :category)
          AND (:hero = '' OR v.hero_ids @> jsonb_build_array(:hero)
            OR (:holder <> '' AND v.hero_ids @> jsonb_build_array(:holder)))
          AND (:channel = '' OR c.channel_id = :channel)
          AND (:kind = '' OR c.kind = :kind)
          AND (:query = '' OR lower(v.title) LIKE lower(concat('%', :query, '%')))
        """, nativeQuery = true)
    Page<LibraryVideoRecord> shown(String form, String category, String hero, String holder, String channel,
            String kind, String query, Pageable pageable);

    /**
     * Every video for editors, recordings of live broadcasts only when asked for; {@code untagged} keeps the ones no
     * hero is tagged on.
     */
    @Query(value = """
        SELECT v.* FROM community.library_video v JOIN community.video_channel c ON c.id = v.channel_id
        WHERE (:status = '' OR v.status = :status)
          AND ((:form = '' AND v.form <> 'LIVE') OR v.form = :form)
          AND (:category = '' OR v.category = :category)
          AND (:hero = '' OR v.hero_ids @> jsonb_build_array(:hero))
          AND (:untagged = false OR v.hero_ids = '[]'::jsonb)
          AND (:channel = '' OR c.channel_id = :channel)
          AND (:kind = '' OR c.kind = :kind)
          AND (:query = '' OR lower(v.title) LIKE lower(concat('%', :query, '%')) OR v.youtube_id = :query)
        ORDER BY v.published_at DESC, v.id
        """, countQuery = """
        SELECT count(*) FROM community.library_video v JOIN community.video_channel c ON c.id = v.channel_id
        WHERE (:status = '' OR v.status = :status)
          AND ((:form = '' AND v.form <> 'LIVE') OR v.form = :form)
          AND (:category = '' OR v.category = :category)
          AND (:hero = '' OR v.hero_ids @> jsonb_build_array(:hero))
          AND (:untagged = false OR v.hero_ids = '[]'::jsonb)
          AND (:channel = '' OR c.channel_id = :channel)
          AND (:kind = '' OR c.kind = :kind)
          AND (:query = '' OR lower(v.title) LIKE lower(concat('%', :query, '%')) OR v.youtube_id = :query)
        """, nativeQuery = true)
    Page<LibraryVideoRecord> edited(String status, String form, String category, String hero, boolean untagged,
            String channel, String kind, String query, Pageable pageable);

    /** How many long videos of each category the Wiki shows of the official channels. */
    @Query(value = """
        SELECT v.category AS category, count(*) AS total
        FROM community.library_video v JOIN community.video_channel c ON c.id = v.channel_id
        WHERE v.status = 'PUBLISHED' AND v.gone_at IS NULL AND v.form IN ('VIDEO', 'LIVE') AND c.kind = 'OFFICIAL'
        GROUP BY v.category
        """, nativeQuery = true)
    List<CategoryCount> shownCategories();

    /** How many Shorts the Wiki shows of the official channels. */
    @Query(value = """
        SELECT count(*) FROM community.library_video v JOIN community.video_channel c ON c.id = v.channel_id
        WHERE v.status = 'PUBLISHED' AND v.gone_at IS NULL AND v.form = 'SHORT' AND c.kind = 'OFFICIAL'
        """, nativeQuery = true)
    long shownShorts();

    /** Rows per channel, shape and status, for the channel list of Admin. */
    @Query(value = """
        SELECT channel_id AS channelId, form AS form, status AS status, count(*) AS total
        FROM community.library_video WHERE gone_at IS NULL
        GROUP BY channel_id, form, status
        """, nativeQuery = true)
    List<ChannelCount> channelCounts();

    /** Recent uploads whose views were read longest ago, for the next refresh. */
    List<LibraryVideoRecord> findTop50ByGoneAtIsNullAndPublishedAtAfterAndFactsCheckedAtBeforeOrderByFactsCheckedAtAsc(
            Instant publishedAfter, Instant checkedBefore);

    Page<LibraryVideoRecord> findByCategoryByEditorFalseOrHeroesByEditorFalse(Pageable pageable);

    /** Marks these uploads as Shorts where an earlier reading took them for long videos. */
    @Modifying
    @Query(value = """
        UPDATE community.library_video SET form = 'SHORT', updated_at = :at, version = version + 1
        WHERE youtube_id IN (:youtubeIds) AND form = 'VIDEO'
        """, nativeQuery = true)
    int reshapeAsShorts(Collection<String> youtubeIds, Instant at);

    interface CategoryCount {
        String getCategory();

        long getTotal();
    }

    interface ChannelCount {
        UUID getChannelId();

        String getForm();

        String getStatus();

        long getTotal();
    }
}
