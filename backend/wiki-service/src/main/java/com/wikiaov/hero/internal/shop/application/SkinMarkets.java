package com.wikiaov.hero.internal.shop.application;

import com.wikiaov.hero.internal.application.response.PublicSkinCatalogView.Markets;
import com.wikiaov.hero.internal.release.application.HeroReleases;
import com.wikiaov.hero.internal.shop.domain.SkinAcquisitionMethod;
import com.wikiaov.hero.internal.shop.persistence.SkinAcquisitionRepository;
import java.time.Clock;
import java.time.LocalDate;
import java.util.Collection;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.TreeSet;
import java.util.UUID;
import org.springframework.stereotype.Component;

/**
 * Which markets have a skin and which are known not to (ADR-072). A market has it once its release is recorded or its
 * shop shows any way to get it; it does not when the last reviewed step says so. A market with neither stays unknown
 * and is named in neither list, so nothing is guessed from silence.
 */
@Component
public class SkinMarkets {
    private final SkinAcquisitionRepository acquisitions;
    private final HeroReleases releases;
    private final Clock clock;

    public SkinMarkets(SkinAcquisitionRepository acquisitions, HeroReleases releases, Clock clock) {
        this.acquisitions = acquisitions;
        this.releases = releases;
        this.clock = clock;
    }

    /** Today's markets of each skin of these heroes, keyed by hero and then skin; a skin nobody recorded is left out. */
    public Map<UUID, Map<String, Markets>> today(Collection<UUID> heroIds) {
        if (heroIds.isEmpty()) {
            return Map.of();
        }

        var day = LocalDate.now(clock);
        Map<UUID, Map<String, Found>> found = new HashMap<>();
        releases.marketsWithSkins(heroIds, day).forEach((hero, skins) -> skins
                .forEach((skin, markets) -> of(found, hero, skin).released().addAll(markets)));
        for (var step : acquisitions.findMarketSteps(heroIds, day)) {
            of(found, step.getHeroId(), step.getSkinKey()).read(step.getRegionCode(), step.getMethod());
        }

        Map<UUID, Map<String, Markets>> result = new HashMap<>();
        found.forEach((hero, skins) -> skins.forEach((skin, markets) -> result
                .computeIfAbsent(hero, ignored -> new HashMap<>())
                .put(skin, new Markets(List.copyOf(markets.released()), List.copyOf(markets.notReleased())))));
        return result;
    }

    private static Found of(Map<UUID, Map<String, Found>> found, UUID hero, String skin) {
        return found.computeIfAbsent(hero, ignored -> new HashMap<>()).computeIfAbsent(skin,
                ignored -> new Found(new TreeSet<>(), new TreeSet<>()));
    }

    /** The markets of one skin, each in at most one set. */
    private record Found(
            TreeSet<String> released,
            TreeSet<String> notReleased
    ) {
        /** Steps come newest first, and a recorded release outweighs any of them, so only the first word counts. */
        void read(String market, SkinAcquisitionMethod method) {
            if (released.contains(market) || notReleased.contains(market)) {
                return;
            }
            (method == SkinAcquisitionMethod.NOT_RELEASED ? notReleased : released).add(market);
        }
    }
}
