package com.wikiaov.community.community.internal.pages.persistence;

import com.wikiaov.community.community.internal.domain.PageContent.Kind;
import jakarta.persistence.LockModeType;
import java.time.LocalDate;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;

/**
 * Pages and the lists that read their documents. Native SQL binds page kinds as their names: {@code kind} is one kind
 * or null for every kind, {@code individuals} the kinds that may carry personnel roles. The page of a team or player in
 * the trash is in the trash with it: lists and pickers leave it out through the {@code tournament.trashed_identity}
 * view, the second and last part of the tournament schema this module reads besides {@code page_activity}.
 */
public interface PageRepository extends JpaRepository<PageRecord, UUID> {

    /**
     * Pages by kind, personnel role and owner, with a search over the name, short name and code a reader sees, the
     * published one or, for {@code published} false, the draft. The search is folded and read word by word
     * ({@code search_rank} of V065): the closest match comes first, then the name with the fewest words, then the
     * page changed last. {@code channel} keeps the pages with a link to YouTube. Native: matches the personnel roles and
     * links inside the jsonb documents.
     */
    @Query(value = """
        SELECT p.* FROM community.page p
        CROSS JOIN LATERAL (SELECT tournament.search_rank(tournament.search_key(:query),
            CASE WHEN :published THEN p.published_search_names ELSE p.search_names END) AS match) m
        WHERE (:kind IS NULL OR kind = :kind) AND (:published = false OR published_content IS NOT NULL)
          AND NOT EXISTS (SELECT 1 FROM tournament.trashed_identity trashed
                          WHERE trashed.kind = p.kind AND trashed.id = p.entity_id)
          AND (:roles = '' OR (kind IN (:individuals) AND jsonb_exists_any(
            (CASE WHEN :published THEN published_content ELSE content END)->'personRoles', string_to_array(:roles, ','))))
          AND m.match < 6
          AND (:organizationId = '' OR (CASE WHEN :published THEN published_content ELSE content END)->>'organizationId' = :organizationId)
          AND (:channel = false OR jsonb_path_exists(CASE WHEN :published THEN published_content ELSE content END,
            '$.links[*].url ? (@ like_regex "^https?://((www|m)[.])?youtube[.]com/" flag "i")'))
        ORDER BY m.match,
                 CASE WHEN :query = '' THEN 0
                      ELSE tournament.name_words((CASE WHEN :published THEN published_content ELSE content END)->>'name') END,
                 updated_at DESC, id
        """, countQuery = """
        SELECT count(*) FROM community.page p
        WHERE (:kind IS NULL OR kind = :kind) AND (:published = false OR published_content IS NOT NULL)
          AND NOT EXISTS (SELECT 1 FROM tournament.trashed_identity trashed
                          WHERE trashed.kind = p.kind AND trashed.id = p.entity_id)
          AND (:roles = '' OR (kind IN (:individuals) AND jsonb_exists_any(
            (CASE WHEN :published THEN published_content ELSE content END)->'personRoles', string_to_array(:roles, ','))))
          AND tournament.search_rank(tournament.search_key(:query),
            CASE WHEN :published THEN p.published_search_names ELSE p.search_names END) < 6
          AND (:organizationId = '' OR (CASE WHEN :published THEN published_content ELSE content END)->>'organizationId' = :organizationId)
          AND (:channel = false OR jsonb_path_exists(CASE WHEN :published THEN published_content ELSE content END,
            '$.links[*].url ? (@ like_regex "^https?://((www|m)[.])?youtube[.]com/" flag "i")'))
        """, nativeQuery = true)
    Page<PageRecord> search(String kind, Collection<String> individuals, String query, String roles,
            String organizationId, boolean channel, boolean published, Pageable pageable);

