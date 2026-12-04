package com.wikiaov.community.tournament.internal.broadcasts.domain;

import com.wikiaov.community.tournament.internal.planning.domain.CompetitionPlan;
import com.wikiaov.community.tournament.internal.planning.domain.CompetitionPlan.Match;
import com.wikiaov.community.tournament.internal.planning.domain.CompetitionPlan.Slot;
import com.wikiaov.community.tournament.internal.planning.domain.CompetitionPlan.Stage;
import com.wikiaov.community.tournament.internal.planning.domain.CompetitionResults.Resolved;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Objects;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/**
 * Puts what broadcasts show into a tournament's plan (ADR-049). A pairing that a planned match already holds stays
 * there; otherwise it fills the open match that fits it best: same stage, the day its label or time gives, the round
 * the teams have reached and, for a Swiss stage, the wins and losses its label names. Only empty places are filled: a
 * team, an hour or a video already in the plan is never changed, and a match fed by the winner or loser of another
 * waits until that match has its score.
 */
public final class BroadcastPlanner {
    private static final int PARTIAL = 100;
    private static final int SAME_DAY = 50;
    private static final int OTHER_DAY = -50;
    private static final int SAME_ROUND = 30;
    private static final int OTHER_ROUND = -30;
    private static final int SAME_RECORD = 20;
    private static final int OTHER_RECORD = -40;
    private static final int STAGE_HINT = 10;
    private static final int OTHER_STAGE = -60;
    /** How far apart a pairing's day and the day of a match may be, for the match to be the pairing's. */
    private static final int NEAR_DAYS = 2;

    private BroadcastPlanner() {
    }

    /** A video a broadcast channel published, read for the matches it shows. */
    public record Sighting(
            String videoId,
            String channelId,
            String channelTitle,
            boolean preferred,
            Kind kind,
            LocalDate day,
            @Nullable Instant startedAt,
            @Nullable String stageHint,
            List<Fixture> fixtures
    ) {
        public Sighting {
            fixtures = List.copyOf(fixtures);
        }
    }

    public enum Kind {
        /** The stream of a day, or a video of several matches: a match starts somewhere inside it. */
        DAY,
        /** The video of one match. */
        MATCH
    }

    /** Two teams a broadcast puts against each other, the first as it names them first, and when it says they play. */
    public record Fixture(
            UUID first,
            UUID second,
            @Nullable Instant at
    ) {
    }

    /** A video for a match: its link, the channel's name, and whether it is the stream of the whole day. */
    public record Video(
            String url,
            String videoId,
            String label,
            Kind kind,
            boolean preferred
    ) {
    }

    /** Where a pairing went and what the plan now holds for it. */
    public record Placement(
            int index,
            String matchKey,
            UUID first,
            UUID second,
            boolean filled,
            boolean timed,
            @Nullable Video main,
            List<Video> others,
            Set<String> dayStreams
    ) {
        public Placement {
            others = List.copyOf(others);
            dayStreams = Set.copyOf(dayStreams);
        }
    }

    /** A pairing that could not be placed, and why. */
    public record Note(
            Reason reason,
            UUID first,
            UUID second,
            LocalDate day
    ) {
    }

    public enum Reason {
        /** No open match of a stage both teams play fits the pairing. */
        NO_OPEN_MATCH,
        /** The match it belongs to waits for the score of an earlier match. */
        WAITS_FOR_RESULT
    }

    public record Result(
            CompetitionPlan plan,
            List<Placement> placements,
            List<Note> notes
    ) {
        public Result {
            placements = List.copyOf(placements);
            notes = List.copyOf(notes);
        }
    }

