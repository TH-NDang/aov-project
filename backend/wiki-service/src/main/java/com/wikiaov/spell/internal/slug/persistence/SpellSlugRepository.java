package com.wikiaov.spell.internal.slug.persistence;

import com.wikiaov.platform.CatalogCause;
import com.wikiaov.platform.RevisionState;
import com.wikiaov.spell.internal.slug.persistence.entity.SpellSlug;
import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

/** The public slugs of spells, and the catalog data that decides which entries have slugs and what they are. */
public interface SpellSlugRepository extends JpaRepository<SpellSlug, UUID> {
    List<SpellSlug> findByOwnerIdOrderByCreatedAtAscIdAsc(UUID ownerId);

    List<SpellSlug> findByOwnerIdIn(Collection<UUID> ownerIds);

    /** Whether any owner holds {@code slug} in any locale, current or retired. */
    boolean existsBySlug(String slug);

    /**
     * Stores a new current slug unless the locale already has that slug or the entry already has a current slug
     * there. A native insert, because {@code ON CONFLICT DO NOTHING} lets a fill running at the same time on another
     * instance win without aborting this transaction.
     *
     * @return 1 when the row was stored, 0 when it was left out
     */
    @Modifying(flushAutomatically = true)
    @Query(nativeQuery = true, value = """
            INSERT INTO spell.spell_slug (id, owner_id, locale, slug, created_at, created_by_issuer,
                created_by_subject)
            VALUES (:id, :ownerId, :locale, :slug, :createdAt, :issuer, :subject)
            ON CONFLICT DO NOTHING
            """)
    int insertIfFree(UUID id, UUID ownerId, String locale, String slug, Instant createdAt, String issuer,
            String subject);

    /** The entries among {@code ownerIds} with a revision in {@code state}. */
    @Query("select distinct r.ownerId from SpellRevision r where r.state = :state and r.ownerId in :ownerIds")
    List<UUID> ownersWith(RevisionState state, Collection<UUID> ownerIds);

    /** What one revision observes: its ruleset and patch, and whether it is a baseline without a patch. */
    interface Observation {
        UUID getOwnerId();

        UUID getRevisionId();

        UUID getRulesetId();

        @Nullable
        UUID getPatchVariantId();

        @Nullable
        CatalogCause getCause();

        @Nullable
        UUID getSourceRevisionId();
    }

    /** What every revision in {@code state} observes; {@code PUBLISHED} gives every published revision. */
    @Query("""
            select r.ownerId as ownerId, r.id as revisionId, r.rulesetId as rulesetId,
            r.effectiveFromPatchVariantId as patchVariantId, r.cause as cause, r.sourceRevisionId as sourceRevisionId
            from SpellRevision r where r.state = :state
            """)
    List<Observation> observations(RevisionState state);

    @Query("""
            select r.ownerId as ownerId, r.id as revisionId, r.rulesetId as rulesetId,
            r.effectiveFromPatchVariantId as patchVariantId, r.cause as cause, r.sourceRevisionId as sourceRevisionId
            from SpellRevision r where r.state = :state and r.ownerId in :ownerIds
            """)
    List<Observation> observations(RevisionState state, Collection<UUID> ownerIds);

    interface Name {
        UUID getOwnerId();

        UUID getRevisionId();

        String getLocale();

        String getName();
    }

    /**
     * The spells' own names (the translations with an empty target key) in {@code locales} of their revisions in
     * {@code state}, newest first: the highest publication sequence first, whatever the ruleset.
     */
    @Query("""
            select r.ownerId as ownerId, r.id as revisionId, t.locale as locale, t.name as name
            from SpellRevision r, SpellTranslation t
            where t.revisionId = r.id and r.state = :state and t.locale in :locales and r.ownerId in :ownerIds
            and t.targetKey = ''
            order by r.publicationSequence desc, r.publishedAt desc, r.id
            """)
    List<Name> names(RevisionState state, Collection<String> locales, Collection<UUID> ownerIds);

    interface Identifier {
        UUID getOwnerId();

        String getIdentifier();
    }

    @Query("select e.id as ownerId, e.code as identifier from SpellIdentity e")
    List<Identifier> codes();
}