    /**
     * Admin directory listing: drafts included, with the country, identity and ordering a directory asks for; a
     * {@code missing} that is not empty keeps the pages without a social link. Native: filters and orders by fields of
     * the jsonb draft.
     */
    @Query(value = """
        SELECT * FROM community.page p
        WHERE (:kind IS NULL OR kind = :kind)
          AND NOT EXISTS (SELECT 1 FROM tournament.trashed_identity trashed
                          WHERE trashed.kind = p.kind AND trashed.id = p.entity_id)
          AND (:roles = '' OR (kind IN (:individuals) AND jsonb_exists_any(content->'personRoles', string_to_array(:roles, ','))))
          AND (lower(code) LIKE lower(concat('%', :query, '%')) OR lower(content->>'name') LIKE lower(concat('%', :query, '%')))
          AND (:country = '' OR content->>'country' = :country)
          AND (:entityIds = '' OR CAST(entity_id AS text) = ANY(string_to_array(:entityIds, ',')))
          AND (:organizationId = '' OR content->>'organizationId' = :organizationId)
          AND (:missing = '' OR jsonb_array_length(coalesce(content->'links', '[]')) = 0)
        ORDER BY CASE WHEN :sort = 'NAME' THEN lower(content->>'name') END,
                 CASE WHEN :sort = 'ACTIVITY' THEN jsonb_array_length(coalesce(content->'history', '[]')) END DESC,
                 updated_at DESC, id
        """, countQuery = """
        SELECT count(*) FROM community.page p
        WHERE (:kind IS NULL OR kind = :kind)
          AND NOT EXISTS (SELECT 1 FROM tournament.trashed_identity trashed
                          WHERE trashed.kind = p.kind AND trashed.id = p.entity_id)
          AND (:roles = '' OR (kind IN (:individuals) AND jsonb_exists_any(content->'personRoles', string_to_array(:roles, ','))))
          AND (lower(code) LIKE lower(concat('%', :query, '%')) OR lower(content->>'name') LIKE lower(concat('%', :query, '%')))
          AND (:country = '' OR content->>'country' = :country)
          AND (:entityIds = '' OR CAST(entity_id AS text) = ANY(string_to_array(:entityIds, ',')))
          AND (:organizationId = '' OR content->>'organizationId' = :organizationId)
          AND (:missing = '' OR jsonb_array_length(coalesce(content->'links', '[]')) = 0)
        """, nativeQuery = true)
    Page<PageRecord> adminDirectory(String kind, Collection<String> individuals, String query, String roles,
            String country, String entityIds, String organizationId, String missing, String sort, Pageable pageable);

