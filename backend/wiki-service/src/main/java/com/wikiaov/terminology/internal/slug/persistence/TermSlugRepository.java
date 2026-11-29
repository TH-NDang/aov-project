package com.wikiaov.terminology.internal.slug.persistence;

import com.wikiaov.terminology.internal.slug.persistence.entity.TermSlug;
import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

/**
 * The public slugs of glossary terms, and the reference entries that decide which terms have slugs and what they
 * are.
 */
public interface TermSlugRepository extends JpaRepository<TermSlug, UUID> {
    List<TermSlug> findByReferenceKeyOrderByCreatedAtAscIdAsc(String referenceKey);

    List<TermSlug> findByReferenceKeyIn(Collection<String> referenceKeys);

    /** The rows of {@code slug} in every locale, current or retired. */
    List<TermSlug> findBySlug(String slug);

    /**
     * Stores a new current slug unless the locale already has that slug or the term already has a current slug there.
     * A native insert, because {@code ON CONFLICT DO NOTHING} lets a fill running at the same time on another
     * instance win without aborting this transaction.
     *
     * @return 1 when the row was stored, 0 when it was left out
     */
    @Modifying(flushAutomatically = true)
    @Query(nativeQuery = true, value = """
            INSERT INTO terminology.term_slug (id, reference_key, locale, slug, created_at, created_by_issuer,
                created_by_subject)
            VALUES (:id, :referenceKey, :locale, :slug, :createdAt, :issuer, :subject)
            ON CONFLICT DO NOTHING
            """)
    int insertIfFree(UUID id, String referenceKey, String locale, String slug, Instant createdAt, String issuer,
            String subject);

    /** The reference keys of the entries of {@code kind}, in the editors' order. */
    @Query("select e.referenceKey from ReferenceEntry e where e.kind = :kind order by e.displayOrder, e.referenceKey")
    List<String> referenceKeys(String kind);

    /** The reference keys of the entries of {@code kind} that the Wiki glossary lists, in the editors' order. */
    @Query("""
            select e.referenceKey from ReferenceEntry e where e.kind = :kind and e.inGlossary = true
            order by e.displayOrder, e.referenceKey
            """)
    List<String> glossaryKeys(String kind);

    interface Name {
        String getReferenceKey();

        String getLocale();

        String getName();
    }

    /** The names of the entries of {@code kind} among {@code referenceKeys}, in every locale they have. */
    @Query("""
            select e.referenceKey as referenceKey, t.locale as locale, t.name as name
            from ReferenceEntry e, ReferenceTranslation t
            where t.entryId = e.id and e.kind = :kind and e.referenceKey in :referenceKeys
            """)
    List<Name> names(String kind, Collection<String> referenceKeys);
}
