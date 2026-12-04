package com.wikiaov.community.tournament.internal.broadcasts.domain;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.regex.Pattern;
import org.jspecify.annotations.Nullable;

/**
 * Finds which team of a tournament a broadcast means by a name (ADR-049). Broadcasts write a team by its short name
 * ({@code BME}), its whole name in capitals, the name with a sponsor before it ({@code RELOVE DEEP CROSS GAMING}) or a
 * shorthand of their own ({@code SLX} for SOLYX). A name answers only when exactly one team fits it, tried from the
 * surest reading to the loosest.
 */
public final class TeamNames {
    /** Words a team name often ends with, left out for a second, shorter form of the name. */
    private static final Set<String> TAIL_WORDS = Set.of("esports", "esport", "e sports", "gaming", "club", "team",
            "gaming club", "vn", "vietnam", "th", "thailand", "tw", "tpe");
    private static final Pattern LETTERS = Pattern.compile("\\p{L}[\\p{L}\\p{N}]{1,5}");
    /** A name read as part of a longer one is at least this long, so two letters never stand for a team. */
    private static final int MIN_PART = 4;

    private final Map<UUID, List<String>> names;

    private TeamNames(Map<UUID, List<String>> names) {
        this.names = names;
    }

    /** One team of the tournament with the names it goes by. */
    public record Team(
            UUID id,
            @Nullable String name,
            @Nullable String shortName,
            @Nullable String code,
            List<String> aliases
    ) {
        public Team {
            aliases = aliases == null ? List.of() : List.copyOf(aliases);
        }
    }

    public static TeamNames of(List<Team> teams) {
        var names = new HashMap<UUID, List<String>>();
        for (var team : teams) {
            var forms = new LinkedHashSet<String>();
            add(forms, team.shortName());
            add(forms, team.name());
            add(forms, team.code() == null ? null : team.code().replace('-', ' '));
            team.aliases().forEach(alias -> add(forms, alias));
            for (var form : List.copyOf(forms)) {
                add(forms, withoutTail(form));
            }
            names.put(team.id(), List.copyOf(forms));
        }
        return new TeamNames(Map.copyOf(names));
    }

    /** The team a broadcast means by this name; empty when no team or more than one fits. */
    public Optional<UUID> find(String written) {
        var text = BroadcastText.normalize(written);
        if (text.isEmpty()) {
            return Optional.empty();
        }

        var exact = only(id -> names.get(id).contains(text) || names.get(id).contains(withoutTail(text)));
        if (exact.isPresent()) {
            return exact;
        }

        var part = longestPart(text);
        if (part.isPresent()) {
            return part;
        }

        return shorthand(text);
    }

    /** The team whose longest name stands in the written one as whole words, or holds it whole. */
    private Optional<UUID> longestPart(String text) {
        var padded = " " + text + " ";
        UUID best = null;
        int length = 0;
        boolean tied = false;
        for (var entry : names.entrySet()) {
            for (var form : entry.getValue()) {
                boolean fits = form.length() >= MIN_PART
                        && (padded.contains(" " + form + " ") || (text.length() >= MIN_PART
                                && (" " + form + " ").contains(" " + text + " ")));
                if (!fits) {
                    continue;
                }
                int size = Math.min(form.length(), Math.max(text.length(), MIN_PART));
                if (size > length) {
                    best = entry.getKey();
                    length = size;
                    tied = false;
                } else if (size == length && !entry.getKey().equals(best)) {
                    tied = true;
                }
            }
        }
        return best == null || tied ? Optional.empty() : Optional.of(best);
    }

    /** A shorthand of a few letters that a team's name holds in order, from its first letter on. */
    private Optional<UUID> shorthand(String text) {
        var letters = text.replace(" ", "");
        if (!LETTERS.matcher(letters).matches()) {
            return Optional.empty();
        }
        return only(id -> names.get(id).stream().map(form -> form.replace(" ", ""))
                .anyMatch(form -> form.length() > letters.length() && form.charAt(0) == letters.charAt(0)
                        && inOrder(letters, form)));
    }

    private Optional<UUID> only(java.util.function.Predicate<UUID> fits) {
        var found = new ArrayList<UUID>();
        for (var id : names.keySet()) {
            if (fits.test(id)) {
                found.add(id);
            }
        }
        return found.size() == 1 ? Optional.of(found.getFirst()) : Optional.empty();
    }

    private static boolean inOrder(String letters, String word) {
        int at = 0;
        for (char letter : letters.toCharArray()) {
            at = word.indexOf(letter, at);
            if (at < 0) {
                return false;
            }
            at++;
        }
        return true;
    }

    private static void add(Set<String> forms, @Nullable String name) {
        var normal = BroadcastText.normalize(name);
        if (!normal.isEmpty()) {
            forms.add(normal);
        }
    }

    private static String withoutTail(String name) {
        var words = name;
        boolean changed = true;
        while (changed) {
            changed = false;
            for (var tail : TAIL_WORDS) {
                if (words.endsWith(" " + tail) && words.length() > tail.length() + 1) {
                    words = words.substring(0, words.length() - tail.length() - 1).strip();
                    changed = true;
                }
            }
        }
        return words;
    }
}
