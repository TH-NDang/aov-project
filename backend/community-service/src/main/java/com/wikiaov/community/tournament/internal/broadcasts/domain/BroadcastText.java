package com.wikiaov.community.tournament.internal.broadcasts.domain;

import java.text.Normalizer;
import java.time.DateTimeException;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Optional;
import java.util.regex.Pattern;
import org.jspecify.annotations.Nullable;

/**
 * What the title and description of a broadcast say about a tournament (ADR-049): which matches it shows, on which day
 * and at which hour. Channels write them in a few fixed shapes: the stream of a day names its pairings and the day
 * ({@code BME vs BMG | ANK vs SLX | SWISS STAGE | AIC 2026 (DAY 03/12)}, with the Vietnamese word for day), its
 * description lists the hour of each pairing ({@code 13:00 BME vs BMG}), and the video of one match names both teams in
 * full.
 */
public final class BroadcastText {
    private static final Pattern SEPARATORS = Pattern.compile("\\s*(?:[|｜•]|\\s[-–—]\\s)\\s*");
    private static final Pattern VERSUS = Pattern.compile("^(.+?)\\s+(?:vs\\.?|v\\.s\\.?)\\s+(.+)$",
            Pattern.CASE_INSENSITIVE);
    private static final Pattern BRACKETED_DAY = Pattern.compile(
            "\\(\\s*(\\d{1,2})\\s*[/.-]\\s*(\\d{1,2})(?:\\s*[/.-]\\s*(\\d{2,4}))?\\s*\\)");
    private static final Pattern MARKED_DAY = Pattern.compile(
            "(?:ng[aà]y|day)\\s*(\\d{1,2})\\s*[/.-]\\s*(\\d{1,2})(?:\\s*[/.-]\\s*(\\d{2,4}))?",
            Pattern.CASE_INSENSITIVE | Pattern.UNICODE_CASE);
    private static final Pattern HOUR_LINE = Pattern.compile(
            "(?<![\\d:])(\\d{1,2})\\s*[:hH]\\s*(\\d{2})(?![\\d:])\\W*(.*)$",
            Pattern.UNICODE_CHARACTER_CLASS);
    private static final Pattern LABEL_DAY = Pattern
            .compile("(?<![\\d/])(\\d{1,2})/(\\d{1,2})(?:/(\\d{2,4}))?(?![\\d/])");
    private static final Pattern LABEL_RECORD = Pattern.compile("(?<![\\d/-])(\\d)-(\\d)(?![\\d/-])");
    private static final Pattern CHAPTER_START = Pattern.compile("^\\W*0?0:00(?!\\d)");
    /** Words that only say what the line is, before a colon: a live mark, a replay mark and the like. */
    private static final Pattern LEAD = Pattern.compile("^[^:]{0,40}:\\s*");
    private static final Pattern NAME_EDGES = Pattern.compile("^[^\\p{L}\\p{N}]+|[^\\p{L}\\p{N}]+$");
    private static final Pattern NOT_ALNUM = Pattern.compile("[^\\p{L}\\p{N}]+");
    private static final Pattern MARKS = Pattern.compile("\\p{M}+");
    private static final int MAX_NAME = 60;

    private BroadcastText() {
    }

    /** Two names a broadcast puts against each other, as it writes them, with the hour it gives, if any. */
    public record Pairing(
            String first,
            String second,
            @Nullable LocalTime time
    ) {
    }

    /**
     * The pairings a title names, in order. Each part between separators is read on its own; a part like {@code LIVE: A vs
     * B} loses the words before its colon.
     */
    public static List<Pairing> titlePairings(String title) {
        var pairings = new ArrayList<Pairing>();
        for (var part : SEPARATORS.split(title == null ? "" : title)) {
            pairing(part, null).ifPresent(pairings::add);
        }
        return List.copyOf(pairings);
    }

    /**
     * The pairings of a description that come with an hour, one per line, such as {@code ⚡ 13:00 ▶ BME vs BMG}. A
     * description with chapters, whose first mark is {@code 0:00}, gives none: its marks are places in the video.
     */
    public static List<Pairing> scheduledPairings(String description) {
        var lines = (description == null ? "" : description).split("\\R");
        for (var line : lines) {
            if (CHAPTER_START.matcher(line).find()) {
                return List.of();
            }
        }
        var pairings = new ArrayList<Pairing>();
        for (var line : lines) {
            var hour = HOUR_LINE.matcher(line.strip());
            if (!hour.find()) {
                continue;
            }
            int hours = Integer.parseInt(hour.group(1));
            int minutes = Integer.parseInt(hour.group(2));
            if (hours > 23 || minutes > 59) {
                continue;
            }
            var rest = SEPARATORS.split(hour.group(3));
            if (rest.length > 0) {
                pairing(rest[0], LocalTime.of(hours, minutes)).ifPresent(pairings::add);
            }
        }
        return List.copyOf(pairings);
    }

