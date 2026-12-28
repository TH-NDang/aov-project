package com.wikiaov.community.tournament.internal.planning.domain;

import com.wikiaov.community.tournament.internal.domain.MatchTitle;
import com.wikiaov.community.tournament.internal.domain.MatchTitle.Kind;
import com.wikiaov.community.tournament.internal.domain.TournamentContent.TournamentStatus;
import com.wikiaov.community.tournament.internal.planning.domain.CompetitionPlan.Berth;
import com.wikiaov.community.tournament.internal.planning.domain.CompetitionPlan.Entry;
import com.wikiaov.community.tournament.internal.planning.domain.CompetitionPlan.FormatTemplateRef;
import com.wikiaov.community.tournament.internal.planning.domain.CompetitionPlan.Match;
import com.wikiaov.community.tournament.internal.planning.domain.CompetitionPlan.Slot;
import com.wikiaov.community.tournament.internal.planning.domain.CompetitionPlan.Stage;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

public final class CompetitionRules {
    public static final int MAX_ENTRANTS = 128;
    public static final int MAX_STAGES = 16;
    public static final int MAX_MATCHES = 2048;
    public static final int MAX_VENUES = 30;
    /** Draws listed for one competition. */
    public static final int MAX_DRAWS = 20;
    /** The highest round of a stage a draw may name. */
    public static final int MAX_DRAW_ROUND = 64;
    /** Lines of the announced prize money: places, awards and the scores of matches. */
    public static final int MAX_PRIZES = 80;
    /** Berths other competitions' places fill. */
    public static final int MAX_BERTHS = 40;
    /** The lowest place of another competition a berth or an entrant's source may name. */
    public static final int MAX_PLACE = 128;
    /** The highest draw pot a team can be put in. */
    public static final int MAX_POOL = 16;
    /** Highest seed an entrant or a seeded slot can hold. */
    public static final int MAX_SEED = 64;
    public static final Set<Integer> BEST_OF = Set.of(1, 2, 3, 4, 5, 7, 9);
    public static final int MAX_LEGS = 4;
    /** Teams the AOG playoff template seeds. */
    public static final int AOG_PLAYOFF_TEAMS = 6;
    /** Most teams a stage sends on, and the highest rank of a playoff seeding. */
    public static final int MAX_ADVANCE = 64;
    /** Names of the plan, its organizer, prize pool, venues and matches. */
    public static final int MAX_NAME = 300;
    /** Names of stages, cities and slots. */
    public static final int MAX_LABEL = 200;
    /** Stage codes of a venue. */
    public static final int MAX_CODE = 100;
    public static final int MAX_CURRENCY = 30;
    /** Links and short notes: a source, a stage rules note, an entrant note. */
    public static final int MAX_TEXT = 2000;
    /** Game updates listed for one stage. */
    public static final int MAX_PATCHES = 30;
    public static final int MAX_NOTES = 20_000;
    public static final Set<String> FORMATS = Set.of("ROUND_ROBIN", "DOUBLE_ELIMINATION", "SINGLE_ELIMINATION",
            "CUSTOM");
    public static final Set<String> TIE_BREAKERS = Set.of("HEAD_TO_HEAD", "GAME_DIFF", "GAME_WINS");

    private CompetitionRules() {
    }

    /**
     * Whether readers may see a plan: always with its source, and with two teams and a stage unless the event is still
     * ahead. An organizer announces a season months before its teams and its format.
     */
    public static boolean publishable(TournamentStatus status, CompetitionPlan plan) {
        if (plan.sourceUrl() == null || plan.sourceUrl().isBlank()) {
            return false;
        }

        boolean ahead = status == TournamentStatus.ANNOUNCED || status == TournamentStatus.UPCOMING;
        return ahead || plan.entrants().size() >= 2 && !plan.stages().isEmpty();
    }

    public static void validate(CompetitionPlan plan) {
        if (plan == null) {
            throw new IllegalArgumentException("Competition plan is required.");
        }
        ZoneId.of(plan.timezone());
        planText(plan);
        formatTemplate(plan.formatTemplate());
        if (plan.entrants().size() > MAX_ENTRANTS || plan.stages().size() > MAX_STAGES
                || plan.matches().size() > MAX_MATCHES) {
            throw new IllegalArgumentException("Competition plan exceeds its limits.");
        }

        var teams = entrants(plan);
        var stages = stages(plan, teams);
        seeds(plan, teams);
        matches(plan, teams, stages);
        draws(plan, stages);
        prizes(plan, stages);
        berths(plan, stages);
    }

