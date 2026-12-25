package com.wikiaov.community.tournament.internal.planning.domain;

import com.wikiaov.community.tournament.internal.domain.MatchTitle;
import java.time.Instant;
import java.time.LocalDate;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

public record CompetitionPlan(
        String circuit,
        String organizer,
        UUID organizerPageId,
        String timezone,
        String prizePool,
        String currency,
        String sourceUrl,
        String notes,
        List<Venue> venues,
        List<Entry> entrants,
        List<Stage> stages,
        Map<Integer, UUID> playoffSeeds,
        List<Match> matches,
        UUID circuitPageId,
        @Nullable FormatTemplateRef formatTemplate,
        List<Draw> draws,
        List<Prize> prizes,
        List<Berth> berths
) {
    public CompetitionPlan {
        timezone = timezone == null || timezone.isBlank() ? "Asia/Ho_Chi_Minh" : timezone;
        venues = venues == null ? List.of() : List.copyOf(venues);
        entrants = entrants == null ? List.of() : List.copyOf(entrants);
        stages = stages == null ? List.of() : List.copyOf(stages);
        playoffSeeds = playoffSeeds == null ? Map.of() : Map.copyOf(playoffSeeds);
        matches = matches == null ? List.of() : List.copyOf(matches);
        draws = draws == null ? List.of() : List.copyOf(draws);
        prizes = prizes == null ? List.of() : List.copyOf(prizes);
        berths = berths == null ? List.of() : List.copyOf(berths);
    }

    /** A plan without draws or prize lines, as plans were before they had them. */
    public CompetitionPlan(String circuit, String organizer, UUID organizerPageId, String timezone, String prizePool,
            String currency, String sourceUrl, String notes, List<Venue> venues, List<Entry> entrants,
            List<Stage> stages, Map<Integer, UUID> playoffSeeds, List<Match> matches, UUID circuitPageId,
            @Nullable FormatTemplateRef formatTemplate) {
        this(circuit, organizer, organizerPageId, timezone, prizePool, currency, sourceUrl, notes, venues, entrants,
                stages, playoffSeeds, matches, circuitPageId, formatTemplate, null, null, null);
    }

    /** A plan that takes no team by the places of other competitions, as plans were before berths. */
    public CompetitionPlan(String circuit, String organizer, UUID organizerPageId, String timezone, String prizePool,
            String currency, String sourceUrl, String notes, List<Venue> venues, List<Entry> entrants,
            List<Stage> stages, Map<Integer, UUID> playoffSeeds, List<Match> matches, UUID circuitPageId,
            @Nullable FormatTemplateRef formatTemplate, List<Draw> draws, List<Prize> prizes) {
        this(circuit, organizer, organizerPageId, timezone, prizePool, currency, sourceUrl, notes, venues, entrants,
                stages, playoffSeeds, matches, circuitPageId, formatTemplate, draws, prizes, null);
    }

    /**
     * The shared format whose rules the stages were copied from, at the template's version of that moment (spec 04,
     * shared formats). The plan keeps its own copy of the rules: a later change to the template never rewrites it, and
     * the name stays readable after the template is removed.
     */
    public record FormatTemplateRef(
            UUID id,
            long version,
            String name
    ) {
    }

    /**
     * Where matches are played: a stage's, or the days from {@code startsOn} to {@code endsOn} when a stage moves
     * between cities. {@code country} is the country's code, such as VN or TH.
     */
    public record Venue(
            String name,
            String city,
            String stageCode,
            @Nullable String country,
            @Nullable LocalDate startsOn,
            @Nullable LocalDate endsOn
    ) {
        public Venue(String name, String city, String stageCode) {
            this(name, city, stageCode, null, null, null);
        }
    }

    /**
     * A draw the organizer held, live or recorded, such as the draw of a stage's first round: its video or page, the
     * stage it drew, the round of that stage it paired (from 1, absent for the whole stage) and the day it was held.
     */
    public record Draw(
            String url,
            @Nullable String stageCode,
            @Nullable String label,
            @Nullable LocalDate heldOn,
            @Nullable Integer round
    ) {
        public Draw(String url, @Nullable String stageCode, @Nullable String label, @Nullable LocalDate heldOn) {
            this(url, stageCode, label, heldOn, null);
        }
    }

    /**
     * A line of the prize money the organizer announced: for a place or a range of places such as "5-6", for an award
     * such as the final's MVP, or for a {@code score} a team ends a match of a stage with, such as "3-1" (games won,
     * then lost), paid for every such match of the stage or of one {@code leg} of it. The amount is in the plan's
     * currency; {@code each} says an award is paid to every role or player it names.
     */
    public record Prize(
            @Nullable String place,
            @Nullable String award,
            long amount,
            @Nullable PrizeShare each,
            @Nullable String stageCode,
            @Nullable Integer leg,
            @Nullable String score
    ) {
        /** A line for a place or an award, as lines were before a match's score paid. */
        public Prize(@Nullable String place, @Nullable String award, long amount, @Nullable PrizeShare each) {
            this(place, award, amount, each, null, null, null);
        }
    }

    /** Whom an award's amount is paid to, each. */
    public enum PrizeShare {
        ROLE,
        PLAYER
    }

    /** How a team takes part in the competition; absent when the sources do not say. */
    public enum EntryStatus {
        INVITED,
        QUALIFIED,
        REGISTERED,
        WITHDRAWN
    }

    /**
     * Places of another competition that send their teams to this one, such as places 1 to 4 of a domestic league's
     * season going to an international event. {@code placeTo} ends the range and is absent for a single place;
     * {@code stageCode} is the stage of this competition the teams start in, absent when they start at the beginning.
     * {@code label} is an editor's word for the berth, such as "Seed 1".
     */
    public record Berth(
            UUID tournamentId,
            int place,
            @Nullable Integer placeTo,
            @Nullable String stageCode,
            @Nullable String label
    ) {
        /** The last place the berth covers. */
        public int lastPlace() {
            return placeTo == null ? place : placeTo;
        }
    }

    /**
     * The competition and place a team earned its entry with, such as first place of a domestic league's season.
     * {@code placeTo} ends a shared place such as "5-6" and is absent for a single place.
     */
    public record EntrySource(
            UUID tournamentId,
            int place,
            @Nullable Integer placeTo
    ) {
    }

    /**
     * A team of the competition. {@code pool} is the draw pot it was put in, such as 1 for the stronger teams;
     * {@code via} is the league or round it came through, such as AOG or Wildcard, as a short word readers can group
     * by; {@code source} names the competition and place it came through, when that competition is recorded.
     */
    public record Entry(
            UUID teamId,
            Integer seed,
            @Nullable EntryStatus status,
            String note,
            @Nullable Integer pool,
            @Nullable String via,
            @Nullable EntrySource source
    ) {
        public Entry(UUID teamId, Integer seed, @Nullable EntryStatus status, String note) {
            this(teamId, seed, status, note, null, null, null);
        }

        public Entry(UUID teamId, Integer seed, @Nullable EntryStatus status, String note, @Nullable Integer pool,
                @Nullable String via) {
            this(teamId, seed, status, note, pool, via, null);
        }

        /** A team that withdrew keeps its entry but plays no match. */
        public boolean plays() {
            return status != EntryStatus.WITHDRAWN;
        }
    }

    public record Stage(
            String code,
            String name,
            String format,
            int bestOf,
            int legs,
            int winPoints,
            int lossPoints,
            int advance,
            List<String> tieBreakers,
            String sourceUrl,
            @Nullable DraftRule draftRule,
            @Nullable SideSelection sideSelection,
            @Nullable String rulesNote,
            List<PatchLine> patches,
            List<UUID> teamIds
    ) {
        public Stage {
            tieBreakers = tieBreakers == null ? List.of("GAME_DIFF", "GAME_WINS") : List.copyOf(tieBreakers);
            patches = patches == null ? List.of() : List.copyOf(patches);
            teamIds = teamIds == null ? List.of() : List.copyOf(teamIds);
        }

        /** Whether the team plays this stage; a stage that names no team is played by every entrant. */
        public boolean includes(UUID teamId) {
            return teamIds.isEmpty() || teamIds.contains(teamId);
        }
    }

    /** How heroes may be picked again across the games of a series; absent when the sources do not say. */
    public enum DraftRule {
        /** A team may not pick a hero it already played in the series. */
        GLOBAL,
        /** A team may pick a hero again in a later game. */
        STANDARD
    }

    /** Who chooses the side of each game; absent when the sources do not say. */
    public enum SideSelection {
        /** The team listed first chooses in game one, then the loser of the previous game. */
        HOME_FIRST_THEN_LOSER,
        /** Described in the stage's rules note. */
        OTHER
    }

    /**
     * A game update used during a stage. {@code patchId} and {@code seasonId} point to the Wiki when it has them;
     * until then the publisher's patch notes ({@code sourceUrl}) and the release day stand for the update.
     * {@code seasonName} is kept so readers can show the season without asking the Wiki.
     */
    public record PatchLine(
            @Nullable String label,
            @Nullable LocalDate releasedOn,
            @Nullable String name,
            @Nullable UUID patchId,
            @Nullable UUID seasonId,
            @Nullable String seasonName,
            @Nullable String sourceUrl,
            @Nullable String note
    ) {
    }

    public record Slot(
            String type,
            UUID teamId,
            Integer seed,
            String matchKey,
            String label
    ) {
        public static Slot team(UUID id) {
            return new Slot("TEAM", id, null, null, null);
        }

        public static Slot seed(int seed) {
            return new Slot("SEED", null, seed, null, null);
        }

        public static Slot outcome(String key, boolean winner) {
            return new Slot(winner ? "WINNER" : "LOSER", null, null, key, null);
        }
    }

    /**
     * A planned match. {@code title} says what it is in its stage, as a code readers word in their language;
     * {@code label} is a name an editor typed, shown instead of the title when present. A renamed match keeps its
     * title. {@code day} is the day it is played on while its hour is not known.
     */
    public record Match(
            String key,
            String stageCode,
            int round,
            @Nullable String label,
            int bestOf,
            Instant scheduledAt,
            Slot a,
            Slot b,
            UUID seriesId,
            @Nullable MatchTitle title,
            @Nullable LocalDate day
    ) {
        public Match(String key, String stageCode, int round, @Nullable String label, int bestOf, Instant scheduledAt,
                Slot a, Slot b, UUID seriesId, @Nullable MatchTitle title) {
            this(key, stageCode, round, label, bestOf, scheduledAt, a, b, seriesId, title, null);
        }

        public Match linked(UUID id) {
            return new Match(key, stageCode, round, label, bestOf, scheduledAt, a, b, id, title, day);
        }
    }

    public CompetitionPlan schedule(List<Match> value) {
        return new CompetitionPlan(circuit, organizer, organizerPageId, timezone, prizePool, currency, sourceUrl,
                notes, venues, entrants, stages, playoffSeeds, value, circuitPageId, formatTemplate, draws, prizes,
                berths);
    }

    public CompetitionPlan organizedBy(String name) {
        return new CompetitionPlan(circuit, name, organizerPageId, timezone, prizePool, currency, sourceUrl,
                notes, venues, entrants, stages, playoffSeeds, matches, circuitPageId, formatTemplate, draws, prizes,
                berths);
    }

    public CompetitionPlan inCircuit(String name) {
        return new CompetitionPlan(name, organizer, organizerPageId, timezone, prizePool, currency, sourceUrl,
                notes, venues, entrants, stages, playoffSeeds, matches, circuitPageId, formatTemplate, draws, prizes,
                berths);
    }

    /** Who runs the competition and where its clock is, with these stages and matches and nothing else of the plan. */
    public CompetitionPlan listed(List<Stage> stages, List<Match> matches) {
        return new CompetitionPlan(circuit, organizer, organizerPageId, timezone, prizePool, currency, "", "", null,
                null, stages, null, matches, circuitPageId, null);
    }

    /** The entrants that play a stage, in entry order. */
    public List<Entry> playing(Stage stage) {
        return entrants.stream().filter(entry -> entry.plays() && stage.includes(entry.teamId())).toList();
    }

    /** Whether a new series of this stage is played without the rule against picking a hero again. */
    public boolean repeatPicksAllowed(String stageCode) {
        return stages.stream()
                .anyMatch(stage -> stage.code().equals(stageCode) && stage.draftRule() == DraftRule.STANDARD);
    }

    /**
     * The patch line of a stage in effect on {@code day}: a line holds from its release day until the next line of
     * the stage. A day before the first dated line falls outside every line. A stage with a single undated line plays
     * all of its games on that line.
     */
    public @Nullable PatchLine patchLineAt(String stageCode, LocalDate day) {
        var stage = stages.stream().filter(candidate -> candidate.code().equals(stageCode)).findFirst().orElse(null);
        if (stage == null || stage.patches().isEmpty()) {
            return null;
        }

        if (stage.patches().size() == 1 && stage.patches().getFirst().releasedOn() == null) {
            return stage.patches().getFirst();
        }
        return stage.patches().stream()
                .filter(line -> line.releasedOn() != null && !line.releasedOn().isAfter(day))
                .max(Comparator.comparing(PatchLine::releasedOn))
                .orElse(null);
    }

    public static CompetitionPlan empty() {
        return new CompetitionPlan("", "", null, null, "", "VND", "", "", null, null, null, null, null, null, null);
    }
}