    /**
     * Places every pairing the sightings show. {@code resolved} is the plan's resolution, one entry per match in plan
     * order; {@code zone} is the tournament's time zone, which days are counted in.
     */
    public static Result place(CompetitionPlan plan, List<Resolved> resolved, ZoneId zone, List<Sighting> sightings) {
        var matches = new ArrayList<>(plan.matches());
        var teams = new ArrayList<UUID[]>();
        for (int i = 0; i < matches.size(); i++) {
            var row = i < resolved.size() ? resolved.get(i) : null;
            teams.add(new UUID[] {row == null ? null : row.teamAId(), row == null ? null : row.teamBId()});
        }

        var placements = new ArrayList<Placement>();
        var notes = new ArrayList<Note>();
        var claimed = new HashSet<Integer>();
        var from = sightings.stream().map(Sighting::day).min(Comparator.naturalOrder()).orElse(LocalDate.now(zone));
        for (var found : gather(sightings)) {
            var context = new Context(plan, matches, teams, resolved, zone, from);
            var index = context.holding(found, claimed);
            boolean filled = false;
            if (index < 0) {
                index = context.open(found, claimed);
                if (index < 0) {
                    notes.add(new Note(context.waiting(found) ? Reason.WAITS_FOR_RESULT : Reason.NO_OPEN_MATCH,
                            found.first, found.second, found.day));
                    continue;
                }
                fill(matches, teams, index, found);
                filled = true;
            }
            claimed.add(index);

            var match = matches.get(index);
            boolean timed = false;
            if (match.scheduledAt() == null && found.at != null) {
                match = new Match(match.key(), match.stageCode(), match.round(), match.label(), match.bestOf(),
                        found.at, match.a(), match.b(), match.seriesId(), match.title(), match.day());
                matches.set(index, match);
                timed = true;
            }
            var pair = teams.get(index);
            var videos = found.videos(match.scheduledAt());
            placements.add(new Placement(index, match.key(), pair[0], pair[1], filled, timed,
                    videos.isEmpty() ? null : videos.getFirst(), Found.others(videos), found.dayStreams()));
        }

        return new Result(plan.schedule(matches), placements, notes);
    }

    /** The pairings of all sightings, one per pair of teams and day, earliest first. */
    static List<Found> gather(List<Sighting> sightings) {
        var found = new LinkedHashMap<String, Found>();
        int order = 0;
        for (var sighting : sightings) {
            for (var fixture : sighting.fixtures()) {
                var key = pairKey(fixture.first(), fixture.second()) + "@" + sighting.day();
                var entry = found.computeIfAbsent(key,
                        any -> new Found(fixture.first(), fixture.second(), sighting.day()));
                entry.order = Math.min(entry.order, order++);
                if (entry.at == null && fixture.at() != null) {
                    entry.at = fixture.at();
                }
                entry.sightings.add(new Seen(sighting, fixture));
            }
        }
        return found.values().stream().sorted(Comparator.comparing((Found entry) -> entry.day)
                .thenComparing(entry -> entry.at, Comparator.nullsLast(Comparator.naturalOrder()))
                .thenComparingInt(entry -> entry.order)).toList();
    }

    private static void fill(List<Match> matches, List<UUID[]> teams, int index, Found found) {
        var match = matches.get(index);
        var pair = teams.get(index);
        Slot a = match.a();
        Slot b = match.b();
        if (found.first.equals(pair[0]) || found.second.equals(pair[1])) {
            a = vacant(a) ? Slot.team(found.first) : a;
            b = vacant(b) ? Slot.team(found.second) : b;
        } else if (found.second.equals(pair[0]) || found.first.equals(pair[1])) {
            a = vacant(a) ? Slot.team(found.second) : a;
            b = vacant(b) ? Slot.team(found.first) : b;
        } else {
            a = Slot.team(found.first);
            b = Slot.team(found.second);
        }
        matches.set(index, new Match(match.key(), match.stageCode(), match.round(), match.label(), match.bestOf(),
                match.scheduledAt(), a, b, match.seriesId(), match.title(), match.day()));
        teams.set(index, new UUID[] {a.teamId(), b.teamId()});
    }

    static boolean vacant(@Nullable Slot slot) {
        return slot == null || slot.type() == null || "TBD".equals(slot.type());
    }

    private static String pairKey(UUID first, UUID second) {
        return first.compareTo(second) < 0 ? first + "/" + second : second + "/" + first;
    }

    /** One sighting of a pairing. */
    record Seen(
            Sighting sighting,
            Fixture fixture
    ) {
    }

    /** A pairing on one day, with every sighting of it. */
    static final class Found {
        final UUID first;
        final UUID second;
        final LocalDate day;
        @Nullable
        Instant at;
        int order = Integer.MAX_VALUE;
        final List<Seen> sightings = new ArrayList<>();

        Found(UUID first, UUID second, LocalDate day) {
            this.first = first;
            this.second = second;
            this.day = day;
        }

        boolean is(@Nullable UUID a, @Nullable UUID b) {
            return (first.equals(a) && second.equals(b)) || (first.equals(b) && second.equals(a));
        }

        @Nullable
        String stageHint() {
            return sightings.stream().map(seen -> seen.sighting().stageHint()).filter(Objects::nonNull).findFirst()
                    .orElse(null);
        }

