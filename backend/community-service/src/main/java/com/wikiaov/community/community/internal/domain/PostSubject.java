package com.wikiaov.community.community.internal.domain;

import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/**
 * What a post is about besides the page it speaks for (spec 04, post subjects, ADR-058): an entry of the Wiki, a
 * circuit, an organization, a competition, a team, a player or a person. It is written {@code kind:id} with the kind in
 * lower case, as a reference in running text names it ({@code <ref=team:...>}).
 */
public record PostSubject(
        Kind kind,
        UUID id
) {
    /** A post names at most this many subjects. */
    public static final int MAX = 8;

    /**
     * The kinds a post may be about. The ids are those of references: a Wiki entry's own id, the page id of a circuit,
     * an organization or a person, the competition id, and the registry id of a team or a player.
     */
    public enum Kind {
        HERO(true),
        ITEM(true),
        ENCHANTMENT(true),
        ARCANA(true),
        SPELL(true),
        MODE(true),
        CIRCUIT(false),
        ORGANIZATION(false),
        COMPETITION(false),
        TEAM(false),
        PLAYER(false),
        PERSON(false);

        private final boolean wiki;

        Kind(boolean wiki) {
            this.wiki = wiki;
        }

        /** Whether the Wiki keeps the entry; this service cannot see its database and takes such ids as given. */
        public boolean wiki() {
            return wiki;
        }
    }

    /** Who chose a subject: the writer, or Admin staff tidying the post afterwards. */
    public enum Origin {
        AUTHOR,
        STAFF
    }

    public PostSubject {
        if (kind == null || id == null) {
            throw new IllegalArgumentException("A subject needs a kind and an id.");
        }
    }

    /** Reads {@code kind:id}; anything else breaks {@link PageRules}. */
    public static PostSubject parse(@Nullable String key) {
        int colon = key == null ? -1 : key.indexOf(':');
        if (colon < 1) {
            throw PageRules.invalid("A subject is written kind:id.");
        }

        try {
            var kind = Kind.valueOf(key.substring(0, colon).strip().toUpperCase(Locale.ROOT));
            return new PostSubject(kind, UUID.fromString(key.substring(colon + 1).strip()));
        } catch (IllegalArgumentException unknown) {
            throw PageRules.invalid("A subject names a known kind and a UUID.");
        }
    }

    /**
     * The subjects a writer chose, in their order, each once; null when the writer sent none, which keeps what the post
     * names. A malformed key or more than {@link #MAX} subjects breaks {@link PageRules}.
     */
    public static @Nullable List<PostSubject> list(@Nullable List<String> keys) {
        if (keys == null) {
            return null;
        }
        var subjects = new LinkedHashSet<PostSubject>();
        for (var key : keys) {
            subjects.add(parse(key));
        }
        if (subjects.size() > MAX) {
            throw PageRules.invalid("A post names at most " + MAX + " subjects.");
        }
        return new ArrayList<>(subjects);
    }

    public String key() {
        return kind.name().toLowerCase(Locale.ROOT) + ":" + id;
    }
}