    /**
     * Each berth names a competition, a range of its places from 1 and the stage of the plan its teams start in, if
     * any. Two berths of one competition may not share a place.
     */
    private static void berths(CompetitionPlan plan, Set<String> stages) {
        if (plan.berths().size() > MAX_BERTHS) {
            throw new IllegalArgumentException("Too many berths.");
        }
        var checked = new ArrayList<Berth>();
        for (var berth : plan.berths()) {
            if (berth == null || berth.tournamentId() == null) {
                throw new IllegalArgumentException("A berth names the competition whose places fill it.");
            }
            places(berth.place(), berth.placeTo());
            if (!blank(berth.stageCode()) && !stages.contains(berth.stageCode())) {
                throw new IllegalArgumentException("A berth may only name a stage of the plan.");
            }
            text(berth.label(), MAX_LABEL);
            if (checked.stream().anyMatch(other -> berth.tournamentId().equals(other.tournamentId())
                    && other.place() <= berth.lastPlace() && berth.place() <= other.lastPlace())) {
                throw new IllegalArgumentException("Two berths of one competition may not share a place.");
            }
            checked.add(berth);
        }
    }

    /** A place from 1, or a range of places whose end comes after its start. */
    private static void places(int place, @Nullable Integer placeTo) {
        if (place < 1 || place > MAX_PLACE || placeTo != null && (placeTo <= place || placeTo > MAX_PLACE)) {
            throw new IllegalArgumentException("Name places from 1 to " + MAX_PLACE + ", a range from its start.");
        }
    }

    private static void planText(CompetitionPlan plan) {
        text(plan.circuit(), MAX_NAME);
        text(plan.organizer(), MAX_NAME);
        text(plan.prizePool(), MAX_NAME);
        text(plan.currency(), MAX_CURRENCY);
        text(plan.sourceUrl(), MAX_TEXT);
        text(plan.notes(), MAX_NOTES);
        if (plan.venues().size() > MAX_VENUES) {
            throw new IllegalArgumentException("Too many venues.");
        }
        plan.venues().forEach(venue -> {
            text(venue.name(), MAX_NAME);
            text(venue.city(), MAX_LABEL);
            text(venue.stageCode(), MAX_CODE);
            if (venue.country() != null && !venue.country().isBlank() && !venue.country().matches("[A-Z]{2}")) {
                throw new IllegalArgumentException("Name a venue's country by its two-letter code.");
            }
            if (venue.startsOn() != null && venue.endsOn() != null && venue.endsOn().isBefore(venue.startsOn())) {
                throw new IllegalArgumentException("A venue's days end before they start.");
            }
        });
    }

    /** Each draw links its video or page and names a stage of the plan and a round of it, if any. */
    private static void draws(CompetitionPlan plan, Set<String> stages) {
        if (plan.draws().size() > MAX_DRAWS) {
            throw new IllegalArgumentException("Too many draws.");
        }
        for (var draw : plan.draws()) {
            if (blank(draw.url()) || !draw.url().startsWith("https://") || draw.url().length() > MAX_TEXT) {
                throw new IllegalArgumentException("A draw needs an https link.");
            }
            text(draw.label(), MAX_LABEL);
            if (!blank(draw.stageCode()) && !stages.contains(draw.stageCode())) {
                throw new IllegalArgumentException("A draw may only name a stage of the plan.");
            }
            if (draw.round() != null && (draw.round() < 1 || draw.round() > MAX_DRAW_ROUND)) {
                throw new IllegalArgumentException("A draw names a round from 1 to " + MAX_DRAW_ROUND + ".");
            }
        }
    }

