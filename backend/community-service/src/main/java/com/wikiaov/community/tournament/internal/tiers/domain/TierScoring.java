package com.wikiaov.community.tournament.internal.tiers.domain;

import com.wikiaov.community.tournament.internal.domain.TournamentContent.TournamentTier;
import com.wikiaov.community.tournament.internal.planning.domain.CompetitionPlan.DraftRule;
import com.wikiaov.community.tournament.internal.planning.domain.CompetitionPlan.Stage;
import com.wikiaov.community.tournament.internal.planning.domain.CompetitionResults.Resolved;
import com.wikiaov.community.tournament.internal.tiers.domain.TierScore.Facts;
import com.wikiaov.community.tournament.internal.tiers.domain.TierScore.Part;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collection;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.jspecify.annotations.Nullable;

/**
 * Works out the tier of every published tournament from what is known of it (ADR-078). Nothing here is a fixed list of
 * tournaments, sums or rules: teams are measured by the international events around the event, prize money and draft
 * rules by the international events of the last years, so the measure moves as the game does.
 */
public final class TierScoring {
    /** The least points of each tier. */
    private static final int LEAST_S = 85;
    private static final int LEAST_A = 58;
    private static final int LEAST_B = 38;
    private static final int LEAST_C = 20;

    /** How far back the international events of today reach, in years. */
    private static final int YEARS_TODAY = 3;
    /** Teams at international events from which on a league counts as one that sends teams there. */
    private static final int LEAST_ABROAD = 2;
    /** A prize this share of today's gives nothing; from there to today's the points grow with its logarithm. */
    private static final double LEAST_PRIZE = 0.01;
    /** What the rule on repeated picks is worth of the draft's points; the bans are the rest. */
    private static final double RULE_SHARE = 0.6;
    private static final int USUAL_BANS = 4;

    private final Map<UUID, RatedEvent> events;
    private final RecordedGames games;
    private final Map<LocalDate, Map<String, BigDecimal>> unitsPerUsd;
    private final LocalDate today;
    private final InternationalStage stage;
    private final @Nullable Double usualPrize;
    private final DraftRule usualRule;
    private final int usualBans;
    private final List<UUID> recent;

    private TierScoring(List<RatedEvent> events, RecordedGames games,
            Map<LocalDate, Map<String, BigDecimal>> unitsPerUsd, LocalDate today) {
        this.events = events.stream().collect(Collectors.toMap(RatedEvent::id, Function.identity()));
        this.games = games;
        this.unitsPerUsd = unitsPerUsd;
        this.today = today;
        this.stage = new InternationalStage(events);

        var recent = stage.since(today, YEARS_TODAY);
        this.usualPrize = median(recent);
        this.usualRule = Objects.requireNonNullElse(rule(recent), DraftRule.GLOBAL);
        this.usualBans = Objects.requireNonNullElse(
                games.usualBans(recent.stream().map(RatedEvent::id).toList()), USUAL_BANS);
        this.recent = recent.stream()
                .sorted(Comparator.comparing(RatedEvent::firstDay, Comparator.reverseOrder())
                        .thenComparing(RatedEvent::id))
                .map(RatedEvent::id).toList();
    }

    /** The scores by tournament, and the rules they were worked out by. */
    public record Result(
            Map<UUID, TierScore> scores,
            TierRules rules
    ) {
    }

    /** One that has not begun, has no teams yet or is a contest of single players gets no score. */
    public static Result of(List<RatedEvent> events, RecordedGames games,
            Map<LocalDate, Map<String, BigDecimal>> unitsPerUsd, LocalDate today) {
        var scoring = new TierScoring(events, games, unitsPerUsd, today);
        var scores = new LinkedHashMap<UUID, TierScore>();
        events.stream().filter(event -> event.judged(today))
                .forEach(event -> scores.put(event.id(), scoring.score(event)));

        return new Result(scores, scoring.rules());
    }

    private TierRules rules() {
        return new TierRules(
                Arrays.stream(TierCriterion.values())
                        .collect(Collectors.toMap(Function.identity(), TierCriterion::most)),
                Arrays.stream(EventRole.values()).collect(Collectors.toMap(Function.identity(), EventRole::points)),
                Map.of(TournamentTier.S, LEAST_S, TournamentTier.A, LEAST_A, TournamentTier.B, LEAST_B,
                        TournamentTier.C, LEAST_C, TournamentTier.D, 0),
                new TierRules.Measure(YEARS_TODAY, RatedEvent.LEAST_REGIONS, InternationalStage.MONTHS,
                        InternationalStage.TAKING_PART, InternationalStage.FULL_SHARE, LEAST_ABROAD, LEAST_PRIZE,
                        RULE_SHARE),
                new TierRules.Usual(usualPrize == null ? null : Math.round(usualPrize), usualRule, usualBans), recent);
    }

    private TierScore score(RatedEvent event) {
        var levels = levels(event);
        int abroad = (int) levels.stream().filter(Objects::nonNull).count();
        var role = role(event, abroad);
        var prize = PrizeMoney.usd(event, unitsPerUsd);
        var rule = rule(List.of(event));
        var bans = games.usualBans(List.of(event.id()));
        var watched = watched(event);
        var season = event.season();

        var parts = List.of(
                part(TierCriterion.ROLE, role.points() / (double) TierCriterion.ROLE.most()),
                part(TierCriterion.FIELD, levels.stream().mapToDouble(level -> level == null ? 0 : level).average()
                        .orElse(0)),
                part(TierCriterion.PRIZE, usualPrize == null ? null : prizeShare(prize)),
                part(TierCriterion.DRAFT, draftShare(event, bans)),
                part(TierCriterion.VIDEO, videoShare(event, watched)),
                part(TierCriterion.YEAR, season == null
                        ? null
                        : 1 - (today.getYear() - season) / (double) TierCriterion.YEAR.most()));

        int played = event.played().size();
        int matches = event.resolved().size();
        double points = points(parts);
        if (event.cancelled()) {
            points = rounded(matches == 0 ? 0 : points * played / matches);
        }

        return new TierScore(event.show() ? TournamentTier.D : tier(points), points, parts,
                new Facts(role, levels.size(), abroad, whole(prize),
                        usualPrize == null ? null : Math.round(usualPrize), rule, bans, watched.games(),
                        watched.withVideo(), season, event.cancelled(), matches, played));
    }

