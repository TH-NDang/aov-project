package com.wikiaov.community.tournament.internal.broadcasts.domain;

import com.wikiaov.community.tournament.internal.broadcasts.domain.BroadcastPlanner.Fixture;
import com.wikiaov.community.tournament.internal.broadcasts.domain.BroadcastPlanner.Kind;
import com.wikiaov.community.tournament.internal.broadcasts.domain.BroadcastPlanner.Sighting;
import com.wikiaov.community.tournament.internal.broadcasts.domain.BroadcastText.Pairing;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.stream.Collectors;
import java.util.stream.Stream;
import org.jspecify.annotations.Nullable;

/**
 * Reads one upload of a broadcast channel for a tournament (ADR-049): whether it is about the tournament, which of its
 * teams it puts against each other, on which day and at which hour.
 */
public final class BroadcastReading {
    /** Words of a stage's name that say nothing about which stage it is. */
    private static final Set<String> STAGE_WORDS = Set.of("vong", "stage", "giai", "doan", "round", "phase", "bang");
    private static final int MIN_HINT = 4;

    private BroadcastReading() {
    }

    /** An upload as the channel publishes it. */
    public record Upload(
            String videoId,
            String channelId,
            String channelTitle,
            boolean preferred,
            String title,
            String description,
            Instant publishedAt,
            @Nullable Instant startedAt,
            boolean streamed
    ) {
    }

    /**
     * What a tournament gives to read its uploads: the words that name it, its teams, its stages (code and name), the
     * days it is played and the time zone of its days. Hours in a description are read in {@code channelZone}.
     */
    public record Tournament(
            List<String> tags,
            TeamNames teams,
            List<String[]> stages,
            LocalDate firstDay,
            LocalDate lastDay,
            ZoneId zone,
            ZoneId channelZone
    ) {
        public Tournament {
            tags = List.copyOf(tags);
            stages = List.copyOf(stages);
        }
    }

    /** The sighting an upload gives, with the names it wrote that no team of the tournament answers to. */
    public record Read(
            Optional<Sighting> sighting,
            Set<String> unknownNames
    ) {
        public Read {
            unknownNames = Set.copyOf(unknownNames);
        }

        static Read none() {
            return new Read(Optional.empty(), Set.of());
        }
    }

    public static Read read(Upload upload, Tournament tournament) {
        if (!BroadcastText.mentions(upload.title(), tournament.tags())
                && !BroadcastText.mentions(firstLines(upload.description()), tournament.tags())) {
            return Read.none();
        }

        var day = day(upload, tournament);
        if (day.isBefore(tournament.firstDay().minusDays(1)) || day.isAfter(tournament.lastDay().plusDays(1))) {
            return Read.none();
        }

        var scheduled = upload.streamed() ? BroadcastText.scheduledPairings(upload.description()) : List.<Pairing>of();
        var unknown = new LinkedHashSet<String>();
        var fixtures = new ArrayList<Fixture>();
        for (var pairing : Stream.concat(BroadcastText.titlePairings(upload.title()).stream(), scheduled.stream())
                .toList()) {
            var first = tournament.teams().find(pairing.first());
            var second = tournament.teams().find(pairing.second());
            if (first.isEmpty()) {
                unknown.add(pairing.first());
            }
            if (second.isEmpty()) {
                unknown.add(pairing.second());
            }
            if (first.isEmpty() || second.isEmpty() || first.get().equals(second.get())) {
                continue;
            }
            Instant at = pairing.time() == null
                    ? null
                    : day.atTime(pairing.time())
                            .atZone(tournament.channelZone()).toInstant();
            merge(fixtures, new Fixture(first.get(), second.get(), at));
        }
        if (fixtures.isEmpty()) {
            return new Read(Optional.empty(), unknown);
        }

        var kind = upload.streamed() || fixtures.size() > 1 ? Kind.DAY : Kind.MATCH;
        return new Read(Optional.of(new Sighting(upload.videoId(), upload.channelId(), upload.channelTitle(),
                upload.preferred(), kind, day, upload.streamed() ? upload.startedAt() : null,
                stageHint(upload.title(), tournament.stages()), fixtures)), unknown);
    }

    /**
     * The day of the matches: the day the title names, else the day a stream started, else the day it was published,
     * in the tournament's zone.
     */
    static LocalDate day(Upload upload, Tournament tournament) {
        var titled = BroadcastText.day(upload.title(), tournament.firstDay());
        if (titled.isPresent()) {
            return titled.get();
        }
        var at = upload.streamed() && upload.startedAt() != null ? upload.startedAt() : upload.publishedAt();
        return at.atZone(tournament.zone()).toLocalDate();
    }

    /** The code of the only stage whose own words the title holds, such as "swiss" for a stage named "Swiss Stage". */
    static @Nullable String stageHint(String title, List<String[]> stages) {
        var compact = BroadcastText.compact(title);
        var hits = new ArrayList<String>();
        for (var stage : stages) {
            for (var name : List.of(stage[0], stage[1])) {
                var words = BroadcastText.normalize(name).split(" ");
                var own = Stream.of(words).filter(word -> !STAGE_WORDS.contains(word)).collect(Collectors.joining());
                if (own.length() >= MIN_HINT && compact.contains(own)) {
                    hits.add(stage[0]);
                    break;
                }
            }
        }
        return hits.size() == 1 ? hits.getFirst() : null;
    }

    /** One fixture per pair of teams: the title's names it first, the description adds its hour. */
    private static void merge(List<Fixture> fixtures, Fixture fixture) {
        for (int i = 0; i < fixtures.size(); i++) {
            var known = fixtures.get(i);
            boolean same = (known.first().equals(fixture.first()) && known.second().equals(fixture.second()))
                    || (known.first().equals(fixture.second()) && known.second().equals(fixture.first()));
            if (same) {
                if (known.at() == null && fixture.at() != null) {
                    fixtures.set(i, new Fixture(known.first(), known.second(), fixture.at()));
                }
                return;
            }
        }
        fixtures.add(fixture);
    }

    private static String firstLines(@Nullable String description) {
        if (description == null) {
            return "";
        }
        var lines = description.split("\\R", 4);
        return String.join(" ", List.of(lines).subList(0, Math.min(3, lines.length)));
    }
}
