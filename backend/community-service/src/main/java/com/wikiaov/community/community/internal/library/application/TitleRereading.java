package com.wikiaov.community.community.internal.library.application;

import com.wikiaov.community.community.internal.library.application.LibraryViews.RetagResult;
import com.wikiaov.community.community.internal.library.application.port.HeroNames;
import com.wikiaov.community.community.internal.library.domain.TitleReading;
import com.wikiaov.community.community.internal.library.persistence.LibraryVideoRecord;
import com.wikiaov.community.community.internal.library.persistence.LibraryVideoRepository;
import java.time.Clock;
import java.util.ArrayList;
import java.util.Objects;
import java.util.Optional;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.transaction.support.TransactionTemplate;

/**
 * Reads every stored title again for the category and heroes an editor did not choose (ADR-047). Admin asks for it once
 * the Wiki has a new hero; the worker does it once after each start, so a change to the reading rules reaches the
 * videos already stored. Each page of rows is its own transaction.
 */
public class TitleRereading {
    private static final int PAGE = 500;

    private final LibraryVideoRepository videos;
    private final HeroNames heroNames;
    private final TransactionTemplate transactions;
    private final LibraryCache cache;
    private final Clock clock;

    TitleRereading(LibraryVideoRepository videos, HeroNames heroNames, TransactionTemplate transactions,
            LibraryCache cache, Clock clock) {
        this.videos = videos;
        this.heroNames = heroNames;
        this.transactions = transactions;
        this.cache = cache;
        this.clock = clock;
    }

    /** Empty when the Wiki's heroes cannot be read now: nothing is read without them. */
    public Optional<RetagResult> run() {
        var heroes = heroNames.heroes();
        if (heroes.isEmpty()) {
            return Optional.empty();
        }
        var reading = TitleReading.of(heroes.get());
        int read = 0;
        int changed = 0;
        // Rereading never changes which rows the query finds, so the pages stay in place.
        var request = PageRequest.of(0, PAGE, Sort.by("id"));
        while (true) {
            var current = request;
            var page = Objects.requireNonNull(transactions.execute(status -> reread(reading, current)));
            read += page.read();
            changed += page.changed();
            if (!page.more()) {
                break;
            }
            request = request.next();
        }
        cache.changed();
        return Optional.of(new RetagResult(read, changed));
    }

    private PageResult reread(TitleReading reading, PageRequest request) {
        Page<LibraryVideoRecord> batch = videos.findByCategoryByEditorFalseOrHeroesByEditorFalse(request);
        int changed = 0;
        for (var row : batch) {
            boolean touched = false;
            if (!row.isCategoryByEditor()) {
                var category = TitleReading.category(row.getTitle());
                touched |= category != row.getCategory();
                row.setCategory(category);
            }
            if (!row.isHeroesByEditor()) {
                var heroes = reading.heroes(row.getTitle());
                touched |= !heroes.equals(row.getHeroIds());
                row.setHeroIds(new ArrayList<>(heroes));
            }
            if (touched) {
                row.setUpdatedAt(clock.instant());
                changed++;
            }
        }
        return new PageResult(batch.getNumberOfElements(), changed, batch.hasNext());
    }

    private record PageResult(
            int read,
            int changed,
            boolean more
    ) {
    }
}