    /**
     * Pages for a picker or directory ordered by activity. An exact name comes first, then pages tied to the page in
     * context by their history, then the strength of the name match and the last activity. Activity is read from the
     * one view the tournament module publishes for this; {@code kinds} tells it which of its parts are needed, and a
     * page of an {@code identities} kind is found there by the identity it stands for. Native: uses the search
     * functions of V013 and the jsonb history.
     */
    @Query(value = """
        SELECT p.id AS id,
               coalesce(a.active_on, CASE WHEN p.history_last_on IS NOT NULL THEN LEAST(p.history_last_on, CURRENT_DATE) END)
                   AS "lastActiveOn",
               :relatedPageId <> '' AND p.content->'history'
                   @> jsonb_build_array(jsonb_build_object('relatedPageId', :relatedPageId)) AS related
        FROM community.page p
        LEFT JOIN tournament.page_activity a
          ON a.kind = p.kind AND a.kind = ANY(string_to_array(:kinds, ','))
         AND a.key_id = CASE WHEN p.kind IN (:identities) THEN p.entity_id ELSE p.id END
        WHERE (:kind IS NULL OR p.kind = :kind)
          AND NOT EXISTS (SELECT 1 FROM tournament.trashed_identity trashed
                          WHERE trashed.kind = p.kind AND trashed.id = p.entity_id)
          AND (:roles = '' OR (p.kind IN (:individuals) AND jsonb_exists_any(p.content->'personRoles', string_to_array(:roles, ','))))
          AND strpos(p.search_names, tournament.search_key(:query)) > 0
          AND (:country = '' OR p.content->>'country' = :country)
          AND (:organizationId = '' OR p.content->>'organizationId' = :organizationId)
          AND (:missing = '' OR jsonb_array_length(coalesce(p.content->'links', '[]')) = 0)
        ORDER BY tournament.name_match_rank(tournament.search_key(:query), p.search_names) > 0,
                 :relatedPageId <> '' AND p.content->'history'
                     @> jsonb_build_array(jsonb_build_object('relatedPageId', :relatedPageId)) DESC,
                 tournament.name_match_rank(tournament.search_key(:query), p.search_names),
                 "lastActiveOn" DESC NULLS LAST,
                 lower(p.content->>'name'),
                 p.id
        """, countQuery = """
        SELECT count(*) FROM community.page p
        WHERE (:kind IS NULL OR p.kind = :kind)
          AND NOT EXISTS (SELECT 1 FROM tournament.trashed_identity trashed
                          WHERE trashed.kind = p.kind AND trashed.id = p.entity_id)
          AND (:roles = '' OR (p.kind IN (:individuals) AND jsonb_exists_any(p.content->'personRoles', string_to_array(:roles, ','))))
          AND strpos(p.search_names, tournament.search_key(:query)) > 0
          AND (:country = '' OR p.content->>'country' = :country)
          AND (:organizationId = '' OR p.content->>'organizationId' = :organizationId)
          AND (:missing = '' OR jsonb_array_length(coalesce(p.content->'links', '[]')) = 0)
        """, nativeQuery = true)
    Page<ActiveRow> byActivity(String kind, String kinds, Collection<String> identities,
            Collection<String> individuals, String query, String roles, String country, String relatedPageId,
            String organizationId, String missing, Pageable pageable);

    interface ActiveRow {
        UUID getId();

        LocalDate getLastActiveOn();

        boolean getRelated();
    }

    /** A published page as a text names it; {@code summary} is the start of its introduction. */
    interface NamedRow {
        UUID getId();

        String getKind();

        String getCode();

        @Nullable
        UUID getEntityId();

        String getName();

        @Nullable
        String getShortName();

        @Nullable
        String getCountry();

        @Nullable
        String getLogoUrl();

        @Nullable
        String getSummary();
    }

    /**
     * Every published page as its readers see it: the introduction and picture its representatives chose replace the
     * edited ones, except on a page of the {@code editorial} kind, which has none. Native: reads a few fields of the
     * jsonb documents.
     */
    @Query(value = """
        SELECT p.id AS id, p.kind AS kind, p.code AS code, p.entity_id AS "entityId",
               p.published_content->>'name' AS name, p.published_content->>'shortName' AS "shortName",
               p.published_content->>'country' AS country, shown.content->>'avatarUrl' AS "logoUrl",
               left(shown.content->>'biography', 600) AS summary
          FROM community.page p
         CROSS JOIN LATERAL (SELECT CASE WHEN p.presentation IS NULL OR p.kind = :editorial THEN p.published_content
                                         ELSE p.presentation END AS content) shown
         WHERE p.published_content IS NOT NULL
           AND NOT EXISTS (SELECT 1 FROM tournament.trashed_identity trashed
                           WHERE trashed.kind = p.kind AND trashed.id = p.entity_id)
         ORDER BY lower(p.published_content->>'name'), p.id
        """, nativeQuery = true)
    List<NamedRow> named(String editorial);

    /** Changes with every publication, withdrawal and change by a representative. Native: hashes the rows together. */
    @Query(value = """
        SELECT coalesce(md5(string_agg(concat(p.id, p.published_at, md5(CAST(p.presentation AS text))), ','
                                       ORDER BY p.id)), '')
          FROM community.page p
         WHERE p.published_content IS NOT NULL
           AND NOT EXISTS (SELECT 1 FROM tournament.trashed_identity trashed
                           WHERE trashed.kind = p.kind AND trashed.id = p.entity_id)
        """, nativeQuery = true)
    String namedRevision();

