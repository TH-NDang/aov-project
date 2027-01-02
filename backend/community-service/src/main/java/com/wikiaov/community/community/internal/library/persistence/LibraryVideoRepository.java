package com.wikiaov.community.community.internal.library.persistence;

import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Slice;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

/**
 * Videos of the library. Native SQL binds an absent filter as an empty text: {@code form}, {@code category},
 * {@code status} by their names, {@code hero} as a hero id that {@code hero_ids} must hold, {@code channel} as the
 * YouTube id of the channel.
 */
public interface LibraryVideoRepository extends JpaRepository<LibraryVideoRecord, UUID> {

    Optional<LibraryVideoRecord> findByYoutubeId(String youtubeId);

    @Query("select v.youtubeId from LibraryVideoRecord v where v.youtubeId in :youtubeIds")
    List<String> knownIds(Collection<String> youtubeIds);

    /**
     * What the Wiki shows: published videos that YouTube still lists, newest first. A recording of a broadcast an editor
     * showed counts as a long video. With a hero, {@code holder} also keeps the videos tagged with the hero holding
     * it as a form (ADR-024), which name the hero without saying which form.
     *
     * <p>Several channels follow the same player through the same match. Of their videos, those of one channel stand for
     * all: the channel in the reader's language ({@code locale}), otherwise the first of the library (ADR-109). The
     * list of one channel and a search show every one.
     */
    @Query(value = """
        SELECT v.* FROM community.library_video v JOIN community.video_channel c ON c.id = v.channel_id
        WHERE v.status = 'PUBLISHED' AND v.gone_at IS NULL
          AND (:form = '' OR v.form = :form OR (:form = 'VIDEO' AND v.form = 'LIVE'))
          AND (:category = '' OR v.category = :category)
          AND (:hero = '' OR v.hero_ids @> jsonb_build_array(:hero)
            OR (:holder <> '' AND v.hero_ids @> jsonb_build_array(:holder)))
          AND (:channel = '' OR c.channel_id = :channel)
          AND (:query = '' OR lower(v.title) LIKE lower(concat('%', :query, '%')))
          AND (:player = '' OR v.player_match ->> 'playerId' = :player)
          AND (:series = '' OR v.player_match -> 'match' ->> 'seriesId' = :series)
          AND (:channel <> '' OR :query <> '' OR NOT EXISTS (
            SELECT 1 FROM community.library_video o JOIN community.video_channel oc ON oc.id = o.channel_id
            WHERE o.player_match -> 'match' ->> 'seriesId' = v.player_match -> 'match' ->> 'seriesId'
              AND o.player_match ->> 'playerId' = v.player_match ->> 'playerId'
              AND o.status = 'PUBLISHED' AND o.gone_at IS NULL AND (o.form = 'SHORT') = (v.form = 'SHORT')
              AND (:category = '' OR o.category = :category)
              AND (:hero = '' OR o.hero_ids @> jsonb_build_array(:hero)
                OR (:holder <> '' AND o.hero_ids @> jsonb_build_array(:holder)))
              AND (oc.locale = :locale, -oc.display_order) > (c.locale = :locale, -c.display_order)))
        ORDER BY v.published_at DESC, v.id
        """, countQuery = """
        SELECT count(*) FROM community.library_video v JOIN community.video_channel c ON c.id = v.channel_id
        WHERE v.status = 'PUBLISHED' AND v.gone_at IS NULL
          AND (:form = '' OR v.form = :form OR (:form = 'VIDEO' AND v.form = 'LIVE'))
          AND (:category = '' OR v.category = :category)
          AND (:hero = '' OR v.hero_ids @> jsonb_build_array(:hero)
            OR (:holder <> '' AND v.hero_ids @> jsonb_build_array(:holder)))
          AND (:channel = '' OR c.channel_id = :channel)
          AND (:query = '' OR lower(v.title) LIKE lower(concat('%', :query, '%')))
          AND (:player = '' OR v.player_match ->> 'playerId' = :player)
          AND (:series = '' OR v.player_match -> 'match' ->> 'seriesId' = :series)
          AND (:channel <> '' OR :query <> '' OR NOT EXISTS (
            SELECT 1 FROM community.library_video o JOIN community.video_channel oc ON oc.id = o.channel_id
            WHERE o.player_match -> 'match' ->> 'seriesId' = v.player_match -> 'match' ->> 'seriesId'
              AND o.player_match ->> 'playerId' = v.player_match ->> 'playerId'
              AND o.status = 'PUBLISHED' AND o.gone_at IS NULL AND (o.form = 'SHORT') = (v.form = 'SHORT')
              AND (:category = '' OR o.category = :category)
              AND (:hero = '' OR o.hero_ids @> jsonb_build_array(:hero)
                OR (:holder <> '' AND o.hero_ids @> jsonb_build_array(:holder)))
              AND (oc.locale = :locale, -oc.display_order) > (c.locale = :locale, -c.display_order)))
        """, nativeQuery = true)
    Page<LibraryVideoRecord> shown(String form, String category, String hero, String holder, String channel,
            String query, String player, String series, String locale, Pageable pageable);