    /**
     * Each prize line is for a place, such as "1" or "5-6", for an award, or for the score a team ends a match of a
     * stage of the plan with, such as "3-1", in one leg of it or in all; it pays a whole amount.
     */
    private static void prizes(CompetitionPlan plan, Set<String> stages) {
        if (plan.prizes().size() > MAX_PRIZES) {
            throw new IllegalArgumentException("Too many prize lines.");
        }
        for (var prize : plan.prizes()) {
            boolean place = !blank(prize.place());
            boolean award = !blank(prize.award());
            boolean score = !blank(prize.score());
            if ((place ? 1 : 0) + (award ? 1 : 0) + (score ? 1 : 0) != 1 || prize.amount() < 0
                    || place && !prize.place().matches("[1-9][0-9]{0,2}(-[1-9][0-9]{0,2})?")) {
                throw new IllegalArgumentException(
                        "A prize line is for one place or range, one award, or one score of a match.");
            }
            text(prize.award(), MAX_LABEL);
            if (!award && prize.each() != null) {
                throw new IllegalArgumentException("Only an award is paid to each of its roles or players.");
            }
            if (score) {
                scoreLine(prize, stages);
            } else if (!blank(prize.stageCode()) || prize.leg() != null) {
                throw new IllegalArgumentException("Only a score of a match names a stage or a leg.");
            }
        }
    }

    /** A score line names a stage of the plan, a leg of it from 1 if any, and the games won then lost, as "3-1". */
    private static void scoreLine(CompetitionPlan.Prize prize, Set<String> stages) {
        if (blank(prize.stageCode()) || !stages.contains(prize.stageCode())) {
            throw new IllegalArgumentException("A score of a match is paid in a stage of the plan.");
        }
        if (prize.leg() != null && (prize.leg() < 1 || prize.leg() > MAX_LEGS)) {
            throw new IllegalArgumentException("A score of a match is paid in a leg from 1 to " + MAX_LEGS + ".");
        }
        if (!prize.score().matches("[0-9]-[0-9]") || "0-0".equals(prize.score())) {
            throw new IllegalArgumentException("A score of a match is the games won, then lost, such as 3-1.");
        }
    }

    /** A plan that remembers a shared format names it by id, version and name. */
    private static void formatTemplate(@Nullable FormatTemplateRef template) {
        if (template != null && (template.id() == null || template.version() < 0 || blank(template.name())
                || template.name().length() > MAX_LABEL)) {
            throw new IllegalArgumentException("Name the shared format by its id, version and name.");
        }
    }

    /** Checks the entrants and returns their teams. */
    private static Set<UUID> entrants(CompetitionPlan plan) {
        var teams = new HashSet<UUID>();
        for (var entrant : plan.entrants()) {
            text(entrant.note(), MAX_TEXT);
            if (entrant.teamId() == null || !teams.add(entrant.teamId())) {
                throw new IllegalArgumentException("Duplicate or missing entrant.");
            }
            if (entrant.seed() != null && (entrant.seed() < 1 || entrant.seed() > MAX_SEED)) {
                throw new IllegalArgumentException("Invalid seed.");
            }
            if (entrant.pool() != null && (entrant.pool() < 1 || entrant.pool() > MAX_POOL)) {
                throw new IllegalArgumentException("Invalid draw pool.");
            }
            text(entrant.via(), MAX_LABEL);
            if (entrant.source() != null) {
                if (entrant.source().tournamentId() == null) {
                    throw new IllegalArgumentException("An entrant's source names a competition.");
                }
                places(entrant.source().place(), entrant.source().placeTo());
            }
        }
        return teams;
    }

    /** Checks the stages and returns their codes. */
    private static Set<String> stages(CompetitionPlan plan, Set<UUID> teams) {
        var stages = new HashSet<String>();
        for (var stage : plan.stages()) {
            if (stage.code() == null || !stage.code().matches("[A-Z0-9_]{2,60}") || !stages.add(stage.code())) {
                throw new IllegalArgumentException("Invalid stage code.");
            }
            if (stage.name() == null || stage.name().isBlank() || stage.name().length() > MAX_LABEL) {
                throw new IllegalArgumentException("Stage name is required.");
            }
            if (stage.format() == null || !FORMATS.contains(stage.format())) {
                throw new IllegalArgumentException("Unsupported format.");
            }
            text(stage.sourceUrl(), MAX_TEXT);
            text(stage.rulesNote(), MAX_TEXT);
            patches(stage);
            if (!teams.containsAll(stage.teamIds())
                    || new HashSet<>(stage.teamIds()).size() != stage.teamIds().size()) {
                throw new IllegalArgumentException("A stage may only name entrants, each once.");
            }
            bestOf(stage.bestOf());
            if (stage.legs() < 1 || stage.legs() > MAX_LEGS || stage.winPoints() < 0 || stage.lossPoints() < 0
                    || stage.advance() < 0 || stage.advance() > MAX_ADVANCE) {
                throw new IllegalArgumentException("Invalid stage rules.");
            }
            if (!TIE_BREAKERS.containsAll(stage.tieBreakers())
                    || new HashSet<>(stage.tieBreakers()).size() != stage.tieBreakers().size()) {
                throw new IllegalArgumentException("Invalid tiebreakers.");
            }
        }
        return stages;
    }

