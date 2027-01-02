package com.wikiaov.community.community.internal.library.domain;

import java.text.Normalizer;
import java.util.ArrayList;
import java.util.List;
import java.util.regex.Pattern;
import org.jspecify.annotations.Nullable;

/**
 * Reads the games a description lists with their times, such as "1:29 Game 2: Marja". The esports channel writes them
 * under its player's-view videos: one player, every game of a match, mostly a different hero in each (ADR-105). Other
 * chapters, such as the intro, are left out.
 */
public final class GameList {
    /** A best-of-seven has seven games; a list longer than this is not one of a match. */
    static final int MOST = 20;
    private static final int LONGEST_PICK = 80;
    /**
     * A time, the word for a game with its number, and what was picked. The channel sometimes forgets the colon
     * ("013 Game 1"), so three digits alone read as a time too.
     */
    private static final Pattern LINE = Pattern.compile(
            "^[^\\p{L}\\p{N}]*(?:(?:(\\d{1,2}):)?(\\d{1,2}):(\\d{2})|(\\d)(\\d{2}))[^\\p{L}\\p{N}]+"
                    + "(?:game|ván|trận)\\s*(\\d{1,2})[\\s:.\\-–—|]+(.+)$",
            Pattern.CASE_INSENSITIVE | Pattern.UNICODE_CASE | Pattern.MULTILINE);

    private GameList() {
    }

    /** The games in the order the description lists them, without the heroes; empty when it lists none. */
    public static List<VideoGame> of(@Nullable String description) {
        if (description == null || description.isBlank()) {
            return List.of();
        }

        var games = new ArrayList<VideoGame>();
        var lines = LINE.matcher(Normalizer.normalize(description, Normalizer.Form.NFC));
        while (lines.find() && games.size() < MOST) {
            var pick = lines.group(7).strip();
            if (pick.isEmpty()) {
                continue;
            }
            boolean colon = lines.group(2) != null;
            int hours = lines.group(1) == null ? 0 : Integer.parseInt(lines.group(1));
            int minutes = Integer.parseInt(lines.group(colon ? 2 : 4));
            int seconds = Integer.parseInt(lines.group(colon ? 3 : 5));
            games.add(new VideoGame(Integer.parseInt(lines.group(6)), hours * 3600 + minutes * 60 + seconds,
                    pick.length() > LONGEST_PICK ? pick.substring(0, LONGEST_PICK) : pick, null));
        }
        return List.copyOf(games);
    }
}
