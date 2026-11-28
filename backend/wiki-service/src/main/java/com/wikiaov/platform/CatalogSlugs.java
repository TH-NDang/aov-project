package com.wikiaov.platform;

import java.text.Normalizer;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.function.Predicate;
import java.util.regex.Pattern;
import org.jspecify.annotations.Nullable;

/**
 * The slug policy of the public Wiki paths (ADR-031): the shape of a slug, how a name folds into one and how a slug
 * that is already taken gets a number. Each catalog keeps its slug table, persistence, errors and audit, and maps a
 * {@link Violation} to its own error code.
 */
public final class CatalogSlugs {
    /** The longest slug; the slug tables store at most this many characters. */
    public static final int MAX_LENGTH = 120;

    private static final Pattern SHAPE = Pattern.compile(CatalogCodes.PATTERN);
    private static final Pattern UUID_SHAPE = Pattern
            .compile("[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}");
    private static final Pattern MARKS = Pattern.compile("\\p{M}+");
    private static final Pattern SEPARATORS = Pattern.compile("[^a-z0-9]+");
    private static final int MAX_SUFFIX = 10_000;

    private CatalogSlugs() {
    }

    /** Why a text cannot be a slug. */
    public enum Violation {
        /** Not lower-case letters and digits in words joined by single hyphens. */
        INVALID,
        /** Longer than {@link #MAX_LENGTH}. */
        TOO_LONG,
        /** Looks like a UUID, which the Wiki also accepts in paths. */
        UUID_SHAPED
    }

    /**
     * The slug a name folds into: lower case, the Vietnamese d with stroke as {@code d}, accents removed, every run of other characters
     * a single hyphen, and at most {@link #MAX_LENGTH} characters, cut between words. Empty when nothing is left, when
     * a letter or digit outside ASCII is left (Thai and Chinese names have no slug yet) or when the result looks like
     * a UUID, so a present result always passes {@link #check}.
     */
    public static Optional<String> fold(@Nullable String name) {
        if (name == null) {
            return Optional.empty();
        }

        String lower = name.toLowerCase(Locale.ROOT).replace('đ', 'd');
        String plain = MARKS.matcher(Normalizer.normalize(lower, Normalizer.Form.NFD)).replaceAll("");
        if (plain.codePoints().anyMatch(c -> c > 0x7F && Character.isLetterOrDigit(c))) {
            return Optional.empty();
        }

        String slug = cut(trimHyphens(SEPARATORS.matcher(plain).replaceAll("-")), MAX_LENGTH);
        return slug.isEmpty() || UUID_SHAPE.matcher(slug).matches() ? Optional.empty() : Optional.of(slug);
    }

    /** The first rule {@code slug} breaks, or empty when it can be a slug. */
    public static Optional<Violation> check(@Nullable String slug) {
        if (slug == null || slug.isEmpty()) {
            return Optional.of(Violation.INVALID);
        }
        if (slug.length() > MAX_LENGTH) {
            return Optional.of(Violation.TOO_LONG);
        }
        if (!SHAPE.matcher(slug).matches()) {
            return Optional.of(Violation.INVALID);
        }
        if (UUID_SHAPE.matcher(slug).matches()) {
            return Optional.of(Violation.UUID_SHAPED);
        }

        return Optional.empty();
    }

    /**
     * {@code base-n}, with {@code base} cut between words so the whole stays within {@link #MAX_LENGTH}.
     *
     * @param base a slug
     * @param n    the number to append, at least 1
     */
    public static String withSuffix(String base, int n) {
        if (n < 1) {
            throw new IllegalArgumentException("A slug suffix is a positive number.");
        }

        String suffix = "-" + n;
        return cut(base, MAX_LENGTH - suffix.length()) + suffix;
    }

    /**
     * {@code base} when {@code taken} accepts it as free, else the first free of {@code base-2}, {@code base-3}, ...
     *
     * @param base  a slug
     * @param taken whether a candidate is already held by someone else
     */
    public static String firstFree(String base, Predicate<String> taken) {
        if (!taken.test(base)) {
            return base;
        }

        for (int n = 2; n <= MAX_SUFFIX; n++) {
            String candidate = withSuffix(base, n);
            if (!taken.test(candidate)) {
                return candidate;
            }
        }
        throw new IllegalStateException("No free slug is left for " + base + ".");
    }

    private static String trimHyphens(String text) {
        int start = text.startsWith("-") ? 1 : 0;
        int end = text.endsWith("-") ? text.length() - 1 : text.length();
        return start >= end ? "" : text.substring(start, end);
    }

    /** At most {@code max} characters of a slug, cut before the word that does not fit when there is one. */
    private static String cut(String slug, int max) {
        if (slug.length() <= max) {
            return slug;
        }

        String head = slug.substring(0, max);
        if (slug.charAt(max) != '-') {
            int boundary = head.lastIndexOf('-');
            if (boundary > 0) {
                head = head.substring(0, boundary);
            }
        }
        return trimHyphens(head);
    }

    /**
     * What one catalog kind has already handed out, for choosing slugs: every slug of each locale, current or
     * retired, and every identifier an entry is reached by (its code and, for heroes, its legacy codes). A slug is
     * taken for an owner when another owner holds it in that locale or is reached by it; an owner may always take its
     * own code.
     *
     * @param <K> how the catalog names an owner: its id, or a reference key for terms
     */
    public static final class Claims<K> {
        private final Map<String, Map<String, K>> slugs = new HashMap<>();
        private final Map<String, List<K>> identifiers = new HashMap<>();

        /** Records a stored slug, current or retired. */
        public Claims<K> slug(String locale, String slug, K owner) {
            slugs.computeIfAbsent(locale, ignored -> new HashMap<>()).putIfAbsent(slug, owner);
            return this;
        }

        /** Records an identifier the owner is reached by in every locale, such as its code. */
        public Claims<K> identifier(String identifier, K owner) {
            identifiers.computeIfAbsent(identifier, ignored -> new ArrayList<>()).add(owner);
            return this;
        }

        /** The other owner that holds {@code slug} in {@code locale} or is reached by it, or empty when it is free. */
        public Optional<K> holder(String locale, String slug, K owner) {
            K stored = slugs.getOrDefault(locale, Map.of()).get(slug);
            if (stored != null && !stored.equals(owner)) {
                return Optional.of(stored);
            }

            return identifiers.getOrDefault(slug, List.of()).stream().filter(other -> !other.equals(owner))
                    .findFirst();
        }

        /**
         * Chooses a new slug for {@code owner} in {@code locale}: {@code base} or the first free numbered form of it,
         * never a slug already stored in that locale, not even the owner's own retired one. The choice is recorded, so
         * the next claim of the same fill sees it.
         *
         * @param base a slug, normally from {@link #fold} or the owner's code
         */
        public String claim(String locale, String base, K owner) {
            var stored = slugs.computeIfAbsent(locale, ignored -> new HashMap<>());
            String slug = firstFree(base, candidate -> stored.containsKey(candidate)
                    || identifiers.getOrDefault(candidate, List.of()).stream().anyMatch(other -> !other.equals(owner)));
            stored.put(slug, owner);
            return slug;
        }
    }
}
