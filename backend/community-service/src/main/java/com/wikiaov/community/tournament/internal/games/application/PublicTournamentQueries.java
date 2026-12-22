package com.wikiaov.community.tournament.internal.games.application;

import com.wikiaov.community.platform.PageSlice;
import com.wikiaov.community.tournament.internal.application.TournamentErrors;
import com.wikiaov.community.tournament.internal.domain.TournamentContent.PublishedGame;
import com.wikiaov.community.tournament.internal.domain.TournamentContent.Series;
import com.wikiaov.community.tournament.internal.domain.TournamentContent.Tournament;
import com.wikiaov.community.tournament.internal.games.persistence.GameRecord;
import com.wikiaov.community.tournament.internal.games.persistence.GameRepository;
import com.wikiaov.community.tournament.internal.games.persistence.PublishedOverviewRepository;
import com.wikiaov.community.tournament.internal.games.persistence.PublishedOverviewRepository.SummaryRow;
import java.util.List;
import java.util.Objects;
import java.util.UUID;
import java.util.function.LongSupplier;
import org.jspecify.annotations.Nullable;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.DeserializationFeature;
import tools.jackson.databind.ObjectReader;
import tools.jackson.databind.json.JsonMapper;

@Service
public class PublicTournamentQueries {
    private final GameRepository games;
    private final PublishedOverviewRepository overview;
    /**
     * Published snapshots keep the fields they were written with. Requests refuse unknown fields; stored history
     * must stay readable after a field is dropped from the record.
     */
    private final ObjectReader tournaments;
    private final ObjectReader series;

    public PublicTournamentQueries(GameRepository games, PublishedOverviewRepository overview, JsonMapper json) {
        this.games = games;
        this.overview = overview;
        this.tournaments = json.readerFor(Tournament.class).without(DeserializationFeature.FAIL_ON_UNKNOWN_PROPERTIES);
        this.series = json.readerFor(Series.class).without(DeserializationFeature.FAIL_ON_UNKNOWN_PROPERTIES);
    }

    /** The published games, narrowed to a tournament, a series and a hero a participant picked; null leaves one out. */
    @Transactional(readOnly = true)
    public PageSlice<PublishedGame> games(@Nullable UUID tournamentId, @Nullable UUID seriesId, @Nullable UUID heroId,
            Pageable page) {
        return PageSlice.from(games.findPublic(text(tournamentId), text(seriesId), text(heroId), page)
                .map(GameRecord::getPublishedSnapshot));
    }

    @Transactional(readOnly = true)
    public PublishedGame game(UUID id) {
        return games.findById(id).map(GameRecord::getPublishedSnapshot).filter(Objects::nonNull)
                .orElseThrow(TournamentErrors::missing);
    }

    public record Summary<T>(
            UUID id,
            T content,
            long gameCount
    ) {
    }

    @Transactional(readOnly = true)
    public PageSlice<Summary<Tournament>> tournaments(Pageable page) {
        var rows = overview.tournaments(page.getPageSize(), page.getOffset());

        return summaries(rows, page, overview::countTournaments, tournaments);
    }

    @Transactional(readOnly = true)
    public PageSlice<Summary<Series>> series(@Nullable UUID tournamentId, Pageable page) {
        var tournament = text(tournamentId);
        var rows = overview.series(tournament, page.getPageSize(), page.getOffset());

        return summaries(rows, page, () -> overview.countSeries(tournament), series);
    }

    /** Every row tells how many there are over all pages; only a page past the last one has to count them. */
    private static <T> PageSlice<Summary<T>> summaries(List<SummaryRow> rows, Pageable page, LongSupplier count,
            ObjectReader content) {
        var total = rows.isEmpty() && page.getOffset() > 0
                ? count.getAsLong()
                : rows.stream().mapToLong(SummaryRow::getTotal).findFirst().orElse(0);
        var items = rows.stream().map(
                row -> new Summary<>(row.getId(), content.<T>readValue(row.getContentJson()), row.getGameCount()))
                .toList();

        return new PageSlice<>(items, page.getPageNumber(), page.getPageSize(), total);
    }

    /** Ids stand as text in the snapshots. */
    private static @Nullable String text(@Nullable UUID id) {
        return id == null ? null : id.toString();
    }
}
