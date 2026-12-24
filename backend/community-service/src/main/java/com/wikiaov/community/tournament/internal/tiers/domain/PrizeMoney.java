package com.wikiaov.community.tournament.internal.tiers.domain;

import com.wikiaov.community.tournament.internal.planning.domain.CompetitionPlan.Prize;
import com.wikiaov.community.tournament.internal.planning.domain.CompetitionPlan.PrizeShare;
import com.wikiaov.community.tournament.internal.planning.domain.CompetitionPlan.Stage;
import com.wikiaov.community.tournament.internal.planning.domain.CompetitionResults.Resolved;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.regex.Pattern;
import java.util.stream.Collectors;
import org.jspecify.annotations.Nullable;

/**
 * The prize money of an event in US dollars: the amount written in dollars, or another one at the rate of the day the
 * event began. The pool an editor wrote speaks first, as Admin and Stream read it ("115,084.3 USD · 3,450,000 twd"); a
 * plan without one adds up its lines. Lines paid for one leg of a stage are left out, as the leg of a match is not
 * known here.
 */
public final class PrizeMoney {
    private static final String USD = "USD";
    private static final Pattern AMOUNT = Pattern.compile("(\\d[\\d.,]*)\\s*([A-Za-z]{3})?");
    private static final Pattern GROUPED = Pattern.compile("\\d{1,3}(?:([.,])\\d{3})(?:\\1\\d{3})*(?:[.,]\\d{1,2})?");
    private static final Pattern PLAIN = Pattern.compile("\\d+(?:[.,]\\d{1,2})?");
    private static final Pattern SPAN = Pattern.compile("(\\d{1,3})(?:\\s*[-\\u2013]\\s*(\\d{1,3}))?");
    private static final Pattern SCORE = Pattern.compile("(\\d)\\s*[-\\u2013]\\s*(\\d)");
    private static final int LINEUP_ROLES = 5;

    private PrizeMoney() {
    }

    record Money(
            BigDecimal amount,
            String currency
    ) {
    }

    /** The days whose rates tell the events' prize money in dollars. */
    public static Set<LocalDate> rateDays(List<RatedEvent> events) {
        return events.stream().filter(event -> event.firstDay() != null)
                .filter(event -> !written(event).isEmpty()
                        && written(event).stream().noneMatch(money -> USD.equals(money.currency())))
                .map(RatedEvent::firstDay).collect(Collectors.toSet());
    }

    /** Absent when no amount is written, or none in a currency with a rate on that day. */
    static @Nullable BigDecimal usd(RatedEvent event, Map<LocalDate, Map<String, BigDecimal>> unitsPerUsd) {
        var amounts = written(event);
        for (var money : amounts) {
            if (USD.equals(money.currency())) {
                return money.amount();
            }
        }

        var rates = event.firstDay() == null
                ? Map.<String, BigDecimal>of()
                : unitsPerUsd.getOrDefault(event.firstDay(), Map.of());
        for (var money : amounts) {
            var units = rates.get(money.currency());
            if (units != null && units.signum() > 0) {
                return money.amount().divide(units, 2, RoundingMode.HALF_UP);
            }
        }
        return null;
    }

    private static List<Money> written(RatedEvent event) {
        var pool = pool(event.prizePool(), event.currency());
        if (!pool.isEmpty()) {
            return pool;
        }

        var sum = lines(event);
        return sum.signum() > 0 && known(event.currency())
                ? List.of(new Money(sum, code(event.currency())))
                : List.of();
    }

    /** The amounts of a written prize pool; a part that does not read as one is skipped. */
    static List<Money> pool(@Nullable String text, @Nullable String currency) {
        var amounts = new ArrayList<Money>();
        for (var part : (text == null ? "" : text).split("\\u00B7")) {
            var found = AMOUNT.matcher(part.strip());
            if (!found.matches()) {
                continue;
            }
            var amount = number(found.group(1));
            var unit = found.group(2) == null ? currency : found.group(2);
            if (amount != null && amount.signum() > 0 && known(unit)) {
                amounts.add(new Money(amount, code(unit)));
            }
        }
        return List.copyOf(amounts);
    }

    /** Three digits after a separator are a group of thousands in both ways people write numbers here. */
    private static @Nullable BigDecimal number(String text) {
        var grouped = GROUPED.matcher(text);
        if (grouped.matches()) {
            var separator = grouped.group(1);
            return new BigDecimal(text.replace(separator, "").replace(',', '.'));
        }

        return PLAIN.matcher(text).matches() ? new BigDecimal(text.replace(',', '.')) : null;
    }

    private static BigDecimal lines(RatedEvent event) {
        long sum = 0;
        for (var line : event.prizes()) {
            sum += line.amount() * times(line, event);
        }
        return BigDecimal.valueOf(sum);
    }

    /** How often a line is paid; an award paid to each of its players counts once, as their number is not said. */
    private static long times(Prize line, RatedEvent event) {
        var place = SPAN.matcher(line.place() == null ? "" : line.place().strip());
        if (place.matches()) {
            int first = Integer.parseInt(place.group(1));
            int last = place.group(2) == null ? first : Integer.parseInt(place.group(2));
            return Math.max(0, last - first + 1);
        }

        var score = SCORE.matcher(line.score() == null ? "" : line.score().strip());
        if (score.matches()) {
            return line.leg() != null
                    ? 0
                    : ended(event, line.stageCode(), Integer.parseInt(score.group(1)),
                            Integer.parseInt(score.group(2)));
        }
        return line.each() == PrizeShare.ROLE ? LINEUP_ROLES : 1;
    }

    /** The teams that ended a match of a stage with these games won and lost. */
    private static long ended(RatedEvent event, @Nullable String stageCode, int won, int lost) {
        if (event.stages().stream().map(Stage::code).noneMatch(code -> code.equals(stageCode))) {
            return 0;
        }

        var matches = event.played().stream().filter(match -> ofStage(event, match, stageCode)).toList();
        return matches.stream().filter(match -> match.scoreA() == won && match.scoreB() == lost).count()
                + matches.stream().filter(match -> match.scoreB() == won && match.scoreA() == lost).count();
    }

    private static boolean ofStage(RatedEvent event, Resolved match, @Nullable String stageCode) {
        var series = match.seriesId() == null ? null : event.series().get(match.seriesId());
        return series != null && series.stage() != null && series.stage().equals(stageCode);
    }

    private static boolean known(@Nullable String currency) {
        return currency != null && currency.strip().length() == 3;
    }

    private static String code(String currency) {
        return currency.strip().toUpperCase(Locale.ROOT);
    }
}
