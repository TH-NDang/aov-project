package com.wikiaov.hero.internal.slug.persistence;

import com.wikiaov.hero.internal.slug.persistence.entity.HeroSlug;
import com.wikiaov.platform.RevisionState;
import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

/** The public slugs of heroes, and the hero data that decides which heroes have slugs and what they are. */
public interface HeroSlugRepository extends JpaRepository<HeroSlug, UUID> {
    List<HeroSlug> findByOwnerIdOrderByCreatedAtAscIdAsc(UUID ownerId);

    List<HeroSlug> findByOwnerIdIn(Collection<UUID> ownerIds);

    /** Whether any owner holds {@code slug} in any locale, current or retired. */
    boolean existsBySlug(String slug);

    /**
     * Stores a new current slug unless the locale already has that slug or the hero already has a current slug there.
     * A native insert, because {@code ON CONFLICT DO NOTHING} lets a fill running at the same time on another
     * instance win without aborting this transaction.
     *
     * @return 1 when the row was stored, 0 when it was left out
     */
    @Modifying(flushAutomatically = true)
    @Query(nativeQuery = true, value = """
            INSERT INTO hero.hero_slug (id, owner_id, locale, slug, created_at, created_by_issuer, created_by_subject)
            VALUES (:id, :ownerId, :locale, :slug, :createdAt, :issuer, :subject)
            ON CONFLICT DO NOTHING
            """)
    int insertIfFree(UUID id, UUID ownerId, String locale, String slug, Instant createdAt, String issuer,
            String subject);

    /** The heroes among {@code heroIds} with a revision in {@code state}. */
    @Query("select distinct r.heroId from HeroRevision r where r.state = :state and r.heroId in :heroIds")
    List<UUID> heroesWith(RevisionState state, Collection<UUID> heroIds);

    /** What one revision observes: its ruleset and patch. */
    interface Observation {
        UUID getHeroId();

        UUID getRevisionId();

        UUID getRulesetId();

        @Nullable
        UUID getPatchVariantId();
    }

    /** What every revision in {@code state} observes; {@code PUBLISHED} gives every published revision. */
    @Query("""
            select r.heroId as heroId, r.id as revisionId, r.rulesetId as rulesetId,
            r.effectiveFromPatchVariantId as patchVariantId from HeroRevision r where r.state = :state
            """)
    List<Observation> observations(RevisionState state);

    @Query("""
            select r.heroId as heroId, r.id as revisionId, r.rulesetId as rulesetId,
            r.effectiveFromPatchVariantId as patchVariantId from HeroRevision r
            where r.state = :state and r.heroId in :heroIds
            """)
    List<Observation> observations(RevisionState state, Collection<UUID> heroIds);

    interface Name {
        UUID getHeroId();

        UUID getRevisionId();

        String getName();
    }

    /**
     * The profile names in {@code locale} of the heroes' revisions in {@code state}, newest first: the highest
     * publication sequence first, whatever the ruleset.
     */
    @Query("""
            select r.heroId as heroId, r.id as revisionId, t.name as name
            from HeroRevision r, ProfileTranslationRow t
            where t.profileRevisionId = r.profileRevisionId and r.state = :state and t.locale = :locale
            and r.heroId in :heroIds
            order by r.publicationSequence desc, r.publishedAt desc, r.id
            """)
    List<Name> profileNames(RevisionState state, String locale, Collection<UUID> heroIds);

    interface Identifier {
        UUID getHeroId();

        String getIdentifier();
    }

    @Query("select h.id as heroId, h.code as identifier from HeroIdentity h")
    List<Identifier> codes();

    /** The codes heroes had before (ADR-010); they still lead to the hero. */
    @Query("select a.heroId as heroId, a.legacyCode as identifier from HeroCodeAlias a")
    List<Identifier> legacyCodes();
}
