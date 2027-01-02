package com.wikiaov.community.community.internal.library.domain;

import java.text.Normalizer;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.regex.Pattern;
import org.jspecify.annotations.Nullable;

/**
 * Which players and teams a text names. The channels write a nickname as they like: in capitals, without its accents, in
 * two words ("Quang Hai" for QuangHai) or with a letter doubled or not ("Bang" for Bangg). An
 * accent that is not the name's makes it another word, so the Vietnamese for "winter" never names a player called Dong,
 * and so does a doubled letter in a name of three: "BOOM" is a team, not the player Bom.
 */
final class NamedIn {
    private static final Pattern LATIN = Pattern.compile("[\\p{IsLatin}\\p{N}]+");
    private static final Pattern DOUBLED = Pattern.compile("(.)\\1+");
    /** Shorter names only count as written, in capitals. */
    private static final int SHORT = 3;
    /** A name this long is no everyday word, whatever its accents. */
    private static final int LONG = 6;

    private final String text;
    private final List<String> inOrder = new ArrayList<>();
    private final Set<String> words = new HashSet<>();
    /** The words of the text and every two of them in a row, by what is left without accents and doubled letters. */
    private final Map<String, List<Spelling>> spellings = new HashMap<>();
    private final String folded;

    NamedIn(@Nullable String source) {
        text = Normalizer.normalize(source == null ? "" : source, Normalizer.Form.NFC);
        LATIN.matcher(text).results().forEach(found -> inOrder.add(found.group()));
        words.addAll(inOrder);
        String before = null;
        for (var word : inOrder) {
            var lowered = word.toLowerCase(Locale.ROOT);
            add(Spelling.of(lowered));
            if (before != null) {
                add(Spelling.of(before + lowered));
            }
            before = lowered;
        }
        folded = " " + String.join(" ", inOrder.stream().map(TitleReading::fold).toList()) + " ";
    }

    private void add(Spelling spelling) {
        spellings.computeIfAbsent(spelling.single(), ignored -> new ArrayList<>()).add(spelling);
    }

    boolean player(List<String> names) {
        return names.stream().anyMatch(this::player);
    }

    private boolean player(String name) {
        var composed = Normalizer.normalize(name, Normalizer.Form.NFC);
        var joined = String.join("", parts(composed));
        if (joined.isEmpty()) {
            return composed.length() >= 2 && text.contains(composed);
        }
        if (joined.length() < SHORT) {
            return writtenInCapitals(joined);
        }
        var wanted = Spelling.of(joined.toLowerCase(Locale.ROOT));
        return spellings.getOrDefault(wanted.single(), List.of()).stream().anyMatch(wanted::isWrittenAs);
    }

    /** Whether a player stands right after the team's name of one word, as in "DCG Yue", where no everyday word does. */
    boolean playerOf(List<String> team, List<String> names) {
        for (int at = 0; at + 1 < inOrder.size(); at++) {
            var next = inOrder.get(at + 1);
            var both = at + 2 < inOrder.size() ? next + inOrder.get(at + 2) : next;
            if (isTeam(inOrder.get(at), team)
                    && names.stream().anyMatch(name -> isPlayer(next, name) || isPlayer(both, name))) {
                return true;
            }
        }
        return false;
    }

    private static boolean isTeam(String word, List<String> names) {
        return names.stream().anyMatch(name -> name.length() <= SHORT
                ? word.equals(name.toUpperCase(Locale.ROOT))
                : TitleReading.fold(word).equals(TitleReading.fold(name)));
    }

    private static boolean isPlayer(String word, String name) {
        var joined = String.join("", parts(name));
        if (joined.length() < SHORT) {
            return word.equals(joined.toUpperCase(Locale.ROOT));
        }
        var wanted = Spelling.of(joined.toLowerCase(Locale.ROOT));
        var written = Spelling.of(word.toLowerCase(Locale.ROOT));
        return wanted.single().equals(written.single()) && wanted.isWrittenAs(written);
    }

    private static List<String> parts(String name) {
        return LATIN.matcher(Normalizer.normalize(name, Normalizer.Form.NFC)).results().map(found -> found.group())
                .toList();
    }

    /** A team is named in full, or by its short name, which up to three letters long counts in capitals only. */
    boolean team(List<String> names) {
        return names.stream().anyMatch(name -> {
            var parts = parts(name);
            if (parts.size() == 1 && parts.getFirst().length() <= SHORT) {
                return writtenInCapitals(parts.getFirst());
            }
            return !parts.isEmpty()
                    && folded.contains(" " + String.join(" ", parts.stream().map(TitleReading::fold).toList()) + " ");
        });
    }

    private boolean writtenInCapitals(String name) {
        return words.contains(name.toUpperCase(Locale.ROOT));
    }

    /**
     * A word in lower case, {@code plain} without its accents, and {@code single} without doubled letters too.
     */
    private record Spelling(
            String word,
            String plain,
            String single
    ) {
        static Spelling of(String word) {
            var plain = TitleReading.fold(word);
            return new Spelling(word, plain, undoubled(plain));
        }

        boolean isWrittenAs(Spelling written) {
            if (!written.plain.equals(plain) && single.length() <= SHORT) {
                return false;
            }
            return plain.length() >= LONG || written.plain.equals(written.word)
                    || undoubled(written.word).equals(undoubled(word));
        }

        private static String undoubled(String word) {
            return DOUBLED.matcher(word).replaceAll("$1");
        }
    }
}