    /** The published player's-view videos of these matches, in the order they came out. */
    @Query(value = """
        SELECT v.* FROM community.library_video v
        WHERE v.player_match -> 'match' ->> 'seriesId' IN (:series) AND v.status = 'PUBLISHED' AND v.gone_at IS NULL
        ORDER BY v.published_at, v.id
        """, nativeQuery = true)
    List<LibraryVideoRecord> ofMatches(Collection<String> series);

    /** The player's-view videos changed since then whose match is not an editor's word, the earliest first. */
    @Query("""
        select v from LibraryVideoRecord v
        where v.playerView = true and v.matchByEditor = false and v.updatedAt >= :since
        order by v.publishedAt, v.id
        """)
    Slice<LibraryVideoRecord> playerViews(Instant since, Pageable pageable);

    /**
     * Every video for editors, recordings of live broadcasts only when asked for; {@code untagged} keeps the ones no
     * hero is tagged on, without those an editor said are about none.
     */
    @Query(value = """
        SELECT v.* FROM community.library_video v JOIN community.video_channel c ON c.id = v.channel_id
        WHERE (:status = '' OR v.status = :status)
          AND ((:form = '' AND v.form <> 'LIVE') OR v.form = :form)
          AND (:category = '' OR v.category = :category)
          AND (:hero = '' OR v.hero_ids @> jsonb_build_array(:hero))
          AND (:untagged = false OR (v.hero_ids = '[]'::jsonb AND NOT v.heroes_by_editor))
          AND (:channel = '' OR c.channel_id = :channel)
          AND (:query = '' OR lower(v.title) LIKE lower(concat('%', :query, '%')) OR v.youtube_id = :query)
        ORDER BY v.published_at DESC, v.id
        """, countQuery = """
        SELECT count(*) FROM community.library_video v JOIN community.video_channel c ON c.id = v.channel_id
        WHERE (:status = '' OR v.status = :status)
          AND ((:form = '' AND v.form <> 'LIVE') OR v.form = :form)
          AND (:category = '' OR v.category = :category)
          AND (:hero = '' OR v.hero_ids @> jsonb_build_array(:hero))
          AND (:untagged = false OR (v.hero_ids = '[]'::jsonb AND NOT v.heroes_by_editor))
          AND (:channel = '' OR c.channel_id = :channel)
          AND (:query = '' OR lower(v.title) LIKE lower(concat('%', :query, '%')) OR v.youtube_id = :query)
        """, nativeQuery = true)
    Page<LibraryVideoRecord> edited(String status, String form, String category, String hero, boolean untagged,
            String channel, String query, Pageable pageable);

    /** How many long videos of each category the Wiki shows. */
    @Query(value = """
        SELECT category AS category, count(*) AS total FROM community.library_video
        WHERE status = 'PUBLISHED' AND gone_at IS NULL AND form IN ('VIDEO', 'LIVE')
        GROUP BY category
        """, nativeQuery = true)
    List<CategoryCount> shownCategories();

    @Query(value = """
        SELECT count(*) FROM community.library_video
        WHERE status = 'PUBLISHED' AND gone_at IS NULL AND form = 'SHORT'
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
