package com.wikiaov.community.community.internal.library.domain;

import java.text.Normalizer;
import java.util.List;
import java.util.Locale;
import java.util.stream.Collectors;
import org.jspecify.annotations.Nullable;

/**
 * What a player's-view video says in its description, for one that lists no games: the channel then names the heroes in
 * a sentence, such as "the heroes Maloch, Roxie and Baldum in Khoa's hands" (ADR-105). Skins given away, links, tags and
 * the channel's own footer name heroes the player never touched, so they are left out.
 */
public final class PlayerWords {
    static final int MOST = 2_000;
    private static final String SERIES = "góc nhìn";
    private static final String FOOTER = "••••";
    private static final List<String> OTHER_THINGS = List.of("http", "trang phục", "free", "skin", "giftcode");

    private PlayerWords() {
    }

    /** The words to look for heroes in; null for any other video, and when nothing is said. */
    public static @Nullable String of(String title, @Nullable String description) {
        if (description == null || !lower(title).contains(SERIES)) {
            return null;
        }

        var text = Normalizer.normalize(description, Normalizer.Form.NFC);
        int footer = text.indexOf(FOOTER);
        var words = (footer < 0 ? text : text.substring(0, footer)).lines().map(String::strip)
                .filter(PlayerWords::isAboutPlay).collect(Collectors.joining("\n"));
        if (words.isEmpty()) {
            return null;
        }
        return words.length() > MOST ? words.substring(0, MOST) : words;
    }

    private static boolean isAboutPlay(String line) {
        var lowered = lower(line);
        return !line.isEmpty() && !line.startsWith("#") && OTHER_THINGS.stream().noneMatch(lowered::contains);
    }

    private static String lower(String text) {
        return Normalizer.normalize(text, Normalizer.Form.NFC).toLowerCase(Locale.ROOT);
    }
}