    /** Each patch line names an update by a Wiki patch, a release day or the publisher's patch notes. */
    private static void patches(Stage stage) {
        if (stage.patches().size() > MAX_PATCHES) {
            throw new IllegalArgumentException("Too many patches in a stage.");
        }
        for (var line : stage.patches()) {
            if (line == null || line.patchId() == null && line.releasedOn() == null && blank(line.sourceUrl())) {
                throw new IllegalArgumentException("A stage patch needs a Wiki patch, a release day or a source.");
            }
            text(line.label(), MAX_LABEL);
            text(line.name(), MAX_NAME);
            text(line.seasonName(), MAX_LABEL);
            text(line.sourceUrl(), MAX_TEXT);
            text(line.note(), MAX_TEXT);
        }
    }

    private static boolean blank(@Nullable String value) {
        return value == null || value.isBlank();
    }

    private static void seeds(CompetitionPlan plan, Set<UUID> teams) {
        var seeded = new HashSet<UUID>();
        plan.playoffSeeds().forEach((rank, team) -> {
            if (rank < 1 || rank > MAX_ADVANCE || !teams.contains(team) || !seeded.add(team)) {
                throw new IllegalArgumentException("Invalid playoff seeding.");
            }
        });
    }

    /** A match belongs to a stage and may only wait for the outcome of a match listed before it. */
    private static void matches(CompetitionPlan plan, Set<UUID> teams, Set<String> stages) {
        var previous = new HashSet<String>();
        var series = new HashSet<UUID>();
        for (var match : plan.matches()) {
            text(match.label(), MAX_NAME);
            if (!MatchTitle.valid(match.title())) {
                throw new IllegalArgumentException("A match title needs a kind and numbers from 1 to "
                        + MatchTitle.MAX_NUMBER + ".");
            }
            if (match.key() == null || !match.key().matches("[A-Za-z0-9_-]{1,80}") || previous.contains(match.key())) {
                throw new IllegalArgumentException("Duplicate or invalid match key.");
            }
            if (!stages.contains(match.stageCode()) || match.round() < 1) {
                throw new IllegalArgumentException("Match must belong to a stage and round.");
            }
            bestOf(match.bestOf());
            slot(match.a(), teams, previous);
            slot(match.b(), teams, previous);
            // Two open slots are still two sides; any other slot may not face itself.
            if (!"TBD".equals(match.a().type()) && Objects.equals(match.a(), match.b())) {
                throw new IllegalArgumentException("A match needs different participant slots.");
            }
            if (match.seriesId() != null && !series.add(match.seriesId())) {
                throw new IllegalArgumentException("A series cannot belong to multiple matches.");
            }
            previous.add(match.key());
        }
    }

    private static void bestOf(int value) {
        if (!BEST_OF.contains(value)) {
            throw new IllegalArgumentException("Use a best-of of 1, 2, 3, 4, 5, 7 or 9.");
        }
    }

    private static void text(String value, int max) {
        if (value != null && value.length() > max) {
            throw new IllegalArgumentException("Text exceeds its length limit.");
        }
    }