    /** The identity a page stands for. */
    interface EntityRow {
        UUID getId();

        UUID getEntityId();
    }

    @Query("select p.id as id, p.entityId as entityId from PageRecord p "
            + "where p.id in :ids and p.kind = PLAYER and p.entityId is not null")
    List<EntityRow> playersBehind(Collection<UUID> ids);

    @Query("select p.id as id, p.entityId as entityId from PageRecord p "
            + "where p.id in :ids and p.kind = TEAM and p.entityId is not null")
    List<EntityRow> teamsBehind(Collection<UUID> ids);

    Optional<PageRecord> findByCode(String code);

    /** Native: looks for the member inside the jsonb roster. */
    @Query(value = """
        SELECT * FROM community.page p
        WHERE kind = :team AND (:published = false OR published_content IS NOT NULL)
          AND NOT EXISTS (SELECT 1 FROM tournament.trashed_identity trashed
                          WHERE trashed.kind = p.kind AND trashed.id = p.entity_id)
          AND (CASE WHEN :published THEN published_content ELSE content END)->'roster'
            @> jsonb_build_array(jsonb_build_object('pageId', CAST(:memberId AS text)))
        ORDER BY updated_at DESC, id
        """, nativeQuery = true)
    List<PageRecord> teamsForMember(String team, String memberId, boolean published);

    /**
     * Every team roster that names the member, teams in the trash included: a page is deleted for good, so a team that
     * can still be restored keeps it. Native: looks for the member inside the jsonb rosters.
     */
    @Query(value = """
        SELECT count(*) FROM community.page WHERE kind = :team AND (
          content->'roster' @> jsonb_build_array(jsonb_build_object('pageId', CAST(:memberId AS text))) OR
          published_content->'roster' @> jsonb_build_array(jsonb_build_object('pageId', CAST(:memberId AS text))))
        """, nativeQuery = true)
    long countRosterReferences(String team, String memberId);

    /**
     * The rosters of teams that are not in the trash that name the member; a team in the trash no longer keeps its
     * members out of it. Native: looks for the member inside the jsonb rosters.
     */
    @Query(value = """
        SELECT count(*) FROM community.page p WHERE p.kind = :team
          AND NOT EXISTS (SELECT 1 FROM tournament.trashed_identity trashed
                          WHERE trashed.kind = p.kind AND trashed.id = p.entity_id)
          AND (p.content->'roster' @> jsonb_build_array(jsonb_build_object('pageId', CAST(:memberId AS text))) OR
            p.published_content->'roster' @> jsonb_build_array(jsonb_build_object('pageId', CAST(:memberId AS text))))
        """, nativeQuery = true)
    long countActiveRosterReferences(String team, String memberId);

    /** Native: reads the channel organization inside the jsonb documents. */
    @Query(value = """
        SELECT count(*) FROM community.page WHERE kind = :circuit AND (
          content->>'channelOrganizationId' = :id OR published_content->>'channelOrganizationId' = :id)
        """, nativeQuery = true)
    long countChannelReferences(String circuit, String id);

    /** Native: reads the owning organization inside the jsonb documents. */
    @Query(value = """
        SELECT count(*) FROM community.page WHERE kind = :team AND (
          content->>'organizationId' = :id OR published_content->>'organizationId' = :id)
        """, nativeQuery = true)
    long countOwnerReferences(String team, String id);

    /** Native: orders by the name inside the jsonb document. Circuits count: they can be followed too. */
    @Query(value = """
        SELECT p.* FROM community.page p JOIN community.follow f ON f.page_id = p.id
        WHERE f.actor = :actor AND p.published_content IS NOT NULL
        ORDER BY lower(p.published_content->>'name'), p.id
        """, countQuery = """
        SELECT count(*) FROM community.page p JOIN community.follow f ON f.page_id = p.id
        WHERE f.actor = :actor AND p.published_content IS NOT NULL
        """, nativeQuery = true)
    Page<PageRecord> followedBy(String actor, Pageable pageable);

