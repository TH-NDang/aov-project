package com.wikiaov.platform;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;
import java.util.regex.Pattern;
import org.jspecify.annotations.Nullable;

/**
 * How far catalog content is translated, for the Admin translation page: for each entry readers can open, the locales
 * each of its text fields is written in. Content is written in Vietnamese first, so a field needs a translation in a
 * locale once it has Vietnamese text. Each catalog gives its entries through {@link TranslationCoverageSource}; the
 * {@code query} module joins them.
 */
public final class TranslationCoverage {
    /** Vietnamese first, then English, then the other locales by tag. */
    public static final Comparator<String> LOCALE_ORDER = Comparator
            .comparingInt((String locale) -> locale.equals(CatalogLocales.DEFAULT)
                    ? 0
                    : locale.equals(CatalogLocales.ENGLISH) ? 1 : 2)
            .thenComparing(Comparator.naturalOrder());

    /** Letters only Vietnamese writes; a translation that still has them, word for word, was never translated. */
    private static final Pattern VIETNAMESE_LETTERS = Pattern
            .compile("[àáảãạăắằẳẵặâấầẩẫậđèéẻẽẹêếềểễệìíỉĩịòóỏõọôốồổỗộơớờởỡợùúủũụưứừửữựỳýỷỹỵ]",
                    Pattern.CASE_INSENSITIVE | Pattern.UNICODE_CASE);

    private TranslationCoverage() {
    }

    /** The parts of the catalogs whose text is counted. */
    public enum Area {
        HERO_PROFILE,
        HERO_SKILL,
        HERO_SKIN,
        ITEM,
        ARCANA,
        ENCHANTMENT,
        SPELL,
        TERM,
        GAME_MODE
    }

    /**
     * One text field of an entry.
     *
     * @param key     the field, such as {@code name} or {@code description}
     * @param source  the text to translate from: the Vietnamese one, else that of the first locale it is written in
     * @param written the locales with text of their own, Vietnamese included
     * @param copied  the locales whose text repeats the Vietnamese word for word while it has Vietnamese letters: a
     *                reader of that locale cannot read it either, so it still needs a translation
     */
    public record Field(
            String key,
            String source,
            List<String> written,
            List<String> copied
    ) {
        public Field {
            written = List.copyOf(written);
            copied = List.copyOf(copied);
        }
    }

    /**
     * One entry of an area.
     *
     * @param area       the part of the catalogs
     * @param ownerId    the catalog entry: the hero of a profile, skill or skin, the item, the term
     * @param ownerCode  its code; a term's is its reference key
     * @param partKey    the part of the owner this entry is: a skill or skin key, a spell's target, a rule of a game
     *                   mode; null for the owner itself
     * @param name       the name readers see, in Vietnamese when it has one
     * @param revisionId the published revision read, which an editor opens; null where content has no revisions
     * @param fields     the text fields, in the order the editor shows them
     */
    public record Entry(
            Area area,
            UUID ownerId,
            String ownerCode,
            @Nullable String partKey,
            String name,
            @Nullable UUID revisionId,
            List<Field> fields
    ) {
        public Entry {
            fields = List.copyOf(fields);
        }
    }

    /**
     * The texts of one entry, collected locale by locale; {@link #fields()} then tells which locales each field is
     * written in.
     */
    public static final class Texts {
        private final List<String> keys;
        private final Map<String, Map<String, String>> byLocale = new LinkedHashMap<>();

        private Texts(List<String> keys) {
            this.keys = List.copyOf(keys);
        }

        /** Records the text of one field in one locale; a blank text counts as none. */
        public Texts put(String locale, String key, @Nullable String text) {
            if (!keys.contains(key)) {
                throw new IllegalArgumentException("Unknown field " + key);
            }
            if (text != null && !text.isBlank()) {
                byLocale.computeIfAbsent(locale, ignored -> new LinkedHashMap<>()).put(key, text.strip());
            }
            return this;
        }

        /** The text of a field in a locale, if it has one. */
        public @Nullable String text(String locale, String key) {
            var texts = byLocale.get(locale);
            return texts == null ? null : texts.get(key);
        }

        /** The name readers see: the Vietnamese one, else English, else {@code fallback}. */
        public String name(String key, String fallback) {
            String vietnamese = text(CatalogLocales.DEFAULT, key);
            if (vietnamese != null) {
                return vietnamese;
            }
            return Objects.requireNonNullElse(text(CatalogLocales.ENGLISH, key), fallback);
        }

        /**
         * Each field with the locales it is written in. A field no locale has text for is left out: there is
         * nothing to translate.
         */
        public List<Field> fields() {
            var locales = byLocale.keySet().stream().sorted(LOCALE_ORDER).toList();
            var fields = new ArrayList<Field>(keys.size());
            for (String key : keys) {
                String vietnamese = text(CatalogLocales.DEFAULT, key);
                var written = new ArrayList<String>();
                var copied = new ArrayList<String>();
                for (String locale : locales) {
                    String text = text(locale, key);
                    if (text == null) {
                        continue;
                    }
                    if (!locale.equals(CatalogLocales.DEFAULT) && isCopy(text, vietnamese)) {
                        copied.add(locale);
                    } else {
                        written.add(locale);
                    }
                }
                if (!written.isEmpty() || !copied.isEmpty()) {
                    String source = text(written.isEmpty() ? copied.getFirst() : written.getFirst(), key);
                    fields.add(new Field(key, source, written, copied));
                }
            }
            return fields;
        }
    }

    /** Whether a translation only repeats the Vietnamese text, which has letters no other language writes. */
    public static boolean isCopy(String text, @Nullable String vietnamese) {
        return text.equals(vietnamese) && VIETNAMESE_LETTERS.matcher(text).find();
    }

    /** Starts the texts of an entry whose fields are {@code keys}, in that order. */
    public static Texts texts(String... keys) {
        return new Texts(List.of(keys));
    }

    /** The words of a catalog translation's effects, one per line, so a field can compare them as one text. */
    public static @Nullable String effectsText(@Nullable List<CatalogText.Effect> effects) {
        if (effects == null || effects.isEmpty()) {
            return null;
        }
        var lines = new ArrayList<String>(effects.size());
        for (var effect : effects) {
            String line = String.join(" ", Objects.requireNonNullElse(effect.name(), ""),
                    Objects.requireNonNullElse(effect.description(), "")).strip();
            if (!line.isEmpty()) {
                lines.add(line);
            }
        }
        return lines.isEmpty() ? null : String.join("\n", lines);
    }
}