        /** Videos of other official channels than the main one's, one per channel, shown beside it. */
        static List<Video> others(List<Video> videos) {
            if (videos.isEmpty()) {
                return List.of();
            }
            var channels = new HashSet<String>();
            channels.add(videos.getFirst().label());
            var others = new ArrayList<Video>();
            for (var video : videos) {
                if (!video.preferred() && channels.add(video.label())) {
                    others.add(video);
                }
            }
            return others;
        }

        /** The ids of the streams of the day that show this match. */
        Set<String> dayStreams() {
            var ids = new HashSet<String>();
            sightings.stream().filter(seen -> seen.sighting().kind() == Kind.DAY)
                    .forEach(seen -> ids.add(seen.sighting().videoId()));
            return ids;
        }

        /**
         * Every video of the pairing, the main one first: a preferred channel's before another official channel's, and
         * a video of this match before the stream of its day. A stream links to the second the match was due, from the
         * broadcast or else from the plan ({@code planned}).
         */
        List<Video> videos(@Nullable Instant planned) {
            return sightings.stream().sorted(Comparator.comparing((Seen seen) -> !seen.sighting().preferred())
                    .thenComparing(seen -> seen.sighting().kind() != Kind.MATCH)
                    .thenComparing(seen -> seen.sighting().videoId())).map(seen -> video(seen, planned)).toList();
        }

        private Video video(Seen seen, @Nullable Instant planned) {
            var sighting = seen.sighting();
            var url = "https://www.youtube.com/watch?v=" + sighting.videoId();
            var at = seen.fixture().at() != null ? seen.fixture().at() : this.at != null ? this.at : planned;
            if (sighting.kind() == Kind.DAY && sighting.startedAt() != null && at != null
                    && at.isAfter(sighting.startedAt())) {
                url += "&t=" + (at.getEpochSecond() - sighting.startedAt().getEpochSecond()) + "s";
            }
            return new Video(url, sighting.videoId(), sighting.channelTitle(), sighting.kind(), sighting.preferred());
        }
    }