    /**
     * The day a title gives: {@code DAY 03/12} (or the Vietnamese word for day) or {@code (03/12)}. Without a year it is read in
     * {@code from}'s year, or the year after when that day would lie more than six months before {@code from}.
     */
    public static Optional<LocalDate> day(String title, LocalDate from) {
        var text = title == null ? "" : title;
        var marked = MARKED_DAY.matcher(text);
        if (marked.find()) {
            return date(marked.group(1), marked.group(2), marked.group(3), from);
        }
        var bracketed = BRACKETED_DAY.matcher(text);
        return bracketed.find()
                ? date(bracketed.group(1), bracketed.group(2), bracketed.group(3), from)
                : Optional.empty();
    }

    /**
     * The day an editor's match label ends with, as in {@code Round 2 · 1-0 · 5/12}: the last {@code d/m} of the label,
     * read like {@link #day}.
     */
    public static Optional<LocalDate> labelDay(@Nullable String label, LocalDate from) {
        if (label == null) {
            return Optional.empty();
        }
        var found = LABEL_DAY.matcher(label);
        Optional<LocalDate> last = Optional.empty();
        while (found.find()) {
            last = date(found.group(1), found.group(2), found.group(3), from);
        }
        return last;
    }

    /** The wins and losses a Swiss label names, as in {@code Round 2 · 1-0 · 5/12}; empty when it names none. */
    public static Optional<int[]> labelRecord(@Nullable String label) {
        if (label == null) {
            return Optional.empty();
        }
        var found = LABEL_RECORD.matcher(label);
        return found.find()
                ? Optional.of(new int[] {Integer.parseInt(found.group(1)), Integer.parseInt(found.group(2))})
                : Optional.empty();
    }

    /** Whether a title or description names one of the tags, compared without case, accents, spaces or signs. */
    public static boolean mentions(String text, List<String> tags) {
        var compact = compact(text);
        return tags.stream().map(BroadcastText::compact).anyMatch(tag -> tag.length() >= 3 && compact.contains(tag));
    }

    /** Lower case, without accents, with every run of other signs as one space: how names are compared. */
    public static String normalize(@Nullable String text) {
        if (text == null) {
            return "";
        }
        var plain = MARKS.matcher(Normalizer.normalize(text.replace('đ', 'd').replace('Đ', 'D'), Normalizer.Form.NFD))
                .replaceAll("");
        return NOT_ALNUM.matcher(plain.toLowerCase(Locale.ROOT)).replaceAll(" ").strip();
    }

    /** {@link #normalize} without its spaces. */
    public static String compact(@Nullable String text) {
        return normalize(text).replace(" ", "");
    }

    private static Optional<Pairing> pairing(String part, @Nullable LocalTime time) {
        var text = part.strip();
        var versus = VERSUS.matcher(text);
        if (!versus.matches()) {
            return Optional.empty();
        }
        var first = LEAD.matcher(versus.group(1)).replaceFirst("");
        var second = versus.group(2);
        first = clean(first);
        second = clean(second);
        if (first.isEmpty() || second.isEmpty() || first.length() > MAX_NAME || second.length() > MAX_NAME) {
            return Optional.empty();
        }
        return Optional.of(new Pairing(first, second, time));
    }

    private static String clean(String name) {
        return NAME_EDGES.matcher(name.strip()).replaceAll("").strip();
    }

    private static Optional<LocalDate> date(String day, String month, @Nullable String year, LocalDate from) {
        try {
            int d = Integer.parseInt(day);
            int m = Integer.parseInt(month);
            if (year != null) {
                int y = Integer.parseInt(year);
                return Optional.of(LocalDate.of(y < 100 ? 2000 + y : y, m, d));
            }
            var guess = LocalDate.of(from.getYear(), m, d);
            if (guess.isBefore(from.minusMonths(6))) {
                guess = guess.plusYears(1);
            }
            return Optional.of(guess);
        } catch (NumberFormatException | DateTimeException invalid) {
            return Optional.empty();
        }
    }
}
