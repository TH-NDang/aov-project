package com.wikiaov.hero.internal.catalog.application;

import com.wikiaov.hero.internal.application.response.HeroStatsView;
import com.wikiaov.hero.internal.domain.HeroSection;
import com.wikiaov.hero.internal.forms.application.HeroForms;
import com.wikiaov.hero.internal.stats.persistence.HeroStatSnapshots;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * The level 1 stats of every hero readers see in a market today, from the same published revisions the hero list
 * shows, so the Wiki can place one hero's stats among the others. Heroes that hold forms are not listed; their forms
 * are, because the forms hold the stats.
 */
@Service
@Transactional(readOnly = true)
public class HeroStatIndex {
    private final HeroQueries queries;
    private final HeroStatSnapshots stats;
    private final HeroForms forms;

    public HeroStatIndex(HeroQueries queries, HeroStatSnapshots stats, HeroForms forms) {
        this.queries = queries;
        this.stats = stats;
        this.forms = forms;
    }

    public HeroStatsView read(String region) {
        var structure = forms.structure();
        var published = queries.published(region);

        List<Entry> entries = new ArrayList<>();
        published.forEach((hero, revision) -> {
            UUID statsId = revision.sections().get(HeroSection.COMBAT_STATS);
            if (!structure.holdsForms(hero.getId()) && statsId != null) {
                entries.add(new Entry(hero.getId(), hero.getCode(), statsId));
            }
        });
        var contents = stats.contents(new HashSet<>(entries.stream().map(Entry::statsId).toList()));

        return new HeroStatsView(region, entries.stream().map(entry -> new HeroStatsView.Hero(entry.heroId(),
                entry.code(), contents.get(entry.statsId()).values().stream().map(stat -> new HeroStatsView.Stat(
                        stat.statKey(), stat.baseValue(), stat.percentValue(), stat.growthPerLevel(), stat.unit()))
                        .toList()))
                .toList());
    }

    private record Entry(
            UUID heroId,
            String code,
            UUID statsId
    ) {
    }
}
