package com.wikiaov.platform;

import java.time.Instant;
import java.util.ArrayList;
import java.util.Collection;
import java.util.Collections;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/**
 * Shared vocabulary of the public slugs (ADR-031): the entry each catalog gives the public slug index through
 * {@link PublicSlugSource}, the admin view of one entry's slugs and what a change of a slug does. Each catalog keeps its
 * slug table, persistence, errors and audit; {@link CatalogSlugs} holds the slug policy.
 */
public final class PublicSlugs {
    public static final String HERO = "hero";
    public static final String ITEM = "item";
    public static final String ARCANA = "arcana";
    public static final String SPELL = "spell";
    public static final String ENCHANTMENT = "enchantment";
    public static final String TERM = "term";
    public static final String MODE = "mode";

    /** The issuer of the slugs a fill creates and of its audit entry: no person chose them. */
    public static final String FILL_ISSUER = "urn:wikiaov:system";

    /** The subject of the slugs a fill creates and of its audit entry. */
    public static final String FILL_SUBJECT = "public-slugs";

    /** The aggregate id of the audit entry a fill records; one fill covers many entries, so it names none. */
    public static final UUID FILL_AUDIT_ID = new UUID(0, 0);

    private static final Comparator<Row> OLDEST_FIRST = Comparator.comparing(Row::createdAt)
            .thenComparing(Row::slug);

    private PublicSlugs() {
    }

    /**
     * One public entry in the slug index.
     *
     * @param kind    {@link #HERO}, {@link #ITEM}, {@link #ARCANA}, {@link #SPELL}, {@link #ENCHANTMENT},
     *                {@link #TERM} or {@link #MODE}
     * @param id      the entry's id; {@code null} for a term, whose code is its reference key
     * @param code    the stable identifier, which always resolves in every locale
     * @param slugs   the current slug per locale, only for locales that have one
     * @param retired the earlier slugs per locale, oldest first; they still lead to this entry
     * @param aliases other identifiers that still resolve, such as a hero's legacy codes
     */
    public record Entry(
            String kind,
            @Nullable UUID id,
            String code,
            Map<String, String> slugs,
            Map<String, List<String>> retired,
            List<String> aliases
    ) {
        public Entry {
            // Sorted keys keep the serialized index, and so its entity tag, the same for the same slugs.
            slugs = slugs == null ? Map.of() : Collections.unmodifiableMap(new TreeMap<>(slugs));
            var copy = new TreeMap<String, List<String>>();
            if (retired != null) {
                retired.forEach((locale, values) -> copy.put(locale, List.copyOf(values)));
            }
            retired = Collections.unmodifiableMap(copy);
            aliases = aliases == null ? List.of() : List.copyOf(aliases);
        }
    }

    /** One stored slug of an entry, as the helpers of this class read it. */
    public record Row(
            String locale,
            String slug,
            Instant createdAt,
            @Nullable Instant retiredAt
    ) {
    }

    /** The slugs of one entry for an editor: one row for each Wiki locale, in the order of the Wiki locales. */
    public record View(
            List<LocaleView> entries
    ) {
    }

    /**
     * @param current the current slug, or {@code null} when the locale has none yet and clients use the code
     * @param retired the earlier slugs, oldest first
     */
    public record LocaleView(
            String locale,
            @Nullable String current,
            List<RetiredSlug> retired
    ) {
    }

    public record RetiredSlug(
            String slug,
            Instant retiredAt
    ) {
    }

    /** What setting a slug does to an entry's slugs in one locale. */
    public enum Change {
        /** The slug is already current. */
        UNCHANGED,
        /** The slug is one of the entry's retired slugs: it becomes current again and the current one is retired. */
        REVIVE,
        /** The slug is new for the entry: the current one is retired and the slug is stored as current. */
        CREATE
    }

    /** The index entry of one public entry from its stored slugs and the other identifiers it is reached by. */
    public static Entry entry(String kind, @Nullable UUID id, String code, Collection<Row> rows,
            Collection<String> aliases) {
        var slugs = new TreeMap<String, String>();
        var retired = new TreeMap<String, List<String>>();
        rows.stream().sorted(OLDEST_FIRST).forEach(row -> {
            if (row.retiredAt() == null) {
                slugs.put(row.locale(), row.slug());
            } else {
                retired.computeIfAbsent(row.locale(), ignored -> new ArrayList<>()).add(row.slug());
            }
        });

        return new Entry(kind, id, code, slugs, retired, aliases.stream().sorted().toList());
    }

    /** The editor's view of one entry's stored slugs, with a row for every Wiki locale. */
    public static View view(Collection<Row> rows) {
        var ordered = rows.stream().sorted(OLDEST_FIRST).toList();
        var entries = new ArrayList<LocaleView>();
        for (String locale : CatalogLocales.WIKI_LOCALES) {
            String current = null;
            var retired = new ArrayList<RetiredSlug>();
            for (Row row : ordered) {
                if (!row.locale().equals(locale)) {
                    continue;
                }
                if (row.retiredAt() == null) {
                    current = row.slug();
                } else {
                    retired.add(new RetiredSlug(row.slug(), row.retiredAt()));
                }
            }
            entries.add(new LocaleView(locale, current, List.copyOf(retired)));
        }

        return new View(List.copyOf(entries));
    }

    /** What setting {@code slug} as the current slug of {@code locale} does, given all stored slugs of the entry. */
    public static Change change(Collection<Row> rows, String locale, String slug) {
        for (Row row : rows) {
            if (row.locale().equals(locale) && row.slug().equals(slug)) {
                return row.retiredAt() == null ? Change.UNCHANGED : Change.REVIVE;
            }
        }

        return Change.CREATE;
    }
}
