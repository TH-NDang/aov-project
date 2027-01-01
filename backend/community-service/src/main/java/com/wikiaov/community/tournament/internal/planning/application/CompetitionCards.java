package com.wikiaov.community.tournament.internal.planning.application;

import com.wikiaov.community.tournament.internal.planning.domain.CompetitionCard;
import com.wikiaov.community.tournament.internal.planning.domain.CompetitionScene;
import com.wikiaov.community.tournament.internal.planning.domain.CompetitionSnapshot;
import com.wikiaov.community.tournament.internal.planning.persistence.CompetitionPlanRepository;
import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.Objects;
import java.util.UUID;
import java.util.function.Supplier;
import org.jspecify.annotations.Nullable;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;
import tools.jackson.databind.json.JsonMapper;

/**
 * What lists say about every published competition, and about who plays in them now, each in one answer. The snapshots
 * of all competitions are megabytes of JSON, so they are opened once for each publication and each day.
 */
@Service
public class CompetitionCards {
    /** Snapshots opened together: all of them at once would hold every document in memory. */
    private static final int BATCH = 50;
    /** How long after its last competition a team counts as playing, in days. */
    static final int DAYS_PLAYING = 365;

    private final CompetitionPlanRepository plans;
    private final CompetitionInputs inputs;
    private final JsonMapper json;
    private final TransactionTemplate reads;
    private final KeptReading<List<Card>> cards;
    private final KeptReading<Scene> scene;

    public CompetitionCards(CompetitionPlanRepository plans, CompetitionInputs inputs, JsonMapper json,
            PlatformTransactionManager transactions) {
        this.plans = plans;
        this.inputs = inputs;
        this.json = json;
        this.reads = new TransactionTemplate(transactions);
        this.reads.setReadOnly(true);
        this.cards = new KeptReading<>(this::publications, this::readCards);
        this.scene = new KeptReading<>(this::publications, this::readScene);
    }

    /**
     * A published competition as a list shows it. {@code entrantCount} is how many teams entered it, which its cut
     * content may no longer hold.
     */
    public record Card(
            UUID id,
            long version,
            Instant publishedAt,
            int entrantCount,
            CompetitionSnapshot content
    ) {
        private Card with(CompetitionSnapshot described) {
            return new Card(id, version, publishedAt, entrantCount, described);
        }
    }

    /**
     * Who plays now, and how many teams of older competitions do not: {@code resting} of them, the first seen in
     * {@code firstYear}.
     */
    public record Scene(
            LocalDate since,
            List<CompetitionScene.PlayingTeam> teams,
            List<CompetitionScene.Voice> voices,
            long resting,
            @Nullable Integer firstYear
    ) {
    }

    /** Every published competition, the latest published first, their circuits with what their pages say now. */
    public List<Card> all() {
        var kept = cards.get();
        var contents = read(() -> inputs.described(kept.stream().map(Card::content).toList()));
        var described = new ArrayList<Card>(kept.size());
        for (int i = 0; i < kept.size(); i++) {
            described.add(kept.get(i).with(contents.get(i)));
        }

        return described;
    }

    public Scene scene() {
        return scene.get();
    }

    private List<Card> readCards(LocalDate today) {
        return read(() -> {
            var cards = new ArrayList<Card>();
            var slice = PageRequest.of(0, BATCH);
            while (true) {
                var rows = plans.listed("", "", "", "", "", "", slice);
                rows.forEach(row -> {
                    var snapshot = json.readValue(row.getSnapshot(), CompetitionSnapshot.class);
                    cards.add(new Card(row.getId(), 0, row.getPublishedAt(), snapshot.plan().entrants().size(),
                            CompetitionCard.of(snapshot, today)));
                });
                if (!rows.hasNext()) {
                    return List.copyOf(cards);
                }
                slice = slice.next();
            }
        });
    }

    private Scene readScene(LocalDate today) {
        var since = today.minusDays(DAYS_PLAYING);

        return read(() -> {
            var rows = plans.playedSince(since);
            var contents = inputs.described(rows.stream().map(row -> row.getPublishedSnapshot()).toList());
            var sources = new ArrayList<CompetitionScene.Source>(rows.size());
            for (int i = 0; i < rows.size(); i++) {
                sources.add(new CompetitionScene.Source(rows.get(i).getId(), contents.get(i)));
            }
            var playing = CompetitionScene.of(sources);
            var teams = plans.teamsSeen();

            return new Scene(since, playing.teams(), playing.voices(),
                    Math.max(0, teams.getTeams() - playing.teams().size()), teams.getFirstYear());
        });
    }

    private String publications() {
        return read(plans::publications);
    }

    private <T> T read(Supplier<T> reading) {
        return Objects.requireNonNull(reads.execute(status -> reading.get()));
    }
}
