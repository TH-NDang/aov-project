package com.wikiaov.community.community.internal.library.application;

import com.wikiaov.community.community.internal.library.domain.MatchFinder;
import com.wikiaov.community.community.internal.library.domain.PlayerMatch;
import com.wikiaov.community.community.internal.library.persistence.LibraryVideoRecord;
import com.wikiaov.community.community.internal.library.persistence.LibraryVideoRepository;
import com.wikiaov.community.tournament.RecordedMatches;
import com.wikiaov.community.tournament.RecordedMatches.Match;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Objects;
import org.jspecify.annotations.Nullable;
import org.springframework.data.domain.PageRequest;
import org.springframework.transaction.support.TransactionTemplate;

/**
 * Links player's-view videos to the player they follow and the recorded match they show (ADR-109). Videos that came in
 * or changed are linked on every run. All of them are looked at again once games were published since, at most once an
 * hour, because a match is often recorded long after its videos came out.
 */
public class MatchLinking {
    static final Duration EVERYTHING_EVERY = Duration.ofHours(1);
    /** About half a year of these videos, whose matches are read together. */
    private static final int PAGE = 100;

    private final LibraryVideoRepository videos;
    private final RecordedMatches matches;
    private final TransactionTemplate transactions;
    private final LibraryCache cache;
    private final Clock clock;
    private @Nullable Everything everything;
    private Instant lastRun = Instant.EPOCH;

    MatchLinking(LibraryVideoRepository videos, RecordedMatches matches, TransactionTemplate transactions,
            LibraryCache cache, Clock clock) {
        this.videos = videos;
        this.matches = matches;
        this.transactions = transactions;
        this.cache = cache;
        this.clock = clock;
    }

    /** When every video was last looked at, and which publications there were. */
    private record Everything(
            Instant at,
            String revision
    ) {
    }

    /** Links what is new since the last run, or everything when that is due; how many videos changed. */
    public synchronized int run() {
        var now = clock.instant();
        var revision = matches.revision();
        boolean due = everything == null || !everything.revision().equals(revision)
                && !now.isBefore(everything.at().plus(EVERYTHING_EVERY));
        int changed = link(due ? Instant.EPOCH : lastRun);

        if (due) {
            everything = new Everything(now, revision);
        }
        lastRun = now;
        return changed;
    }

    /** Looks at every video again, after the heroes they show were read again. */
    public synchronized int all() {
        everything = null;
        return run();
    }

    private int link(Instant since) {
        int changed = 0;
        // Linking changes none of what the query sorts and filters by, so the pages stay in place.
        for (var request = PageRequest.of(0, PAGE);; request = request.next()) {
            var page = videos.playerViews(since, request);
            if (page.hasContent()) {
                changed += link(page.getContent());
            }
            if (!page.hasNext()) {
                break;
            }
        }
        if (changed > 0) {
            cache.changed();
        }
        return changed;
    }

    /** Links videos that stand in the order they came out. */
    private int link(List<LibraryVideoRecord> page) {
        var played = around(page.getFirst().getPublishedAt(), page.getLast().getPublishedAt());
        var ids = page.stream().map(LibraryVideoRecord::getId).toList();
        Integer changed = transactions.execute(status -> {
            int count = 0;
            for (var row : videos.findAllById(ids)) {
                var found = find(row, played);
                if (!row.isMatchByEditor() && !Objects.equals(found, row.getPlayerMatch())) {
                    row.setPlayerMatch(found);
                    count++;
                }
            }
            return count;
        });
        return changed == null ? 0 : changed;
    }

    /** Whom one video follows, and through which match; null when that is not certain. */
    @Nullable
    PlayerMatch find(LibraryVideoRecord row) {
        return row.isPlayerView() ? find(row, around(row.getPublishedAt(), row.getPublishedAt())) : null;
    }

    private List<Match> around(Instant first, Instant last) {
        return matches.playedBetween(first.minus(MatchFinder.WINDOW), last.plusSeconds(1));
    }

    private static @Nullable PlayerMatch find(LibraryVideoRecord row, List<Match> played) {
        return MatchFinder.find(new MatchFinder.Shown(row.getTitle(), row.getPlayerWords(), row.getPublishedAt(),
                row.getGames(), row.getHeroIds()), played).orElse(null);
    }
}
