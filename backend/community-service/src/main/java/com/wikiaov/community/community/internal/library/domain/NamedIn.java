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
 * Which players and teams a text names. The channels write a nickname as they like: in capitals, without its accents
 * ("BETROC" for BéTrọc), in two words ("Quang Hải" for QuangHai) or with a letter doubled or not ("Bâng" for Bângg). An
 * accent that is not the name's makes it another word, so the Vietnamese for "winter" never names a player called Dong.
 */
final class NamedIn {
    private static final Pattern LATIN = Pattern.compile("[\\p{IsLatin}\\p{N}]+");
    private static final Pattern DOUBLED = Pattern.compile("(.)\\1+");
    /** Shorter names only count as written, in capitals. */
    private static final int SHORT = 3;
    /** A name this long is no everyday word, whatever its accents. */
    private static final int LONG = 6;

    private final String text;
    private final Set<String> words = new HashSet<>();
    /** The words of the text and every two of them in a row, by what is left without accents and doubled letters. */
    private final Map<String, List<Spelling>> spellings = new HashMap<>();
    private final String folded;

    NamedIn(@Nullable String source) {
        text = Normalizer.normalize(source == null ? "" : source, Normalizer.Form.NFC);
        var inOrder = new ArrayList<String>();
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
        var joined = String.join("", LATIN.matcher(composed).results().map(found -> found.group()).toList());
        if (joined.isEmpty()) {
            return composed.length() >= 2 && text.contains(composed);
        }
        if (joined.length() < SHORT) {
            return writtenInCapitals(joined);
        }
        var wanted = Spelling.of(joined.toLowerCase(Locale.ROOT));
        return spellings.getOrDefault(wanted.single(), List.of()).stream().anyMatch(wanted::isWrittenAs);
    }

    /** A team is named in full, or by its short name, which up to three letters long counts in capitals only. */
    boolean team(List<String> names) {
        return names.stream().anyMatch(name -> {
            var parts = LATIN.matcher(Normalizer.normalize(name, Normalizer.Form.NFC)).results()
                    .map(found -> found.group()).toList();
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
            if (!written.plain.equals(plain) && single.length() < SHORT) {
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
