package com.wikiaov.community.community.internal.library.domain;

import java.text.Normalizer;
import java.util.List;
import java.util.regex.Pattern;
import java.util.stream.Collectors;
import org.jspecify.annotations.Nullable;

/**
 * What a player's-view video says in its description: one that lists no games names the heroes in a sentence, such as
 * "the heroes Maloch, Roxie and Baldum in Khoa's hands" (ADR-105), and any may name the player and the two teams
 * (ADR-109). Skins given away, links, tags, the timetable of other matches and the channel's own footer name heroes and
 * teams the video is not about, so they are left out.
 */
public final class PlayerWords {
    static final int MOST = 2_000;
    private static final String FOOTER = "••••";
    private static final List<String> OTHER_THINGS = List.of("http", "trang phục", "free", "skin", "giftcode", "造型",
            "免費", "領取", "สกิน", "ฟรี", "แจก");
    /** An hour of a timetable, and the lines of a list of games, which {@link GameList} reads. */
    private static final Pattern TIMED = Pattern.compile(
            "(?<!\\d)\\d{1,2}:\\d{2}(?!\\d)|^\\W*\\d{3}\\W+(?:game|ván|trận)",
            Pattern.CASE_INSENSITIVE | Pattern.UNICODE_CASE);

    private PlayerWords() {
    }

    /** The words to look for heroes and names in; null for any other video, and when nothing is said. */
    public static @Nullable String of(String title, @Nullable String description) {
        if (description == null || !PlayerView.is(title, description)) {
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
        var lowered = TitleReading.lower(line);
        return !line.isEmpty() && !line.startsWith("#") && OTHER_THINGS.stream().noneMatch(lowered::contains)
                && !TIMED.matcher(line).find();
    }
}