    /** The plan as it stands while pairings are placed, one after another. */
    private record Context(
            CompetitionPlan plan,
            List<Match> matches,
            List<UUID[]> teams,
            List<Resolved> resolved,
            ZoneId zone,
            LocalDate from
    ) {
        /** The match that already holds the pairing; -1 when none does near its day. */
        int holding(Found found, Set<Integer> claimed) {
            int best = -1;
            long distance = Long.MAX_VALUE;
            for (int i = 0; i < matches.size(); i++) {
                var pair = teams.get(i);
                if (claimed.contains(i) || !found.is(pair[0], pair[1])) {
                    continue;
                }
                var day = day(i);
                long apart = day.map(value -> Math.abs(value.toEpochDay() - found.day.toEpochDay()))
                        .orElse((long) NEAR_DAYS);
                if (apart <= NEAR_DAYS && apart < distance) {
                    best = i;
                    distance = apart;
                }
            }
            return best;
        }

        /** The open match that fits the pairing best; -1 when none fits. */
        int open(Found found, Set<Integer> claimed) {
            int best = -1;
            int bestScore = Integer.MIN_VALUE;
            for (int i = 0; i < matches.size(); i++) {
                if (claimed.contains(i)) {
                    continue;
                }
                var score = score(found, i);
                if (score.isPresent() && score.get() > bestScore) {
                    best = i;
                    bestScore = score.get();
                }
            }
            return bestScore >= 0 ? best : -1;
        }

        /** Whether a match of a stage both teams play waits for an earlier score to name one of them. */
        boolean waiting(Found found) {
            for (int i = 0; i < matches.size(); i++) {
                var match = matches.get(i);
                var stage = stage(match.stageCode());
                if (stage.isEmpty() || !stage.get().includes(found.first) || !stage.get().includes(found.second)) {
                    continue;
                }
                var day = day(i);
                boolean sameDay = day.isEmpty() || day.get().equals(found.day);
                if (sameDay && (pending(match.a(), teams.get(i)[0]) || pending(match.b(), teams.get(i)[1]))) {
                    return true;
                }
            }
            return false;
        }

        private Optional<Integer> score(Found found, int index) {
            var match = matches.get(index);
            var pair = teams.get(index);
            var stage = stage(match.stageCode());
            if (stage.isEmpty() || !stage.get().includes(found.first) || !stage.get().includes(found.second)) {
                return Optional.empty();
            }
            boolean openA = vacant(match.a());
            boolean openB = vacant(match.b());
            if (!openA && !openB) {
                return Optional.empty();
            }
            UUID heldA = openA ? null : pair[0];
            UUID heldB = openB ? null : pair[1];
            if ((!openA && heldA == null) || (!openB && heldB == null)) {
                return Optional.empty();
            }
            UUID held = heldA != null ? heldA : heldB;
            if (held != null && !held.equals(found.first) && !held.equals(found.second)) {
                return Optional.empty();
            }

            int score = held != null ? PARTIAL : 0;
            var day = day(index);
            if (day.isPresent()) {
                long apart = Math.abs(day.get().toEpochDay() - found.day.toEpochDay());
                if (apart > NEAR_DAYS) {
                    return Optional.empty();
                }
                score += apart == 0 ? SAME_DAY : OTHER_DAY;
            }
            if (rounds(match.stageCode()) > 1) {
                int expected = 1 + Math.max(earlier(found.first, match.stageCode(), found.day),
                        earlier(found.second, match.stageCode(), found.day));
                score += match.round() == expected ? SAME_ROUND : OTHER_ROUND;
            }
            var record = BroadcastText.labelRecord(match.label());
            if (record.isPresent()) {
                var first = standing(found.first, match.stageCode(), found.day);
                var second = standing(found.second, match.stageCode(), found.day);
                if (first.isPresent() && second.isPresent()) {
                    boolean same = sameRecord(first.get(), record.get()) && sameRecord(second.get(), record.get());
                    score += same ? SAME_RECORD : OTHER_RECORD;
                }
            }
            var hint = found.stageHint();
            if (hint != null) {
                score += hint.equals(match.stageCode()) ? STAGE_HINT : OTHER_STAGE;
            }
            return Optional.of(score);
        }

        /** Matches of the team in the stage before the day: those it has played or been put in. */
        private int earlier(UUID team, String stageCode, LocalDate before) {
            int count = 0;
            for (int i = 0; i < matches.size(); i++) {
                var pair = teams.get(i);
                if (!matches.get(i).stageCode().equals(stageCode)
                        || !(team.equals(pair[0]) || team.equals(pair[1]))) {
                    continue;
                }
                var day = day(i);
                if (day.isPresent() && day.get().isBefore(before)) {
                    count++;
                }
            }
            return count;
        }

        /** The team's wins and losses in the stage before the day; empty while one of those matches has no score. */
        private Optional<int[]> standing(UUID team, String stageCode, LocalDate before) {
            int wins = 0;
            int losses = 0;
            for (int i = 0; i < matches.size(); i++) {
                var pair = teams.get(i);
                if (!matches.get(i).stageCode().equals(stageCode)
                        || !(team.equals(pair[0]) || team.equals(pair[1]))) {
                    continue;
                }
                var day = day(i);
                if (day.isEmpty() || !day.get().isBefore(before)) {
                    continue;
                }
                var row = i < resolved.size() ? resolved.get(i) : null;
                if (row == null || !row.played() || !found(row, pair)) {
                    return Optional.empty();
                }
                if (team.equals(row.winner())) {
                    wins++;
                } else {
                    losses++;
                }
            }
            return Optional.of(new int[] {wins, losses});
        }

        private static boolean found(Resolved row, UUID[] pair) {
            return Objects.equals(row.teamAId(), pair[0]) && Objects.equals(row.teamBId(), pair[1]);
        }

        private static boolean sameRecord(int[] team, int[] label) {
            return team[0] == label[0] && team[1] == label[1];
        }

        private int rounds(String stageCode) {
            return (int) matches.stream().filter(match -> match.stageCode().equals(stageCode)).map(Match::round)
                    .distinct().count();
        }

        private Optional<Stage> stage(String code) {
            return plan.stages().stream().filter(stage -> stage.code().equals(code)).findFirst();
        }

        /** The day a match is played: its time in the tournament's zone, else the day its label ends with. */
        private Optional<LocalDate> day(int index) {
            var match = matches.get(index);
            if (match.scheduledAt() != null) {
                return Optional.of(match.scheduledAt().atZone(zone).toLocalDate());
            }
            return BroadcastText.labelDay(match.label(), from);
        }

        /** A slot that names a team through an earlier match whose score is not in yet. */
        private static boolean pending(Slot slot, @Nullable UUID resolvedTeam) {
            return slot != null && resolvedTeam == null && ("WINNER".equals(slot.type()) || "LOSER".equals(slot.type())
                    || "SEED".equals(slot.type()));
        }
    }
}
