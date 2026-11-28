package com.wikiaov.hero.internal.catalog.application;

import com.wikiaov.hero.internal.application.response.HeroTraitsView;
import com.wikiaov.hero.internal.traits.application.HeroTraitStandings;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Which heroes readers see with each trait in a market today and where each stands (ADR-029, ADR-039), for the trait
 * tags and rankings of the Wiki. Heroes and forms are listed, not the heroes that hold forms, from the same published
 * revisions the hero list shows; ranked heroes come first, strongest first.
 */
@Service
@Transactional(readOnly = true)
public class HeroTraitIndex {
    private final HeroTraitStandings standings;

    public HeroTraitIndex(HeroTraitStandings standings) {
        this.standings = standings;
    }

    public HeroTraitsView read(String region) {
        return new HeroTraitsView(region, standings.read(region).entrySet().stream()
                .map(trait -> new HeroTraitsView.Trait(trait.getKey().name(), trait.getValue().stream()
                        .map(standing -> new HeroTraitsView.Hero(standing.entry().heroId(),
                                standing.entry().heroCode(), standing.rank(), standing.entry().tier()))
                        .toList()))
                .toList());
    }
}