    private static void slot(Slot slot, Set<UUID> teams, Set<String> previous) {
        if (slot == null || slot.type() == null) {
            throw new IllegalArgumentException("Participant slot is required.");
        }
        text(slot.label(), MAX_LABEL);
        boolean valid = switch (slot.type()) {
            case "TEAM" -> slot.teamId() != null && teams.contains(slot.teamId());
            case "SEED" -> slot.seed() != null && slot.seed() > 0 && slot.seed() <= MAX_SEED;
            case "WINNER", "LOSER" -> previous.contains(slot.matchKey());
            // An open slot may carry the editor's description; without one, readers word it as undecided.
            case "TBD" -> true;
            default -> false;
        };
        if (!valid) {
            throw new IllegalArgumentException("Invalid or cyclic participant slot.");
        }
    }

    public static List<Match> roundRobin(Stage stage, List<Entry> entrants) {
        var rotation = new ArrayList<>(
                entrants.stream().filter(entry -> entry.plays() && stage.includes(entry.teamId())).map(Entry::teamId)
                        .toList());
        if (rotation.size() < 2) {
            throw new IllegalArgumentException("At least two entrants are required.");
        }
        if (rotation.size() % 2 == 1) {
            rotation.add(null);
        }
        var matches = new ArrayList<Match>();
        int rounds = rotation.size() - 1;
        for (int leg = 0; leg < stage.legs(); leg++) {
            for (int round = 0; round < rounds; round++) {
                for (int pair = 0; pair < rotation.size() / 2; pair++) {
                    var left = rotation.get(pair);
                    var right = rotation.get(rotation.size() - 1 - pair);
                    if (left == null || right == null) {
                        continue;
                    }
                    if ((leg + round + pair) % 2 == 1) {
                        var swap = left;
                        left = right;
                        right = swap;
                    }
                    int day = leg * rounds + round + 1;
                    matches.add(new Match(stage.code() + "_" + day + "_" + (pair + 1), stage.code(), day, null,
                            stage.bestOf(), null, Slot.team(left), Slot.team(right), null,
                            MatchTitle.roundRobin(leg + 1, round + 1)));
                }
                rotation.add(1, rotation.removeLast());
            }
        }
        return List.copyOf(matches);
    }

    public static List<Match> aogPlayoffs(Stage stage, int chosenOpponent) {
        if (chosenOpponent != 3 && chosenOpponent != 4) {
            throw new IllegalArgumentException("Seed one must choose seed three or four.");
        }
        String prefix = stage.code() + "_";
        return List.of(
                bracket(prefix + "US1", stage, 1, MatchTitle.numbered(Kind.UPPER_SEMIFINAL, null, 1), Slot.seed(1),
                        Slot.seed(chosenOpponent)),
                bracket(prefix + "US2", stage, 1, MatchTitle.numbered(Kind.UPPER_SEMIFINAL, null, 2), Slot.seed(2),
                        Slot.seed(chosenOpponent == 3 ? 4 : 3)),
                bracket(prefix + "LQ1", stage, 2, MatchTitle.numbered(Kind.LOWER_ROUND, 1, 1), Slot.seed(5),
                        Slot.outcome(prefix + "US1", false)),
                bracket(prefix + "LQ2", stage, 2, MatchTitle.numbered(Kind.LOWER_ROUND, 1, 2), Slot.seed(6),
                        Slot.outcome(prefix + "US2", false)),
                bracket(prefix + "UF", stage, 2, MatchTitle.of(Kind.UPPER_FINAL), Slot.outcome(prefix + "US1", true),
                        Slot.outcome(prefix + "US2", true)),
                bracket(prefix + "LS", stage, 3, MatchTitle.of(Kind.LOWER_SEMIFINAL),
                        Slot.outcome(prefix + "LQ1", true),
                        Slot.outcome(prefix + "LQ2", true)),
                bracket(prefix + "LF", stage, 4, MatchTitle.of(Kind.LOWER_FINAL), Slot.outcome(prefix + "UF", false),
                        Slot.outcome(prefix + "LS", true)),
                bracket(prefix + "GF", stage, 5, MatchTitle.of(Kind.GRAND_FINAL), Slot.outcome(prefix + "UF", true),
                        Slot.outcome(prefix + "LF", true)));
    }

    /** A generated match carries a title and no name, so each reader words it in its own language. */
    private static Match bracket(String key, Stage stage, int round, MatchTitle title, Slot a, Slot b) {
        return new Match(key, stage.code(), round, null, stage.bestOf(), null, a, b, null, title);
    }
}