    private static TournamentTier tier(double points) {
        if (points >= LEAST_S) {
            return TournamentTier.S;
        }
        if (points >= LEAST_A) {
            return TournamentTier.A;
        }
        if (points >= LEAST_B) {
            return TournamentTier.B;
        }
        return points >= LEAST_C ? TournamentTier.C : TournamentTier.D;
    }

    private EventRole role(RatedEvent event, int abroad) {
        if (event.show()) {
            return EventRole.SHOW;
        }
        if (event.international()) {
            return EventRole.INTERNATIONAL;
        }
        if (event.leadsOn()) {
            var parent = event.parentId() == null ? null : events.get(event.parentId());
            boolean toInternational = parent != null
                    ? parent.international()
                    : stage.ownsCircuit(event.circuitPageId());
            if (event.qualifies()) {
                return toInternational ? EventRole.INTERNATIONAL_QUALIFIER : EventRole.QUALIFIER;
            }
            return toInternational ? EventRole.INTERNATIONAL_PART : EventRole.PART;
        }
        return abroad >= LEAST_ABROAD ? EventRole.TOP_LEAGUE : EventRole.SECOND_LEAGUE;
    }

    /** Each team's level at the international events around the event; null for a team that went to none. */
    private List<@Nullable Double> levels(RatedEvent event) {
        var levels = new ArrayList<@Nullable Double>();
        for (var team : event.playing()) {
            levels.add(event.firstDay() == null ? null : stage.level(team, event.firstDay(), event.lastDay()));
        }
        return levels;
    }

    private double prizeShare(@Nullable BigDecimal prize) {
        if (prize == null || usualPrize == null) {
            return 0;
        }

        return 1 - Math.log(prize.doubleValue() / usualPrize) / Math.log(LEAST_PRIZE);
    }

    /** Null while no stage says its rule. Without recorded bans the rule speaks alone. */
    private @Nullable Double draftShare(RatedEvent event, @Nullable Integer bans) {
        var rules = event.stages().stream().map(Stage::draftRule).filter(Objects::nonNull).toList();
        if (rules.isEmpty()) {
            return null;
        }

        double usual = rules.stream().filter(usualRule::equals).count() / (double) rules.size();
        return bans == null
                ? usual
                : RULE_SHARE * usual + (1 - RULE_SHARE) * Math.min(1, bans / (double) usualBans);
    }

    /** Null while an event that is still on has played no game: nothing is missing yet. */
    private @Nullable Double videoShare(RatedEvent event, Watched watched) {
        if (watched.games() == 0) {
            return event.over(today) ? 0.0 : null;
        }
        return watched.withVideo() / (double) watched.games();
    }

    /** The games played, and those of them that a video of the match or of the game itself shows. */
    private Watched watched(RatedEvent event) {
        int played = 0;
        int withVideo = 0;
        for (Resolved match : event.played()) {
            int count = match.scoreA() + match.scoreB();
            played += count;
            withVideo += event.watchable(match.seriesId())
                    ? count
                    : Math.min(count, games.videosOf(match.seriesId()));
        }
        return new Watched(played, withVideo);
    }

    private record Watched(
            int games,
            int withVideo
    ) {
    }

    private static Part part(TierCriterion criterion, @Nullable Double share) {
        return new Part(criterion,
                share == null ? null : rounded(Math.clamp(share, 0, 1) * criterion.most()), criterion.most());
    }

    /** Of 100: criteria nothing is known of leave their weight to the others. */
    private static double points(List<Part> parts) {
        var known = parts.stream().filter(part -> part.points() != null).toList();
        double sum = known.stream().mapToDouble(Part::points).sum();

        return rounded(sum * 100 / known.stream().mapToInt(Part::most).sum());
    }

    private static double rounded(double points) {
        return Math.round(points * 10) / 10.0;
    }

    private static @Nullable Long whole(@Nullable BigDecimal amount) {
        return amount == null ? null : Long.valueOf(Math.round(amount.doubleValue()));
    }

    private @Nullable Double median(List<RatedEvent> recent) {
        var prizes = recent.stream().map(event -> PrizeMoney.usd(event, unitsPerUsd)).filter(Objects::nonNull)
                .map(BigDecimal::doubleValue).filter(prize -> prize > 0).sorted().toList();

        return prizes.isEmpty() ? null : prizes.get(prizes.size() / 2);
    }

    /** The rule most stages of these events are played by; the newer rule when two are as common. */
    private static @Nullable DraftRule rule(Collection<RatedEvent> events) {
        var counted = events.stream().flatMap(event -> event.stages().stream()).map(Stage::draftRule)
                .filter(Objects::nonNull).collect(Collectors.groupingBy(Function.identity(), Collectors.counting()));

        return counted.entrySet().stream()
                .max(Map.Entry.<DraftRule, Long>comparingByValue()
                        .thenComparing(Map.Entry.comparingByKey(Comparator.reverseOrder())))
                .map(Map.Entry::getKey).orElse(null);
    }
}
