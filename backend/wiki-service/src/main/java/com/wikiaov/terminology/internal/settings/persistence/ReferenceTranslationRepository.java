package com.wikiaov.terminology.internal.settings.persistence;

import com.wikiaov.terminology.internal.settings.persistence.entity.ReferenceTranslation;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface ReferenceTranslationRepository extends JpaRepository<ReferenceTranslation, UUID> {
    interface HeroAliases {
        String getReferenceKey();

        String getLocale();

        List<String> getAliases();
    }

    @Query("""
        SELECT entry.referenceKey AS referenceKey, text.locale AS locale, text.aliases AS aliases
          FROM ReferenceTranslation text JOIN ReferenceEntry entry ON entry.id=text.entryId
         WHERE entry.kind='hero'
        """)
    List<HeroAliases> heroAliases();

    interface EntryName {
        String getReferenceKey();

        String getName();
    }

    /** The names in {@code locale} of the entries of {@code kind}, by reference key. */
    @Query("""
        SELECT entry.referenceKey AS referenceKey, text.name AS name
          FROM ReferenceTranslation text JOIN ReferenceEntry entry ON entry.id=text.entryId
         WHERE entry.kind=:kind AND text.locale=:locale
        """)
    List<EntryName> names(String kind, String locale);

    interface StoredEntryName {
        String getReferenceKey();

        String getLocale();

        String getName();

        List<String> getAliases();
    }

    /** The names of the entries of {@code kind} in every locale, each entry's by locale tag. */
    @Query("""
        SELECT entry.referenceKey AS referenceKey, text.locale AS locale, text.name AS name, text.aliases AS aliases
          FROM ReferenceTranslation text JOIN ReferenceEntry entry ON entry.id=text.entryId
         WHERE entry.kind=:kind
         ORDER BY entry.referenceKey, text.locale
        """)
    List<StoredEntryName> storedNames(String kind);

    /** One translation of an entry, with the entry's reference key. */
    interface EntryText {
        UUID getEntryId();

        String getReferenceKey();

        int getDisplayOrder();

        String getLocale();

        String getName();

        String getDescription();
    }

    /** Every translation of the entries of {@code kind}, in the glossary's order. */
    @Query("""
        SELECT entry.id AS entryId, entry.referenceKey AS referenceKey, entry.displayOrder AS displayOrder,
               text.locale AS locale, text.name AS name, text.description AS description
          FROM ReferenceTranslation text JOIN ReferenceEntry entry ON entry.id=text.entryId
         WHERE entry.kind=:kind
         ORDER BY entry.displayOrder, entry.referenceKey
        """)
    List<EntryText> texts(String kind);
}
