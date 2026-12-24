package com.wikiaov.community.tournament.internal.forecasts.application;

import com.wikiaov.community.tournament.internal.application.TournamentErrors;
import com.wikiaov.community.tournament.internal.forecasts.application.ForecastViews.CertaintyRecord;
import com.wikiaov.community.tournament.internal.forecasts.application.ForecastViews.CompetitionForecasts;
import com.wikiaov.community.tournament.internal.forecasts.application.ForecastViews.MatchAnswer;
import com.wikiaov.community.tournament.internal.forecasts.application.ForecastViews.TrackRecord;
import com.wikiaov.community.tournament.internal.forecasts.domain.Forecast;
import com.wikiaov.community.tournament.internal.forecasts.domain.ForecastCompetition;
import com.wikiaov.community.tournament.internal.forecasts.domain.ForecastWalk;
import com.wikiaov.community.tournament.internal.forecasts.domain.TitleChance;
import com.wikiaov.community.tournament.internal.forecasts.persistence.PublishedMatches;
import com.wikiaov.community.tournament.internal.planning.application.KeptReading;
import com.wikiaov.community.tournament.internal.planning.persistence.CompetitionPlanRepository;
import com.wikiaov.community.tournament.internal.statistics.persistence.PublishedLineups;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;
import java.util.function.Supplier;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.util.DigestUtils;

/**
 * What to expect of every match of the published competitions, from the matches before it (ADR-077). Nothing is stored:
 * all forecasts are worked out anew in memory, in a fraction of a second, when a game or a competition is published.
 */
@Service
public class MatchForecasts {
    /** The record over every competition covers this many days, so it tells how forecasts do now. */
    static final int RECENT_DAYS = 365;

    private final CompetitionPlanRepository plans;
    private final PublishedLineups games;
    private final PublishedArchive archive;
    private final TransactionTemplate reads;
    private final KeptReading<Board> board;

    public MatchForecasts(CompetitionPlanRepository plans, PublishedLineups games, PublishedMatches matches,
            PlatformTransactionManager transactions) {
        this.plans = plans;
        this.games = games;
        this.archive = new PublishedArchive(matches);
        this.reads = new TransactionTemplate(transactions);
        this.reads.setReadOnly(true);
        this.board = new KeptReading<>(this::publications, this::forecast);
    }

    /** An answer with the revision it was made at: the same revision means the same answer. */
    public record Answered<T>(
            String revision,
            T answer
    ) {
    }

    public Answered<CompetitionForecasts> of(UUID competitionId) {
        var now = board.get();
        var forecasts = now.of(competitionId);

        return new Answered<>(now.revision, new CompetitionForecasts(ForecastAnswers.record(forecasts), now.recent,
                now.certainties, forecasts.stream().map(ForecastAnswers::chance).toList(),
                now.titles.getOrDefault(competitionId, List.of())));
    }

    public Answered<MatchAnswer> of(UUID competitionId, String matchKey) {
        var now = board.get();
        var forecasts = now.of(competitionId);
        var match = forecasts.stream().filter(forecast -> forecast.key().equals(matchKey)).findFirst()
                .map(ForecastAnswers::match).orElse(null);

        return new Answered<>(now.revision,
                new MatchAnswer(ForecastAnswers.record(forecasts), now.recent, now.certainties, match));
    }

    /** Works the forecasts out before the first reader asks, who would wait for every game to be read. */
    public void prepare() {
        board.get();
    }

    private Board forecast(LocalDate today) {
        // Taken before the games are read, so an answer never carries a revision newer than itself.
        var revision = DigestUtils.md5DigestAsHex((publications() + "|" + today).getBytes(StandardCharsets.UTF_8));
        read(() -> {
            archive.renew();
            return archive;
        });

        var book = ForecastWalk.of(archive.competitions(), archive.games());
        var since = today.minusDays(RECENT_DAYS).atStartOfDay().toInstant(ZoneOffset.UTC);
        var recent = book.matches().stream().filter(forecast -> !forecast.at().isBefore(since)).toList();

        return new Board(revision, ForecastAnswers.record(recent), ForecastAnswers.certainties(recent),
                archive.competitions().stream().map(ForecastCompetition::id).collect(Collectors.toSet()),
                book.matches().stream().collect(Collectors.groupingBy(Forecast::competitionId)),
                book.titles().entrySet().stream().collect(Collectors.toMap(Map.Entry::getKey,
                        race -> ForecastAnswers.titles(race.getValue()))));
    }

    private String publications() {
        return read(() -> games.publications() + "|" + plans.publications());
    }

    private <T> T read(Supplier<T> reading) {
        return Objects.requireNonNull(reads.execute(status -> reading.get()));
    }

    /** The forecasts of every competition, each in the order its matches are played, and the races still open. */
    private record Board(
            String revision,
            TrackRecord recent,
            List<CertaintyRecord> certainties,
            Set<UUID> competitions,
            Map<UUID, List<Forecast>> forecasts,
            Map<UUID, List<TitleChance>> titles
    ) {
        List<Forecast> of(UUID competitionId) {
            if (!competitions.contains(competitionId)) {
                throw TournamentErrors.missing();
            }

            return forecasts.getOrDefault(competitionId, List.of());
        }
    }
}