    /** Published pages the account neither follows nor manages, the most followed first; circuits have no followers. */
    @Query(value = """
        select p from PageRecord p
        where p.publishedContent is not null and p.kind <> CIRCUIT
          and not exists (select 1 from PageFollow f where f.pageId = p.id and f.actor = :actor)
          and not exists (select 1 from PageMember m where m.pageId = p.id and m.actor = :actor)
        order by (select count(f) from PageFollow f where f.pageId = p.id) desc, p.updatedAt desc, p.id
        """, countQuery = """
        select count(p) from PageRecord p
        where p.publishedContent is not null and p.kind <> CIRCUIT
          and not exists (select 1 from PageFollow f where f.pageId = p.id and f.actor = :actor)
          and not exists (select 1 from PageMember m where m.pageId = p.id and m.actor = :actor)
        """)
    Page<PageRecord> suggestedFor(String actor, Pageable pageable);

    Optional<PageRecord> findByKindAndEntityId(Kind kind, UUID entityId);

    /** Native: looks for the image path in the text of the jsonb documents. */
    @Query(value = "select count(*) from community.page where cast(content as text) like concat('%/', :id, '/%') or cast(published_content as text) like concat('%/', :id, '/%') or cast(presentation as text) like concat('%/', :id, '/%')", nativeQuery = true)
    long countMedia(String id);

    /** Native: finds image paths in the jsonb documents with a PostgreSQL regular expression. */
    @Query(value = """
        SELECT pairs.asset FROM (
        SELECT DISTINCT found.owner, lower(m[2]) AS asset FROM (
            SELECT id AS owner, content AS body FROM community.page
            UNION ALL SELECT id, published_content FROM community.page
            UNION ALL SELECT id, presentation FROM community.page
        ) found, LATERAL regexp_matches(CAST(found.body AS text), '/(assets|media)/([0-9a-fA-F-]{36})/', 'g') m
        ) pairs
        """, nativeQuery = true)
    List<String> allMedia();

    /**
     * Pages whose draft or published links lead to YouTube, those in the trash left out. Native: matches the links
     * inside the jsonb documents.
     */
    @Query(value = """
        SELECT * FROM community.page p
        WHERE (jsonb_path_exists(content, '$.links[*].url ? (@ like_regex "^https?://((www|m)[.])?youtube[.]com/" flag "i")')
            OR jsonb_path_exists(published_content, '$.links[*].url ? (@ like_regex "^https?://((www|m)[.])?youtube[.]com/" flag "i")')
            OR jsonb_path_exists(presentation, '$.links[*].url ? (@ like_regex "^https?://((www|m)[.])?youtube[.]com/" flag "i")'))
          AND NOT EXISTS (SELECT 1 FROM tournament.trashed_identity trashed
                          WHERE trashed.kind = p.kind AND trashed.id = p.entity_id)
        ORDER BY published_content IS NULL, updated_at DESC, id
        """, nativeQuery = true)
    List<PageRecord> linkingYouTube();

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select p from PageRecord p where p.id = :id")
    Optional<PageRecord> lock(UUID id);

    /** Representatives, requests and community activity that keep a page from being deleted. */
    @Query("""
        select (select count(m) from PageMember m where m.pageId = p.id)
             + (select count(c) from PageClaim c where c.pageId = p.id)
             + (select count(i) from PageInvitation i where i.pageId = p.id)
             + (select count(s) from CommunityPost s where s.pageId = p.id)
             + (select count(f) from PageFollow f where f.pageId = p.id)
             + (select count(r) from CommunityReport r where r.pageId = p.id)
             + (select count(n) from PageNotification n where n.pageId = p.id)
          from PageRecord p where p.id = :id
        """)
    long countActivity(UUID id);
}
