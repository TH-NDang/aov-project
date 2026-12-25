package com.wikiaov.community.community.internal.feed.domain;

import java.text.Normalizer;
import java.util.LinkedHashSet;
import java.util.Locale;
import java.util.Set;
import java.util.regex.Pattern;

/**
 * The parts of a video's title that name the show it belongs to. Channels write the show beside the episode with a bar
 * between them, such as "The bull wins it all | PLAYER'S EYES #7": two videos of one channel that share such a part are
 * episodes of one show.
 */
public final class VideoSeries {
    /** A shorter part is a tag of the match or the channel, not the name of a show. */
    private static final int SHORTEST = 6;
    private static final Pattern BAR = Pattern.compile("[|｜│]");
    private static final Pattern EPISODE = Pattern.compile(
            "(?U)(?:#|\\b(?:tập|tap|ep|episode|phần|part|số)\\b\\.?)\\s*\\d+");
    private static final Pattern NOT_WORDS = Pattern.compile("[^\\p{L}\\p{N}]+");
    /** Names of the game itself, which every channel puts in its titles. */
    private static final Set<String> GAME = Set.of("liên quân mobile", "garena liên quân mobile", "liên quân",
            "arena of valor", "liên quân mobile esports");

    private final Set<String> parts;

    private VideoSeries(Set<String> parts) {
        this.parts = parts;
    }

    public static VideoSeries of(String title) {
        var parts = new LinkedHashSet<String>();
        var composed = Normalizer.normalize(title, Normalizer.Form.NFC).toLowerCase(Locale.ROOT);
        var pieces = BAR.split(composed);
        if (pieces.length < 2) {
            return new VideoSeries(Set.of());
        }

        for (var piece : pieces) {
            var words = NOT_WORDS.matcher(EPISODE.matcher(piece).replaceAll(" ")).replaceAll(" ").strip();
            if (words.length() >= SHORTEST && !GAME.contains(words)) {
                parts.add(words);
            }
        }
        return new VideoSeries(parts);
    }

    /** Whether both titles name one show; the caller compares videos of one channel. */
    public boolean sameAs(VideoSeries other) {
        return parts.stream().anyMatch(other.parts::contains);
    }
}
